import React from 'react';
import { useChatStore } from '../../stores/useChatStore.js';

export function ChatProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function useChat() {
  return useChatStore();
}
