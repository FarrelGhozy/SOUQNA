import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/state/app_state.dart';
import '../../../core/utils/chat_helpers.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../auth/screens/login_screen.dart';
import 'chat_message_list.dart';
import 'chat_thread_list.dart';

/// Modal chat responsif:
/// - HP (`< 700px`): Modal Bottom Sheet nyaman.
/// - Tablet / Web (`>= 700px`): Centered modal dialog proporsional (`maxWidth: 460`, `maxHeight: 680`).
class FloatingChatSheet extends StatefulWidget {
  final String? initialStoreId;
  final String? initialConvId;
  final String? initialBuyerId;

  const FloatingChatSheet({
    super.key,
    this.initialStoreId,
    this.initialConvId,
    this.initialBuyerId,
  });

  static Future<void> show(
    BuildContext context, {
    String? storeId,
    String? convId,
    String? buyerId,
  }) async {
    if (MockAuth.instance.session.value == null) {
      AppToast.info(context, 'Masuk terlebih dahulu untuk membuka pesan obrolan.');
      await Navigator.of(context).push<void>(
        MaterialPageRoute<void>(
          builder: (_) => Scaffold(
            appBar: AppBar(
              flexibleSpace: AppTheme.topBarFlexibleSpace,
              title: const Text('Masuk Akun'),
            ),
            body: const LoginScreen(notice: 'Masuk dulu untuk membuka chat.'),
          ),
        ),
      );
      return;
    }

    final size = MediaQuery.sizeOf(context);
    if (size.width >= 700) {
      final isShort = size.height < 520;
      await showDialog<void>(
        context: context,
        builder: (ctx) {
          final availH = MediaQuery.sizeOf(ctx).height - MediaQuery.viewInsetsOf(ctx).bottom;
          final maxH = (availH - (isShort ? 16 : 48)).clamp(220.0, 680.0);
          return Dialog(
            clipBehavior: Clip.antiAlias,
            insetPadding: EdgeInsets.symmetric(horizontal: 24, vertical: isShort ? 8 : 24),
            child: ConstrainedBox(
              constraints: BoxConstraints(maxWidth: 460, maxHeight: maxH),
              child: FloatingChatSheet(
                initialStoreId: storeId,
                initialConvId: convId,
                initialBuyerId: buyerId,
              ),
            ),
          );
        },
      );
    } else {
      await showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        backgroundColor: Colors.transparent,
        builder: (_) => Padding(
          padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
          child: FractionallySizedBox(
            heightFactor: 0.86,
            child: ClipRRect(
              borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
              child: FloatingChatSheet(
                initialStoreId: storeId,
                initialConvId: convId,
                initialBuyerId: buyerId,
              ),
            ),
          ),
        ),
      );
    }
  }

  @override
  State<FloatingChatSheet> createState() => _FloatingChatSheetState();
}

class _FloatingChatSheetState extends State<FloatingChatSheet> {
  final _api = ApiClient.instance;
  final _auth = MockAuth.instance;
  final _draftCtrl = TextEditingController();
  final _scrollCtrl = ScrollController();

  bool _loading = true;
  bool _loadingMsgs = false;
  bool _sending = false;
  int _selectedTab = 0;
  String _searchQuery = '';

  String? _activeConvId;
  String _activeTitle = '';
  String _activeSubtitle = '';

  List<ConversationMock> _threads = const [];
  Map<String, StoreMock> _stores = const {};
  Map<String, UserMock> _users = const {};
  Map<String, MessageMock> _lastMessages = const {};
  Map<String, int> _unreadCounts = const {};
  List<MessageMock> _activeMsgs = const [];
  int _hiddenCount = 0;

  Set<String> _storeIds() {
    final s = _auth.session.value;
    if (s == null || !s.hasStore || s.storeId == null) return <String>{};
    return <String>{s.storeId!};
  }

