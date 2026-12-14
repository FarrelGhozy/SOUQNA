import { Suspense, type ReactNode } from 'react';
import { Header } from './Header.js';
import { Footer } from './Footer.js';
import { MobileBottomNav } from './MobileBottomNav.js';
import { Spinner } from '../components/ui/Spinner.js';

function RouteFallback() {
  return (
    <div className="route-fallback">
      <Spinner size={32} />
      <span>Memuat halaman...</span>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">Lewati ke konten utama</a>
      <Header />
      <main id="main-content" className="container app-main">
        <Suspense fallback={<RouteFallback />}>
          {children}
        </Suspense>
      </main>
      <Footer />
      <MobileBottomNav />
    </div>
  );
}
