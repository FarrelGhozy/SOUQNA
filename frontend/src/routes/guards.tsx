import { type ReactNode, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { currentSession } from '../lib/mock-auth.js';
import { api, isMockActive } from '../lib/api-client.js';

// Guard baca sesi via mock-auth (/me mock), bukan localStorage mentah di komponen.
export function RequireAuth({ children }: { children: ReactNode }) {
  const loc = useLocation();
  return currentSession()
    ? <>{children}</>
    : <Navigate to="/login" replace state={{ from: loc.pathname + loc.search }} />;
}

export function RequireMerchant({ children }: { children: ReactNode }) {
  const s = currentSession();
  const [checking, setChecking] = useState(!s?.hasStore && !isMockActive());
  const [hasStore, setHasStore] = useState(Boolean(s?.hasStore));

  useEffect(() => {
    if (!s) return;
    if (!s.hasStore && !isMockActive()) {
      api.getMe().then((me) => {
        setHasStore(Boolean(me?.hasStore));
        setChecking(false);
      }).catch(() => setChecking(false));
    }
  }, [s]);

  if (!s) return <Navigate to="/login" replace state={{ from: '/merchant' }} />;
  if (checking) return null;
  // Tanpa toko → tolak, termasuk admin tanpa toko (sesuai acceptance M2).
  return hasStore ? <>{children}</> : <Navigate to="/become-merchant" replace />;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const s = currentSession();
  return s?.role === 'admin' ? <>{children}</> : <Navigate to="/" replace />;
}
