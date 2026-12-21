import type { Category, Product, ProductVariant, Review, Store } from '../../types/index.js';

type RawRecord = Record<string, unknown>;

function asRec(val: unknown): RawRecord {
  return val && typeof val === 'object' ? (val as RawRecord) : {};
}

export function mapCategoryFromBackend(raw: unknown): Category {
  const c = asRec(raw);
  return {
    id: String(c.id ?? ''),
    name: String(c.name ?? ''),
    slug: String(c.slug ?? ''),
    description: c.description ? String(c.description) : undefined,
    is_active: Boolean(c.is_active ?? c.isActive ?? true),
  };
}

export function mapStoreFromBackend(raw: unknown): Store {
  const s = asRec(raw);
  const statusRaw = String(s.status ?? 'active').toLowerCase();
  const status: Store['status'] =
    statusRaw === 'inactive' || statusRaw === 'suspended' ? statusRaw : 'active';

  return {
    id: String(s.id ?? ''),
    owner_id: String(s.owner_id ?? s.ownerId ?? ''),
    name: String(s.name ?? ''),
    slug: String(s.slug ?? ''),
    description: String(s.description ?? ''),
    logo_url: s.logo_url ?? s.logoUrl ? String(s.logo_url ?? s.logoUrl) : undefined,
    pickup_location: String(s.pickup_location ?? s.pickupLocation ?? ''),
    delivery_available: Boolean(s.delivery_available ?? s.deliveryAvailable),
    delivery_fee: Number(s.delivery_fee ?? s.deliveryFee ?? 0),
    status,
  };
}

export function mapVariantFromBackend(raw: unknown, productId = ''): ProductVariant {
  const v = asRec(raw);
  const label = String(v.label ?? v.name ?? 'Standar');
  const rawOpts = v.options ?? v.options_json;
  const options: Record<string, string> =
    rawOpts && typeof rawOpts === 'object' && !Array.isArray(rawOpts)
      ? Object.fromEntries(
          Object.entries(rawOpts as Record<string, unknown>).map(([k, val]) => [k, String(val)])
        )
      : { varian: label };

  return {
    id: String(v.id ?? ''),
    product_id: String(v.product_id ?? v.productId ?? productId),
    sku: v.sku ? String(v.sku) : undefined,
    label,
    options,
    price: Number(v.price ?? 0),
    stock_quantity: Number(v.stock_quantity ?? v.stockQuantity ?? 0),
    is_active: Boolean(v.is_active ?? v.isActive ?? true),
  };
}

export function mapProductFromBackend(raw: unknown): Product {
  const p = asRec(raw);
  const prodId = String(p.id ?? '');
  const images = Array.isArray(p.images) ? p.images : [];
  const firstImg = images.length > 0 ? asRec(images[0]) : {};
  const imgUrl = String(
    p.image_url ?? p.imageUrl ?? firstImg.image_url ?? firstImg.imageUrl ?? ''
  );

  const storeRec = asRec(p.store);
  const catRec = asRec(p.category);
  const statusRaw = String(p.status ?? 'published').toLowerCase();
  const status: Product['status'] =
    statusRaw === 'draft' || statusRaw === 'hidden' || statusRaw === 'suspended'
      ? statusRaw
      : 'published';

  const variantsRaw = Array.isArray(p.variants) ? p.variants : [];

  return {
    id: prodId,
    store_id: String(p.store_id ?? p.storeId ?? storeRec.id ?? ''),
    category_id: String(p.category_id ?? p.categoryId ?? catRec.id ?? ''),
    name: String(p.name ?? ''),
    slug: String(p.slug ?? ''),
    description: String(p.description ?? ''),
    status,
    image_url: imgUrl || '/placeholder.svg',
    rating: Number(p.rating ?? p.avg_rating ?? 0),
    review_count: Number(p.review_count ?? p.reviewCount ?? 0),
    created_at: String(p.created_at ?? p.createdAt ?? new Date().toISOString()),
    variants: variantsRaw.map((v) => mapVariantFromBackend(v, prodId)),
  };
}

export function mapReviewFromBackend(raw: unknown, fallbackProductId = ''): Review {
  const r = asRec(raw);
  return {
    id: String(r.id ?? ''),
    order_item_id: String(r.order_item_id ?? r.orderItemId ?? ''),
    product_id: String(r.product_id ?? r.productId ?? fallbackProductId),
    buyer_id: String(r.buyer_id ?? r.buyerId ?? r.display_name ?? 'civitas'),
    rating: Number(r.rating ?? 5),
    review_text:
      r.review_text ?? r.reviewText
        ? String(r.review_text ?? r.reviewText)
        : undefined,
    created_at: String(r.created_at ?? r.createdAt ?? new Date().toISOString()),
  };
}
