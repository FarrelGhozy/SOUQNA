import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/utils/date_id.dart';
import '../../../shared/theme/app_theme.dart';
import '../../auth/screens/login_screen.dart';

/// Modal bottom sheet chat melayang interaktif ala Shopee mobile.
/// Menyediakan navigasi instan antara daftar toko dan ruang obrolan tanpa me-reload layar.
class FloatingChatSheet extends StatefulWidget {
  final String? initialStoreId;
  final String? initialConvId;

  const FloatingChatSheet({
    super.key,
    this.initialStoreId,
    this.initialConvId,
  });

  /// Buka floating chat modal dari halaman mana saja (Beranda, Detail Produk, Pesanan, dsb).
  static Future<void> show(
    BuildContext context, {
    String? storeId,
    String? convId,
  }) async {
    final auth = MockAuth.instance;
    if (auth.session.value == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Masuk terlebih dahulu untuk membuka pesan obrolan.'),
          backgroundColor: AppTheme.unidaNavy,
        ),
      );
      Navigator.of(context).push<void>(
        MaterialPageRoute<void>(
          builder: (_) => const LoginScreen(notice: 'Masuk dulu untuk membuka chat.'),
        ),
      );
      return;
    }

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      barrierColor: Colors.black54,
      builder: (_) => FloatingChatSheet(
        initialStoreId: storeId,
        initialConvId: convId,
      ),
    );
  }

  @override
  State<FloatingChatSheet> createState() => _FloatingChatSheetState();
}

class _FloatingChatSheetState extends State<FloatingChatSheet> {
  final _api = ApiClient();
  final _auth = MockAuth.instance;

  bool _loading = true;
  String? _activeConvId;
  String? _activeStoreName;
  String? _activeStorePickup;

  List<ConversationMock> _threads = [];
  Map<String, StoreMock> _stores = {};
  Map<String, MessageMock> _lastMessages = {};
  Map<String, int> _unreadCounts = {};
  int _totalUnread = 0;

  // State percakapan aktif
  List<MessageMock> _activeMsgs = [];
  int _hiddenCount = 0;
  bool _loadingMsgs = false;
  bool _sending = false;
  final TextEditingController _draftCtrl = TextEditingController();
  final ScrollController _scrollCtrl = ScrollController();
  String _searchQuery = '';

  Set<String> _userStoreIds() {
    final s = _auth.session.value;
    if (s == null || !s.hasStore || s.storeId == null) return {};
    return {s.storeId!};
  }

  @override
  void initState() {
    super.initState();
    _initChat();
  }

