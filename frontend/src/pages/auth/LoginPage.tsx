import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { Badge } from '../../components/ui/Badge.js';
import { Button } from '../../components/ui/Button.js';
import { GoogleIcon } from '../../components/ui/Icons.js';
import { Input } from '../../components/ui/Input.js';
import { DemoRoleSwitcher } from '../../features/auth/components/DemoRoleSwitcher.js';
import { authService } from '../../services/auth.service.js';
import { isMockActive } from '../../services/http/env.js';
import { useAuthStore } from '../../stores/useAuthStore.js';
import type { MockUser } from '../../types/index.js';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((s) => s.login);
  const loginAs = useAuthStore((s) => s.loginAs);

  const mockMode = isMockActive();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const oauthErrorParam = new URLSearchParams(location.search).get('error');
  const oauthErrorMessage = oauthErrorParam
    ? 'Login dengan Google gagal atau dibatalkan. Silakan coba lagi.'
    : null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogleLogin = async () => {
    try {
      setGoogleLoading(true);
      setErr(null);
      await authService.startGoogleOAuth(from);
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Gagal memulai login dengan Google.');
      setGoogleLoading(false);
    }
  };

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

      {(err || oauthErrorMessage) && <Alert variant="danger">{err ?? oauthErrorMessage}</Alert>}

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
          disabled={mockMode || loading || googleLoading}
          loading={googleLoading}
          onClick={mockMode ? undefined : () => void handleGoogleLogin()}
          style={{
            width: '100%',
            gap: '10px',
            background: 'var(--surface)',
            borderColor: 'var(--border)',
            color: mockMode ? 'var(--muted)' : 'var(--unida-navy)',
            fontWeight: 600,
            opacity: mockMode ? 0.85 : 1,
          }}
          title={
            mockMode
              ? 'Integrasi SSO Google UNIDA Gontor segera hadir'
              : 'Masuk menggunakan akun Google'
          }
        >
          <GoogleIcon size={18} />
          <span>Masuk dengan Google</span>
          {mockMode && (
            <Badge variant="muted" style={{ fontSize: '10px', marginLeft: 4 }}>
              Segera
            </Badge>
          )}
        </Button>
        {mockMode && (
          <span style={{ fontSize: '11px', color: 'var(--muted)', textAlign: 'center' }}>
            Integrasi Single Sign-On (SSO) Google UNIDA Gontor sedang disiapkan.
          </span>
        )}
      </div>

      <div style={{ textAlign: 'center', fontSize: '13px', marginTop: 'var(--space-1)' }}>
        <Link to="/reset-password" style={{ color: 'var(--unida-blue)' }}>
          Lupa kata sandi?
        </Link>
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-2)',
          marginTop: 'var(--space-1)',
        }}
      >
        <span style={{ fontSize: '13px', color: 'var(--muted)', textAlign: 'center' }}>
          Belum punya akun civitas?
        </span>
        <Link
          to="/register"
          state={{ from }}
          className="btn btn-lg btn-gold"
          style={{ width: '100%', textDecoration: 'none' }}
        >
          Daftar Akun Baru
        </Link>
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
