import { useMemo } from 'react';
import { Avatar } from '../../../components/ui/Avatar.js';
import { SearchIcon, XIcon } from '../../../components/ui/Icons.js';
import type { Conversation, Message, Store } from '../../../types/index.js';
import { formatDateWIB } from '../../../utils/format.js';
import {
  getMyRoleInThread,
  resolveCounterpart,
  type ChatTab,
  type ChatUserSnapshot,
  type ChatViewer,
} from '../utils/chat-helpers.js';

interface ChatThreadListProps {
  variant: 'page' | 'widget';
  user?: ChatViewer | null;
  userId?: string;
  threads: Conversation[];
  stores: Record<string, Store>;
  users: Record<string, ChatUserSnapshot>;
  lastMessages: Record<string, Message>;
  unreadCounts: Record<string, number>;
  activeThreadId: string | null;
  tab: ChatTab;
  searchQuery: string;
  onTabChange: (tab: ChatTab) => void;
  onSearchChange: (q: string) => void;
  onSelectThread: (threadId: string) => void;
}

export function ChatThreadList({
  variant,
  user,
  userId,
  threads,
  stores,
  users,
  lastMessages,
  unreadCounts,
  activeThreadId,
  tab,
  searchQuery,
  onTabChange,
  onSearchChange,
  onSelectThread,
}: ChatThreadListProps) {
  const viewer = useMemo(
    () => user ?? (userId ? { id: userId } : undefined),
    [user, userId]
  );

  const { buyerCount, merchantCount } = useMemo(() => {
    let b = 0;
    let m = 0;
    for (const t of threads) {
      const r = getMyRoleInThread(t, viewer, stores[t.store_id]);
      if (r === 'as_buyer' || r === 'both') b++;
      if (r === 'as_merchant' || r === 'both') m++;
    }
    return { buyerCount: b, merchantCount: m };
  }, [threads, stores, viewer]);

  const preferredRole = tab === 'merchant' ? 'as_merchant' : tab === 'buyer' ? 'as_buyer' : undefined;

  const filteredThreads = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return threads.filter((t) => {
      const store = stores[t.store_id];
      const ctx = resolveCounterpart(t, viewer, store, users, preferredRole);

      if (tab === 'buyer' && ctx.role !== 'as_buyer' && ctx.role !== 'both') return false;
      if (tab === 'merchant' && ctx.role !== 'as_merchant' && ctx.role !== 'both') return false;

      if (q) {
        const titleMatch = ctx.title.toLowerCase().includes(q);
        const subMatch = ctx.subtitle.toLowerCase().includes(q);
        const storeMatch = (store?.name || '').toLowerCase().includes(q);
        if (!titleMatch && !subMatch && !storeMatch) return false;
      }
      return true;
    });
  }, [threads, stores, users, viewer, preferredRole, tab, searchQuery]);

  const searchPlaceholder =
    tab === 'merchant'
      ? 'Cari nama pembeli...'
      : tab === 'buyer'
        ? 'Cari nama toko...'
        : variant === 'widget'
          ? 'Cari toko atau pembeli...'
          : 'Cari nama toko atau pembeli...';

  const isWidget = variant === 'widget';
  const tabClass = (active: boolean) =>
    `${isWidget ? 'chat-widget-tab-btn' : 'chat-page-tab-btn'}${active ? ' is-active' : ''}`;

  return (
    <div className={isWidget ? 'floating-chat-threads' : 'chat-sidebar chat-page-sidebar'}>
      {isWidget ? (
        <div
          style={{
            display: 'flex',
            gap: 4,
            padding: '8px 10px',
            background: 'var(--surface)',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <button type="button" onClick={() => onTabChange('all')} className={tabClass(tab === 'all')}>
            Semua
          </button>
          <button type="button" onClick={() => onTabChange('buyer')} className={tabClass(tab === 'buyer')}>
            Pembeli ({buyerCount})
          </button>
          <button type="button" onClick={() => onTabChange('merchant')} className={tabClass(tab === 'merchant')}>
            Toko ({merchantCount})
          </button>
        </div>
      ) : (
        <div style={{ padding: 'var(--space-3) var(--space-4)', borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 'var(--space-3)' }}>
            <button type="button" onClick={() => onTabChange('all')} className={tabClass(tab === 'all')}>
              Semua ({threads.length})
            </button>
            <button type="button" onClick={() => onTabChange('buyer')} className={tabClass(tab === 'buyer')}>
              Pembeli ({buyerCount})
            </button>
            <button type="button" onClick={() => onTabChange('merchant')} className={tabClass(tab === 'merchant')}>
              Toko ({merchantCount})
            </button>
          </div>

          <div className="floating-chat-search" style={{ borderBottom: 'none', padding: 0 }}>
            <SearchIcon size={14} className="floating-chat-search-icon" style={{ left: 10 }} />
            <input
              type="text"
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="floating-chat-search-input"
              style={{ borderRadius: 'var(--radius-md)' }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="floating-chat-search-clear"
                style={{ right: 8 }}
                aria-label="Hapus pencarian"
              >
                <XIcon size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {isWidget && (
        <div className="floating-chat-search">
          <SearchIcon size={15} className="floating-chat-search-icon" />
          <input
            type="text"
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="floating-chat-search-input"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="floating-chat-search-clear"
              aria-label="Hapus pencarian"
            >
              <XIcon size={12} />
            </button>
          )}
        </div>
      )}

      <div className={isWidget ? 'floating-chat-thread-list' : undefined} style={isWidget ? undefined : { overflowY: 'auto', flex: 1 }}>
        {filteredThreads.length === 0 ? (
          <div className={isWidget ? 'floating-chat-empty-threads' : undefined} style={isWidget ? undefined : { padding: 'var(--space-6)', textAlign: 'center', color: 'var(--muted)', fontSize: '13px' }}>
            {searchQuery
              ? 'Tidak ditemukan hasil obrolan.'
              : tab === 'merchant'
                ? 'Belum ada pesan masuk dari pembeli untuk tokomu.'
                : tab === 'buyer'
                  ? 'Belum ada obrolan dengan gerai toko.'
                  : 'Belum ada percakapan aktif.'}
          </div>
        ) : (
          filteredThreads.map((t) => {
            const store = stores[t.store_id];
            const ctx = resolveCounterpart(t, viewer, store, users, preferredRole);
            const isSelected = t.id === activeThreadId;
            const lastMsg = lastMessages[t.id];
            const unread = unreadCounts[t.id] || 0;

            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectThread(t.id)}
                className={`${isWidget ? 'floating-chat-thread-item' : 'chat-page-thread-item'}${isSelected ? ' is-selected' : ''}`}
              >
                <Avatar
                  key={ctx.avatarUrl || ctx.title}
                  src={ctx.avatarUrl}
                  name={ctx.avatarText}
                  size={isWidget ? 36 : 40}
                  className={ctx.role === 'as_merchant' ? undefined : undefined}
                />

                <div className="floating-chat-thread-meta">
                  <div className="floating-chat-thread-row">
                    <span className="floating-chat-store-name">{ctx.title}</span>
                    <span className="floating-chat-time">
                      {lastMsg ? formatDateWIB(lastMsg.created_at) : formatDateWIB(t.created_at)}
                    </span>
                  </div>

                  <div className="floating-chat-thread-row">
                    <span className="floating-chat-last-snippet">
                      {lastMsg ? lastMsg.body : ctx.subtitle}
                    </span>
                    {unread > 0 && (
                      <span className={isWidget ? 'floating-chat-unread-badge' : 'chat-page-unread-pill'}>
                        {unread > 99 ? '99+' : unread}
                      </span>
                    )}
                  </div>

                  <div style={{ fontSize: '10px', color: 'var(--muted)', fontWeight: 500, marginTop: 2 }}>
                    {ctx.subtitle}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
