// DOM side of theme font loading. Kept out of theme.js so that module
// stays importable from Node scripts (migrate-to-v3.mjs).

const LOADED = new Set();

/**
 * Ensure a Google Fonts stylesheet link is present in <head>. Deduped by
 * href; safe to call on every theme change (the theme editor previews
 * fonts by calling this per candidate family). No-ops without a DOM.
 */
export function ensureFontLink(href) {
  if (typeof document === 'undefined' || !href || LOADED.has(href)) return;
  const existing = document.querySelector(`link[data-theme-fonts][href="${href}"]`);
  if (!existing) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.setAttribute('data-theme-fonts', '');
    document.head.appendChild(link);
  }
  LOADED.add(href);
}
