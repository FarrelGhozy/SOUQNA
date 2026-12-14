import { useCallback, useEffect, useState } from 'react';
import { Alert } from '../../components/ui/Alert.js';
import { Badge } from '../../components/ui/Badge.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { ConfirmModal } from '../../components/ui/ConfirmModal.js';
import { DataTable, type DataTableColumn } from '../../components/ui/DataTable.js';
import { Input } from '../../components/ui/Input.js';
import { Modal } from '../../components/ui/Modal.js';
import { adminService } from '../../services/admin.service.js';
import { useToast } from '../../stores/useUIStore.js';
import type { Category } from '../../types/index.js';

export function AdminCategoriesPage() {
  const toast = useToast();
  const [cats, setCats] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [adding, setAdding] = useState(false);

  const [renameTarget, setRenameTarget] = useState<Category | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [renaming, setRenaming] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const reload = useCallback(async () => {
    const list = await adminService.getAdminCategories();
    setCats(list);
  }, []);

  useEffect(() => {
    let active = true;
    void adminService
      .getAdminCategories()
      .then((list) => {
        if (!active) return;
        setCats(list);
        setErr(null);
      })
      .catch((e) => {
        if (active) setErr(e instanceof Error ? e.message : 'Gagal memuat kategori.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    try {
      await adminService.createCategory({ name: name.trim(), description: desc.trim() || undefined });
      setName('');
      setDesc('');
      toast.success('Kategori baru berhasil ditambahkan!');
      await reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal menambahkan kategori.');
    } finally {
      setAdding(false);
    }
  };

  const handleToggleActive = async (c: Category) => {
    try {
      await adminService.updateCategory(c.id, { is_active: !c.is_active });
      toast.info(`Kategori "${c.name}" ${!c.is_active ? 'diaktifkan' : 'dinonaktifkan'}.`);
      await reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal mengubah status kategori.');
    }
  };

  const handleConfirmRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget) return;
    const trimmed = renameInput.trim();
    if (!trimmed || trimmed === renameTarget.name) {
      setRenameTarget(null);
      return;
    }
    setRenaming(true);
    try {
      await adminService.updateCategory(renameTarget.id, { name: trimmed });
      toast.success('Nama kategori diperbarui.');
      setRenameTarget(null);
      await reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal mengubah nama kategori.');
    } finally {
      setRenaming(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await adminService.deleteCategory(deleteTarget.id);
      toast.info(`Kategori "${deleteTarget.name}" dinonaktifkan.`);
      setDeleteTarget(null);
      await reload();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Gagal menghapus kategori.');
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<Category>[] = [
    {
      key: 'name',
      header: 'Nama Kategori',
      render: (c) => <strong style={{ color: 'var(--unida-navy)' }}>{c.name}</strong>,
    },
    {
      key: 'slug',
      header: 'Slug URL',
      render: (c) => (
        <code style={{ fontSize: '12px', background: 'var(--surface-muted)', padding: '2px 6px', borderRadius: 4 }}>
          {c.slug}
        </code>
      ),
    },
    {
      key: 'description',
      header: 'Deskripsi',
      render: (c) => <span style={{ color: 'var(--muted)', fontSize: '13px' }}>{c.description || '—'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => (
        <Badge variant={c.is_active ? 'success' : 'muted'}>{c.is_active ? 'Aktif' : 'Nonaktif'}</Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Aksi',
      align: 'right',
      render: (c) => (
        <div style={{ display: 'inline-flex', gap: 6 }}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setRenameTarget(c);
              setRenameInput(c.name);
            }}
          >
            Ubah Nama
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => void handleToggleActive(c)}
          >
            {c.is_active ? 'Nonaktifkan' : 'Aktifkan'}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setDeleteTarget(c)}
            style={{ color: 'var(--danger)' }}
          >
            Hapus
          </Button>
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
              { label: 'Manajemen Kategori' },
            ]}
          />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>Kelola Kategori ({cats.length})</h1>
        <p style={{ color: 'var(--muted)', fontSize: '14px', marginTop: 4 }}>
          Kategori produk yang tersedia di katalog publik SOUQNA
        </p>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      <div className="card">
        <div className="card-header">
          <h2 style={{ fontSize: '16px', margin: 0 }}>+ Tambah Kategori Baru</h2>
        </div>
        <form
          onSubmit={(e) => void handleAddCategory(e)}
          className="card-body"
          style={{ display: 'grid', gridTemplateColumns: '1fr 2fr auto', gap: 12, alignItems: 'end' }}
        >
          <Input
            label="Nama Kategori *"
            placeholder="Cth: Percetakan & Fotokopi"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Input
            label="Deskripsi Kategori"
            placeholder="Deskripsi singkat jenis produk..."
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
          <div style={{ paddingBottom: 'var(--space-4)' }}>
            <Button type="submit" variant="primary" size="md" loading={adding} disabled={!name.trim()}>
              Simpan
            </Button>
          </div>
        </form>
      </div>

      <DataTable
        data={cats}
        columns={columns}
        rowKey={(c) => c.id}
        loading={loading}
        emptyTitle="Belum Ada Kategori"
        emptyDescription="Tambahkan kategori produk pertama melalui formulir di atas."
      />

      {renameTarget && (
        <Modal
          isOpen={true}
          onClose={() => !renaming && setRenameTarget(null)}
          title="Ubah Nama Kategori"
          size="sm"
        >
          <form onSubmit={(e) => void handleConfirmRename(e)}>
            <Input
              label="Nama Kategori Baru"
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
              required
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 'var(--space-4)' }}>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setRenameTarget(null)}
                disabled={renaming}
              >
                Batal
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={renaming}
                disabled={!renameInput.trim()}
              >
                Simpan Nama
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {deleteTarget && (
        <ConfirmModal
          isOpen={true}
          onClose={() => setDeleteTarget(null)}
          onConfirm={handleConfirmDelete}
          title="Nonaktifkan Kategori"
          description={`Hapus atau nonaktifkan kategori "${deleteTarget.name}"?`}
          confirmLabel="Nonaktifkan"
          variant="danger"
          loading={deleting}
        />
      )}
    </div>
  );
}
