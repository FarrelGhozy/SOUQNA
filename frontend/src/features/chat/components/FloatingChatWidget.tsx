import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeftIcon,
  ChatIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
  SendIcon,
  XIcon,
} from '../../../components/ui/Icons.js';
import { chatService } from '../../../services/chat.service.js';
import { useAuthStore } from '../../../stores/useAuthStore.js';
import { useChatStore } from '../../../stores/useChatStore.js';
import type { Message, Store } from '../../../types/index.js';
import { resolveCounterpart, type ChatTab } from '../utils/chat-helpers.js';
import { ChatMessageList } from './ChatMessageList.js';
import { ChatThreadList } from './ChatThreadList.js';

export function FloatingChatWidget() {
  const user = useAuthStore((s) => s.user);
  const sellerMode = useAuthStore((s) => s.sellerMode);

  const isOpen = useChatStore((s) => s.isOpen);
  const isMinimized = useChatStore((s) => s.isMinimized);
  const activeThreadId = useChatStore((s) => s.activeThreadId);
  const mobileShowThread = useChatStore((s) => s.mobileShowThread);
  const threads = useChatStore((s) => s.threads);
  const stores = useChatStore((s) => s.stores);
  const users = useChatStore((s) => s.users);
  const lastMessages = useChatStore((s) => s.lastMessages);
  const unreadCounts = useChatStore((s) => s.unreadCounts);
  const totalUnread = useChatStore((s) => s.totalUnread);
  const openChat = useChatStore((s) => s.openChat);
  const closeChat = useChatStore((s) => s.closeChat);
  const minimizeChat = useChatStore((s) => s.minimizeChat);
  const selectThread = useChatStore((s) => s.selectThread);
  const setMobileShowThread = useChatStore((s) => s.setMobileShowThread);
  const refreshChat = useChatStore((s) => s.refreshChat);

  const location = useLocation();
  const navigate = useNavigate();

  const [tab, setTab] = useState<ChatTab>(() => (sellerMode ? 'merchant' : 'all'));
  const [searchQuery, setSearchQuery] = useState('');
  const [threadMsgs, setThreadMsgs] = useState<{
    threadId: string;
    messages: Message[];
    hidden: number;
  }>({ threadId: '', messages: [], hidden: 0 });
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const isHiddenPage =
    !user ||
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/chat') ||
    location.pathname.startsWith('/login') ||
    location.pathname.startsWith('/register') ||
    location.pathname.startsWith('/reset-password');

  useEffect(() => {
    if (!isOpen || !activeThreadId) return;
    let active = true;

    void chatService
      .getMessages(activeThreadId)
      .then((res) => {
        if (active) {
          setThreadMsgs({ threadId: activeThreadId, messages: res.messages, hidden: res.hidden });
        }
      })
      .catch(() => {
        if (active) {
          setThreadMsgs({ threadId: activeThreadId, messages: [], hidden: 0 });
        }
      });

    return () => {
      active = false;
    };
  }, [isOpen, activeThreadId]);

  if (isHiddenPage) {
    return null;
  }

  const isWidgetVisible = isOpen && !isMinimized;
  const activeThread = activeThreadId ? threads.find((t) => t.id === activeThreadId) : undefined;
  const activeStore: Store | undefined = activeThread ? stores[activeThread.store_id] : undefined;
  const activeCtx = activeThread
    ? resolveCounterpart(
        activeThread,
        user,
        activeStore,
        users,
        tab === 'merchant' ? 'as_merchant' : tab === 'buyer' ? 'as_buyer' : undefined
      )
    : undefined;

  const isLoadedForActive = Boolean(activeThreadId && threadMsgs.threadId === activeThreadId);
  const visibleMessages = isLoadedForActive ? threadMsgs.messages : [];
  const hiddenCount = isLoadedForActive ? threadMsgs.hidden : 0;
  const loadingMsgs = Boolean(isWidgetVisible && activeThreadId && !isLoadedForActive);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThreadId || !draft.trim() || sending) return;
    setSending(true);
    try {
      await chatService.sendMessage(activeThreadId, draft.trim());
      setDraft('');
      const res = await chatService.getMessages(activeThreadId);
      setThreadMsgs({ threadId: activeThreadId, messages: res.messages, hidden: res.hidden });
      await refreshChat();
    } catch {
      // Error diabaikan agar draft tidak hilang
    } finally {
      setSending(false);
    }
  };

  const handleOpenFullPage = () => {
    closeChat();
    navigate(activeThreadId ? `/chat?thread=${activeThreadId}&tab=${tab}` : `/chat?tab=${tab}`);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => (isWidgetVisible ? minimizeChat() : void openChat())}
        className={`floating-chat-btn ${isWidgetVisible ? 'is-widget-active' : ''}`}
        aria-label={`Buka Obrolan Chat ${totalUnread > 0 ? `(${totalUnread} belum dibaca)` : ''}`}
        title="Buka Obrolan Chat SOUQNA"
      >
        <span className="floating-chat-icon-wrap">
          <ChatIcon size={19} />
          {totalUnread > 0 && (
            <span className="floating-chat-badge" aria-label={`${totalUnread} pesan belum dibaca`}>
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
          )}
        </span>
        <span className="floating-chat-label">Chat</span>
      </button>

      <section
        className={`floating-chat-dock ${isWidgetVisible ? 'is-open' : 'is-closed'}`}
        aria-label="Jendela Obrolan Kampus"
        aria-hidden={!isWidgetVisible}
      >
        <div className="floating-chat-header">
          <div className="floating-chat-header-title">
            <ChatIcon size={18} />
            <span>Chat SOUQNA</span>
            {totalUnread > 0 && <span className="floating-chat-counter-pill">({totalUnread})</span>}
          </div>
          <div className="floating-chat-header-actions">
            <button
              type="button"
              onClick={handleOpenFullPage}
              className="floating-chat-header-btn"
              title="Buka di halaman penuh (/chat)"
              aria-label="Buka di halaman penuh"
            >
              <ExternalLinkIcon size={16} />
            </button>
            <button
              type="button"
              onClick={minimizeChat}
              className="floating-chat-header-btn"
              title="Minimalkan chat"
              aria-label="Minimalkan chat"
            >
              <ChevronDownIcon size={18} />
            </button>
            <button
              type="button"
              onClick={closeChat}
              className="floating-chat-header-btn"
              title="Tutup chat"
              aria-label="Tutup chat"
            >
              <XIcon size={18} />
            </button>
          </div>
        </div>

        <div className={`floating-chat-body ${mobileShowThread ? 'mobile-thread-active' : ''}`}>
          <ChatThreadList
            variant="widget"
            user={user}
            threads={threads}
            stores={stores}
            users={users}
            lastMessages={lastMessages}
            unreadCounts={unreadCounts}
            activeThreadId={activeThreadId}
            tab={tab}
            searchQuery={searchQuery}
            onTabChange={setTab}
            onSearchChange={setSearchQuery}
            onSelectThread={(id) => void selectThread(id)}
          />

          <div className="floating-chat-messages-pane">
            {!activeThreadId ? (
              <div className="floating-chat-welcome">
                <div className="floating-chat-welcome-illustration">
                  <svg width="84" height="84" viewBox="0 0 84 84" fill="none" aria-hidden="true">
                    <rect x="8" y="16" width="68" height="46" rx="8" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="2.5" />
                    <line x1="8" y1="52" x2="76" y2="52" stroke="var(--border)" strokeWidth="1.5" />
                    <rect x="2" y="62" width="80" height="6" rx="3" fill="var(--unida-blue)" />
                    <rect x="22" y="26" width="28" height="4" rx="2" fill="var(--border-strong)" />
                    <rect x="22" y="34" width="40" height="4" rx="2" fill="var(--border)" />
                    <rect x="22" y="42" width="20" height="4" rx="2" fill="var(--border)" />
                    <circle cx="56" cy="44" r="16" fill="var(--unida-navy)" />
                    <path d="M50 42h12M50 46h8" stroke="var(--surface)" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </div>
                <h3 className="floating-chat-welcome-title">Selamat Datang di Chat SOUQNA</h3>
                <p className="floating-chat-welcome-desc">
                  Mulai mengobrol dengan penjual atau pembeli kampus kami untuk bertanya stok barang, jadwal serah terima COD, atau varian produk!
                </p>
              </div>
            ) : (
              <>
                <div className="floating-chat-pane-header">
                  <div className="floating-chat-pane-store-info">
                    <button
                      type="button"
                      onClick={() => setMobileShowThread(false)}
                      className="floating-chat-mobile-back"
                      aria-label="Kembali ke daftar percakapan"
                    >
                      <ArrowLeftIcon size={16} />
                    </button>
                    <div>
                      <strong className="floating-chat-active-name">{activeCtx?.title || 'Obrolan'}</strong>
                      <div className="floating-chat-active-pickup">
                        {activeCtx?.role === 'as_merchant'
                          ? `Untuk toko: ${activeStore?.name || activeThread?.store_id}`
                          : activeStore?.pickup_location
                            ? `COD: ${activeStore.pickup_location}`
                            : 'Kampus UNIDA'}
                      </div>
                    </div>
                  </div>

                  {activeCtx?.role === 'as_merchant' ? (
                    <Link to="/merchant/orders" className="floating-chat-visit-store" onClick={closeChat}>
                      Pesanan Toko
                    </Link>
                  ) : activeStore ? (
                    <Link to={`/stores/${activeStore.id}`} className="floating-chat-visit-store" onClick={closeChat}>
                      Kunjungi Toko
                    </Link>
                  ) : null}
                </div>

                <ChatMessageList
                  messages={visibleMessages}
                  hiddenCount={hiddenCount}
                  currentUserId={user.id}
                  counterpartName={activeCtx?.title}
                  loading={loadingMsgs}
                  compact
                />

                <form onSubmit={(e) => void handleSend(e)} className="floating-chat-input-form">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      activeCtx?.role === 'as_merchant'
                        ? 'Ketik pesan untuk pembeli...'
                        : 'Ketik pesan untuk penjual...'
                    }
                    aria-label="Ketik pesan obrolan"
                    maxLength={2000}
                    className="floating-chat-text-input"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="floating-chat-send-btn"
                    aria-label="Kirim pesan"
                  >
                    <SendIcon size={16} />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
