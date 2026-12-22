import 'dart:async';
import 'package:flutter/material.dart';
import '../../../core/api/api_client.dart';
import '../../../core/auth/mock_auth.dart';
import '../../../core/state/app_state.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_toast.dart';
import '../../../shared/widgets/empty_state.dart';
import '../widgets/chat_message_list.dart';

/// Ruang percakapan penuh menggunakan komponen reusable `ChatMessageList`.
class ThreadScreen extends StatefulWidget {
  final String convId;
  final String? title;
  final String? subtitle;

  const ThreadScreen({
    super.key,
    required this.convId,
    this.title,
    this.subtitle,
  });

  @override
  State<ThreadScreen> createState() => _ThreadScreenState();
}

class _ThreadScreenState extends State<ThreadScreen> {
  final _api = ApiClient.instance;
  final _auth = MockAuth.instance;
  final _draft = TextEditingController();
  final _scrollCtrl = ScrollController();

  bool _loading = true;
  bool _sending = false;
  String? _err;
  List<MessageMock> _msgs = const [];
  int _hidden = 0;

  Set<String> _storeIds() {
    final s = _auth.session.value;
    if (s == null || !s.hasStore || s.storeId == null) return <String>{};
    return <String>{s.storeId!};
  }

  @override
  void initState() {
    super.initState();
    unawaited(_load());
  }

  @override
  void dispose() {
    _draft.dispose();
    _scrollCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final uid = _auth.session.value?.id ?? '';
    try {
      final r = await _api.getMessages(widget.convId, uid, _storeIds());
      _api.markConversationAsRead(widget.convId, uid);
      if (!mounted) return;
      setState(() {
        _msgs = r.messages;
        _hidden = r.hidden;
        _err = null;
      });
      unawaited(ChatState.instance.refreshUnread());
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!_scrollCtrl.hasClients) return;
        unawaited(
          _scrollCtrl.animateTo(
            _scrollCtrl.position.maxScrollExtent,
            duration: const Duration(milliseconds: 200),
            curve: Curves.easeOut,
          ),
        );
      });
    } catch (e) {
      if (mounted) setState(() => _err = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _send() async {
    final uid = _auth.session.value?.id ?? '';
    if (_draft.text.trim().isEmpty) return;
    setState(() => _sending = true);
    try {
      await _api.sendMessage(widget.convId, uid, _storeIds(), _draft.text);
      _draft.clear();
      await _load();
    } catch (e) {
      if (mounted) AppToast.error(context, e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final uid = _auth.session.value?.id ?? '';
    return Scaffold(
      appBar: AppBar(
        flexibleSpace: AppTheme.topBarFlexibleSpace,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              widget.title ?? widget.convId,
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
            if (widget.subtitle != null && widget.subtitle!.isNotEmpty)
              Text(
                widget.subtitle!,
                style: const TextStyle(fontSize: 11.5, color: Colors.white70),
              ),
          ],
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _err != null
              ? ErrorView(message: _err!, onRetry: _load)
              : Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 880),
                    child: ChatMessageList(
                      messages: _msgs,
                      currentUserId: uid,
                      counterpartName: widget.title,
                      hiddenCount: _hidden,
                      scrollController: _scrollCtrl,
                      draftController: _draft,
                      sending: _sending,
                      onSend: () => unawaited(_send()),
                    ),
                  ),
                ),
    );
  }
}
