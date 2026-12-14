import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SafeImage } from '../../components/common/SafeImage.js';
import { Alert } from '../../components/ui/Alert.js';
import { Breadcrumb } from '../../components/ui/Breadcrumb.js';
import { Button } from '../../components/ui/Button.js';
import { Input } from '../../components/ui/Input.js';
import { Select } from '../../components/ui/Select.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import { Textarea } from '../../components/ui/Textarea.js';
import {
  ProductVariantEditor,
  type VariantDraft,
} from '../../features/merchant/components/ProductVariantEditor.js';
import { catalogService } from '../../services/catalog.service.js';
import { merchantService } from '../../services/merchant.service.js';
import { useToast } from '../../stores/useUIStore.js';
import type { Category } from '../../types/index.js';

export function MerchantProductFormPage() {
  const { productId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const isNew = !productId;

  const [cats, setCats] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [cat, setCat] = useState('');
  const [desc, setDesc] = useState('');
  const [status, setStatus] = useState<'draft' | 'published' | 'hidden'>('published');
  const [img, setImg] = useState('');
  const [vars, setVars] = useState<VariantDraft[]>([
    { label: 'Standar', price: '10000', stock: '10' },
  ]);
  const [loading, setLoading] = useState(!isNew);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    void (async () => {
      try {
        const categories = await catalogService.getCategories();
        if (!active) return;
        setCats(categories);
        setCat((prev) => prev || categories[0]?.id || '');

        if (!isNew && productId) {
          const mine = await merchantService.getMyProducts();
          if (!active) return;
          const product = mine.find((x) => x.id === productId);
          if (!product) {
            setErr('Produk tidak ditemukan atau bukan milik tokomu.');
            return;
          }
          setName(product.name);
          setCat(product.category_id);
          setDesc(product.description);
          setStatus(product.status === 'suspended' ? 'hidden' : product.status);
          setImg(product.image_url);
          setVars(
            product.variants.map((v) => ({
              id: v.id,
              label: v.label,
              price: String(v.price),
              stock: String(v.stock_quantity),
            }))
          );
        }
      } catch (e) {
        if (active) setErr(e instanceof Error ? e.message : 'Gagal memuat produk.');
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [isNew, productId]);

  const addVariantRow = () => {
    setVars((prev) => [...prev, { label: '', price: '', stock: '' }]);
  };

  const updateVariantRow = (index: number, patch: Partial<VariantDraft>) => {
    setVars((prev) => prev.map((row, idx) => (idx === index ? { ...row, ...patch } : row)));
  };

  const removeVariantRow = (index: number) => {
    if (vars.length <= 1) {
      toast.warning('Produk minimal harus memiliki 1 varian.');
      return;
    }
    setVars((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErr('Nama produk wajib diisi.');
      return;
    }
    if (
      vars.some(
        (v) =>
          !v.label.trim() ||
          Number.isNaN(Number(v.price)) ||
          Number(v.price) < 0 ||
          Number.isNaN(Number(v.stock)) ||
          Number(v.stock) < 0
      )
    ) {
      setErr('Pastikan semua varian memiliki label nama, harga valid (≥0), dan stok valid (≥0).');
      return;
    }

    setBusy(true);
    setErr(null);
    try {
      const variantPayload = vars.map((v) => ({
        label: v.label.trim(),
        price: Math.max(0, Number(v.price) || 0),
        stock_quantity: Math.max(0, Math.floor(Number(v.stock) || 0)),
      }));

      if (isNew) {
        await merchantService.createMyProduct({
          name: name.trim(),
          category_id: cat,
          description: desc.trim(),
          status,
          image_url: img.trim() || '/placeholder.svg',
          variants: variantPayload,
        });
        toast.success(`Produk "${name}" berhasil ditambahkan!`);
      } else if (productId) {
        await merchantService.updateMyProduct(productId, {
          name: name.trim(),
          category_id: cat,
          description: desc.trim(),
          status,
          image_url: img.trim() || '/placeholder.svg',
        });
        for (const row of vars) {
          if (row.id) {
            await merchantService.updateMyVariant(row.id, {
              label: row.label.trim(),
              price: Math.max(0, Number(row.price) || 0),
              stock_quantity: Math.max(0, Math.floor(Number(row.stock) || 0)),
            });
          } else {
            await merchantService.createMyVariant(productId, {
              label: row.label.trim(),
              price: Math.max(0, Number(row.price) || 0),
              stock_quantity: Math.max(0, Math.floor(Number(row.stock) || 0)),
            });
          }
        }
        toast.success(`Produk "${name}" berhasil diperbarui!`);
      }
      navigate('/merchant/products');
    } catch (ex) {
      const msg = ex instanceof Error ? ex.message : 'Gagal menyimpan produk.';
      setErr(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <Skeleton height={200} borderRadius="var(--radius-lg)" />
        <Skeleton height={200} borderRadius="var(--radius-lg)" />
      </div>
    );
  }

  if (err && !isNew && !name) {
    return (
      <div style={{ maxWidth: 720, margin: 'var(--space-6) auto' }}>
        <Alert variant="danger">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{err}</span>
            <Link to="/merchant/products">
              <Button type="button" variant="secondary" size="sm">Kembali ke Daftar Produk</Button>
            </Link>
          </div>
        </Alert>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
      <div>
        <div style={{ marginBottom: 'var(--space-2)' }}>
          <Breadcrumb
            items={[
              { label: 'Dashboard Merchant', to: '/merchant' },
              { label: 'Produk Toko', to: '/merchant/products' },
              { label: isNew ? 'Tambah Produk' : 'Edit Produk' },
            ]}
          />
        </div>
        <h1 style={{ fontSize: '24px', margin: 0 }}>
          {isNew ? 'Tambah Produk Baru' : `Edit Produk: ${name}`}
        </h1>
      </div>

      {err && <Alert variant="danger">{err}</Alert>}

      <form onSubmit={(e) => void handleSave(e)} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
        <div className="card">
          <div className="card-header">
            <h2 style={{ fontSize: '16px', margin: 0 }}>1. Informasi Dasar Produk</h2>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <Input
              label="Nama Produk *"
              placeholder="Cth: Nasi Ayam Geprek Level 2 / Buku Al-Jawhar Jilid 1"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />

            <Select
              label="Kategori Produk *"
              value={cat}
              onChange={(e) => setCat(e.target.value)}
              options={cats.map((c) => ({ value: c.id, label: c.name }))}
            />

            <Textarea
              label="Deskripsi Lengkap"
              placeholder="Jelaskan spesifikasi, rasa, ukuran, atau ketentuan lainnya..."
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
            />

            <Select
              label="Status Publikasi"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'draft' | 'published' | 'hidden')}
              options={[
                { value: 'published', label: 'Tayang (Langsung tampil di katalog pembeli)' },
                { value: 'hidden', label: 'Disembunyikan (Hanya tersimpan di panel toko)' },
                { value: 'draft', label: 'Draf (Belum siap dijual)' },
              ]}
            />
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <h2 style={{ fontSize: '16px', margin: 0 }}>2. Foto Produk</h2>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <Input
              label="Tautan Gambar (URL Foto Produk)"
              placeholder="https://images.unsplash.com/..."
              value={img}
              onChange={(e) => setImg(e.target.value)}
              helperText="Gunakan URL gambar online; gambar akan otomatis dioptimalkan rasio 1:1"
            />

            {img.trim() && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 4 }}>
                <div
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: 'var(--radius-md)',
                    overflow: 'hidden',
                    background: 'var(--surface-muted)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <SafeImage
                    key={img}
                    src={img}
                    alt="Pratinjau produk"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
                <span style={{ fontSize: '13px', color: 'var(--muted)' }}>
                  Pratinjau tampilan foto produk
                </span>
              </div>
            )}
          </div>
        </div>

        <ProductVariantEditor
          variants={vars}
          onAdd={addVariantRow}
          onUpdate={updateVariantRow}
          onRemove={removeVariantRow}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <Link to="/merchant/products">
            <Button type="button" variant="secondary" size="lg">
              Batal
            </Button>
          </Link>
          <Button type="submit" variant="primary" size="lg" loading={busy}>
            {isNew ? 'Terbitkan Produk Baru' : 'Simpan Perubahan'}
          </Button>
        </div>
      </form>
    </div>
  );
}
