import { create } from 'zustand';
import { authService } from '../services/auth.service.js';
import { chatService } from '../services/chat.service.js';
import type { ChatTab } from '../features/chat/utils/chat-helpers.js';
import type { ChatUserProfile, Conversation, Message, Store } from '../types/index.js';

interface OpenChatOptions {
  threadId?: string;
  storeId?: string;
  buyerId?: string;
}

interface ChatState {
  isOpen: boolean;
  isMinimized: boolean;
  activeThreadId: string | null;
  activeTab: ChatTab;
  mobileShowThread: boolean;
  threads: Conversation[];
  stores: Record<string, Store>;
  users: Record<string, ChatUserProfile>;
  lastMessages: Record<string, Message>;
  unreadCounts: Record<string, number>;
  totalUnread: number;
  loading: boolean;
  openChat: (opts?: OpenChatOptions) => Promise<void>;
  closeChat: () => void;
  minimizeChat: () => void;
  maximizeChat: () => void;
  toggleChat: () => void;
  selectThread: (id: string) => Promise<void>;
  setActiveTab: (tab: ChatTab) => void;
  setMobileShowThread: (show: boolean) => void;
  refreshChat: () => Promise<void>;
  reset: () => void;
}

let onChatAuthRequired: (() => void) | null = null;

export function registerChatAuthRequiredHandler(handler: (() => void) | null): void {
  onChatAuthRequired = handler;
}

const emptyChatData = {
  threads: [] as Conversation[],
  stores: {} as Record<string, Store>,
  users: {} as Record<string, ChatUserProfile>,
  lastMessages: {} as Record<string, Message>,
  unreadCounts: {} as Record<string, number>,
  totalUnread: 0,
};

export const useChatStore = create<ChatState>((set, get) => ({
  isOpen: false,
  isMinimized: false,
  activeThreadId: null,
  activeTab: 'all',
  mobileShowThread: false,
  loading: false,
  ...emptyChatData,

  refreshChat: async () => {
    if (!authService.getCachedUser()) {
      set({ ...emptyChatData, activeThreadId: null });
      return;
    }
    try {
      const overview = await chatService.getChatOverview();
      const currentActive = get().activeThreadId;
      const fallbackActive =
        !currentActive && overview.conversations.length > 0 ? overview.conversations[0].id : currentActive;

      set({
        threads: overview.conversations,
        stores: overview.stores,
        users: overview.users ?? {},
        lastMessages: overview.lastMessages,
        unreadCounts: overview.unreadCounts,
        totalUnread: overview.totalUnread,
        activeThreadId: fallbackActive,
      });
    } catch {
      // Abaikan bila belum terautentikasi atau jaringan belum tersedia
    }
  },

  selectThread: async (id) => {
    chatService.markConversationAsRead(id);
    set((state) => {
      const cleared = state.unreadCounts[id] ?? 0;
      return {
        activeThreadId: id,
        mobileShowThread: true,
        unreadCounts: { ...state.unreadCounts, [id]: 0 },
        totalUnread: Math.max(0, state.totalUnread - cleared),
      };
    });
  },

  setActiveTab: (tab) => {
    set({ activeTab: tab });
  },

  openChat: async (opts) => {
    if (!authService.getCachedUser()) {
      onChatAuthRequired?.();
      return;
    }

    const curTab = get().activeTab;
    const nextTab: ChatTab =
      opts?.storeId && opts?.buyerId && curTab === 'buyer'
        ? 'merchant'
        : opts?.storeId && !opts?.buyerId && curTab === 'merchant'
          ? 'buyer'
          : curTab;

    set({ isOpen: true, isMinimized: false, loading: true, activeTab: nextTab });

    try {
      let targetThreadId = opts?.threadId;

      if (opts?.storeId && opts?.buyerId) {
        const conv = await chatService.getOrCreateConversationForOrder(opts.storeId, opts.buyerId);
        targetThreadId = conv.id;
      } else if (opts?.storeId) {
        const conv = await chatService.getOrCreateConversation(opts.storeId);
        targetThreadId = conv.id;
      }

      await get().refreshChat();

      const chosenId = targetThreadId ?? get().activeThreadId ?? get().threads[0]?.id ?? null;
      if (chosenId) {
        await get().selectThread(chosenId);
      }
    } catch (err) {
      if (opts?.storeId || opts?.buyerId) {
        set({ isOpen: false, isMinimized: false });
      }
      throw err;
    } finally {
      set({ loading: false });
    }
  },

  closeChat: () => {
    set({ isOpen: false, isMinimized: false });
  },

  minimizeChat: () => {
    set({ isMinimized: true });
  },

  maximizeChat: () => {
    set({ isMinimized: false });
  },

  toggleChat: () => {
    const { isOpen, isMinimized, openChat } = get();
    if (!isOpen) {
      void openChat();
    } else if (isMinimized) {
      set({ isMinimized: false });
    } else {
      set({ isOpen: false });
    }
  },

  setMobileShowThread: (show) => {
    set({ mobileShowThread: show });
  },

  reset: () => {
    set({
      isOpen: false,
      isMinimized: false,
      activeThreadId: null,
      activeTab: 'all',
      mobileShowThread: false,
      loading: false,
      ...emptyChatData,
    });
  },
}));
