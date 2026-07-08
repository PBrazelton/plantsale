// Design tokens — single source of truth for fonts, colors, and spacing.
//
// Every value is a CSS custom property reference with the original Unity
// literal as its fallback. Inside a <ThemeScope> (the storefront) the
// vars come from sites.theme; outside one (the admin) the fallbacks
// apply, giving the admin a stable, tenant-independent look.
//
// The var names and derived shades are defined in src/lib/theme.js
// (buildThemeVars). Values here are strings — fine for React inline
// styles — and no consumer does arithmetic on them.

export const fonts = {
  display: "var(--font-display, 'Amatic SC', cursive)",   // Big header titles only
  body: "var(--font-body, 'DM Sans', sans-serif)",        // Body text, buttons, tags, prices, forms
  botanical: "var(--font-mono, 'DM Sans', sans-serif)",   // Botanical names (italic usage)
};

export const colors = {
  // Core palette
  chalkboard: 'var(--header-bg, #1E2A1A)',
  kraft: 'var(--color-bg, #D8CCAF)',
  kraftLight: 'var(--bg-light, #EDE5D4)',
  gold: 'var(--color-gold, #C4A96A)',
  goldDark: 'var(--gold-dark, #B8962E)',
  forest: 'var(--color-accent, #3B5D2E)',
  cardBg: 'var(--color-surface, #FFFDF5)',

  // Text
  textDark: 'var(--color-ink, #2C2416)',
  textMuted: 'var(--text-muted, #594A35)',
  textLight: 'var(--ink-muted, #8B7D6B)',
  textCream: 'var(--accent-contrast, #F0EBE0)',
  textGold: 'var(--color-gold, #C4A96A)',
  textGreenPrice: 'var(--color-accent, #3B5D2E)',

  // Borders & accents
  border: 'var(--color-border, #B8A884)',
  borderLight: 'var(--border-light, #D6CBAF)',
  tagBg: 'var(--bg-light, #EDE5D4)',
  tagBorder: 'var(--border-light, #D6CBAF)',
  badgePollinator: 'var(--gold-dark, #B8962E)',
  badgeJumbo: 'var(--color-accent, #3B5D2E)',
  cardShadow: 'var(--surface-border, #C4B896)',

  // State
  error: '#C14B4B',

  // Transparency helpers — rgba() over theme-provided rgb triplets.
  chalkboardAlpha: (a) => `rgba(var(--header-bg-rgb, 30,42,26), ${a})`,
  creamAlpha: (a) => `rgba(var(--accent-contrast-rgb, 240,235,224), ${a})`,
  goldAlpha: (a) => `rgba(var(--color-gold-rgb, 196,169,106), ${a})`,
  blackAlpha: (a) => `rgba(0,0,0,${a})`,
};

export const size = {
  // Touch targets
  touchMin: 48,
  buttonHeight: 50,
  inputHeight: 48,

  // Border radius (theme-driven; strings are valid in React styles)
  radiusSmall: 'var(--radius-card, 4px)',
  radius: 'var(--radius-button, 6px)',
  radiusLarge: 'var(--radius-input, 8px)',

  // Font sizes
  fontXs: 13,
  fontSm: 14,
  fontBase: 15,
  fontMd: 16,
  fontLg: 18,
  fontXl: 22,
  font2xl: 28,
  font3xl: 34,
  font4xl: 42,
  fontHero: 58,
};

// Shared button reset — use spread into style objects
export const btnReset = {
  border: 'none',
  cursor: 'pointer',
  WebkitTapHighlightColor: 'transparent',
  touchAction: 'manipulation',
  fontFamily: fonts.body,
};
