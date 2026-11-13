import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useChat } from './ChatContext.js';
import { api } from '../../lib/api-client.js';
import { currentSession, isSellerMode } from '../../lib/mock-auth.js';
import { formatDateWIB } from '../../lib/format.js';
import { resolveCounterpart, getMyRoleInThread } from '../../lib/chat-helpers.js';
import type { Message, Store } from '../../types/index.js';
import {
  ChatIcon,
  SearchIcon,
  XIcon,
  ChevronDownIcon,
  ExternalLinkIcon,
  ArrowLeftIcon,
  SendIcon,
  ClockIcon,
} from '../ui/Icons.js';

type ChatTab = 'all' | 'buyer' | 'merchant';

export function FloatingChatWidget() {
  const {
    isOpen,
    isMinimized,
    activeThreadId,
    mobileShowThread,
    threads,
    stores,
    users,
    lastMessages,
    unreadCounts,
    totalUnread,
    openChat,
    closeChat,
    minimizeChat,
    selectThread,
    setMobileShowThread,
    refreshChat,
  } = useChat();

  const location = useLocation();
  const navigate = useNavigate();
  const s = currentSession();

  const [tab, setTab] = useState<ChatTab>(() => (isSellerMode() ? 'merchant' : 'all'));
  const [searchQuery, setSearchQuery] = useState('');
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [hidden, setHidden] = useState(0);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const msgEndRef = useRef<HTMLDivElement>(null);

  // Sembunyikan floating widget bila belum login, di admin panel, atau di halaman auth / obrolan penuh
  const isHiddenPage =
    !s ||
    location.pathname.startsWith('/admin') ||
    location.pathname.startsWith('/chat') ||
    location.pathname.startsWith('/login') ||
    location.pathname.startsWith('/register') ||
    location.pathname.startsWith('/reset-password');

  // Load pesan ketika activeThreadId berubah
  useEffect(() => {
    if (!isOpen || !activeThreadId) {
      setMsgs([]);
      return;
    }
    let isCurrent = true;
    setLoadingMsgs(true);
    api
      .getMessages(activeThreadId)
      .then((r) => {
        if (isCurrent) {
          setMsgs(r.messages);
          setHidden(r.hidden);
        }
      })
      .catch(() => {
        if (isCurrent) setMsgs([]);
      })
      .finally(() => {
        if (isCurrent) setLoadingMsgs(false);
      });

    return () => {
      isCurrent = false;
    };
  }, [isOpen, activeThreadId]);

  // Auto scroll ke bawah pesan terbaru
  useEffect(() => {
    if (isOpen && msgs.length > 0) {
      msgEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, msgs]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThreadId || !draft.trim() || sending) return;
    setSending(true);
    try {
      await api.sendMessage(activeThreadId, draft.trim());
      setDraft('');
      const r = await api.getMessages(activeThreadId);
      setMsgs(r.messages);
      setHidden(r.hidden);
      await refreshChat();
    } catch {
      // Error feedback
    } finally {
      setSending(false);
    }
  };

  const handleOpenFullPage = () => {
    closeChat();
    navigate(activeThreadId ? `/chat?thread=${activeThreadId}&tab=${tab}` : `/chat?tab=${tab}`);
  };

  // Hitung jumlah per tab
  const { buyerCount, merchantCount } = useMemo(() => {
    let b = 0;
    let m = 0;
    for (const t of threads) {
      const r = getMyRoleInThread(t, s?.id, stores[t.store_id]);
      if (r === 'as_buyer' || r === 'both') b++;
      if (r === 'as_merchant' || r === 'both') m++;
    }
    return { buyerCount: b, merchantCount: m };
  }, [threads, stores, s]);

  // Filter threads berdasarkan tab dan search query
  const filteredThreads = useMemo(() => {
    return threads.filter((t) => {
      const store = stores[t.store_id];
      const ctx = resolveCounterpart(
        t,
        s?.id,
        store,
        users,
        tab === 'merchant' ? 'as_merchant' : tab === 'buyer' ? 'as_buyer' : undefined
      );

      if (tab === 'buyer' && ctx.role !== 'as_buyer' && ctx.role !== 'both') return false;
      if (tab === 'merchant' && ctx.role !== 'as_merchant' && ctx.role !== 'both') return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const titleMatch = ctx.title.toLowerCase().includes(q);
        const subMatch = ctx.subtitle.toLowerCase().includes(q);
        const storeMatch = (store?.name || '').toLowerCase().includes(q);
        if (!titleMatch && !subMatch && !storeMatch) return false;
      }
      return true;
    });
  }, [threads, stores, users, s, tab, searchQuery]);

  const activeThread = activeThreadId ? threads.find((t) => t.id === activeThreadId) : undefined;
  const activeStore: Store | undefined = activeThread ? stores[activeThread.store_id] : undefined;
  const activeCtx = activeThread
    ? resolveCounterpart(
        activeThread,
        s?.id,
        activeStore,
        users,
        tab === 'merchant' ? 'as_merchant' : tab === 'buyer' ? 'as_buyer' : undefined
      )
    : undefined;

  if (isHiddenPage) {
    return null;
  }

  const isWidgetVisible = isOpen && !isMinimized;
  const searchPlaceholder =
    tab === 'merchant'
      ? 'Cari nama pembeli...'
      : tab === 'buyer'
        ? 'Cari nama toko...'
        : 'Cari toko atau pembeli...';

  return (
    <>
      {/* 1. Floating Chat Trigger Button (Pojok Kanan Bawah) */}
      <button
        type="button"
        onClick={() => (isOpen && !isMinimized ? minimizeChat() : openChat())}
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

      {/* 2. Floating Chat Dock / Window */}
      <div
        className={`floating-chat-dock ${isWidgetVisible ? 'is-open' : 'is-closed'}`}
        role="dialog"
        aria-label="Jendela Obrolan Kampus"
        aria-modal="false"
      >
        {/* Header Bar */}
        <div className="floating-chat-header">
          <div className="floating-chat-header-title">
            <ChatIcon size={18} />
            <span>Chat SOUQNA</span>
            {totalUnread > 0 && (
              <span className="floating-chat-counter-pill">
                ({totalUnread})
              </span>
            )}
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

        {/* Two-Column Body */}
        <div className={`floating-chat-body ${mobileShowThread ? 'mobile-thread-active' : ''}`}>
          {/* Kolom Kiri: Daftar Percakapan & Pencarian */}
          <div className="floating-chat-threads">
            {/* Tab Filter Sederhana */}
            <div style={{ display: 'flex', gap: 4, padding: '8px 10px', background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}>
              <button
                type="button"
                onClick={() => setTab('all')}
                style={{
                  flex: 1,
                  padding: '4px 6px',
                  borderRadius: '14px',
                  border: 'none',
                  background: tab === 'all' ? 'var(--unida-navy)' : 'transparent',
                  color: tab === 'all' ? '#fff' : 'var(--muted)',
                  fontSize: '11px',
                  fontWeight: tab === 'all' ? 700 : 500,
                  cursor: 'pointer',
                  transition: 'background var(--transition-fast)',
                }}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setTab('buyer')}
                style={{
                  flex: 1,
                  padding: '4px 6px',
                  borderRadius: '14px',
                  border: 'none',
                  background: tab === 'buyer' ? 'var(--unida-navy)' : 'transparent',
                  color: tab === 'buyer' ? '#fff' : 'var(--muted)',
                  fontSize: '11px',
                  fontWeight: tab === 'buyer' ? 700 : 500,
                  cursor: 'pointer',
                  transition: 'background var(--transition-fast)',
                }}
              >
                Pembeli ({buyerCount})
              </button>
              <button
                type="button"
                onClick={() => setTab('merchant')}
                style={{
                  flex: 1,
                  padding: '4px 6px',
                  borderRadius: '14px',
                  border: 'none',
                  background: tab === 'merchant' ? 'var(--unida-navy)' : 'transparent',
                  color: tab === 'merchant' ? '#fff' : 'var(--muted)',
                  fontSize: '11px',
                  fontWeight: tab === 'merchant' ? 700 : 500,
                  cursor: 'pointer',
                  transition: 'background var(--transition-fast)',
                }}
              >
                Toko ({merchantCount})
              </button>
            </div>

            {/* Search Input */}
            <div className="floating-chat-search">
              <SearchIcon size={15} className="floating-chat-search-icon" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="floating-chat-search-input"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="floating-chat-search-clear"
                  aria-label="Hapus pencarian"
                >
                  <XIcon size={12} />
                </button>
              )}
            </div>

            {/* List Percakapan */}
            <div className="floating-chat-thread-list">
              {filteredThreads.length === 0 ? (
                <div className="floating-chat-empty-threads">
                  {searchQuery
                    ? 'Percakapan tidak ditemukan'
                    : tab === 'merchant'
                      ? 'Belum ada pesan dari pembeli'
                      : tab === 'buyer'
                        ? 'Belum ada obrolan dengan toko'
                        : 'Belum ada percakapan'}
                </div>
              ) : (
                filteredThreads.map((t) => {
                  const store = stores[t.store_id];
                  const ctx = resolveCounterpart(
                    t,
                    s?.id,
                    store,
                    users,
                    tab === 'merchant' ? 'as_merchant' : tab === 'buyer' ? 'as_buyer' : undefined
                  );
                  const isSelected = t.id === activeThreadId;
                  const lastMsg = lastMessages[t.id];
                  const unread = unreadCounts[t.id] || 0;

                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => selectThread(t.id)}
                      className={`floating-chat-thread-item ${isSelected ? 'is-selected' : ''}`}
                    >
                      {/* Avatar */}
                      <div
                        className="floating-chat-avatar"
                        style={{
                          background: ctx.role === 'as_merchant' ? 'var(--unida-blue)' : 'var(--unida-navy)',
                          color: 'var(--unida-gold)',
                          overflow: 'hidden',
                          position: 'relative',
                        }}
                      >
                        {ctx.avatarUrl ? (
                          <img
                            src={ctx.avatarUrl}
                            alt={ctx.title}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                        ) : null}
                        <span>{ctx.avatarText}</span>
                      </div>

                      {/* Detail Info */}
                      <div className="floating-chat-thread-meta">
                        <div className="floating-chat-thread-row">
                          <span className="floating-chat-store-name">
                            {ctx.title}
                          </span>
                          <span className="floating-chat-time">
                            {lastMsg ? formatDateWIB(lastMsg.created_at) : formatDateWIB(t.created_at)}
                          </span>
                        </div>
                        <div className="floating-chat-thread-row">
                          <span className="floating-chat-last-snippet">
                            {lastMsg ? lastMsg.body : ctx.subtitle}
                          </span>
                          {unread > 0 && (
                            <span className="floating-chat-unread-badge">
                              {unread}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Kolom Kanan: Obrolan Aktif atau Empty State Greeting */}
          <div className="floating-chat-messages-pane">
            {!activeThreadId ? (
              /* Empty Greeting State */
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
              /* Ruang Obrolan dengan Lawan Bicara */
              <>
                {/* Header Obrolan Aktif */}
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
                      <strong className="floating-chat-active-name">
                        {activeCtx?.title || 'Obrolan'}
                      </strong>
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
                    <Link
                      to="/merchant/orders"
                      className="floating-chat-visit-store"
                      onClick={closeChat}
                    >
                      Pesanan Toko
                    </Link>
                  ) : activeStore ? (
                    <Link
                      to={`/stores/${activeStore.id}`}
                      className="floating-chat-visit-store"
                      onClick={closeChat}
                    >
                      Kunjungi Toko
                    </Link>
                  ) : null}
                </div>

                {/* 7-Hari Purge Info Banner */}
                <div className="floating-chat-purge-notice">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <ClockIcon size={13} />
                    <span>Pesan obrolan &gt;7 hari otomatis dibersihkan.</span>
                  </span>
                  {hidden > 0 && <span> ({hidden} pesan diarsipkan)</span>}
                </div>

                {/* Daftar Pesan Scroll */}
                <div className="floating-chat-pane-body">
                  {loadingMsgs ? (
                    <div className="floating-chat-loading">Memuat obrolan...</div>
                  ) : msgs.length === 0 ? (
                    <div className="floating-chat-pane-empty">
                      Belum ada pesan. Ketik pesan pertama Anda di bawah!
                    </div>
                  ) : (
                    msgs.map((m) => {
                      const isMe = s ? m.sender_id === s.id : false;
                      return (
                        <div
                          key={m.id}
                          className={`floating-chat-bubble-wrap ${
                            isMe ? 'is-me' : 'is-store'
                          }`}
                        >
                          <div className="floating-chat-bubble">{m.body}</div>
                          <span className="floating-chat-bubble-time">
                            {formatDateWIB(m.created_at)}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={msgEndRef} />
                </div>

                {/* Footer Input Pesan */}
                <form onSubmit={handleSend} className="floating-chat-input-form">
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      activeCtx?.role === 'as_merchant'
                        ? 'Ketik pesan untuk pembeli...'
                        : 'Ketik pesan untuk penjual...'
                    }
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
      </div>
    </>
  );
}
