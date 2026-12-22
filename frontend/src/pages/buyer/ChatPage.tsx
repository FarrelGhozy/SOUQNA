import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { EmptyState } from '../../components/ui/EmptyState.js';
import { ArrowLeftIcon, ChatIcon, SendIcon } from '../../components/ui/Icons.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import { ChatMessageList } from '../../features/chat/components/ChatMessageList.js';
import { ChatThreadList } from '../../features/chat/components/ChatThreadList.js';
import { resolveCounterpart, type ChatTab } from '../../features/chat/utils/chat-helpers.js';
import { chatService } from '../../services/chat.service.js';
import { useAuthStore } from '../../stores/useAuthStore.js';
import { useChatStore } from '../../stores/useChatStore.js';
import { useToast } from '../../stores/useUIStore.js';
import type { Message } from '../../types/index.js';

export function ChatPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();

  const user = useAuthStore((s) => s.user);
  const sellerMode = useAuthStore((s) => s.sellerMode);

  const threads = useChatStore((s) => s.threads);
  const stores = useChatStore((s) => s.stores);
  const users = useChatStore((s) => s.users);
  const lastMessages = useChatStore((s) => s.lastMessages);
  const unreadCounts = useChatStore((s) => s.unreadCounts);
  const refreshChat = useChatStore((s) => s.refreshChat);
  const selectThread = useChatStore((s) => s.selectThread);

  const initialTab = (params.get('tab') as ChatTab) || (sellerMode ? 'merchant' : 'all');
  const [tab, setTab] = useState<ChatTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [active, setActive] = useState<string | null>(params.get('thread'));
  const [mobileShowThread, setMobileShowThread] = useState<boolean>(Boolean(params.get('thread')));
  const [threadMsgs, setThreadMsgs] = useState<{
    threadId: string;
    messages: Message[];
    hidden: number;
  }>({ threadId: '', messages: [], hidden: 0 });
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const initialParamThread = params.get('thread');

  useEffect(() => {
    let isMounted = true;

    void (async () => {
      try {
        await refreshChat();
        if (!isMounted) return;
        const currentThreads = useChatStore.getState().threads;
        const selectedId = initialParamThread ?? currentThreads[0]?.id ?? null;
        setActive(selectedId);
        if (selectedId) {
          await selectThread(selectedId);
          const res = await chatService.getMessages(selectedId);
          if (isMounted) {
            setThreadMsgs({ threadId: selectedId, messages: res.messages, hidden: res.hidden });
          }
        }
        setErr(null);
      } catch (e) {
        if (isMounted) {
          setErr(e instanceof Error ? e.message : 'Gagal memuat obrolan.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [initialParamThread, refreshChat, selectThread]);

  const handlePickThread = async (id: string) => {
    setActive(id);
    setMobileShowThread(true);
    setParams({ thread: id, tab });
    try {
      await selectThread(id);
      const res = await chatService.getMessages(id);
      setThreadMsgs({ threadId: id, messages: res.messages, hidden: res.hidden });
    } catch {
      toast.error('Gagal memuat pesan obrolan.');
    }
  };

  const handleTabChange = (newTab: ChatTab) => {
    setTab(newTab);
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('tab', newTab);
      return next;
    });
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !draft.trim() || busy) return;
    setBusy(true);
    try {
      await chatService.sendMessage(active, draft.trim());
      setDraft('');
      const res = await chatService.getMessages(active);
      setThreadMsgs({ threadId: active, messages: res.messages, hidden: res.hidden });
      await refreshChat();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal mengirim pesan.');
    } finally {
      setBusy(false);
    }
  };

  const activeThread = active ? threads.find((t) => t.id === active) : null;
  const activeStore = activeThread ? stores[activeThread.store_id] : null;
  const activeCtx = activeThread
    ? resolveCounterpart(
        activeThread,
        user,
        activeStore,
        users,
        tab === 'merchant' ? 'as_merchant' : tab === 'buyer' ? 'as_buyer' : undefined
      )
    : null;

  const isLoadedForActive = Boolean(active && threadMsgs.threadId === active);
  const visibleMsgs = isLoadedForActive ? threadMsgs.messages : [];
  const hiddenCount = isLoadedForActive ? threadMsgs.hidden : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div>
        <div style={{ marginBottom: 'var(--space-2)' }}>
          <Breadcrumb items={[{ label: 'Beranda', to: '/' }, { label: 'Pesan & Chat' }]} />
        </div>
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
          onAction={() => navigate('/search')}
        />
      ) : (
        <div
          className={`card chat-layout ${mobileShowThread ? 'has-active-mobile' : ''}`}
          style={{ minHeight: 520, overflow: 'hidden' }}
        >
          <ChatThreadList
            variant="page"
            user={user}
            threads={threads}
            stores={stores}
            users={users}
            lastMessages={lastMessages}
            unreadCounts={unreadCounts}
            activeThreadId={active}
            tab={tab}
            searchQuery={searchQuery}
            onTabChange={handleTabChange}
            onSearchChange={setSearchQuery}
            onSelectThread={(id) => void handlePickThread(id)}
          />

          <div
            className="chat-window"
            style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--surface)' }}
          >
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
                  <Button type="button" variant="ghost" size="sm">
                    Pesanan Toko
                  </Button>
                </Link>
              ) : activeStore ? (
                <Link to={`/stores/${activeStore.id}`}>
                  <Button type="button" variant="ghost" size="sm">
                    Kunjungi Toko
                  </Button>
                </Link>
              ) : null}
            </div>

            <ChatMessageList
              messages={visibleMsgs}
              hiddenCount={hiddenCount}
              currentUserId={user?.id}
              counterpartName={activeCtx?.title}
              loading={Boolean(active && !isLoadedForActive)}
            />

            <form
              onSubmit={(e) => void handleSend(e)}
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
                aria-label="Ketik pesan obrolan"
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
