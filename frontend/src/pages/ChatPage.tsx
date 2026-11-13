import { useEffect, useState, useRef, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api-client.js';
import { formatDateWIB } from '../lib/format.js';
import { currentSession, isSellerMode } from '../lib/mock-auth.js';
import { resolveCounterpart, getMyRoleInThread, type ChatUserSnapshot } from '../lib/chat-helpers.js';
import type { Conversation, Message, Store } from '../types/index.js';
import { Button } from '../components/ui/Button.js';
import { Alert } from '../components/ui/Alert.js';
import { EmptyState } from '../components/ui/EmptyState.js';
import { Skeleton } from '../components/ui/Skeleton.js';
import { useToast } from '../components/ui/ToastContext.js';
import { ChatIcon, ArrowLeftIcon, SearchIcon, ClockIcon, XIcon, StoreIcon, SendIcon } from '../components/ui/Icons.js';

type ChatTab = 'all' | 'buyer' | 'merchant';

export function ChatPage() {
  const [params, setParams] = useSearchParams();
  const me = currentSession();
  const initialTab = (params.get('tab') as ChatTab) || (isSellerMode() ? 'merchant' : 'all');
  const [tab, setTab] = useState<ChatTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');

  const [threads, setThreads] = useState<Conversation[]>([]);
  const [stores, setStores] = useState<Record<string, Store>>({});
  const [users, setUsers] = useState<Record<string, ChatUserSnapshot>>({});
  const [lastMessages, setLastMessages] = useState<Record<string, Message>>({});
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [active, setActive] = useState<string | null>(params.get('thread'));
  const [mobileShowThread, setMobileShowThread] = useState<boolean>(Boolean(params.get('thread')));
  const [msgs, setMsgs] = useState<Message[]>([]);
  const [hidden, setHidden] = useState(0);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const msgEndRef = useRef<HTMLDivElement>(null);
  const toast = useToast();

  const loadData = async () => {
    const overview = await api.getChatOverview();
    setThreads(overview.conversations);
    setStores(overview.stores);
    setUsers(overview.users || {});
    setLastMessages(overview.lastMessages || {});
    setUnreadCounts(overview.unreadCounts || {});
    return overview.conversations;
  };

  const loadMsgs = async (id: string) => {
    try {
      const r = await api.getMessages(id);
      setMsgs(r.messages);
      setHidden(r.hidden);
      api.markConversationAsRead(id);
      setUnreadCounts((prev) => ({ ...prev, [id]: 0 }));
    } catch {
      toast.error('Gagal memuat pesan obrolan.');
    }
  };

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const t = await loadData();
        const sel = params.get('thread') ?? t[0]?.id ?? null;
        setActive(sel);
        if (sel) await loadMsgs(sel);
      } catch (e) {
        setErr(e instanceof Error ? e.message : 'Gagal memuat obrolan.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    msgEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs]);

  const pick = async (id: string) => {
    setActive(id);
    setMobileShowThread(true);
    setParams({ thread: id, tab });
    await loadMsgs(id);
  };

  const handleTabChange = (newTab: ChatTab) => {
    setTab(newTab);
    setParams((prev) => {
      const n = new URLSearchParams(prev);
      n.set('tab', newTab);
      return n;
    });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !draft.trim() || busy) return;
    setBusy(true);
    try {
      await api.sendMessage(active, draft.trim());
      setDraft('');
      await loadMsgs(active);
      const overview = await api.getChatOverview();
      setLastMessages(overview.lastMessages || {});
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengirim pesan.');
    } finally {
      setBusy(false);
    }
  };

  // Hitung jumlah thread per peran
  const { buyerCount, merchantCount } = useMemo(() => {
    let b = 0;
    let m = 0;
    for (const t of threads) {
      const r = getMyRoleInThread(t, me?.id, stores[t.store_id]);
      if (r === 'as_buyer' || r === 'both') b++;
      if (r === 'as_merchant' || r === 'both') m++;
    }
    return { buyerCount: b, merchantCount: m };
  }, [threads, stores, me]);

  // Filter daftar thread berdasarkan tab & query pencarian
  const filteredThreads = useMemo(() => {
    return threads.filter((t) => {
      const st = stores[t.store_id];
      const ctx = resolveCounterpart(t, me?.id, st, users);

      if (tab === 'buyer' && ctx.role !== 'as_buyer' && ctx.role !== 'both') return false;
      if (tab === 'merchant' && ctx.role !== 'as_merchant' && ctx.role !== 'both') return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const titleMatch = ctx.title.toLowerCase().includes(q);
        const subMatch = ctx.subtitle.toLowerCase().includes(q);
        const storeMatch = (st?.name || '').toLowerCase().includes(q);
        if (!titleMatch && !subMatch && !storeMatch) return false;
      }
      return true;
    });
  }, [threads, stores, users, me, tab, searchQuery]);

  // Active thread context
  const activeThread = active ? threads.find((t) => t.id === active) : null;
  const activeStore = activeThread ? stores[activeThread.store_id] : null;
  const activeCtx = activeThread
    ? resolveCounterpart(
        activeThread,
        me?.id,
        activeStore,
        users,
        tab === 'merchant' ? 'as_merchant' : tab === 'buyer' ? 'as_buyer' : undefined
      )
    : null;

  const searchPlaceholder =
    tab === 'merchant'
      ? 'Cari nama pembeli...'
      : tab === 'buyer'
        ? 'Cari nama toko...'
        : 'Cari nama toko atau pembeli...';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      {/* Header Halaman */}
      <div>
        <nav aria-label="Breadcrumb" style={{ fontSize: '13px', color: 'var(--muted)', display: 'flex', gap: 8, marginBottom: 'var(--space-2)' }}>
          <Link to="/">Beranda</Link>
          <span>/</span>
          <span style={{ color: 'var(--unida-text)', fontWeight: 600 }}>Pesan & Chat</span>
        </nav>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Obrolan Langsung Kampus</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          Pusat komunikasi civitas UNIDA Gontor untuk konfirmasi stok barang dan serah terima COD
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 'var(--space-4)', minHeight: 480 }}>
          <Skeleton height={480} borderRadius="var(--radius-lg)" />
          <Skeleton height={480} borderRadius="var(--radius-lg)" />
        </div>
      ) : threads.length === 0 ? (
        <EmptyState
          title="Belum Ada Percakapan"
          description="Anda belum memiliki obrolan dengan toko manapun. Kunjungi halaman produk atau toko lalu klik tombol 'Chat Toko' untuk memulai obrolan."
          actionLabel="Jelajahi Produk"
          onAction={() => window.location.assign('/search')}
        />
      ) : (
        <div
          className={`card chat-layout ${mobileShowThread ? 'has-active-mobile' : ''}`}
          style={{
            minHeight: 520,
            overflow: 'hidden',
          }}
        >
          {/* Threads Sidebar */}
          <div
            className="chat-sidebar"
            style={{
              borderRight: '1px solid var(--border)',
              background: 'var(--surface-muted)',
              display: 'flex',
              flexDirection: 'column',
              minWidth: 300,
            }}
          >
            {/* Header Sidebar & Tab Filter */}
            <div style={{ padding: 'var(--space-3) var(--space-4)', borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}>
              <div style={{ display: 'flex', gap: 6, marginBottom: 'var(--space-3)' }}>
                <button
                  type="button"
                  onClick={() => handleTabChange('all')}
                  style={{
                    flex: 1,
                    padding: '6px 8px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid',
                    borderColor: tab === 'all' ? 'var(--unida-navy)' : 'var(--border)',
                    background: tab === 'all' ? 'var(--unida-navy)' : 'transparent',
                    color: tab === 'all' ? 'var(--surface)' : 'var(--unida-text)',
                    fontSize: '12px',
                    fontWeight: tab === 'all' ? 700 : 500,
                    cursor: 'pointer',
                    transition: 'all var(--transition-fast)',
                  }}
                >
                  Semua ({threads.length})
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('buyer')}
                  style={{
                    flex: 1,
                    padding: '6px 8px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid',
                    borderColor: tab === 'buyer' ? 'var(--unida-navy)' : 'var(--border)',
                    background: tab === 'buyer' ? 'var(--unida-navy)' : 'transparent',
                    color: tab === 'buyer' ? 'var(--surface)' : 'var(--unida-text)',
                    fontSize: '12px',
                    fontWeight: tab === 'buyer' ? 700 : 500,
                    cursor: 'pointer',
                    transition: 'all var(--transition-fast)',
                  }}
                >
                  Pembeli ({buyerCount})
                </button>
                <button
                  type="button"
                  onClick={() => handleTabChange('merchant')}
                  style={{
                    flex: 1,
                    padding: '6px 8px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid',
                    borderColor: tab === 'merchant' ? 'var(--unida-navy)' : 'var(--border)',
                    background: tab === 'merchant' ? 'var(--unida-navy)' : 'transparent',
                    color: tab === 'merchant' ? 'var(--surface)' : 'var(--unida-text)',
                    fontSize: '12px',
                    fontWeight: tab === 'merchant' ? 700 : 500,
                    cursor: 'pointer',
                    transition: 'all var(--transition-fast)',
                  }}
                >
                  Toko ({merchantCount})
                </button>
              </div>

              {/* Input Pencarian */}
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <span style={{ position: 'absolute', left: 10, color: 'var(--muted)', display: 'inline-flex', pointerEvents: 'none' }}>
                  <SearchIcon size={14} />
                </span>
                <input
                  type="text"
                  placeholder={searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '7px 28px 7px 32px',
                    fontSize: '13px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border)',
                    background: 'var(--surface-muted)',
                    outline: 'none',
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    style={{
                      position: 'absolute',
                      right: 8,
                      background: 'none',
                      border: 'none',
                      color: 'var(--muted)',
                      cursor: 'pointer',
                      padding: 2,
                    }}
                    aria-label="Hapus pencarian"
                  >
                    <XIcon size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* List Percakapan */}
            <div style={{ overflowY: 'auto', flex: 1 }}>
              {filteredThreads.length === 0 ? (
                <div style={{ padding: 'var(--space-6)', textAlign: 'center', color: 'var(--muted)', fontSize: '13px' }}>
                  {searchQuery ? (
                    'Tidak ditemukan hasil obrolan.'
                  ) : tab === 'merchant' ? (
                    'Belum ada pesan masuk dari pembeli untuk tokomu.'
                  ) : tab === 'buyer' ? (
                    'Belum ada obrolan dengan gerai toko.'
                  ) : (
                    'Belum ada percakapan aktif.'
                  )}
                </div>
              ) : (
                filteredThreads.map((t) => {
                  const s = stores[t.store_id];
                  const ctx = resolveCounterpart(
                    t,
                    me?.id,
                    s,
                    users,
                    tab === 'merchant' ? 'as_merchant' : tab === 'buyer' ? 'as_buyer' : undefined
                  );
                  const isSelected = t.id === active;
                  const lastMsg = lastMessages[t.id];
                  const unread = unreadCounts[t.id] || 0;

                  return (
                    <button
                      key={t.id}
                      onClick={() => pick(t.id)}
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        border: 'none',
                        borderBottom: '1px solid var(--border)',
                        background: isSelected ? 'var(--surface)' : 'transparent',
                        borderLeft: isSelected ? '4px solid var(--unida-gold)' : '4px solid transparent',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'background var(--transition-fast)',
                      }}
                    >
                      {/* Avatar */}
                      <div
                        style={{
                          width: 40,
                          height: 40,
                          borderRadius: '50%',
                          background: ctx.role === 'as_merchant' ? 'var(--unida-blue)' : 'var(--unida-navy)',
                          color: 'var(--unida-gold)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: '14px',
                          flexShrink: 0,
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
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 }}>
                          <span
                            style={{
                              fontWeight: isSelected ? 700 : 600,
                              color: 'var(--unida-navy)',
                              fontSize: '14px',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {ctx.title}
                          </span>
                          <span style={{ fontSize: '11px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                            {lastMsg ? formatDateWIB(lastMsg.created_at) : formatDateWIB(t.created_at)}
                          </span>
                        </div>

                        <div
                          style={{
                            fontSize: '12px',
                            color: isSelected ? 'var(--unida-blue)' : 'var(--muted)',
                            marginTop: 2,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {lastMsg ? lastMsg.body : ctx.subtitle}
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                          <span style={{ fontSize: '10px', color: 'var(--muted)', fontWeight: 500 }}>
                            {ctx.subtitle}
                          </span>
                          {unread > 0 && (
                            <span
                              style={{
                                background: 'var(--danger)',
                                color: 'white',
                                borderRadius: '10px',
                                padding: '1px 6px',
                                fontSize: '10px',
                                fontWeight: 700,
                              }}
                            >
                              {unread > 99 ? '99+' : unread}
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

          {/* Active Chat Conversation Panel */}
          <div className="chat-window" style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--surface)' }}>
            {/* Thread Header */}
            <div
              style={{
                padding: 'var(--space-3) var(--space-4)',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'var(--surface)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <button
                  type="button"
                  onClick={() => setMobileShowThread(false)}
                  className="btn btn-sm btn-ghost chat-mobile-back-btn"
                  style={{ padding: '6px 8px', color: 'var(--unida-navy)' }}
                  aria-label="Kembali ke daftar kontak"
                  title="Kembali ke daftar kontak"
                >
                  <ArrowLeftIcon size={18} />
                </button>
                <span style={{ color: activeCtx?.role === 'as_merchant' ? 'var(--unida-blue)' : 'var(--unida-navy)', display: 'inline-flex' }}>
                  <ChatIcon size={20} />
                </span>
                <div>
                  <strong style={{ fontSize: '15px', color: 'var(--unida-navy)' }}>
                    {activeCtx ? activeCtx.title : 'Percakapan'}
                  </strong>
                  {activeCtx && (
                    <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                      {activeCtx.role === 'as_merchant'
                        ? `Pesanan & obrolan untuk toko: ${activeCtx.storeName}`
                        : `Pickup COD: ${activeCtx.pickupLocation}`}
                    </div>
                  )}
                </div>
              </div>

              {activeCtx?.role === 'as_merchant' ? (
                <Link to="/merchant/orders">
                  <Button variant="ghost" size="sm">
                    Pesanan Toko
                  </Button>
                </Link>
              ) : activeStore ? (
                <Link to={`/stores/${activeStore.id}`}>
                  <Button variant="ghost" size="sm">
                    Kunjungi Toko
                  </Button>
                </Link>
              ) : null}
            </div>

            {/* 7-Day Purge Policy Alert */}
            <div
              style={{
                background: 'var(--gold-soft)',
                borderBottom: '1px solid rgba(212, 175, 55, 0.3)',
                padding: '8px 16px',
                fontSize: '12px',
                color: 'var(--unida-navy)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <ClockIcon size={16} />
              <span>
                <strong>Kebijakan Privasi:</strong> Pesan obrolan berumur &gt;7 hari otomatis dibersihkan secara berkala.
                {hidden > 0 && ` (${hidden} pesan terdahulu telah diarsipkan).`}
              </span>
            </div>

            {/* Messages Body */}
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: 'var(--space-4)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
                maxHeight: 380,
                background: 'var(--surface-muted)',
              }}
            >
              {msgs.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 'var(--space-8)', color: 'var(--muted)', fontSize: '14px' }}>
                  Belum ada pesan. Mulai obrolan dengan mengirim pesan pertama!
                </div>
              ) : (
                msgs.map((m) => {
                  const isMe = me ? m.sender_id === me.id : false;
                  return (
                    <div
                      key={m.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: isMe ? 'flex-end' : 'flex-start',
                      }}
                    >
                      <div
                        style={{
                          maxWidth: '75%',
                          padding: '10px 14px',
                          borderRadius: isMe ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
                          background: isMe ? 'var(--unida-navy)' : 'var(--surface)',
                          color: isMe ? 'var(--surface)' : 'var(--unida-text)',
                          border: isMe ? 'none' : '1px solid var(--border)',
                          boxShadow: 'var(--shadow-sm)',
                          fontSize: '14px',
                          lineHeight: 1.45,
                        }}
                      >
                        {m.body}
                      </div>
                      <span style={{ fontSize: '11px', color: 'var(--muted)', marginTop: 4, padding: '0 4px' }}>
                        {formatDateWIB(m.created_at)} WIB
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={msgEndRef} />
            </div>

            {/* Message Input Footer */}
            <form
              onSubmit={handleSend}
              style={{
                padding: 'var(--space-3) var(--space-4)',
                borderTop: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                background: 'var(--surface)',
              }}
            >
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={
                  activeCtx?.role === 'as_merchant'
                    ? 'Ketik pesan balasan untuk pembeli...'
                    : 'Ketik pesan untuk penjual (maks. 2000 karakter)...'
                }
                maxLength={2000}
                className="form-input"
                style={{ flex: 1, minHeight: 40 }}
              />
              <span style={{ fontSize: '11px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>
                {draft.length}/2000
              </span>
              <Button type="submit" variant="primary" size="md" disabled={busy || !draft.trim()} loading={busy}>
                <SendIcon size={16} />
                <span>Kirim</span>
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