  @override
  void initState() {
    super.initState();
    _selectedTab = _auth.sellerMode.value ? 2 : 0;
    unawaited(_initChat());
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
      String? targetConvId = widget.initialConvId;
      if (widget.initialStoreId != null && widget.initialBuyerId != null) {
        final conv = await _api.getOrCreateConversationForOrder(
          widget.initialStoreId!,
          widget.initialBuyerId!,
          uid,
        );
        targetConvId = conv.id;
      } else if (widget.initialStoreId != null) {
        final conv = await _api.getOrCreateConversation(uid, widget.initialStoreId!);
        targetConvId = conv.id;
      }

      await _refreshOverview();
      if (!mounted) return;
      if (targetConvId != null) {
        final conv = _threads.where((t) => t.id == targetConvId).firstOrNull;
        if (conv != null) {
          final s = _auth.session.value;
          final ctx = resolveCounterpart(
            conv,
            uid,
            _stores[conv.storeId],
            _users,
            meStoreId: (s != null && s.hasStore) ? s.storeId : null,
          );
          await _openThread(conv, ctx);
        }
      }
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _refreshOverview() async {
    final uid = _auth.session.value?.id ?? '';
    if (uid.isEmpty) return;
    final ov = await _api.getChatOverview(uid, _storeIds());
    if (!mounted) return;
    setState(() {
      _threads = ov.conversations;
      _stores = ov.stores;
      _users = ov.users;
      _lastMessages = ov.lastMessages;
      _unreadCounts = ov.unreadCounts;
    });
    unawaited(ChatState.instance.refreshUnread());
  }

  Future<void> _openThread(ConversationMock conv, ThreadContext ctx) async {
    final uid = _auth.session.value?.id ?? '';
    setState(() {
      _activeConvId = conv.id;
      _activeTitle = ctx.title;
      _activeSubtitle = ctx.subtitle;
      _loadingMsgs = true;
    });
    try {
      final res = await _api.getMessages(conv.id, uid, _storeIds());
      _api.markConversationAsRead(conv.id, uid);
      if (!mounted) return;
      setState(() {
        _activeMsgs = res.messages;
        _hiddenCount = res.hidden;
      });
      _scrollToBottom();
      await _refreshOverview();
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loadingMsgs = false);
    }
  }

