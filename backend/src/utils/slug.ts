export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export async function generateUniqueSlug(
  baseText: string,
  fallbackPrefix: string,
  exists: (slug: string) => Promise<boolean>
): Promise<string> {
  let baseSlug = slugify(baseText);
  if (!baseSlug) {
    baseSlug = `${fallbackPrefix}-${Math.random().toString(36).slice(2, 6)}`;
  }

  let candidate = baseSlug;
  let counter = 1;
  while (await exists(candidate)) {
    candidate = `${baseSlug}-${counter}`;
    counter++;
  }
  return candidate;
}
