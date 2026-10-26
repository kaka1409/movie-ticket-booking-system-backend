/**
 * URL slug from a movie title. Vietnamese diacritics are stripped (NFD +
 * removing the combining marks) and `đ` is transliterated by hand — it never
 * decomposes. Everything else that is not `[a-z0-9]` collapses to one `-`.
 */
export function slugifyTitle(title: string): string {
  return title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * De-dupes a base slug against the movie table: the first candidate is the
 * bare slug, later collisions get `-2`, `-3`, … `exists` runs once per try and
 * stops at the first free candidate.
 */
export async function ensureUniqueSlug(
  base: string,
  exists: (candidate: string) => Promise<boolean>,
): Promise<string> {
  if (!(await exists(base))) return base;

  for (let attempt = 2; ; attempt += 1) {
    const candidate = `${base}-${attempt}`;
    if (!(await exists(candidate))) return candidate;
  }
}
