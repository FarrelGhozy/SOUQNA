import { Outlet } from 'react-router-dom';
import { AppShell } from './AppShell.js';

export function PublicLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
