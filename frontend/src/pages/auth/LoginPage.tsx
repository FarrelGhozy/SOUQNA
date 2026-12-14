import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { Badge } from '../../components/ui/Badge.js';
import { Button } from '../../components/ui/Button.js';
import { GoogleIcon } from '../../components/ui/Icons.js';
import { Input } from '../../components/ui/Input.js';
import { DemoRoleSwitcher } from '../../features/auth/components/DemoRoleSwitcher.js';
import { useAuthStore } from '../../stores/useAuthStore.js';
import type { MockUser } from '../../types/index.js';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((s) => s.login);
  const loginAs = useAuthStore((s) => s.loginAs);

  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setErr('Alamat email kampus wajib diisi.');
      return;
    }
    if (!password.trim()) {
      setErr('Kata sandi wajib diisi.');
      return;
    }

    try {
      setLoading(true);
      setErr(null);
      await login(email.trim(), password);
      navigate(from, { replace: true });
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Email atau kata sandi tidak cocok.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSwitch = (role: MockUser['role']) => {
    try {
      setLoading(true);
      setErr(null);
      loginAs(role);
      navigate(from, { replace: true });
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal masuk akun demo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div>
        <h1 style={{ fontSize: '24px', margin: 0, color: 'var(--unida-navy)' }}>Masuk ke SOUQNA</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          Silakan masuk dengan akun civitas akademika UNIDA Gontor Anda.
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
      >
        <Input
          label="Alamat Email Kampus"
          type="email"
          placeholder="nama@kampus.ac.id"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <Input
          label="Kata Sandi"
          type="password"
          placeholder="Masukkan kata sandi"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          helperText="Kata sandi akun demo preset: password123"
          required
        />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          style={{ width: '100%', marginTop: 'var(--space-2)' }}
        >
          Masuk
        </Button>
      </form>

      <div style={{ display: 'flex', alignItems: 'center', margin: 'var(--space-1) 0', gap: 'var(--space-3)' }}>
        <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
        <span style={{ fontSize: '12px', color: 'var(--muted)', fontWeight: 500 }}>atau</span>
        <div style={{ flex: 1, height: '1px', background: 'var(--border)' }} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          disabled
          style={{
            width: '100%',
            gap: '10px',
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            color: 'var(--muted)',
            fontWeight: 600,
            opacity: 0.85,
          }}
          title="Integrasi SSO Google UNIDA Gontor segera hadir"
        >
          <GoogleIcon size={18} />
          <span>Masuk dengan Google</span>
          <Badge variant="muted" style={{ fontSize: '10px', padding: '2px 6px', marginLeft: 4 }}>
            Segera
          </Badge>
        </Button>
        <span style={{ fontSize: '11px', color: 'var(--muted)', textAlign: 'center' }}>
          Integrasi Single Sign-On (SSO) Google UNIDA Gontor sedang disiapkan.
        </span>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: '13px',
          color: 'var(--muted)',
          marginTop: 'var(--space-1)',
        }}
      >
        <Link to="/reset-password" style={{ color: 'var(--unida-blue)' }}>
          Lupa kata sandi?
        </Link>
        <div>
          Belum punya akun?{' '}
          <Link to="/register" state={{ from }} style={{ fontWeight: 600 }}>
            Daftar
          </Link>
        </div>
      </div>

      <DemoRoleSwitcher disabled={loading} onSelectRole={handleDemoSwitch} />

      <div style={{ textAlign: 'center', marginTop: 'var(--space-2)' }}>
        <Link to="/" style={{ fontSize: '13px', color: 'var(--muted)' }}>
          Kembali ke beranda tanpa masuk
        </Link>
      </div>
    </div>
  );
}
