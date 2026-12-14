import { Outlet } from 'react-router-dom';
import { AppShell } from './AppShell.js';

export function AccountLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}
