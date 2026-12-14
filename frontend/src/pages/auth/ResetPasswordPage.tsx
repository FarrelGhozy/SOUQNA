import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { Button } from '../../components/ui/Button.js';
import { Input } from '../../components/ui/Input.js';
import { authService } from '../../services/auth.service.js';
import { useToast } from '../../stores/useUIStore.js';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const tokenParam = searchParams.get('token') ?? '';

  const [email, setEmail] = useState('');
  const [debugToken, setDebugToken] = useState('');
  const [manualToken, setManualToken] = useState('');
  const [requestSubmitted, setRequestSubmitted] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const toast = useToast();
  const navigate = useNavigate();

  const effectiveToken = manualToken.trim() || debugToken || tokenParam;
  const step: 'request' | 'reset' = effectiveToken ? 'reset' : 'request';

  const handleRequestLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setErr('Masukkan alamat email kampus yang valid.');
      return;
    }
    setLoading(true);
    setErr(null);
    setInfoMessage(null);
    try {
      const res = await authService.forgotPassword(email.trim());
      if (res.debug_token) {
        setDebugToken(res.debug_token);
        setInfoMessage(
          'Mode Demo: Tautan pemulihan dibuat secara simulasi. Silakan masukkan kata sandi baru Anda di bawah.'
        );
      } else {
        setRequestSubmitted(true);
        setInfoMessage(res.message);
      }
      toast.success(res.message);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Gagal mengirimkan permintaan pemulihan kata sandi.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      setErr('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErr('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setLoading(true);
    setErr(null);
    try {
      const res = await authService.resetPassword(effectiveToken || 'demo-reset', newPassword);
      setSuccess(true);
      toast.success(res.message);
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Gagal mengatur ulang kata sandi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      <div>
        <h1 style={{ fontSize: '24px', margin: 0, color: 'var(--unida-navy)' }}>Atur Ulang Kata Sandi</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          {step === 'request'
            ? 'Masukkan email akun kampus Anda untuk menerima instruksi pemulihan'
            : 'Buat kata sandi baru untuk akun Anda'}
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}
      {infoMessage && <Alert variant="info">{infoMessage}</Alert>}

      {success ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <Alert variant="success">
            <strong>Kata sandi berhasil diperbarui!</strong>
            <p style={{ fontSize: '13px', margin: '4px 0 0 0' }}>
              Kata sandi akun Anda telah berhasil diperbarui. Silakan kembali ke halaman masuk untuk melanjutkan.
            </p>
          </Alert>
          <Button variant="primary" size="lg" onClick={() => navigate('/login')}>
            Kembali ke Halaman Masuk
          </Button>
        </div>
      ) : step === 'request' ? (
        <form
          onSubmit={(e) => void handleRequestLink(e)}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
        >
          <Input
            label="Alamat Email Kampus"
            type="email"
            placeholder="budi@kampus.ac.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            helperText="Masukkan alamat email institusi Anda yang terdaftar"
            required
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            style={{ width: '100%', marginTop: 'var(--space-2)' }}
          >
            Kirim Tautan Pemulihan
          </Button>

          {requestSubmitted && (
            <div style={{ marginTop: 'var(--space-2)' }}>
              <Input
                label="Sudah menerima token reset?"
                placeholder="Tempel token pemulihan di sini untuk melanjutkan"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                helperText="Buka tautan pada email Anda, atau tempel parameter ?token= di sini."
              />
            </div>
          )}
        </form>
      ) : (
        <form
          onSubmit={(e) => void handleResetPassword(e)}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
        >
          <Input
            label="Kata Sandi Baru"
            type="password"
            placeholder="Minimal 6 karakter"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <Input
            label="Konfirmasi Kata Sandi Baru"
            type="password"
            placeholder="Ulangi kata sandi baru"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            style={{ width: '100%', marginTop: 'var(--space-2)' }}
          >
            Simpan Kata Sandi Baru
          </Button>
        </form>
      )}

      <div style={{ textAlign: 'center', marginTop: 'var(--space-3)' }}>
        <Link to="/login" style={{ fontSize: '13px', color: 'var(--unida-blue)', fontWeight: 600 }}>
          Ingat kata sandi? Masuk di sini
        </Link>
      </div>
    </div>
  );
}
