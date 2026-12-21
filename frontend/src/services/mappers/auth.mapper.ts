import type { MockUser } from '../../types/index.js';

type RawRecord = Record<string, unknown>;

function asRec(val: unknown): RawRecord {
  return val && typeof val === 'object' ? (val as RawRecord) : {};
}

export function mapUserFromBackend(raw: unknown, siblingProfile?: unknown): MockUser {
  const b = asRec(raw);
  const nestedUser = asRec(b.user);
  const rolesRaw = Array.isArray(b.roles)
    ? b.roles
    : Array.isArray(nestedUser.roles)
      ? nestedUser.roles
      : [];
  const roles = rolesRaw.map((r) => String(r));

  const hasStoreFlag = Boolean(
    b.has_store ??
      b.hasStore ??
      (asRec(b.store).status === 'ACTIVE')
  );

  let role: MockUser['role'] = 'buyer';
  if (roles.includes('ADMIN') || roles.includes('admin')) role = 'admin';
  else if (roles.includes('MERCHANT') || roles.includes('merchant') || hasStoreFlag) role = 'merchant';

  const prof = siblingProfile
    ? asRec(siblingProfile)
    : b.profile
      ? asRec(b.profile)
      : b;

  const storeRec = asRec(b.store);
  const storeIdRaw = b.store_id ?? b.storeId ?? storeRec.id;

  return {
    id: String(b.id ?? nestedUser.id ?? ''),
    full_name: String(
      prof.full_name ?? prof.fullName ?? b.full_name ?? b.name ?? 'Civitas SOUQNA'
    ),
    email: String(b.email ?? nestedUser.email ?? ''),
    role,
    hasStore: hasStoreFlag,
    store_id: storeIdRaw ? String(storeIdRaw) : undefined,
    phone: prof.phone ? String(prof.phone) : undefined,
    default_location:
      prof.default_location ?? prof.defaultLocation
        ? String(prof.default_location ?? prof.defaultLocation)
        : undefined,
    avatar_url:
      (prof.avatar_url ?? prof.avatarUrl ?? b.image ?? nestedUser.image)
        ? String(prof.avatar_url ?? prof.avatarUrl ?? b.image ?? nestedUser.image)
        : undefined,
  };
}
