import 'package:flutter/material.dart';
import '../../../core/models/app_models.dart';
import '../../../core/utils/chat_helpers.dart';
import '../../../core/utils/date_id.dart';
import '../../../shared/theme/app_theme.dart';
import '../../../shared/widgets/app_avatar.dart';

/// Komponen daftar thread obrolan reusable (dipakai `FloatingChatSheet` & `ChatListScreen`).
class ChatThreadList extends StatelessWidget {
  final List<ConversationMock> threads;
  final String currentUserId;
  final String? currentUserStoreId;
  final Map<String, StoreMock> stores;
  final Map<String, UserMock> users;
  final Map<String, MessageMock> lastMessages;
  final Map<String, int> unreadCounts;
  final ThreadRole? preferredRole;
  final ValueChanged<({ConversationMock conv, ThreadContext ctx})> onSelectThread;
  final String emptyMessage;

  const ChatThreadList({
    super.key,
    required this.threads,
    required this.currentUserId,
    this.currentUserStoreId,
    required this.stores,
    required this.users,
    required this.lastMessages,
    required this.unreadCounts,
    required this.onSelectThread,
    this.preferredRole,
    this.emptyMessage = 'Belum ada percakapan aktif.',
  });

  @override
  Widget build(BuildContext context) {
    if (threads.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.chat_bubble_outline, size: 42, color: AppTheme.muted),
              const SizedBox(height: 10),
              Text(
                emptyMessage,
                style: const TextStyle(color: AppTheme.muted, fontSize: 13),
                textAlign: TextAlign.center,
              ),
            ],
          ),
        ),
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.all(12),
      itemCount: threads.length,
      separatorBuilder: (_, _) => const SizedBox(height: 8),
      itemBuilder: (_, idx) {
        final t = threads[idx];
        final st = stores[t.storeId];
        final ctx = resolveCounterpart(
          t,
          currentUserId,
          st,
          users,
          preferredRole: preferredRole,
          meStoreId: currentUserStoreId,
        );
        final lastMsg = lastMessages[t.id];
        final unread = unreadCounts[t.id] ?? 0;

        return Card(
          child: ListTile(
            leading: AppAvatar(
              avatarUrl: ctx.avatarUrl,
              name: ctx.title,
              size: 42,
            ),
            title: Text(
              ctx.title,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13.5),
            ),
            subtitle: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                if (lastMsg != null)
                  Text(
                    lastMsg.body,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(color: AppTheme.muted, fontSize: 12),
                  ),
                Text(
                  ctx.subtitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: lastMsg != null ? AppTheme.unidaBlue : AppTheme.muted,
                    fontSize: lastMsg != null ? 10.5 : 12,
                    fontWeight: FontWeight.w500,
                  ),
                ),
              ],
            ),
            trailing: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  formatDateWIB(lastMsg?.createdAt ?? t.createdAt),
                  style: const TextStyle(color: AppTheme.muted, fontSize: 10),
                ),
                const SizedBox(height: 4),
                if (unread > 0)
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(
                      color: AppTheme.danger,
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      unread > 99 ? '99+' : '$unread',
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  )
                else
                  const SizedBox(height: 16),
              ],
            ),
            onTap: () => onSelectThread((conv: t, ctx: ctx)),
          ),
        );
      },
    );
  }
}
