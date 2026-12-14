import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { authService } from '../services/auth.service.js';
import { isMockActive } from '../services/http/env.js';
import { registerAuthExpiredHandler } from '../services/http/axios-instance.js';
import { safeStorage } from '../utils/storage.js';
import { useCartStore } from './useCartStore.js';
import { useWishlistStore } from './useWishlistStore.js';
import { useCheckoutStore } from './useCheckoutStore.js';
import { useChatStore } from './useChatStore.js';
import { toast } from './useUIStore.js';
import type { MockUser } from '../types/index.js';

interface AuthState {
  user: MockUser | null;
  sellerMode: boolean;
  hydrating: boolean;
  hydrate: () => Promise<MockUser | null>;
  login: (email: string, password?: string) => Promise<MockUser>;
  register: (name: string, email: string, password?: string) => Promise<MockUser>;
  loginWithGoogle: (idToken: string) => Promise<MockUser>;
  loginAs: (role: MockUser['role']) => MockUser;
  updateProfile: (patch: {
    full_name?: string;
    phone?: string;
    default_location?: string;
    avatar_url?: string;
  }) => Promise<MockUser>;
  setSellerMode: (active: boolean) => void;
  setSessionFromExternal: () => void;
  logout: () => Promise<void>;
  handleSessionExpired: () => void;
}

function resetUserScopedStores(): void {
  useWishlistStore.getState().reset();
  useChatStore.getState().reset();
  useCheckoutStore.getState().reset();
  useCartStore.getState().reset();
}

function hydrateUserScopedStores(): void {
  void useCartStore.getState().loadCart().catch(() => {});
  void useWishlistStore.getState().loadWishlist().catch(() => {});
  void useChatStore.getState().refreshChat().catch(() => {});
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: authService.getCachedUser(),
      sellerMode: authService.getSellerMode(),
      hydrating: false,

      hydrate: async () => {
        const cached = authService.getCachedUser();
        if (isMockActive()) {
          set({ user: cached, sellerMode: authService.getSellerMode() });
          if (cached) {
            hydrateUserScopedStores();
          } else {
            void useCartStore.getState().loadCart().catch(() => {});
          }
          return cached;
        }

        set({ hydrating: true });
        try {
          const me = await authService.getMe();
          set({
            user: me,
            sellerMode: me?.hasStore ? get().sellerMode || authService.getSellerMode() : false,
            hydrating: false,
          });
          if (me) {
            hydrateUserScopedStores();
          } else {
            resetUserScopedStores();
            void useCartStore.getState().loadCart().catch(() => {});
          }
          return me;
        } catch {
          set({ hydrating: false });
          return cached;
        }
      },

      login: async (email, password = 'password123') => {
        const user = await authService.login(email, password);
        resetUserScopedStores();
        authService.setSellerMode(false);
        set({ user, sellerMode: false });
        hydrateUserScopedStores();
        return user;
      },

      register: async (name, email, password = 'password123') => {
        resetUserScopedStores();
        const user = await authService.register(name, email, password);
        authService.setSellerMode(false);
        set({ user, sellerMode: false });
        hydrateUserScopedStores();
        return user;
      },

      loginWithGoogle: async (idToken) => {
        const user = await authService.loginWithGoogle(idToken);
        resetUserScopedStores();
        authService.setSellerMode(false);
        set({ user, sellerMode: false });
        hydrateUserScopedStores();
        return user;
      },

      loginAs: (role) => {
        resetUserScopedStores();
        const user = authService.loginAs(role);
        authService.setSellerMode(false);
        set({ user, sellerMode: false });
        hydrateUserScopedStores();
        return user;
      },

      updateProfile: async (patch) => {
        const user = await authService.updateMe(patch);
        set({ user });
        return user;
      },

      setSellerMode: (active) => {
        const hasStore = Boolean(get().user?.hasStore);
        const nextMode = active && hasStore;
        authService.setSellerMode(nextMode);
        set({ sellerMode: nextMode });
      },

      setSessionFromExternal: () => {
        const nextUser = authService.getCachedUser();
        const prevUserId = get().user?.id;
        if (prevUserId && nextUser?.id && prevUserId !== nextUser.id) {
          resetUserScopedStores();
          hydrateUserScopedStores();
        } else if (!nextUser && prevUserId) {
          resetUserScopedStores();
          void useCartStore.getState().loadCart().catch(() => {});
        } else if (nextUser && !prevUserId) {
          hydrateUserScopedStores();
        }
        set({
          user: nextUser,
          sellerMode: nextUser?.hasStore ? authService.getSellerMode() : false,
        });
      },

      logout: async () => {
        await authService.logout();
        authService.setSellerMode(false);
        resetUserScopedStores();
        set({ user: null, sellerMode: false });
        void useCartStore.getState().loadCart().catch(() => {});
      },

      handleSessionExpired: () => {
        authService.setSellerMode(false);
        resetUserScopedStores();
        set({ user: null, sellerMode: false });
        toast.warning('Sesi Anda telah berakhir. Silakan masuk kembali.');
      },
    }),
    {
      name: 'souqna:auth-ui',
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({ sellerMode: state.sellerMode }),
    }
  )
);

registerAuthExpiredHandler(() => {
  useAuthStore.getState().handleSessionExpired();
});
