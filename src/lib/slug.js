// Slug validation — the single CLIENT source of truth. MUST stay in sync
// with the DB: the slug_format / slug_reserved CHECKs on sites and the
// slug_available() RPC (supabase/migrations/20260708120001). Verification
// cross-checks each reserved slug against slug_available() so drift
// fails loudly.

export const SLUG_REGEX = /^[a-z0-9]([a-z0-9-]{1,30}[a-z0-9])$/;

export const RESERVED_SLUGS = new Set([
  'admin', 'api', 'app', 'www', 'platform', 'help', 'docs', 'support',
]);

// The production zone. Tenant subdomains only resolve under this zone —
// other hosts (workers.dev previews, localhost) would otherwise have
// their first label misread as a slug (e.g. plantsale.paul-dfa.workers.dev
// → "plantsale").
export const PROD_ZONE = 'plantsalesite.com';

export function isLocalHostname(host) {
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    /^\d+\.\d+\.\d+\.\d+$/.test(host) ||
    host.endsWith('.local')
  );
}

/** slug from a production hostname (unity-church.plantsalesite.com), else null. */
export function tenantSlugFromHostname(host) {
  if (!host.endsWith('.' + PROD_ZONE)) return null;
  const label = host.slice(0, -(PROD_ZONE.length + 1));
  if (!label || label.includes('.') || RESERVED_SLUGS.has(label)) return null;
  return label;
}

/**
 * URL for a site: `?site=` locally (query-param tenancy), subdomain in
 * production. `path` should start with '/'.
 */
export function siteUrl(slug, path = '/') {
  if (window.location.hostname !== PROD_ZONE && !tenantSlugFromHostname(window.location.hostname)) {
    return `${path}?site=${slug}`;
  }
  return `https://${slug}.${PROD_ZONE}${path}`;
}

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
