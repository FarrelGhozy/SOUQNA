import { type ReactNode, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Spinner } from '../components/ui/Spinner.js';
import { isMockActive } from '../services/http/env.js';
import { useAuthStore } from '../stores/useAuthStore.js';

export function RequireAuth({ children }: { children: ReactNode }) {
  const loc = useLocation();
  const user = useAuthStore((s) => s.user);
  return user ? (
    <>{children}</>
  ) : (
    <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />
  );
}

export function RequireMerchant({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const hydrate = useAuthStore((s) => s.hydrate);
  const [checking, setChecking] = useState(Boolean(user && !user.hasStore && !isMockActive()));

  useEffect(() => {
    if (!user || user.hasStore || isMockActive()) return;
    let active = true;
    hydrate()
      .catch(() => null)
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, [user, hydrate]);

  if (!user) return <Navigate to="/login" replace state={{ from: '/merchant' }} />;

  if (checking) {
    return (
      <div className="route-fallback">
        <Spinner size={32} />
        <span>Memverifikasi status gerai...</span>
      </div>
    );
  }

  return user.hasStore ? <>{children}</> : <Navigate to="/become-merchant" replace />;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  return user?.role === 'admin' ? <>{children}</> : <Navigate to="/" replace />;
}
