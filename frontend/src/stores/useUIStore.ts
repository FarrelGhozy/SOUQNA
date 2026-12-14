import { create } from 'zustand';

export type ToastType = 'info' | 'success' | 'warning' | 'error';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
}

interface UIState {
  toasts: ToastMessage[];
  mobileFilterDrawerOpen: boolean;
  addToast: (message: string, type?: ToastType) => string;
  removeToast: (id: string) => void;
  clearToasts: () => void;
  setMobileFilterDrawerOpen: (open: boolean) => void;
}

const toastTimers = new Map<string, ReturnType<typeof setTimeout>>();

export const useUIStore = create<UIState>((set, get) => ({
  toasts: [],
  mobileFilterDrawerOpen: false,

  addToast: (message, type = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({
      toasts: [...state.toasts, { id, type, message }],
    }));

    const timer = setTimeout(() => {
      toastTimers.delete(id);
      get().removeToast(id);
    }, 4000);
    toastTimers.set(id, timer);
    return id;
  },

  removeToast: (id) => {
    const existing = toastTimers.get(id);
    if (existing) {
      clearTimeout(existing);
      toastTimers.delete(id);
    }
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },

  clearToasts: () => {
    for (const timer of toastTimers.values()) {
      clearTimeout(timer);
    }
    toastTimers.clear();
    set({ toasts: [] });
  },

  setMobileFilterDrawerOpen: (open) => {
    set({ mobileFilterDrawerOpen: open });
  },
}));

export interface ToastApi {
  toast: (message: string, type?: ToastType) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  warning: (message: string) => void;
  info: (message: string) => void;
}

export const toast: ToastApi = {
  toast: (message, type = 'info') => {
    useUIStore.getState().addToast(message, type);
  },
  success: (message) => {
    useUIStore.getState().addToast(message, 'success');
  },
  error: (message) => {
    useUIStore.getState().addToast(message, 'error');
  },
  warning: (message) => {
    useUIStore.getState().addToast(message, 'warning');
  },
  info: (message) => {
    useUIStore.getState().addToast(message, 'info');
  },
};

export function useToast(): ToastApi {
  return toast;
}