  @override
  void dispose() {
    _draftCtrl.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  Future<void> _initChat() async {
    final uid = _auth.session.value?.id ?? '';
    if (uid.isEmpty) {
      if (mounted) setState(() => _loading = false);
      return;
    }

    try {
      if (widget.initialStoreId != null) {
        final conv = await _api.getOrCreateConversation(uid, widget.initialStoreId!);
        _activeConvId = conv.id;
      } else if (widget.initialConvId != null) {
        _activeConvId = widget.initialConvId;
      }

      await _refreshOverview();

      if (_activeConvId != null) {
        await _loadMessages(_activeConvId!);
      }
    } catch (_) {
      // Ignored
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _refreshOverview() async {
    final uid = _auth.session.value?.id ?? '';
    if (uid.isEmpty) return;

    try {
      final overview = await _api.getChatOverview(uid, _userStoreIds());
      if (mounted) {
        setState(() {
          _threads = overview.conversations;
          _stores = overview.stores;
          _lastMessages = overview.lastMessages;
          _unreadCounts = overview.unreadCounts;
          _totalUnread = overview.totalUnread;

          if (_activeConvId != null) {
            final activeThread = _threads.firstWhere(
              (t) => t.id == _activeConvId,
              orElse: () => _threads.isNotEmpty
                  ? _threads.first
                  : const ConversationMock(id: '', buyerId: '', storeId: '', createdAt: ''),
            );
            if (activeThread.id.isNotEmpty) {
              final st = _stores[activeThread.storeId];
              _activeStoreName = st?.name ?? activeThread.storeId;
              _activeStorePickup = st?.pickupLocation;
            }
          }
        });
      }
    } catch (_) {}
  }

  Future<void> _loadMessages(String convId) async {
    final uid = _auth.session.value?.id ?? '';
    if (uid.isEmpty) return;

    setState(() => _loadingMsgs = true);
    _api.markConversationAsRead(convId, uid);

    try {
      final res = await _api.getMessages(convId, uid, _userStoreIds());
      if (mounted) {
        setState(() {
          _activeConvId = convId;
          _activeMsgs = res.messages;
          _hiddenCount = res.hidden;
          _unreadCounts[convId] = 0;

          final activeThread = _threads.firstWhere(
            (t) => t.id == convId,
            orElse: () => const ConversationMock(id: '', buyerId: '', storeId: '', createdAt: ''),
          );
          if (activeThread.id.isNotEmpty) {
            final st = _stores[activeThread.storeId];
            _activeStoreName = st?.name ?? activeThread.storeId;
            _activeStorePickup = st?.pickupLocation;
          }
        });

        // Auto scroll ke bawah pesan terbaru
        WidgetsBinding.instance.addPostFrameCallback((_) {
          if (_scrollCtrl.hasClients) {
            _scrollCtrl.animateTo(
              _scrollCtrl.position.maxScrollExtent,
              duration: const Duration(milliseconds: 200),
              curve: Curves.easeOut,
            );
          }
        });
      }
    } catch (_) {
      // Ignored
    } finally {
      if (mounted) setState(() => _loadingMsgs = false);
    }
  }

  Future<void> _handleSend() async {
    final uid = _auth.session.value?.id ?? '';
    final text = _draftCtrl.text.trim();
    if (_activeConvId == null || text.isEmpty || uid.isEmpty || _sending) return;

    setState(() => _sending = true);
    try {
      await _api.sendMessage(_activeConvId!, uid, _userStoreIds(), text);
      _draftCtrl.clear();
      await _loadMessages(_activeConvId!);
      await _refreshOverview();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(e.toString().replaceFirst('Exception: ', '')),
            backgroundColor: Colors.red,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final height = MediaQuery.of(context).size.height * 0.85;

    return Container(
      height: height,
      decoration: const BoxDecoration(
        color: AppTheme.surface,
        borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
        boxShadow: [
          BoxShadow(
            color: Colors.black26,
            blurRadius: 16,
            offset: Offset(0, -4),
          ),
        ],
      ),
      child: ClipRRect(
        borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
        child: Column(
          children: [
            // Header Bar
            _buildHeader(),

            // Content Area
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : _activeConvId != null
                      ? _buildThreadView()
                      : _buildThreadListView(),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildHeader() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: AppTheme.topBarDecoration,
      child: SafeArea(
        bottom: false,
        child: Row(
          children: [
            if (_activeConvId != null)
              IconButton(
                icon: const Icon(Icons.arrow_back, color: Colors.white, size: 20),
                onPressed: () {
                  setState(() {
                    _activeConvId = null;
                    _activeMsgs = [];
                  });
                  _refreshOverview();
                },
                tooltip: 'Daftar Percakapan',
              )
            else
              const Icon(Icons.chat_bubble, color: AppTheme.unidaGold, size: 20),
            const SizedBox(width: 8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
                  Row(
                    children: [
                      Text(
                        _activeConvId != null ? (_activeStoreName ?? 'Obrolan Penjual') : 'Chat SOUQNA',
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.bold,
                          fontSize: 15,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      if (_activeConvId == null && _totalUnread > 0)
                        Padding(
                          padding: const EdgeInsets.only(left: 6),
                          child: Text(
                            '($_totalUnread)',
                            style: const TextStyle(
                              color: AppTheme.unidaGold,
                              fontWeight: FontWeight.bold,
                              fontSize: 13,
                            ),
                          ),
                        ),
                    ],
                  ),
                  if (_activeConvId != null && _activeStorePickup != null)
                    Text(
                      'COD: $_activeStorePickup',
                      style: const TextStyle(color: Colors.white70, fontSize: 11),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                ],
              ),
            ),
            IconButton(
              icon: const Icon(Icons.keyboard_arrow_down, color: Colors.white, size: 24),
              onPressed: () => Navigator.of(context).pop(),
              tooltip: 'Tutup Chat',
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildThreadListView() {
    final filtered = _threads.where((t) {
      final name = (_stores[t.storeId]?.name ?? t.storeId).toLowerCase();
      return name.contains(_searchQuery.toLowerCase().trim());
    }).toList();

    return Column(
      children: [
        // Kotak Pencarian
        Padding(
          padding: const EdgeInsets.fromLTRB(14, 12, 14, 6),
          child: TextField(
            onChanged: (v) => setState(() => _searchQuery = v),
            decoration: InputDecoration(
              hintText: 'Cari nama toko...',
              hintStyle: const TextStyle(fontSize: 13, color: AppTheme.muted),
              prefixIcon: const Icon(Icons.search, size: 18, color: AppTheme.muted),
              filled: true,
              fillColor: AppTheme.surfaceMuted,
              isDense: true,
              contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(24),
                borderSide: const BorderSide(color: AppTheme.border),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(24),
                borderSide: const BorderSide(color: AppTheme.border),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(24),
                borderSide: const BorderSide(color: AppTheme.unidaBlue),
              ),
            ),
          ),
        ),

        // Daftar Percakapan
        Expanded(
          child: filtered.isEmpty
              ? Center(
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.chat_outlined, size: 48, color: AppTheme.muted),
                      const SizedBox(height: 10),
                      Text(
                        _searchQuery.isNotEmpty ? 'Toko tidak ditemukan' : 'Belum ada percakapan',
                        style: const TextStyle(color: AppTheme.muted, fontSize: 13),
                      ),
                    ],
                  ),
                )
              : ListView.separated(
                  itemCount: filtered.length,
                  separatorBuilder: (_, __) => const Divider(height: 1, color: AppTheme.border),
                  itemBuilder: (_, index) {
                    final t = filtered[index];
                    final st = _stores[t.storeId];
                    final lastMsg = _lastMessages[t.id];
                    final unread = _unreadCounts[t.id] ?? 0;

                    return ListTile(
                      onTap: () => _loadMessages(t.id),
                      leading: CircleAvatar(
                        backgroundColor: AppTheme.unidaNavy,
                        foregroundColor: AppTheme.unidaGold,
                        child: Text(
                          (st?.name.isNotEmpty == true ? st!.name[0] : 'S').toUpperCase(),
                          style: const TextStyle(fontWeight: FontWeight.bold),
                        ),
                      ),
                      title: Text(
                        st?.name ?? t.storeId,
                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                      ),
                      subtitle: Text(
                        lastMsg?.body ?? 'Percakapan baru dibuat',
                        style: const TextStyle(color: AppTheme.muted, fontSize: 12),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      trailing: Column(
                        mainAxisAlignment: MainAxisAlignment.center,
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            lastMsg != null ? formatDateWIB(lastMsg.createdAt) : formatDateWIB(t.createdAt),
                            style: const TextStyle(color: AppTheme.muted, fontSize: 10),
                          ),
                          const SizedBox(height: 4),
                          if (unread > 0)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                              decoration: BoxDecoration(
                                color: const Color(0xFFE11D48),
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Text(
                                unread > 99 ? '99+' : '$unread',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontSize: 10,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            )
                          else
                            const SizedBox(height: 16),
                        ],
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }

  Widget _buildThreadView() {
    final uid = _auth.session.value?.id ?? '';

    return Column(
      children: [
        // Banner Kebijakan Privasi 7 Hari
        Container(
          width: double.infinity,
          color: AppTheme.unidaGoldSoft,
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
          child: Text(
            '⏱️ Pesan obrolan >7 hari otomatis dibersihkan.' +
                (_hiddenCount > 0 ? ' ($_hiddenCount pesan diarsipkan)' : ''),
            style: const TextStyle(color: AppTheme.unidaNavy, fontSize: 11, fontWeight: FontWeight.w600),
          ),
        ),

        // Daftar Pesan Balon
        Expanded(
          child: _loadingMsgs
              ? const Center(child: CircularProgressIndicator())
              : _activeMsgs.isEmpty
                  ? const Center(
                      child: Text(
                        'Belum ada pesan. Mulai obrolan dengan penjual di bawah!',
                        style: TextStyle(color: AppTheme.muted, fontSize: 13),
                        textAlign: TextAlign.center,
                      ),
                    )
                  : ListView.builder(
                      controller: _scrollCtrl,
                      padding: const EdgeInsets.all(14),
                      itemCount: _activeMsgs.length,
                      itemBuilder: (_, index) {
                        final m = _activeMsgs[index];
                        final isMe = m.senderId == uid;

                        return Align(
                          alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
                          child: Container(
                            margin: const EdgeInsets.only(bottom: 8),
                            constraints: BoxConstraints(
                              maxWidth: MediaQuery.of(context).size.width * 0.75,
                            ),
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                            decoration: BoxDecoration(
                              color: isMe ? AppTheme.unidaNavy : AppTheme.surface,
                              borderRadius: BorderRadius.only(
                                topLeft: const Radius.circular(12),
                                topRight: const Radius.circular(12),
                                bottomLeft: isMe ? const Radius.circular(12) : const Radius.circular(2),
                                bottomRight: isMe ? const Radius.circular(2) : const Radius.circular(12),
                              ),
                              border: isMe ? null : Border.all(color: AppTheme.border),
                              boxShadow: const [
                                BoxShadow(
                                  color: Colors.black12,
                                  blurRadius: 2,
                                  offset: Offset(0, 1),
                                ),
                              ],
                            ),
                            child: Column(
                              crossAxisAlignment: isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
                              children: [
                                Text(
                                  m.body,
                                  style: TextStyle(
                                    color: isMe ? Colors.white : AppTheme.unidaText,
                                    fontSize: 13,
                                  ),
                                ),
                                const SizedBox(height: 3),
                                Text(
                                  formatDateWIB(m.createdAt),
                                  style: TextStyle(
                                    color: isMe ? Colors.white70 : AppTheme.muted,
                                    fontSize: 9,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
        ),

        // Form Input Pesan
        SafeArea(
          child: Container(
            padding: const EdgeInsets.fromLTRB(10, 8, 10, 8),
            decoration: const BoxDecoration(
              color: AppTheme.surface,
              border: Border(top: BorderSide(color: AppTheme.border)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _draftCtrl,
                    maxLength: 2000,
                    decoration: InputDecoration(
                      hintText: 'Tulis pesan untuk penjual...',
                      hintStyle: const TextStyle(fontSize: 13, color: AppTheme.muted),
                      counterText: '',
                      filled: true,
                      fillColor: AppTheme.surfaceMuted,
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(20),
                        borderSide: const BorderSide(color: AppTheme.border),
                      ),
                      enabledBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(20),
                        borderSide: const BorderSide(color: AppTheme.border),
                      ),
                      focusedBorder: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(20),
                        borderSide: const BorderSide(color: AppTheme.unidaBlue),
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  style: IconButton.styleFrom(
                    backgroundColor: AppTheme.unidaBlue,
                    foregroundColor: Colors.white,
                  ),
                  onPressed: _sending ? null : _handleSend,
                  icon: _sending
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                        )
                      : const Icon(Icons.send, size: 18),
                  tooltip: 'Kirim Pesan',
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
