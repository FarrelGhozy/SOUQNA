import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../lib/api-client.js';
import { currentSession } from '../../lib/mock-auth.js';
import type { Conversation, Message, Store } from '../../types/index.js';

interface ChatContextValue {
  isOpen: boolean;
  isMinimized: boolean;
  activeThreadId: string | null;
  mobileShowThread: boolean;
  threads: Conversation[];
  stores: Record<string, Store>;
  users: Record<string, { full_name: string; avatar_url?: string }>;
  lastMessages: Record<string, Message>;
  unreadCounts: Record<string, number>;
  totalUnread: number;
  loading: boolean;
  openChat: (opts?: { threadId?: string; storeId?: string; buyerId?: string }) => Promise<void>;
  closeChat: () => void;
  minimizeChat: () => void;
  maximizeChat: () => void;
  toggleChat: () => void;
  selectThread: (id: string) => Promise<void>;
  setMobileShowThread: (show: boolean) => void;
  refreshChat: () => Promise<void>;
}

const ChatContext = createContext<ChatContextValue | undefined>(undefined);

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [threads, setThreads] = useState<Conversation[]>([]);
  const [stores, setStores] = useState<Record<string, Store>>({});
  const [users, setUsers] = useState<Record<string, { full_name: string; avatar_url?: string }>>({});
  const [lastMessages, setLastMessages] = useState<Record<string, Message>>({});
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [totalUnread, setTotalUnread] = useState(0);
  const [loading, setLoading] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  const refreshChat = useCallback(async () => {
    const s = currentSession();
    if (!s) {
      setThreads([]);
      setStores({});
      setUsers({});
      setLastMessages({});
      setUnreadCounts({});
      setTotalUnread(0);
      return;
    }
    try {
      const overview = await api.getChatOverview();
      setThreads(overview.conversations);
      setStores(overview.stores);
      setUsers(overview.users || {});
      setLastMessages(overview.lastMessages);
      setUnreadCounts(overview.unreadCounts);
      setTotalUnread(overview.totalUnread);
      if (!activeThreadId && overview.conversations.length > 0) {
        setActiveThreadId(overview.conversations[0].id);
      }
    } catch {
      // Ignored if unauthenticated or network error
    }
  }, [activeThreadId]);

  useEffect(() => {
    refreshChat();
  }, [location.pathname, refreshChat]);

  const selectThread = useCallback(async (id: string) => {
    setActiveThreadId(id);
    setMobileShowThread(true);
    api.markConversationAsRead(id);
    setUnreadCounts((prev) => ({ ...prev, [id]: 0 }));
    // Recalculate total unread
    setTotalUnread((prev) => Math.max(0, prev - (unreadCounts[id] || 0)));
  }, [unreadCounts]);

  const openChat = useCallback(async (opts?: { threadId?: string; storeId?: string; buyerId?: string }) => {
    const s = currentSession();
    if (!s) {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }

    setIsOpen(true);
    setIsMinimized(false);
    setLoading(true);

    try {
      let targetThreadId = opts?.threadId;

      if (opts?.storeId && opts?.buyerId) {
        const conv = await api.getOrCreateConversationForOrder(opts.storeId, opts.buyerId);
        targetThreadId = conv.id;
      } else if (opts?.storeId) {
        const conv = await api.getOrCreateConversation(opts.storeId);
        targetThreadId = conv.id;
      }

      await refreshChat();

      if (targetThreadId) {
        setActiveThreadId(targetThreadId);
        setMobileShowThread(true);
        api.markConversationAsRead(targetThreadId);
      } else if (!activeThreadId) {
        const overview = await api.getChatOverview();
        if (overview.conversations.length > 0) {
          const first = overview.conversations[0].id;
          setActiveThreadId(first);
          api.markConversationAsRead(first);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [activeThreadId, navigate, refreshChat]);

  const closeChat = useCallback(() => {
    setIsOpen(false);
    setIsMinimized(false);
  }, []);

  const minimizeChat = useCallback(() => {
    setIsMinimized(true);
  }, []);

  const maximizeChat = useCallback(() => {
    setIsMinimized(false);
  }, []);

  const toggleChat = useCallback(() => {
    if (!isOpen) {
      openChat();
    } else if (isMinimized) {
      setIsMinimized(false);
    } else {
      setIsOpen(false);
    }
  }, [isOpen, isMinimized, openChat]);

  return (
    <ChatContext.Provider
      value={{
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
        loading,
        openChat,
        closeChat,
        minimizeChat,
        maximizeChat,
        toggleChat,
        selectThread,
        setMobileShowThread,
        refreshChat,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
}