  void _scrollToBottom() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_scrollCtrl.hasClients) return;
      unawaited(
        _scrollCtrl.animateTo(
          _scrollCtrl.position.maxScrollExtent,
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOut,
        ),
      );
    });
  }

  Future<void> _send() async {
    final convId = _activeConvId;
    final uid = _auth.session.value?.id ?? '';
    final text = _draftCtrl.text.trim();
    if (convId == null || uid.isEmpty || text.isEmpty) return;

    setState(() => _sending = true);
    try {
      final msg = await _api.sendMessage(convId, uid, _storeIds(), text);
      _draftCtrl.clear();
      if (!mounted) return;
      setState(() => _activeMsgs = [..._activeMsgs, msg]);
      _scrollToBottom();
      await _refreshOverview();
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  List<ConversationMock> _filteredThreads(String uid) {
    final s = _auth.session.value;
    final meStoreId = (s != null && s.hasStore) ? s.storeId : null;
    final preferred = _selectedTab == 2
        ? ThreadRole.asMerchant
        : (_selectedTab == 1 ? ThreadRole.asBuyer : null);

    return _threads.where((t) {
      final st = _stores[t.storeId];
      final ctx = resolveCounterpart(
        t,
        uid,
        st,
        _users,
        preferredRole: preferred,
        meStoreId: meStoreId,
      );
      if (_selectedTab == 1 && ctx.role != ThreadRole.asBuyer && ctx.role != ThreadRole.both) {
        return false;
      }
      if (_selectedTab == 2 && ctx.role != ThreadRole.asMerchant && ctx.role != ThreadRole.both) {
        return false;
      }
      if (_searchQuery.trim().isNotEmpty) {
        final q = _searchQuery.trim().toLowerCase();
        if (!ctx.title.toLowerCase().contains(q) && !ctx.subtitle.toLowerCase().contains(q)) {
          return false;
        }
      }
      return true;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final uid = _auth.session.value?.id ?? '';
    final isThreadOpen = _activeConvId != null;

    return Material(
      color: AppTheme.unidaBg,
      child: Column(
        children: [
          // Header
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
            decoration: AppTheme.topBarDecoration,
            child: Row(
              children: [
                if (isThreadOpen)
                  IconButton(
                    icon: const Icon(Icons.arrow_back, color: Colors.white),
                    onPressed: () {
                      setState(() => _activeConvId = null);
                      unawaited(_refreshOverview());
                    },
                  )
                else
                  const Padding(
                    padding: EdgeInsets.symmetric(horizontal: 8),
                    child: Icon(Icons.chat_bubble_outline, color: AppTheme.unidaGold, size: 22),
                  ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        isThreadOpen ? _activeTitle : 'Pesan & Obrolan Kampus',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(
                          color: Colors.white,
                          fontWeight: FontWeight.w800,
                          fontSize: 15,
                        ),
                      ),
                      if (isThreadOpen && _activeSubtitle.isNotEmpty)
                        Text(
                          _activeSubtitle,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(color: Colors.white70, fontSize: 11.5),
                        ),
                    ],
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close, color: Colors.white),
                  onPressed: () => Navigator.of(context).pop(),
                ),
              ],
            ),
          ),

          // Body
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : isThreadOpen
                    ? (_loadingMsgs
                        ? const Center(child: CircularProgressIndicator())
                        : ChatMessageList(
                            messages: _activeMsgs,
                            currentUserId: uid,
                            counterpartName: _activeTitle,
                            hiddenCount: _hiddenCount,
                            scrollController: _scrollCtrl,
                            draftController: _draftCtrl,
                            sending: _sending,
                            onSend: () => unawaited(_send()),
                          ))
                    : Column(
                        children: [
                          Container(
                            color: AppTheme.surface,
                            padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
                            child: Column(
                              children: [
                                TextField(
                                  onChanged: (v) => setState(() => _searchQuery = v),
                                  decoration: const InputDecoration(
                                    hintText: 'Cari toko atau pembeli...',
                                    prefixIcon: Icon(Icons.search, size: 19),
                                    isDense: true,
                                    contentPadding: EdgeInsets.symmetric(vertical: 8),
                                  ),
                                ),
                                const SizedBox(height: 8),
                                Row(
                                  children: [
                                    for (final (idx, label) in const [
                                      (0, 'Semua'),
                                      (1, 'Pembeli'),
                                      (2, 'Toko'),
                                    ])
                                      Padding(
                                        padding: const EdgeInsets.only(right: 6),
                                        child: ChoiceChip(
                                          label: Text(label),
                                          selected: _selectedTab == idx,
                                          onSelected: (_) => setState(() => _selectedTab = idx),
                                        ),
                                      ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                          const Divider(height: 1),
                          Expanded(
                            child: ChatThreadList(
                              threads: _filteredThreads(uid),
                              currentUserId: uid,
                              currentUserStoreId: _auth.session.value?.hasStore == true
                                  ? _auth.session.value?.storeId
                                  : null,
                              stores: _stores,
                              users: _users,
                              lastMessages: _lastMessages,
                              unreadCounts: _unreadCounts,
                              preferredRole: _selectedTab == 2
                                  ? ThreadRole.asMerchant
                                  : (_selectedTab == 1 ? ThreadRole.asBuyer : null),
                              onSelectThread: (sel) => unawaited(_openThread(sel.conv, sel.ctx)),
                              emptyMessage: _searchQuery.trim().isNotEmpty
                                  ? 'Tidak ditemukan hasil pencarian.'
                                  : 'Belum ada percakapan aktif.',
                            ),
                          ),
                        ],
                      ),
          ),
        ],
      ),
    );
  }
}
