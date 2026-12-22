import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Alert } from '../../components/ui/Alert.js';
import { Avatar } from '../../components/ui/Avatar.js';
import { Badge } from '../../components/ui/Badge.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { ConfirmModal } from '../../components/ui/ConfirmModal.js';
import { Input } from '../../components/ui/Input.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import {
  AvatarPickerModal,
  CIVITAS_AVATARS,
} from '../../features/profile/components/AvatarPickerModal.js';
import { RoleTransitionCards } from '../../features/profile/components/RoleTransitionCards.js';
import { useAuthStore } from '../../stores/useAuthStore.js';
import { useToast } from '../../stores/useUIStore.js';

export function ProfilePage() {
  const navigate = useNavigate();
  const toast = useToast();

  const user = useAuthStore((s) => s.user);
  const hydrate = useAuthStore((s) => s.hydrate);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const logout = useAuthStore((s) => s.logout);

  const [name, setName] = useState(user?.full_name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [loc, setLoc] = useState(user?.default_location ?? '');
  const [loading, setLoading] = useState(!user);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    void hydrate()
      .then((me) => {
        if (!active || !me) return;
        setName(me.full_name);
        setPhone(me.phone ?? '');
        setLoc(me.default_location ?? '');
      })
      .catch(() => {
        if (active) setErr('Gagal memuat profil pengguna.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [hydrate]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      await updateProfile({
        full_name: name.trim(),
        phone: phone.trim(),
        default_location: loc.trim(),
      });
      toast.success('Profil berhasil diperbarui!');
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : 'Gagal menyimpan profil.';
      setErr(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleApplyAvatar = async (avatarUrl: string) => {
    if (!avatarUrl) return;
    setSavingAvatar(true);
    try {
      await updateProfile({ avatar_url: avatarUrl });
      toast.success('Foto profil berhasil diperbarui!');
      setIsAvatarModalOpen(false);
    } catch (ex) {
      toast.error(ex instanceof Error ? ex.message : 'Gagal memperbarui foto profil.');
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setSavingAvatar(true);
    try {
      await updateProfile({ avatar_url: '' });
      toast.info('Foto profil dihapus (kembali ke inisial).');
    } catch (ex) {
      toast.error(ex instanceof Error ? ex.message : 'Gagal menghapus foto profil.');
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      toast.info('Anda telah keluar.');
      setIsLogoutConfirmOpen(false);
      navigate('/');
    } catch (ex) {
      toast.error(ex instanceof Error ? ex.message : 'Gagal keluar dari akun.');
    } finally {
      setLoggingOut(false);
    }
  };

  if (loading) {
    return (
      <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Skeleton height={140} borderRadius="var(--radius-lg)" />
        <Skeleton height={280} borderRadius="var(--radius-md)" />
      </div>
    );
  }

  if (err || !user) {
    return (
      <div style={{ maxWidth: 680, margin: 'var(--space-6) auto' }}>
        <Alert variant="danger">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{err || 'Sesi akun tidak valid.'}</span>
            <Button type="button" variant="secondary" size="sm" onClick={() => navigate('/login')}>
              Masuk Lagi
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  const roleLabel =
    user.role === 'admin'
      ? 'Administrator'
      : user.role === 'merchant'
        ? 'Penjual (Merchant)'
        : 'Pembeli Civitas';

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <div>
        <div style={{ marginBottom: 'var(--space-2)' }}>
          <Breadcrumb items={[{ label: 'Beranda', to: '/' }, { label: 'Pengaturan Akun' }]} />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Profil & Akun Saya</h1>
      </div>

      <div className="card profile-hero-card">
        <Avatar
          key={user.avatar_url || 'hero-initial'}
          src={user.avatar_url}
          name={user.full_name}
          size={84}
          className="profile-avatar-ring"
        />

        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: '20px', margin: 0, color: 'var(--unida-navy)' }}>
              {user.full_name}
            </h2>
            <Badge variant={user.role === 'admin' ? 'gold' : user.role === 'merchant' ? 'info' : 'muted'}>
              {roleLabel}
            </Badge>
          </div>
          <div style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>{user.email}</div>

          <div style={{ display: 'flex', gap: 8, marginTop: 'var(--space-3)', flexWrap: 'wrap' }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setIsAvatarModalOpen(true)}
            >
              Ganti Foto Profil
            </Button>
            {Boolean(user.avatar_url) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                loading={savingAvatar}
                onClick={() => void handleRemoveAvatar()}
                style={{ color: 'var(--danger)' }}
              >
                Hapus Foto
              </Button>
            )}
          </div>
        </div>
      </div>

      <RoleTransitionCards user={user} />

      <div className="card">
        <div className="card-header">
          <h2 style={{ fontSize: '16px', margin: 0 }}>Informasi Pribadi & Pengiriman</h2>
        </div>
        <form
          onSubmit={(e) => void handleSave(e)}
          className="card-body"
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}
        >
          <Input
            label="Nama Lengkap"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <Input
            label="Nomor WhatsApp / Telepon"
            placeholder="08123456789"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            helperText="Digunakan merchant untuk konfirmasi COD saat penyerahan barang"
          />

          <Input
            label="Lokasi Pengiriman Default"
            placeholder="Cth: Asrama Ibnu Rusyd Lt. 2 / Gedung Terpadu"
            value={loc}
            onChange={(e) => setLoc(e.target.value)}
            helperText="Akan otomatis terisi sebagai titik temu pengiriman saat checkout"
          />

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-3)' }}>
            <Button type="submit" variant="primary" size="md" loading={saving}>
              Simpan Perubahan
            </Button>
          </div>
        </form>
      </div>

      <div className="card" style={{ padding: 'var(--space-4)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <strong style={{ fontSize: '14px', color: 'var(--unida-navy)' }}>Sesi Akun</strong>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--muted)' }}>
              Keluar dari akun ini pada perangkat yang sedang digunakan.
            </p>
          </div>
          <Button
            type="button"
            variant="danger"
            size="sm"
            onClick={() => setIsLogoutConfirmOpen(true)}
          >
            Keluar Akun
          </Button>
        </div>
      </div>

      {isAvatarModalOpen && (
        <AvatarPickerModal
          isOpen={true}
          initialUrl={user.avatar_url || CIVITAS_AVATARS[0].url}
          userName={user.full_name}
          saving={savingAvatar}
          onClose={() => setIsAvatarModalOpen(false)}
          onApply={handleApplyAvatar}
        />
      )}

      <ConfirmModal
        isOpen={isLogoutConfirmOpen}
        onClose={() => setIsLogoutConfirmOpen(false)}
        onConfirm={() => void handleConfirmLogout()}
        title="Konfirmasi Keluar"
        description="Apakah Anda yakin ingin keluar dari akun ini?"
        confirmLabel="Ya"
        cancelLabel="Tidak"
        variant="danger"
        loading={loggingOut}
      />
    </div>
  );
}
