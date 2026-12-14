import { useEffect, useState } from 'react';
import { Alert } from '../../components/ui/Alert.js';
import { Badge } from '../../components/ui/Badge.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable.js';
import { adminService } from '../../services/admin.service.js';
import type { AdminAuditLog } from '../../types/index.js';
import { formatDateWIB } from '../../utils/format.js';

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void adminService
      .getAuditLogs()
      .then((res) => {
        if (!active) return;
        setLogs(res);
        setErr(null);
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : 'Gagal memuat log audit.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const columns: DataTableColumn<AdminAuditLog>[] = [
    {
      key: 'time',
      header: 'Waktu (WIB)',
      render: (l) => (
        <span style={{ fontSize: '12px', color: 'var(--muted)', whiteSpace: 'nowrap' }}>
          {formatDateWIB(l.created_at)} WIB
        </span>
      ),
    },
    {
      key: 'admin',
      header: 'Administrator',
      render: (l) => <Badge variant="muted">{l.admin_user_id}</Badge>,
    },
    {
      key: 'action',
      header: 'Tindakan / Aksi',
      render: (l) => <strong style={{ color: 'var(--unida-navy)' }}>{l.action}</strong>,
    },
    {
      key: 'target',
      header: 'Entitas Sasaran',
      render: (l) => (
        <code style={{ fontSize: '12px', background: 'var(--surface-muted)', padding: '2px 6px', borderRadius: 4 }}>
          {l.target_type}/{l.target_id}
        </code>
      ),
    },
    {
      key: 'metadata',
      header: 'Metadata',
      render: (l) =>
        l.metadata ? (
          <pre
            style={{
              margin: 0,
              fontSize: '11px',
              background: 'var(--surface-muted)',
              padding: '4px 8px',
              borderRadius: 4,
              maxHeight: 60,
              overflow: 'auto',
            }}
          >
            {JSON.stringify(l.metadata)}
          </pre>
        ) : (
          <span style={{ color: 'var(--muted)', fontSize: '12px' }}>—</span>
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
              { label: 'Log Audit' },
            ]}
          />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Catatan Aktivitas &amp; Audit Log ({logs.length})</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          Rekam jejak tindakan administratif, perubahan status produk, kategori, dan voucher
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      <DataTable
        data={logs}
        columns={columns}
        rowKey={(l) => l.id}
        loading={loading}
        emptyTitle="Belum Ada Log Audit"
        emptyDescription="Belum ada catatan aktivitas administratif yang terekam."
      />
    </div>
  );
}
