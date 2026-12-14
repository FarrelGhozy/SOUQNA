import { useCallback, useEffect, useState } from 'react';
import { Alert } from '../../components/ui/Alert.js';
import { Avatar } from '../../components/ui/Avatar.js';
import { Badge } from '../../components/ui/Badge.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable.js';
import { Modal } from '../../components/ui/Modal.js';
import { adminService } from '../../services/admin.service.js';
import { useToast } from '../../stores/useUIStore.js';
import type { MockUser } from '../../types/index.js';

export function AdminUsersPage() {
  const toast = useToast();
  const [users, setUsers] = useState<MockUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [userToDelete, setUserToDelete] = useState<MockUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const reload = useCallback(async () => {
    const list = await adminService.getAdminUsers();
    setUsers(list);
  }, []);

  useEffect(() => {
    let active = true;
    void adminService
      .getAdminUsers()
      .then((list) => {
        if (!active) return;
        setUsers(list);
        setErr(null);
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : 'Gagal memuat pengguna.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSendRecovery = async (u: MockUser) => {
    setSendingId(u.id);
    try {
      const r = await adminService.sendPasswordRecovery(u.id);
      toast.success(r.message);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal mengirim link recovery.');
    } finally {
      setSendingId(null);
    }
  };

  const confirmDeleteUser = async () => {
    if (!userToDelete) return;
    setDeleting(true);
    try {
      const res = await adminService.deleteAdminUser(userToDelete.id);
      toast.success(res.message);
      setUserToDelete(null);
      await reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Gagal menghapus pengguna.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<MockUser>[] = [
    {
      key: 'name',
      header: 'Nama Pengguna',
      render: (u) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar key={u.avatar_url || u.id} src={u.avatar_url} name={u.full_name} size={32} />
          <strong style={{ color: 'var(--unida-navy)' }}>{u.full_name}</strong>
        </div>
      ),
    },
    {
      key: 'email',
      header: 'Alamat Email',
      render: (u) => u.email,
    },
    {
      key: 'role',
      header: 'Peran',
      render: (u) => (
        <Badge variant={u.role === 'admin' ? 'gold' : u.role === 'merchant' ? 'info' : 'muted'}>
          {u.role === 'admin' ? 'Admin' : u.role === 'merchant' ? 'Merchant' : 'Pembeli'}
        </Badge>
      ),
    },
    {
      key: 'store',
      header: 'Status Toko',
      render: (u) =>
        u.hasStore ? (
          <span style={{ fontSize: '13px', color: 'var(--success)' }}>✓ Ada Toko ({u.store_id})</span>
        ) : (
          <span style={{ fontSize: '13px', color: 'var(--muted)' }}>Tanpa Toko</span>
        ),
    },
    {
      key: 'actions',
      header: 'Aksi Akun',
      align: 'right',
      render: (u) => (
        <div style={{ display: 'inline-flex', gap: 6 }}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={sendingId === u.id}
            onClick={() => void handleSendRecovery(u)}
            title="Kirim tautan reset kata sandi ke email pengguna"
          >
            Reset Password
          </Button>
          {u.role !== 'admin' && (
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => setUserToDelete(u)}
              title="Hapus / Anonimisasi akun"
            >
              Hapus Akun
            </Button>
          )}
        </div>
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
              { label: 'Manajemen Pengguna' },
            ]}
          />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Pengguna Terdaftar ({users.length})</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          Kelola akun pengguna, peran sistem, dan kirimkan tautan pemulihan sandi
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      <DataTable
        data={users}
        columns={columns}
        rowKey={(u) => u.id}
        loading={loading}
        emptyTitle="Belum Ada Pengguna"
        emptyDescription="Belum ada pengguna terdaftar."
      />

      {userToDelete && (
        <Modal
          isOpen={true}
          onClose={() => !deleting && setUserToDelete(null)}
          title="Konfirmasi Penghapusan Akun"
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => setUserToDelete(null)}
                disabled={deleting}
              >
                Batal
              </Button>
              <Button
                type="button"
                variant="danger"
                size="md"
                loading={deleting}
                onClick={() => void confirmDeleteUser()}
              >
                Ya, Hapus &amp; Anonimkan
              </Button>
            </>
          }
        >
          <div>
            <Alert variant="warning">
              <strong>Perhatian: Konfirmasi Penonaktifan Akun Pengguna</strong>
              <p style={{ fontSize: '13px', margin: '4px 0 0 0' }}>
                Sesuai aturan keamanan bisnis SOUQNA, akun tidak dapat dihapus jika masih memiliki pesanan COD yang sedang berjalan. Jika disetujui, akun akan dinonaktifkan dan data pribadi dianonimisasi, namun riwayat transaksi selesai tetap tersimpan untuk audit.
              </p>
            </Alert>
            <p style={{ fontSize: '14px', margin: 'var(--space-3) 0 0 0' }}>
              Apakah Anda yakin ingin menonaktifkan akun <strong>{userToDelete.full_name}</strong> ({userToDelete.email})?
            </p>
          </div>
        </Modal>
      )}
    </div>
  );
}
