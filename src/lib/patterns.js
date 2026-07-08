// Background pattern generators (spec §Theming: ~6 platform-provided
// patterns). Data-URIs can't contain var(), so each pattern is generated
// in JS from the theme's surfaceBorder color at apply time and exposed
// through the --bg-pattern-image / --bg-pattern-size custom properties.

function enc(hex) {
  return '%23' + hex.replace('#', '');
}

export const PATTERNS = {
  solid: () => ({ backgroundImage: 'none', backgroundSize: 'auto' }),

  // Ported from the original kraftDot in Shop.jsx (fill was #C4B896 —
  // the theme's surfaceBorder).
  'kraft-dots': (color) => ({
    backgroundImage: `url("data:image/svg+xml,%3Csvg width='6' height='6' viewBox='0 0 6 6' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='1' cy='1' r='0.6' fill='${enc(color)}' fill-opacity='0.3'/%3E%3C/svg%3E")`,
    backgroundSize: '12px 12px',
  }),

  // Ported from noiseTexture in Header.jsx — color-independent grain.
  noise: () => ({
    backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23n)' opacity='0.06'/%3E%3C/svg%3E")`,
    backgroundSize: '200px 200px',
  }),

  linen: (color) => ({
    backgroundImage: `url("data:image/svg+xml,%3Csvg width='8' height='8' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M0 4h8' stroke='${enc(color)}' stroke-opacity='0.18' stroke-width='1'/%3E%3Cpath d='M4 0v8' stroke='${enc(color)}' stroke-opacity='0.12' stroke-width='1'/%3E%3C/svg%3E")`,
    backgroundSize: '8px 8px',
  }),

  grid: (color) => ({
    backgroundImage: `url("data:image/svg+xml,%3Csvg width='24' height='24' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M24 0H0v24' fill='none' stroke='${enc(color)}' stroke-opacity='0.25' stroke-width='1'/%3E%3C/svg%3E")`,
    backgroundSize: '24px 24px',
  }),

  'diagonal-stripes': (color) => ({
    backgroundImage: `url("data:image/svg+xml,%3Csvg width='12' height='12' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M-3 3l6-6M0 12L12 0M9 15l6-6' stroke='${enc(color)}' stroke-opacity='0.18' stroke-width='2'/%3E%3C/svg%3E")`,
    backgroundSize: '12px 12px',
  }),
};

export const PATTERN_LABELS = {
  solid: 'Solid',
  'kraft-dots': 'Kraft Dots',
  noise: 'Subtle Noise',
  linen: 'Linen',
  grid: 'Grid',
  'diagonal-stripes': 'Diagonal Stripes',
};
