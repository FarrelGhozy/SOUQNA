import { Button } from '../../../components/ui/Button.js';
import { isMockActive } from '../../../services/http/env.js';
import type { MockUser } from '../../../types/index.js';

interface DemoRoleSwitcherProps {
  disabled?: boolean;
  onSelectRole: (role: MockUser['role']) => void;
}

const DEMO_ROLES: Array<{ role: MockUser['role']; label: string; title: string; variant: 'secondary' | 'gold' }> = [
  { role: 'buyer', label: 'Pembeli', title: 'Masuk sebagai Pembeli (Budi Santoso)', variant: 'secondary' },
  { role: 'merchant', label: 'Merchant', title: 'Masuk sebagai Penjual (Kantin Sehat & Halal UNIDA)', variant: 'secondary' },
  { role: 'admin', label: 'Admin', title: 'Masuk sebagai Pengelola (Admin)', variant: 'gold' },
];

export function DemoRoleSwitcher({ disabled, onSelectRole }: DemoRoleSwitcherProps) {
  if (!isMockActive()) return null;

  return (
    <div
      style={{
        marginTop: 'var(--space-4)',
        paddingTop: 'var(--space-4)',
        borderTop: '1px solid var(--border)',
      }}
    >
      <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--unida-navy)', marginBottom: 'var(--space-2)' }}>
        Pilih Akun Demo Tersimpan:
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {DEMO_ROLES.map((item) => (
          <Button
            key={item.role}
            type="button"
            variant={item.variant}
            size="sm"
            disabled={disabled}
            onClick={() => onSelectRole(item.role)}
            title={item.title}
          >
            {item.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
