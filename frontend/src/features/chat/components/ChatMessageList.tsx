import { useEffect, useRef } from 'react';
import { ClockIcon } from '../../../components/ui/Icons.js';
import type { Message } from '../../../types/index.js';
import { formatDateWIB } from '../../../utils/format.js';

interface ChatMessageListProps {
  messages: Message[];
  hiddenCount: number;
  currentUserId?: string;
  counterpartName?: string;
  loading?: boolean;
  compact?: boolean;
}

export function ChatMessageList({
  messages,
  hiddenCount,
  currentUserId,
  counterpartName,
  loading = false,
  compact = false,
}: ChatMessageListProps) {
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (messages.length > 0 && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages.length]);

  return (
    <>
      <div className="floating-chat-purge-notice" style={compact ? undefined : { padding: '8px 16px' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ClockIcon size={compact ? 13 : 16} />
          <span>
            {compact
              ? 'Pesan obrolan >7 hari otomatis dibersihkan.'
              : 'Kebijakan Privasi: Pesan obrolan berumur >7 hari otomatis dibersihkan secara berkala.'}
          </span>
        </span>
        {hiddenCount > 0 && (
          <span> ({hiddenCount} {compact ? 'pesan diarsipkan' : 'pesan terdahulu telah diarsipkan'})</span>
        )}
      </div>

      <div
        ref={bodyRef}
        className="floating-chat-pane-body"
        style={compact ? undefined : { maxHeight: 380, padding: 'var(--space-4)' }}
      >
        {loading ? (
          <div className="floating-chat-loading">Memuat obrolan...</div>
        ) : messages.length === 0 ? (
          <div className="floating-chat-pane-empty">
            Belum ada pesan. Mulai obrolan dengan mengirim pesan pertama!
          </div>
        ) : (
          messages.map((m) => {
            const isMe = Boolean(currentUserId && m.sender_id === currentUserId);
            return (
              <div
                key={m.id}
                className={`floating-chat-bubble-wrap ${isMe ? 'is-me' : 'is-store'}`}
              >
                <div className="floating-chat-bubble">
                  {!isMe && counterpartName && (
                    <div
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        color: 'var(--unida-blue)',
                        marginBottom: 2,
                      }}
                    >
                      {counterpartName}
                    </div>
                  )}
                  <div>{m.body}</div>
                </div>
                <span className="floating-chat-bubble-time">
                  {formatDateWIB(m.created_at)}
                  {!compact ? ' WIB' : ''}
                </span>
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
