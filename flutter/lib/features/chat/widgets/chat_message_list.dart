import 'package:flutter/material.dart';
import '../../../core/models/app_models.dart';
import '../../../core/utils/date_id.dart';
import '../../../shared/theme/app_theme.dart';

/// Komponen daftar gelembung pesan + banner auto-purge 7 hari (parity FE `ChatMessageList.tsx`).
class ChatMessageList extends StatelessWidget {
  final List<MessageMock> messages;
  final String currentUserId;
  final String? counterpartName;
  final int hiddenCount;
  final ScrollController? scrollController;
  final TextEditingController draftController;
  final bool sending;
  final VoidCallback onSend;

  const ChatMessageList({
    super.key,
    required this.messages,
    required this.currentUserId,
    this.counterpartName,
    required this.hiddenCount,
    required this.draftController,
    required this.sending,
    required this.onSend,
    this.scrollController,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          color: AppTheme.infoSoft,
          child: Row(
            children: [
              const Icon(Icons.schedule, size: 15, color: AppTheme.info),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  hiddenCount > 0
                      ? '$hiddenCount pesan lama (>7 hari) disembunyikan otomatis.'
                      : 'Pesan chat otomatis dihapus setelah 7 hari untuk efisiensi ruang kampus.',
                  style: const TextStyle(
                    fontSize: 11.5,
                    color: AppTheme.info,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: messages.isEmpty
              ? const Center(
                  child: Padding(
                    padding: EdgeInsets.all(24),
                    child: Text(
                      'Belum ada pesan. Mulai percakapan seputar produk atau lokasi COD.',
                      style: TextStyle(color: AppTheme.muted, fontSize: 13),
                      textAlign: TextAlign.center,
                    ),
                  ),
                )
              : ListView.builder(
                  controller: scrollController,
                  padding: const EdgeInsets.all(12),
                  itemCount: messages.length,
                  itemBuilder: (_, idx) {
                    final m = messages[idx];
                    final isMe = m.senderId == currentUserId;
                    return Align(
                      alignment: isMe ? Alignment.centerRight : Alignment.centerLeft,
                      child: ConstrainedBox(
                        constraints: const BoxConstraints(maxWidth: 300),
                        child: Container(
                          margin: const EdgeInsets.only(bottom: 8),
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: isMe ? AppTheme.unidaNavy : AppTheme.surface,
                            borderRadius: BorderRadius.only(
                              topLeft: const Radius.circular(14),
                              topRight: const Radius.circular(14),
                              bottomLeft: Radius.circular(isMe ? 14 : 4),
                              bottomRight: Radius.circular(isMe ? 4 : 14),
                            ),
                            border: isMe ? null : Border.all(color: AppTheme.border),
                          ),
                          child: Column(
                            crossAxisAlignment:
                                isMe ? CrossAxisAlignment.end : CrossAxisAlignment.start,
                            children: [
                              if (!isMe && counterpartName != null && counterpartName!.isNotEmpty) ...[
                                Text(
                                  counterpartName!,
                                  style: const TextStyle(
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w700,
                                    color: AppTheme.unidaBlue,
                                  ),
                                ),
                                const SizedBox(height: 2),
                              ],
                              Text(
                                m.body,
                                style: TextStyle(
                                  fontSize: 13,
                                  color: isMe ? Colors.white : AppTheme.unidaText,
                                  height: 1.35,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                formatDateWIB(m.createdAt),
                                style: TextStyle(
                                  fontSize: 10,
                                  color: isMe
                                      ? Colors.white.withValues(alpha: 0.72)
                                      : AppTheme.muted,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    );
                  },
                ),
        ),
        SafeArea(
          top: false,
          child: Container(
            padding: const EdgeInsets.fromLTRB(12, 8, 8, 10),
            decoration: const BoxDecoration(
              color: AppTheme.surface,
              border: Border(top: BorderSide(color: AppTheme.border)),
            ),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: draftController,
                    maxLength: 2000,
                    minLines: 1,
                    maxLines: 3,
                    textInputAction: TextInputAction.send,
                    onSubmitted: (_) {
                      if (!sending) onSend();
                    },
                    decoration: const InputDecoration(
                      hintText: 'Tulis pesan...',
                      counterText: '',
                      contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    ),
                  ),
                ),
                const SizedBox(width: 6),
                IconButton(
                  style: IconButton.styleFrom(
                    backgroundColor: AppTheme.unidaBlue,
                    foregroundColor: Colors.white,
                    minimumSize: const Size(42, 42),
                  ),
                  icon: sending
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                        )
                      : const Icon(Icons.send_rounded, size: 19),
                  onPressed: sending ? null : onSend,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
