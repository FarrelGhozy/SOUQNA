import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ImageUploadField } from '../../components/common/ImageUploadField.js';
import { Alert } from '../../components/ui/Alert.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { StoreIcon } from '../../components/ui/Icons.js';
import { Input, Textarea } from '../../components/ui/Input.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import { merchantService } from '../../services/merchant.service.js';
import { useAuthStore } from '../../stores/useAuthStore.js';
import { useToast } from '../../stores/useUIStore.js';
import type { Store } from '../../types/index.js';

export function BecomeMerchantPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const setSellerMode = useAuthStore((s) => s.setSellerMode);
  const setSessionFromExternal = useAuthStore((s) => s.setSessionFromExternal);

  const [existing, setExisting] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [logo, setLogo] = useState('');
  const [pickup, setPickup] = useState('');
  const [deliv, setDeliv] = useState(true);
  const [fee, setFee] = useState('5000');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    let active = true;
    void merchantService
      .getMyStore()
      .then((store) => {
        if (active) setExisting(store);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div style={{ maxWidth: 640, margin: '0 auto' }}>
        <Skeleton height={280} borderRadius="var(--radius-lg)" />
      </div>
    );
  }

  if (existing) {
    return (
      <div style={{ maxWidth: 640, margin: 'var(--space-6) auto' }}>
        <div className="card" style={{ padding: 'var(--space-6)', textAlign: 'center' }}>
          <div style={{ color: 'var(--unida-blue)', marginBottom: 'var(--space-2)' }}>
            <StoreIcon size={36} />
          </div>
          <h1 style={{ fontSize: '22px', color: 'var(--unida-navy)' }}>Anda Sudah Memiliki Toko</h1>
          <p style={{ color: 'var(--muted)', fontSize: '14px', margin: 'var(--space-2) 0 var(--space-4) 0' }}>
            Akun Anda terhubung dengan toko <strong>{existing.name}</strong>. Sistem saat ini membatasi 1 toko per akun.
          </p>
          <Link to="/merchant" onClick={() => setSellerMode(true)}>
            <Button type="button" variant="primary">Buka Dashboard Merchant</Button>
          </Link>
        </div>
      </div>
    );
  }

  const handleRegisterStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErr('Nama toko wajib diisi.');
      return;
    }
    if (!pickup.trim()) {
      setErr('Lokasi pengambilan (pickup) wajib diisi.');
      return;
    }

    if (deliv) {
      const trimmedFee = fee.trim();
      const parsed = Number(trimmedFee);
      if (!trimmedFee || Number.isNaN(parsed) || parsed < 0) {
        setErr('Biaya pengantaran harus berupa angka valid (>= 0).');
        return;
      }
    }

    setBusy(true);
    setErr(null);
    try {
      await merchantService.createMyStore({
        name: name.trim(),
        description: desc.trim(),
        logo_url: logo.trim() || undefined,
        pickup_location: pickup.trim(),
        delivery_available: deliv,
        delivery_fee: deliv ? Math.floor(Number(fee.trim())) : 0,
      });
      setSessionFromExternal();
      setSellerMode(true);
      toast.success('Selamat! Toko merchant Anda berhasil didaftarkan.');
      navigate('/merchant');
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : 'Gagal membuat toko.';
      setErr(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <div>
        <div style={{ marginBottom: 'var(--space-2)' }}>
          <Breadcrumb items={[{ label: 'Beranda', to: '/' }, { label: 'Pendaftaran Merchant' }]} />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Buka Toko di SOUQNA</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          Mulai jual produk makanan, buku kuliah, kebutuhan asrama, alat tulis, atau cinderamata di kampus UNIDA Gontor
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      <div className="card">
        <div className="card-header">
          <h2 style={{ fontSize: '16px', margin: 0 }}>Formulir Pendaftaran Toko</h2>
        </div>
        <form
          onSubmit={(e) => void handleRegisterStore(e)}
          className="card-body"
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}
        >
          <Input
            label="Nama Toko *"
            placeholder="Cth: Kantin Berkah Asrama, Percetakan Mahasiswa..."
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <Textarea
            label="Deskripsi Toko Singkat"
            placeholder="Jelaskan produk apa yang Anda jual..."
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />

          <ImageUploadField
            label="Logo Toko (Opsional)"
            value={logo}
            preset="storeLogo"
            folder="stores"
            previewShape="circle"
            previewSize={72}
            disabled={busy}
            onChange={setLogo}
            onBusyChange={setUploading}
            helperText="Ditampilkan pada halaman toko, kartu penjual di detail produk, dan panel admin."
          />

          <Input
            label="Lokasi Pengambilan Fisik (Pickup) *"
            placeholder="Cth: Kantin Gedung Terpadu Lt. 1 Meja No. 4"
            value={pickup}
            onChange={(e) => setPickup(e.target.value)}
            helperText="Titik tetap tempat pembeli bisa mengambil pesanan langsung"
            required
          />

          <div style={{ background: 'var(--surface-muted)', padding: 'var(--space-4)', borderRadius: 'var(--radius-md)' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600, fontSize: '14px' }}>
              <input
                type="checkbox"
                checked={deliv}
                onChange={(e) => setDeliv(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: 'var(--unida-blue)' }}
              />
              <span>Sedia Layanan Antar ke Titik Kampus (Merchant Delivery)</span>
            </label>

            {deliv && (
              <div style={{ marginTop: 'var(--space-3)' }}>
                <Input
                  label="Tarif Ongkos Kirim Antar (Rp)"
                  type="number"
                  min={0}
                  step={500}
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  helperText="Biaya antar per pesanan (masukkan 0 untuk gratis ongkir)"
                />
              </div>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-2)' }}>
            <Button type="submit" variant="primary" size="lg" loading={busy} disabled={uploading}>
              Daftarkan Toko Sekarang
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
