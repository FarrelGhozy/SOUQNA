import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/state/app_state.dart';
import '../../../core/utils/chat_helpers.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/empty_state.dart';
import '../widgets/chat_thread_list.dart';
import 'thread_screen.dart';

/// Halaman daftar thread obrolan (responsif terpusat `maxWidth: 880`).
class ChatListScreen extends StatefulWidget {
  const ChatListScreen({super.key});

  @override
  State<ChatListScreen> createState() => _ChatListScreenState();
}

class _ChatListScreenState extends State<ChatListScreen> with SingleTickerProviderStateMixin {
  final _api = ApiClient.instance;
  final _auth = MockAuth.instance;
  late final TabController _tabController;

  bool _loading = true;
  String? _err;
  List<ConversationMock> _threads = const [];
  Map<String, StoreMock> _stores = const {};
  Map<String, UserMock> _users = const {};
  Map<String, MessageMock> _lastMessages = const {};
  Map<String, int> _unreadCounts = const {};
  String _searchQuery = '';

  Set<String> _storeIds() {
    final s = _auth.session.value;
    if (s == null || !s.hasStore || s.storeId == null) return <String>{};
    return <String>{s.storeId!};
  }

  @override
  void initState() {
    super.initState();
    final defaultIndex = _auth.sellerMode.value ? 2 : 0;
    _tabController = TabController(length: 3, vsync: this, initialIndex: defaultIndex);
    _tabController.addListener(() {
      if (mounted) setState(() {});
    });
    unawaited(_load());
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final uid = _auth.session.value?.id ?? '';
    if (uid.isEmpty) {
      if (mounted) setState(() => _loading = false);
      return;
    }
    setState(() {
      _loading = true;
      _err = null;
    });
    try {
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
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  List<ConversationMock> _filter(int tabIndex) {
    final s = _auth.session.value;
    final uid = s?.id ?? '';
    final meStoreId = (s != null && s.hasStore) ? s.storeId : null;
    final preferred = tabIndex == 2
        ? ThreadRole.asMerchant
        : (tabIndex == 1 ? ThreadRole.asBuyer : null);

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
      if (tabIndex == 1 && ctx.role != ThreadRole.asBuyer && ctx.role != ThreadRole.both) {
        return false;
      }
      if (tabIndex == 2 && ctx.role != ThreadRole.asMerchant && ctx.role != ThreadRole.both) {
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
    final tabIndex = _tabController.index;

    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: const Text('Obrolan & Pesan'),
        bottom: TabBar(
          controller: _tabController,
          indicatorColor: AppTheme.unidaGold,
          labelColor: Colors.white,
          unselectedLabelColor: Colors.white70,
          labelStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
          tabs: const [
            Tab(text: 'Semua'),
            Tab(text: 'Pembeli'),
            Tab(text: 'Toko'),
          ],
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _auth.session.value == null
              ? const EmptyState(
                  icon: Icons.chat_bubble_outline,
                  title: 'Belum Masuk Akun',
                  description: 'Masuk terlebih dahulu untuk melihat daftar obrolan Anda.',
                )
              : _err != null
                  ? ErrorView(message: _err!, onRetry: _load)
                  : Center(
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 880),
                        child: Column(
                          children: [
                            Padding(
                              padding: const EdgeInsets.fromLTRB(14, 12, 14, 6),
                              child: TextField(
                                onChanged: (v) => setState(() => _searchQuery = v),
                                decoration: InputDecoration(
                                  hintText: tabIndex == 2
                                      ? 'Cari nama pembeli...'
                                      : (tabIndex == 1
                                          ? 'Cari nama toko...'
                                          : 'Cari toko atau pembeli...'),
                                  prefixIcon: const Icon(Icons.search, size: 19),
                                  isDense: true,
                                ),
                              ),
                            ),
                            Expanded(
                              child: RefreshIndicator(
                                onRefresh: _load,
                                child: ChatThreadList(
                                  threads: _filter(tabIndex),
                                  currentUserId: uid,
                                  currentUserStoreId: _auth.session.value?.hasStore == true
                                      ? _auth.session.value?.storeId
                                      : null,
                                  stores: _stores,
                                  users: _users,
                                  lastMessages: _lastMessages,
                                  unreadCounts: _unreadCounts,
                                  preferredRole: tabIndex == 2
                                      ? ThreadRole.asMerchant
                                      : (tabIndex == 1 ? ThreadRole.asBuyer : null),
                                  onSelectThread: (sel) => unawaited(
                                    Navigator.of(context)
                                        .push<void>(
                                          MaterialPageRoute<void>(
                                            builder: (_) => ThreadScreen(
                                              convId: sel.conv.id,
                                              title: sel.ctx.title,
                                              subtitle: sel.ctx.subtitle,
                                            ),
                                          ),
                                        )
                                        .then((_) => _load()),
                                  ),
                                  emptyMessage: _searchQuery.trim().isNotEmpty
                                      ? 'Tidak ditemukan hasil pencarian.'
                                      : 'Belum ada percakapan aktif.',
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
    );
  }
}
