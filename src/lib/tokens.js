// Design tokens — single source of truth for fonts, colors, and spacing.
// Update values here; all components import from this file.

export const fonts = {
  display: "'Amatic SC', cursive",       // Big header titles only
  body: "'DM Sans', sans-serif",         // Body text, buttons, tags, prices, forms
  botanical: "'DM Sans', sans-serif",    // Botanical names (italic usage)
};

export const colors = {
  // Core palette
  chalkboard: '#1E2A1A',
  kraft: '#D8CCAF',
  kraftLight: '#EDE5D4',
  gold: '#C4A96A',
  goldDark: '#B8962E',
  forest: '#3B5D2E',
  cardBg: '#FFFDF5',

  // Text
  textDark: '#2C2416',
  textMuted: '#594A35',
  textLight: '#8B7D6B',
  textCream: '#F0EBE0',
  textGold: '#C4A96A',
  textGreenPrice: '#3B5D2E',

  // Borders & accents
  border: '#B8A884',
  borderLight: '#D6CBAF',
  tagBg: '#EDE5D4',
  tagBorder: '#D6CBAF',
  badgePollinator: '#B8962E',
  badgeJumbo: '#3B5D2E',
  cardShadow: '#C4B896',

  // State
  error: '#C14B4B',

  // Transparency helpers
  chalkboardAlpha: (a) => `rgba(30,42,26,${a})`,
  creamAlpha: (a) => `rgba(240,235,224,${a})`,
  goldAlpha: (a) => `rgba(196,169,106,${a})`,
  blackAlpha: (a) => `rgba(0,0,0,${a})`,
};

export const size = {
  // Touch targets
  touchMin: 48,
  buttonHeight: 50,
  inputHeight: 48,

  // Border radius
  radiusSmall: 4,
  radius: 6,
  radiusLarge: 8,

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
