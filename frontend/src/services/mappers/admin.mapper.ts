import type { AdminAuditLog, AdminStoreItem, Voucher } from '../../types/index.js';

type RawRecord = Record<string, unknown>;

function asRec(val: unknown): RawRecord {
  return val && typeof val === 'object' ? (val as RawRecord) : {};
}

export function mapAdminStoreFromBackend(raw: unknown): AdminStoreItem {
  const s = asRec(raw);
  const owner = asRec(s.owner);
  const profile = asRec(owner.profile);
  const count = asRec(s['_count']);
  const statusRaw = String(s.status ?? 'active').toLowerCase();
  const status: AdminStoreItem['status'] =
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
    owner_name: String(s.owner_name ?? profile.fullName ?? owner.email ?? 'Civitas UNIDA'),
    owner_email: String(s.owner_email ?? owner.email ?? ''),
    products_count: Number(s.total_products ?? count.products ?? 0),
    orders_count: Number(s.total_orders ?? count.orders ?? 0),
  };
}

export function mapVoucherFromBackend(raw: unknown): Voucher {
  const v = asRec(raw);
  const dtype = String(v.discount_type ?? v.discountType ?? '').toLowerCase();
  const maxDisc = v.maximum_discount ?? v.maximumDiscount;
  const limit = v.usage_limit ?? v.usageLimit;
  const used = v.used_count ?? v.usedCount;

  return {
    id: String(v.id ?? ''),
    code: String(v.code ?? ''),
    description: String(v.description ?? ''),
    discount_type: dtype === 'percentage' ? 'percentage' : 'fixed_amount',
    discount_value: Number(v.discount_value ?? v.discountValue ?? 0),
    minimum_subtotal: Number(v.minimum_subtotal ?? v.minimumSubtotal ?? 0),
    maximum_discount: maxDisc != null ? Number(maxDisc) : undefined,
    usage_limit: limit != null ? Number(limit) : undefined,
    used_count: used != null ? Number(used) : 0,
    starts_at: String(v.starts_at ?? v.startsAt ?? ''),
    ends_at: String(v.ends_at ?? v.endsAt ?? ''),
    is_active: Boolean(v.is_active ?? v.isActive ?? true),
  };
}

export function mapAuditLogFromBackend(raw: unknown): AdminAuditLog {
  const l = asRec(raw);
  const metadata = l.metadata && typeof l.metadata === 'object'
    ? (l.metadata as Record<string, unknown>)
    : undefined;

  return {
    id: String(l.id ?? ''),
    admin_user_id: String(l.admin_user_id ?? l.adminUserId ?? l.admin_name ?? 'admin'),
    admin_name: l.admin_name ? String(l.admin_name) : undefined,
    action: String(l.action ?? ''),
    target_type: String(l.target_type ?? l.targetType ?? ''),
    target_id: String(l.target_id ?? l.targetId ?? ''),
    metadata,
    created_at: String(l.created_at ?? l.createdAt ?? new Date().toISOString()),
  };
}
