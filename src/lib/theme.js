// Theme model: sites.theme JSONB → CSS custom properties.
//
// PURE module — no DOM, no React. scripts/migrate-to-v3.mjs imports
// UNITY_THEME from here so the DB theme and the code default can never
// drift. DOM-side font loading lives in src/lib/fontLoader.js.
//
// Theme shape (spec §Theming): colors{bg,bgPattern,surface,surfaceBorder,
// ink,inkMuted,accent,accentContrast,gold,header{bg,text,subtext,accent}},
// fonts{display,body,mono:{family,weights,fallback}}, radius{card,button,
// input}, shadow{card}, headerCopy{kicker,heading,subheading}.
// All colors are hex strings except header.subtext, which is rgba (the
// spec's own example does this — it's the one translucent slot).

// Unity's theme — a direct serialization of the original tokens.js values
// (DM Sans body, not the spec example's Crimson Pro).
export const UNITY_THEME = {
  colors: {
    bg: '#D8CCAF',
    bgPattern: 'kraft-dots',
    surface: '#FFFDF5',
    surfaceBorder: '#C4B896',
    ink: '#2C2416',
    inkMuted: '#8B7D6B',
    accent: '#3B5D2E',
    accentContrast: '#F0EBE0',
    gold: '#C4A96A',
    header: {
      bg: '#1E2A1A',
      text: '#F0EBE0',
      subtext: 'rgba(240,235,224,0.55)',
      accent: '#C4A96A',
    },
  },
  fonts: {
    display: { family: 'Amatic SC', weights: [400, 700], fallback: 'cursive' },
    body: { family: 'DM Sans', weights: [400, 500, 600, 700], fallback: 'sans-serif' },
    mono: { family: 'DM Sans', weights: [400, 500, 600, 700], fallback: 'sans-serif' },
  },
  radius: { card: 4, button: 6, input: 8 },
  shadow: { card: '2px 3px 0 #C4B896, 0 4px 12px rgba(60,45,20,0.12)' },
  headerCopy: {
    kicker: 'Unity Church',
    heading: 'Native Plant Group Buy',
    subheading: 'Minnesota-grown natives for your garden',
  },
};

// --- Color math (derived shades are computed here, in JS, so they are
// exact for Unity's palette and plausible for any other) ---

export function hexToRgb(hex) {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function hexToRgbTriplet(hex) {
  return hexToRgb(hex).join(',');
}

function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

// Mix a toward b by t (0..1). b may be a hex or [r,g,b].
export function mix(a, b, t) {
  const ra = hexToRgb(a);
  const rb = typeof b === 'string' ? hexToRgb(b) : b;
  return rgbToHex(ra.map((v, i) => v + (rb[i] - v) * t));
}

function rgbToHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  else if (max === g) h = ((b - r) / d + 2) / 6;
  else h = ((r - g) / d + 4) / 6;
  return [h, s, l];
}

