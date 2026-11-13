import { useEffect, useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api-client.js';
import { logout, setSellerMode } from '../lib/mock-auth.js';
import type { MockUser } from '../types/index.js';
import { Button } from '../components/ui/Button.js';
import { Input } from '../components/ui/Input.js';
import { Badge } from '../components/ui/Badge.js';
import { Alert } from '../components/ui/Alert.js';
import { Skeleton } from '../components/ui/Skeleton.js';
import { Modal } from '../components/ui/Modal.js';
import { useToast } from '../components/ui/ToastContext.js';
import { StoreIcon, ShieldIcon, CheckIcon } from '../components/ui/Icons.js';

interface MockAvatarOption {
  id: string;
  label: string;
  url: string;
}

const MOCK_AVATARS: MockAvatarOption[] = [
  { id: 'student-m1', label: 'Mahasiswa Jas Navy & Peci', url: '/images/avatars/avatar-student-m1.svg' },
  { id: 'student-f1', label: 'Mahasiswi Hijab Navy', url: '/images/avatars/avatar-student-f1.svg' },
  { id: 'student-m2', label: 'Mahasiswa Kemeja Biru', url: '/images/avatars/avatar-student-m2.svg' },
  { id: 'student-f2', label: 'Mahasiswi Hijab Gold', url: '/images/avatars/avatar-student-f2.svg' },
  { id: 'lecturer-m', label: 'Dosen / Ustadz', url: '/images/avatars/avatar-lecturer-m.svg' },
  { id: 'staff-f', label: 'Staf Administrasi', url: '/images/avatars/avatar-staff-f.svg' },
];

export function ProfilePage() {
  const nav = useNavigate();
  const toast = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [me, setMe] = useState<MockUser | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [loc, setLoc] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // Avatar Modal State
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState<string>('');
  const [savingAvatar, setSavingAvatar] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const u = await api.getMe();
        setMe(u);
        setName(u?.full_name ?? '');
        setPhone(u?.phone ?? '');
        setLoc(u?.default_location ?? '');
        setSelectedAvatar(u?.avatar_url ?? '');
      } catch {
        setErr('Gagal memuat profil pengguna.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const u = await api.updateMe({ full_name: name.trim(), phone: phone.trim(), default_location: loc.trim() });
      setMe(u);
      toast.success('Profil berhasil diperbarui!');
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : 'Gagal menyimpan profil.';
      setErr(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleOpenAvatarModal = () => {
    setSelectedAvatar(me?.avatar_url || MOCK_AVATARS[0].url);
    setIsAvatarModalOpen(true);
  };

  const handleApplyAvatar = async () => {
    if (!selectedAvatar) return;
    setSavingAvatar(true);
    try {
      const u = await api.updateMe({ avatar_url: selectedAvatar });
      setMe(u);
      toast.success('Foto profil berhasil diperbarui!');
      setIsAvatarModalOpen(false);
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : 'Gagal memperbarui foto profil.';
      toast.error(msg);
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setSavingAvatar(true);
    try {
      const u = await api.updateMe({ avatar_url: '' });
      setMe(u);
      setSelectedAvatar('');
      toast.info('Foto profil dihapus (kembali ke inisial).');
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : 'Gagal menghapus foto profil.';
      toast.error(msg);
    } finally {
      setSavingAvatar(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('File harus berupa format gambar (JPEG, PNG, WebP, SVG).');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ukuran gambar maksimal 2 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSelectedAvatar(reader.result);
      }
    };
    reader.onerror = () => {
      toast.error('Gagal membaca file gambar.');
    };
    reader.readAsDataURL(file);
  };

  const handleLogout = () => {
    logout();
    toast.info('Anda telah keluar.');
    nav('/');
  };

  if (loading) {
    return (
      <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Skeleton height={140} borderRadius="var(--radius-lg)" />
        <Skeleton height={280} borderRadius="var(--radius-md)" />
      </div>
    );
  }

  if (err || !me) {
    return (
      <div style={{ maxWidth: 680, margin: 'var(--space-6) auto' }}>
        <Alert variant="danger">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{err || 'Sesi akun tidak valid.'}</span>
            <Button variant="secondary" size="sm" onClick={() => nav('/login')}>
              Masuk Lagi
            </Button>
          </div>
        </Alert>
      </div>
    );
  }

  const roleLabel = me.role === 'admin' ? 'Administrator' : me.role === 'merchant' ? 'Penjual (Merchant)' : 'Pembeli Civitas';

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      {/* Breadcrumb Header */}
      <div>
        <nav aria-label="Breadcrumb" style={{ fontSize: '13px', color: 'var(--muted)', display: 'flex', gap: 8, marginBottom: 'var(--space-2)' }}>
          <Link to="/">Beranda</Link>
          <span>/</span>
          <span style={{ color: 'var(--unida-text)', fontWeight: 600 }}>Pengaturan Akun</span>
        </nav>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Profil & Akun Saya</h1>
      </div>

      {/* User Header Card with Dynamic Avatar */}
      <div
        className="card"
        style={{
          padding: 'var(--space-6)',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-5)',
          background: 'linear-gradient(135deg, var(--surface) 0%, var(--surface-muted) 100%)',
          flexWrap: 'wrap',
        }}
      >
        {/* Avatar Display */}
        <div style={{ position: 'relative', width: 84, height: 84, flexShrink: 0 }}>
          {me.avatar_url ? (
            <img
              src={me.avatar_url}
              alt={me.full_name}
              style={{
                width: 84,
                height: 84,
                borderRadius: '50%',
                objectFit: 'cover',
                border: '3px solid var(--unida-gold)',
                background: 'var(--surface)',
                boxShadow: 'var(--shadow-sm)',
              }}
              onError={(e) => {
                (e.currentTarget as HTMLElement).style.display = 'none';
                const fb = e.currentTarget.nextElementSibling as HTMLElement;
                if (fb) fb.style.display = 'flex';
              }}
            />
          ) : null}
          <div
            style={{
              width: 84,
              height: 84,
              borderRadius: '50%',
              background: 'var(--unida-navy)',
              color: 'var(--surface)',
              border: '3px solid var(--unida-gold)',
              display: me.avatar_url ? 'none' : 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '32px',
              fontWeight: 800,
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            {me.full_name.charAt(0).toUpperCase()}
          </div>
        </div>

        {/* User Info & Photo Action Buttons */}
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: '20px', margin: 0, color: 'var(--unida-navy)' }}>{me.full_name}</h2>
            <Badge variant={me.role === 'admin' ? 'gold' : me.role === 'merchant' ? 'info' : 'muted'}>
              {roleLabel}
            </Badge>
          </div>
          <div style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
            {me.email}
          </div>

          <div style={{ display: 'flex', gap: 8, marginTop: 'var(--space-3)', flexWrap: 'wrap' }}>
            <Button variant="secondary" size="sm" onClick={handleOpenAvatarModal}>
              Ganti Foto Profil
            </Button>
            {Boolean(me.avatar_url) && (
              <Button variant="ghost" size="sm" onClick={handleRemoveAvatar} style={{ color: 'var(--danger)' }}>
                Hapus Foto
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Role Transition: Merchant Section */}
      {me.hasStore ? (
        <div
          className="card"
          style={{
            padding: 'var(--space-5)',
            border: '1.5px solid var(--unida-gold)',
            background: 'linear-gradient(135deg, var(--gold-soft) 0%, var(--surface) 100%)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ flex: 1, minWidth: 260 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--unida-navy)' }}>
                <StoreIcon size={20} />
                <h3 style={{ fontSize: '17px', margin: 0, fontWeight: 700 }}>Panel Penjual (Merchant Centre)</h3>
                <Badge variant="gold">Toko Terverifikasi</Badge>
              </div>
              <p style={{ fontSize: '13px', color: 'var(--unida-text)', margin: '6px 0 0 0', lineHeight: 1.5 }}>
                Beralih ke antarmuka penjual untuk mengelola etalase produk, menyesuaikan stok varian, dan memproses pesanan COD masuk toko Anda.
              </p>
            </div>
            <Button
              variant="primary"
              size="md"
              onClick={() => {
                setSellerMode(true);
                nav('/merchant');
              }}
            >
              Masuk ke Panel Merchant
            </Button>
          </div>

          {/* Merchant Quick Shortcuts */}
          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              marginTop: 'var(--space-4)',
              paddingTop: 'var(--space-3)',
              borderTop: '1px solid rgba(212, 175, 55, 0.25)',
            }}
          >
            <Link
              to="/merchant/products"
              onClick={() => setSellerMode(true)}
              className="btn btn-sm btn-ghost"
              style={{ fontSize: '12px', border: '1px solid var(--border)', background: 'var(--surface)' }}
            >
              Daftar Produk Toko
            </Link>
            <Link
              to="/merchant/orders"
              onClick={() => setSellerMode(true)}
              className="btn btn-sm btn-ghost"
              style={{ fontSize: '12px', border: '1px solid var(--border)', background: 'var(--surface)' }}
            >
              Pesanan Masuk
            </Link>
            <Link
              to="/merchant/store"
              onClick={() => setSellerMode(true)}
              className="btn btn-sm btn-ghost"
              style={{ fontSize: '12px', border: '1px solid var(--border)', background: 'var(--surface)' }}
            >
              Pengaturan Toko
            </Link>
          </div>
        </div>
      ) : (
        <div className="card" style={{ padding: 'var(--space-5)', background: 'var(--gold-soft)', borderColor: 'var(--unida-gold)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <strong style={{ color: 'var(--unida-navy)', fontSize: '15px' }}>Ingin Berjualan di SOUQNA?</strong>
              <div style={{ fontSize: '13px', color: 'var(--unida-text)', marginTop: 2 }}>
                Buka toko kampus Anda gratis dan pasarkan produk ke seluruh civitas akademika UNIDA Gontor.
              </div>
            </div>
            <Link to="/become-merchant">
              <Button variant="gold" size="sm">
                Buka Toko Sekarang
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* Role Transition: Admin Section (Only for Role Admin) */}
      {me.role === 'admin' && (
        <div
          className="card"
          style={{
            padding: 'var(--space-5)',
            border: '1.5px solid var(--unida-navy)',
            background: 'linear-gradient(135deg, rgba(11, 42, 74, 0.05) 0%, var(--surface) 100%)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ flex: 1, minWidth: 260 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--unida-navy)' }}>
                <ShieldIcon size={20} />
                <h3 style={{ fontSize: '17px', margin: 0, fontWeight: 700 }}>Panel Administrator SOUQNA</h3>
                <Badge variant="gold">Hak Akses Penuh</Badge>
              </div>
              <p style={{ fontSize: '13px', color: 'var(--muted)', margin: '6px 0 0 0', lineHeight: 1.5 }}>
                Pusat kendali operasional marketplace kampus untuk moderasi toko merchant, manajemen kategori, verifikasi produk, audit log, dan voucher diskon.
              </p>
            </div>
            <Button
              variant="gold"
              size="md"
              onClick={() => nav('/admin')}
            >
              Masuk ke Panel Admin
            </Button>
          </div>

          {/* Admin Navigation Quick Shortcuts */}
          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              marginTop: 'var(--space-4)',
              paddingTop: 'var(--space-3)',
              borderTop: '1px solid var(--border)',
            }}
          >
            <Link to="/admin/users" className="btn btn-sm btn-ghost" style={{ fontSize: '12px', border: '1px solid var(--border)', background: 'var(--surface)' }}>
              Pengguna
            </Link>
            <Link to="/admin/stores" className="btn btn-sm btn-ghost" style={{ fontSize: '12px', border: '1px solid var(--border)', background: 'var(--surface)' }}>
              Toko Merchant
            </Link>
            <Link to="/admin/products" className="btn btn-sm btn-ghost" style={{ fontSize: '12px', border: '1px solid var(--border)', background: 'var(--surface)' }}>
              Produk
            </Link>
            <Link to="/admin/categories" className="btn btn-sm btn-ghost" style={{ fontSize: '12px', border: '1px solid var(--border)', background: 'var(--surface)' }}>
              Kategori
            </Link>
            <Link to="/admin/orders" className="btn btn-sm btn-ghost" style={{ fontSize: '12px', border: '1px solid var(--border)', background: 'var(--surface)' }}>
              Pesanan
            </Link>
            <Link to="/admin/vouchers" className="btn btn-sm btn-ghost" style={{ fontSize: '12px', border: '1px solid var(--border)', background: 'var(--surface)' }}>
              Voucher
            </Link>
            <Link to="/admin/audit-logs" className="btn btn-sm btn-ghost" style={{ fontSize: '12px', border: '1px solid var(--border)', background: 'var(--surface)' }}>
              Audit Log
            </Link>
          </div>
        </div>
      )}

      {/* Personal Info & Delivery Location Form */}
      <div className="card">
        <div className="card-header">
          <h2 style={{ fontSize: '16px', margin: 0 }}>Informasi Pribadi & Pengiriman</h2>
        </div>
        <form onSubmit={handleSave} className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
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

      {/* Account Danger Zone / Logout */}
      <div className="card" style={{ padding: 'var(--space-4)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <strong style={{ fontSize: '14px', color: 'var(--unida-navy)' }}>Sesi Akun</strong>
            <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--muted)' }}>
              Keluar dari akun ini pada perangkat yang sedang digunakan.
            </p>
          </div>
          <Button variant="danger" size="sm" onClick={handleLogout}>
            Keluar Akun
          </Button>
        </div>
      </div>

      {/* Modal Dialog Avatar Picker */}
      <Modal
        isOpen={isAvatarModalOpen}
        onClose={() => setIsAvatarModalOpen(false)}
        title="Pilih atau Ganti Foto Profil"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, width: '100%' }}>
            <Button variant="secondary" size="sm" onClick={() => setIsAvatarModalOpen(false)}>
              Batal
            </Button>
            <Button variant="primary" size="sm" onClick={handleApplyAvatar} loading={savingAvatar}>
              Terapkan Foto
            </Button>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          {/* Preview Selected Avatar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              padding: 'var(--space-3)',
              background: 'var(--surface-muted)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
            }}
          >
            <div style={{ width: 64, height: 64, flexShrink: 0 }}>
              {selectedAvatar ? (
                <img
                  src={selectedAvatar}
                  alt="Pratinjau Avatar"
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: '50%',
                    objectFit: 'cover',
                    border: '2px solid var(--unida-gold)',
                    background: 'var(--surface)',
                  }}
                />
              ) : (
                <div
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: '50%',
                    background: 'var(--unida-navy)',
                    color: 'var(--surface)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '24px',
                    fontWeight: 700,
                  }}
                >
                  {me.full_name.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div>
              <strong style={{ fontSize: '14px', color: 'var(--unida-navy)' }}>Pratinjau Foto Profil</strong>
              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: 'var(--muted)' }}>
                Foto ini akan terlihat pada bilah navigasi dan interaksi akun Anda.
              </p>
            </div>
          </div>

          {/* Section: Mock Civitas Avatars */}
          <div>
            <h4 style={{ fontSize: '14px', margin: '0 0 var(--space-2) 0', color: 'var(--unida-navy)' }}>
              Koleksi Avatar Civitas Akademika UNIDA
            </h4>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(95px, 1fr))',
                gap: 12,
              }}
            >
              {MOCK_AVATARS.map((av) => {
                const isSelected = selectedAvatar === av.url;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setSelectedAvatar(av.url)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 6,
                      padding: '8px 4px',
                      background: isSelected ? 'var(--gold-soft)' : 'var(--surface)',
                      border: isSelected ? '2px solid var(--unida-gold)' : '1px solid var(--border)',
                      borderRadius: 'var(--radius-md)',
                      cursor: 'pointer',
                      transition: 'all var(--transition-fast)',
                      position: 'relative',
                    }}
                    aria-label={`Pilih ${av.label}`}
                  >
                    <img
                      src={av.url}
                      alt={av.label}
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: '50%',
                        border: isSelected ? '2px solid var(--unida-navy)' : '1px solid var(--border)',
                      }}
                    />
                    <span style={{ fontSize: '11px', textAlign: 'center', color: 'var(--unida-navy)', fontWeight: isSelected ? 700 : 500, lineHeight: 1.2 }}>
                      {av.label}
                    </span>
                    {isSelected && (
                      <div
                        style={{
                          position: 'absolute',
                          top: 4,
                          right: 4,
                          background: 'var(--unida-gold)',
                          color: 'var(--unida-navy)',
                          borderRadius: '50%',
                          width: 16,
                          height: 16,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <CheckIcon size={12} />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section: Custom File Upload */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 'var(--space-3)' }}>
            <h4 style={{ fontSize: '14px', margin: '0 0 var(--space-2) 0', color: 'var(--unida-navy)' }}>
              Atau Unggah Foto dari Perangkat
            </h4>
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleFileUpload}
            />
            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                Pilih File Gambar...
              </Button>
              <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                Maksimal 2 MB (PNG, JPG, SVG)
              </span>
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
