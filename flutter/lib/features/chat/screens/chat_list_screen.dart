import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/utils/chat_helpers.dart';
import '../../../core/utils/date_id.dart';
import '../../../mocks/users_mock.dart';
import '../../../shared/theme/app_theme.dart';
import 'thread_screen.dart';

/// Daftar thread chat milik user (sebagai pembeli dan sebagai pemilik toko).
class ChatListScreen extends StatefulWidget {
  const ChatListScreen({super.key});
  @override
  State<ChatListScreen> createState() => _ChatListScreenState();
}

class _ChatListScreenState extends State<ChatListScreen> with SingleTickerProviderStateMixin {
  final _api = ApiClient();
  final _auth = MockAuth.instance;
  late TabController _tabController;

  bool loading = true;
  String? err;
  List<ConversationMock> threads = [];
  Map<String, StoreMock> stores = {};
  Map<String, UserMock> users = {};
  Map<String, MessageMock> lastMessages = {};
  Map<String, int> unreadCounts = {};
  String searchQuery = '';

  Set<String> _storeIds() {
    final s = _auth.session.value;
    if (s == null || !s.hasStore || s.storeId == null) return {};
    return {s.storeId!};
  }

  @override
  void initState() {
    super.initState();
    final defaultIndex = _auth.sellerMode.value ? 2 : 0;
    _tabController = TabController(length: 3, vsync: this, initialIndex: defaultIndex);
    _tabController.addListener(() {
      if (mounted) setState(() {});
    });
    _load();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final uid = _auth.session.value?.id ?? '';
    if (uid.isEmpty) {
      if (mounted) setState(() => loading = false);
      return;
    }
    try {
      final overview = await _api.getChatOverview(uid, _storeIds());
      if (mounted) {
        setState(() {
          threads = overview.conversations;
          stores = overview.stores;
          users = overview.users;
          lastMessages = overview.lastMessages;
          unreadCounts = overview.unreadCounts;
        });
      }
    } catch (e) {
      if (mounted) err = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  List<ConversationMock> _filterThreads(int tabIndex) {
    final uid = _auth.session.value?.id ?? '';
    final preferred = tabIndex == 2
        ? ThreadRole.asMerchant
        : tabIndex == 1
            ? ThreadRole.asBuyer
            : null;

    return threads.where((t) {
      final st = stores[t.storeId];
      final ctx = resolveCounterpart(t, uid, st, users, preferredRole: preferred);

      if (tabIndex == 1 && ctx.role != ThreadRole.asBuyer && ctx.role != ThreadRole.both) {
        return false;
      }
      if (tabIndex == 2 && ctx.role != ThreadRole.asMerchant && ctx.role != ThreadRole.both) {
        return false;
      }

      if (searchQuery.trim().isNotEmpty) {
        final q = searchQuery.toLowerCase().trim();
        final titleMatch = ctx.title.toLowerCase().contains(q);
        final subMatch = ctx.subtitle.toLowerCase().contains(q);
        final storeMatch = (st?.name ?? '').toLowerCase().contains(q);
        if (!titleMatch && !subMatch && !storeMatch) return false;
      }

      return true;
    }).toList();
  }

  @override
  Widget build(BuildContext context) {
    final uid = _auth.session.value?.id ?? '';
    final tabIndex = _tabController.index;
    final filtered = _filterThreads(tabIndex);

    final searchHint = tabIndex == 2
        ? 'Cari nama pembeli...'
        : tabIndex == 1
            ? 'Cari nama toko...'
            : 'Cari toko atau pembeli...';

    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: const Text('Obrolan & Pesan'),
        bottom: TabBar(
          controller: _tabController,
          indicatorColor: AppTheme.unidaGold,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white70,
          labelStyle: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
          tabs: const [
            Tab(text: 'Semua'),
            Tab(text: 'Sebagai Pembeli'),
            Tab(text: 'Sebagai Toko'),
          ],
        ),
      ),
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : _auth.session.value == null
              ? const Center(child: Text('Masuk dulu untuk membuka obrolan.'))
              : err != null
                  ? Center(
                      child: Text(err!, style: const TextStyle(color: Colors.red)),
                    )
                  : Column(
                      children: [
                        // Kotak Pencarian
                        Padding(
                          padding: const EdgeInsets.fromLTRB(14, 12, 14, 6),
                          child: TextField(
                            onChanged: (v) => setState(() => searchQuery = v),
                            decoration: InputDecoration(
                              hintText: searchHint,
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

                        // Daftar Obrolan
                        Expanded(
                          child: filtered.isEmpty
                              ? Center(
                                  child: Column(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      const Icon(Icons.chat_bubble_outline, size: 48, color: AppTheme.muted),
                                      const SizedBox(height: 12),
                                      Text(
                                        searchQuery.isNotEmpty
                                            ? 'Tidak ditemukan hasil pencarian.'
                                            : tabIndex == 2
                                                ? 'Belum ada pesan masuk dari pembeli untuk tokomu.'
                                                : tabIndex == 1
                                                    ? 'Belum ada obrolan dengan gerai toko.'
                                                    : 'Belum ada percakapan aktif.',
                                        style: const TextStyle(color: AppTheme.muted, fontSize: 13),
                                        textAlign: TextAlign.center,
                                      ),
                                    ],
                                  ),
                                )
                              : RefreshIndicator(
                                  onRefresh: _load,
                                  child: ListView.separated(
                                    padding: const EdgeInsets.all(12),
                                    itemCount: filtered.length,
                                    separatorBuilder: (_, __) => const SizedBox(height: 8),
                                    itemBuilder: (_, index) {
                                      final t = filtered[index];
                                      final st = stores[t.storeId];
                                      final ctx = resolveCounterpart(
                                        t,
                                        uid,
                                        st,
                                        users,
                                        preferredRole: tabIndex == 2
                                            ? ThreadRole.asMerchant
                                            : tabIndex == 1
                                                ? ThreadRole.asBuyer
                                                : null,
                                      );
                                      final lastMsg = lastMessages[t.id];
                                      final unread = unreadCounts[t.id] ?? 0;

                                      return Card(
                                        elevation: 0,
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(12),
                                          side: const BorderSide(color: AppTheme.border),
                                        ),
                                        child: ListTile(
                                          leading: CircleAvatar(
                                            backgroundColor: ctx.role == ThreadRole.asMerchant
                                                ? AppTheme.unidaBlue
                                                : AppTheme.unidaNavy,
                                            foregroundColor: AppTheme.unidaGold,
                                            child: Text(
                                              ctx.avatarText,
                                              style: const TextStyle(fontWeight: FontWeight.bold),
                                            ),
                                          ),
                                          title: Text(
                                            ctx.title,
                                            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                          ),
                                          subtitle: Text(
                                            lastMsg?.body ?? ctx.subtitle,
                                            style: const TextStyle(color: AppTheme.muted, fontSize: 12),
                                            maxLines: 1,
                                            overflow: TextOverflow.ellipsis,
                                          ),
                                          trailing: Column(
                                            mainAxisAlignment: MainAxisAlignment.center,
                                            crossAxisAlignment: CrossAxisAlignment.end,
                                            children: [
                                              Text(
                                                lastMsg != null
                                                    ? formatDateWIB(lastMsg.createdAt)
                                                    : formatDateWIB(t.createdAt),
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
                                          onTap: () => Navigator.of(context)
                                              .push<void>(
                                                MaterialPageRoute<void>(
                                                  builder: (_) => ThreadScreen(
                                                    convId: t.id,
                                                    title: ctx.title,
                                                    subtitle: ctx.subtitle,
                                                  ),
                                                ),
                                              )
                                              .then((_) => _load()),
                                        ),
                                      );
                                    },
                                  ),
                                ),
                        ),
                      ],
                    ),
    );
  }
}
