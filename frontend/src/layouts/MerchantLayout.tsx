import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useAuthStore } from '../stores/useAuthStore.js';
import { AppShell } from './AppShell.js';

export function MerchantLayout() {
  const userId = useAuthStore((s) => s.user?.id);
  const hasStore = useAuthStore((s) => s.user?.hasStore);
  const sellerMode = useAuthStore((s) => s.sellerMode);
  const setSellerMode = useAuthStore((s) => s.setSellerMode);

  useEffect(() => {
    if (userId && hasStore && !sellerMode) {
      setSellerMode(true);
    }
  }, [userId, hasStore, sellerMode, setSellerMode]);

  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
