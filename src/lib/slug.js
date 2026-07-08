// Slug validation — the single CLIENT source of truth. MUST stay in sync
// with the DB: the slug_format / slug_reserved CHECKs on sites and the
// slug_available() RPC (supabase/migrations/20260708120001). Verification
// cross-checks each reserved slug against slug_available() so drift
// fails loudly.

export const SLUG_REGEX = /^[a-z0-9]([a-z0-9-]{1,30}[a-z0-9])$/;

export const RESERVED_SLUGS = new Set([
  'admin', 'api', 'app', 'www', 'platform', 'help', 'docs', 'support',
]);

export function normalizeSlug(input) {
  return input.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

/** Returns a human-readable problem, or null when the format is valid. */
export function validateSlugFormat(slug) {
  if (!slug) return 'Pick a web address for your site.';
  if (slug.length < 3) return 'At least 3 characters.';
  if (slug.length > 32) return 'At most 32 characters.';
  if (!SLUG_REGEX.test(slug)) return 'Lowercase letters, numbers, and hyphens; must start and end with a letter or number.';
  if (RESERVED_SLUGS.has(slug)) return 'That address is reserved.';
  return null;
}