function hslToRgb([h, s, l]) {
  if (s === 0) { const v = l * 255; return [v, v, v]; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

// Shift saturation/lightness (deltas in 0..1 space), hue preserved.
export function adjustHsl(hex, { ds = 0, dl = 0 }) {
  const [h, s, l] = rgbToHsl(hexToRgb(hex));
  return rgbToHex(hslToRgb([h, Math.max(0, Math.min(1, s + ds)), Math.max(0, Math.min(1, l + dl))]));
}

// --- Theme merge / vars ---

function isObject(v) {
  return v && typeof v === 'object' && !Array.isArray(v);
}

export function mergeTheme(base, overrides) {
  if (!isObject(overrides)) return base;
  const out = { ...base };
  for (const [k, v] of Object.entries(overrides)) {
    out[k] = isObject(v) && isObject(base[k]) ? mergeTheme(base[k], v) : v;
  }
  return out;
}

function fontStack(f) {
  return `'${f.family}', ${f.fallback}`;
}

/**
 * Flatten a (fully merged) theme into CSS custom properties.
 * Derived shades (goldDark, border, bg-light, text-muted) are computed
 * from the base slots — calibrated so Unity's palette reproduces the
 * original tokens.js values near-exactly.
 */
export function buildThemeVars(theme) {
  const c = theme.colors;
  return {
    '--color-bg': c.bg,
    '--color-surface': c.surface,
    '--surface-border': c.surfaceBorder,
    '--color-ink': c.ink,
    '--ink-muted': c.inkMuted,
    '--color-accent': c.accent,
    '--accent-contrast': c.accentContrast,
    '--color-gold': c.gold,
    '--header-bg': c.header.bg,
    '--header-text': c.header.text,
    '--header-subtext': c.header.subtext,
    '--header-accent': c.header.accent,
    // Derived shades
    '--gold-dark': adjustHsl(c.gold, { ds: 0.17, dl: -0.14 }),
    '--color-border': mix(c.surfaceBorder, c.ink, 0.08),
    '--border-light': mix(c.surfaceBorder, '#FFFFFF', 0.3),
    '--bg-light': mix(c.bg, '#FFFFFF', 0.55),
    '--text-muted': mix(c.ink, c.inkMuted, 0.45),
    // rgba() building blocks for the alpha helpers in tokens.js and the
    // chalk-effect gradients in Header.jsx
    '--header-bg-rgb': hexToRgbTriplet(c.header.bg),
    '--header-text-rgb': hexToRgbTriplet(c.header.text),
    '--header-accent-rgb': hexToRgbTriplet(c.header.accent),
    '--accent-contrast-rgb': hexToRgbTriplet(c.accentContrast),
    '--color-gold-rgb': hexToRgbTriplet(c.gold),
    // Type & shape
    '--font-display': fontStack(theme.fonts.display),
    '--font-body': fontStack(theme.fonts.body),
    '--font-mono': fontStack(theme.fonts.mono),
    '--radius-card': `${theme.radius.card}px`,
    '--radius-button': `${theme.radius.button}px`,
    '--radius-input': `${theme.radius.input}px`,
    '--shadow-card': theme.shadow.card,
  };
}

/**
 * Merged theme for a site_public row. A missing/partial theme falls back
 * to the platform default (Unity's "Rustic Farmers Market" look) — except
 * headerCopy: a site that never set its own copy gets its name/tagline,
 * never Unity's strings.
 */
export function resolveSiteTheme(site) {
  const overrides = site?.theme && isObject(site.theme) ? site.theme : {};
  const merged = mergeTheme(UNITY_THEME, overrides);
  if (site?.slug === 'unity-church' && overrides.headerCopy?.kicker === '✦  Unity Church Fundraiser  ✦') {
    merged.headerCopy.kicker = 'Unity Church';
    if (merged.headerCopy.heading === 'Native Plant Sale') merged.headerCopy.heading = UNITY_THEME.headerCopy.heading;
  }
  if (!overrides.headerCopy) {
    merged.headerCopy = {
      kicker: '',
      heading: site?.name || merged.headerCopy.heading,
      subheading: site?.tagline || '',
    };
  }
  return merged;
}

/** Google Fonts stylesheet URL for a theme's font set (deduped families). */
export function googleFontsHref(fonts) {
  const families = new Map();
  for (const f of [fonts.display, fonts.body, fonts.mono]) {
    if (!f?.family) continue;
    const weights = families.get(f.family) || new Set();
    (f.weights || [400]).forEach(w => weights.add(w));
    families.set(f.family, weights);
  }
  const parts = [...families.entries()].map(([family, weights]) =>
    `family=${family.replace(/ /g, '+')}:wght@${[...weights].sort((a, b) => a - b).join(';')}`
  );
  return `https://fonts.googleapis.com/css2?${parts.join('&')}&display=swap`;
}
