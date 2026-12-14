import { useCallback, useEffect, useState } from 'react';
import { Alert } from '../../components/ui/Alert.js';
import { Badge } from '../../components/ui/Badge.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable.js';
import { Input } from '../../components/ui/Input.js';
import { Select } from '../../components/ui/Select.js';
import { adminService } from '../../services/admin.service.js';
import { useToast } from '../../stores/useUIStore.js';
import type { Voucher } from '../../types/index.js';
import { formatIDR } from '../../utils/format.js';

const DAY_MS = 86_400_000;

export function AdminVouchersPage() {
  const toast = useToast();
  const [list, setList] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [code, setCode] = useState('');
  const [value, setValue] = useState('10000');
  const [min, setMin] = useState('50000');
  const [type, setType] = useState<'fixed_amount' | 'percentage'>('fixed_amount');
  const [creating, setCreating] = useState(false);

  const reload = useCallback(async () => {
    const vouchers = await adminService.getAdminVouchers();
    setList(vouchers);
    setNowMs(Date.now());
  }, []);

  useEffect(() => {
    let active = true;
    void adminService
      .getAdminVouchers()
      .then((vouchers) => {
        if (!active) return;
        setList(vouchers);
        setNowMs(Date.now());
        setErr(null);
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : 'Gagal memuat voucher.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setCreating(true);
    const now = Date.now();
    try {
      const v = await adminService.createVoucher({
        code: code.trim().toUpperCase(),
        discount_type: type,
        discount_value: Math.max(1, Number(value) || 0),
        minimum_subtotal: Math.max(0, Number(min) || 0),
        starts_at: new Date(now - DAY_MS).toISOString(),
        ends_at: new Date(now + DAY_MS * 30).toISOString(),
      });
      toast.success(`Voucher "${v.code}" berhasil diterbitkan!`);
      setCode('');
      await reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal membuat voucher.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleVoucher = async (v: Voucher) => {
    try {
      await adminService.updateVoucher(v.id, { is_active: !v.is_active });
      toast.info(`Status voucher "${v.code}" diperbarui.`);
      await reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal mengubah status voucher.');
    }
  };

  const columns: DataTableColumn<Voucher>[] = [
    {
      key: 'code',
      header: 'Kode Voucher',
      render: (v) => (
        <span
          style={{
            padding: '4px 10px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--gold-soft)',
            border: '1px solid var(--unida-gold)',
            fontWeight: 800,
            color: 'var(--unida-navy)',
            letterSpacing: '0.05em',
          }}
        >
          {v.code}
        </span>
      ),
    },
    {
      key: 'discount',
      header: 'Tipe & Nilai Diskon',
      render: (v) => (
        <strong style={{ color: 'var(--unida-navy)' }}>
          {v.discount_type === 'percentage' ? `${v.discount_value}%` : formatIDR(v.discount_value)}
        </strong>
      ),
    },
    {
      key: 'min',
      header: 'Syarat Min. Belanja',
      render: (v) => (
        <span style={{ fontSize: '13px', color: 'var(--muted)' }}>
          {v.minimum_subtotal === 0 ? 'Tanpa syarat' : formatIDR(v.minimum_subtotal)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status Kupon',
      render: (v) => {
        if (!v.is_active) return <Badge variant="muted">Nonaktif</Badge>;
        if (new Date(v.ends_at).getTime() < nowMs) return <Badge variant="danger">Kedaluwarsa</Badge>;
        return <Badge variant="success">Aktif</Badge>;
      },
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (v) => (
        <Button
          type="button"
          variant={v.is_active ? 'secondary' : 'primary'}
          size="sm"
          onClick={() => void handleToggleVoucher(v)}
        >
          {v.is_active ? 'Nonaktifkan' : 'Aktifkan'}
        </Button>
      ),
    },
  ];

  return (
    <div className="page-stack">
      <div>
        <div style={{ marginBottom: 'var(--space-2)' }}>
          <Breadcrumb
            items={[
              { label: 'Dashboard Admin', to: '/admin' },
              { label: 'Manajemen Voucher' },
            ]}
          />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Voucher Promo Kampus ({list.length})</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          Terbitkan kupon potongan harga belanja untuk civitas akademika UNIDA Gontor
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      <div className="card">
        <div className="card-header">
          <h2 style={{ fontSize: '16px', margin: 0 }}>+ Buat Voucher Promo Baru</h2>
        </div>
        <form
          onSubmit={(e) => void handleCreateVoucher(e)}
          className="card-body"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: 12,
            alignItems: 'end',
          }}
        >
          <Input
            label="Kode Voucher *"
            placeholder="Cth: UNIDABERKAH"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            required
          />

          <Select
            label="Tipe Potongan"
            value={type}
            onChange={(e) => setType(e.target.value as 'fixed_amount' | 'percentage')}
            options={[
              { value: 'fixed_amount', label: 'Nominal Tetap (Rp)' },
              { value: 'percentage', label: 'Persentase (%)' },
            ]}
          />

          <Input
            label={type === 'fixed_amount' ? 'Nominal Diskon (Rp)' : 'Persen Diskon (%)'}
            type="number"
            min={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            required
          />

          <Input
            label="Min. Belanja (Rp)"
            type="number"
            min={0}
            step={1000}
            value={min}
            onChange={(e) => setMin(e.target.value)}
            required
          />

          <div style={{ paddingBottom: 'var(--space-4)' }}>
            <Button type="submit" variant="primary" size="md" loading={creating} disabled={!code.trim()}>
              Terbitkan Voucher
            </Button>
          </div>
        </form>
      </div>

      <DataTable
        data={list}
        columns={columns}
        rowKey={(v) => v.id}
        loading={loading}
        emptyTitle="Belum Ada Voucher"
        emptyDescription="Terbitkan kupon diskon pertama Anda di atas."
      />
    </div>
  );
}
