// Curated Google Fonts for the theme editor (spec: ~40 — organic serifs,
// hand-lettered display faces, clean sans). `category` drives which picker
// offers the font; everything loads on demand via fontLoader.

export const GOOGLE_FONTS = [
  // Hand-lettered / display
  { family: 'Amatic SC', weights: [400, 700], fallback: 'cursive', category: 'display' },
  { family: 'Caveat', weights: [400, 700], fallback: 'cursive', category: 'display' },
  { family: 'Shadows Into Light', weights: [400], fallback: 'cursive', category: 'display' },
  { family: 'Pacifico', weights: [400], fallback: 'cursive', category: 'display' },
  { family: 'Lobster', weights: [400], fallback: 'cursive', category: 'display' },
  { family: 'Satisfy', weights: [400], fallback: 'cursive', category: 'display' },
  { family: 'Kalam', weights: [400, 700], fallback: 'cursive', category: 'display' },
  { family: 'Patrick Hand', weights: [400], fallback: 'cursive', category: 'display' },
  { family: 'Gloria Hallelujah', weights: [400], fallback: 'cursive', category: 'display' },
  { family: 'Architects Daughter', weights: [400], fallback: 'cursive', category: 'display' },
  { family: 'Indie Flower', weights: [400], fallback: 'cursive', category: 'display' },
  { family: 'Permanent Marker', weights: [400], fallback: 'cursive', category: 'display' },
  { family: 'Fredericka the Great', weights: [400], fallback: 'cursive', category: 'display' },
  { family: 'Special Elite', weights: [400], fallback: 'cursive', category: 'display' },
  { family: 'Abril Fatface', weights: [400], fallback: 'serif', category: 'display' },
  { family: 'Playfair Display', weights: [400, 700], fallback: 'serif', category: 'display' },
  { family: 'DM Serif Display', weights: [400], fallback: 'serif', category: 'display' },
  { family: 'Cormorant Garamond', weights: [400, 600, 700], fallback: 'serif', category: 'display' },
  { family: 'Bitter', weights: [400, 600, 700], fallback: 'serif', category: 'display' },
  { family: 'Alfa Slab One', weights: [400], fallback: 'serif', category: 'display' },

  // Clean sans (body)
  { family: 'DM Sans', weights: [400, 500, 600, 700], fallback: 'sans-serif', category: 'body' },
  { family: 'Inter', weights: [400, 500, 600, 700], fallback: 'sans-serif', category: 'body' },
  { family: 'Nunito', weights: [400, 600, 700], fallback: 'sans-serif', category: 'body' },
  { family: 'Nunito Sans', weights: [400, 600, 700], fallback: 'sans-serif', category: 'body' },
  { family: 'Work Sans', weights: [400, 500, 600, 700], fallback: 'sans-serif', category: 'body' },
  { family: 'Karla', weights: [400, 500, 700], fallback: 'sans-serif', category: 'body' },
  { family: 'Rubik', weights: [400, 500, 600, 700], fallback: 'sans-serif', category: 'body' },
  { family: 'Mulish', weights: [400, 600, 700], fallback: 'sans-serif', category: 'body' },
  { family: 'Source Sans 3', weights: [400, 600, 700], fallback: 'sans-serif', category: 'body' },
  { family: 'Open Sans', weights: [400, 600, 700], fallback: 'sans-serif', category: 'body' },
  { family: 'Lato', weights: [400, 700], fallback: 'sans-serif', category: 'body' },
  { family: 'Quicksand', weights: [400, 500, 600, 700], fallback: 'sans-serif', category: 'body' },
  { family: 'Josefin Sans', weights: [400, 600, 700], fallback: 'sans-serif', category: 'body' },

  // Organic serifs (body)
  { family: 'Crimson Pro', weights: [300, 400, 500, 600], fallback: 'serif', category: 'body' },
  { family: 'Lora', weights: [400, 500, 600, 700], fallback: 'serif', category: 'body' },
  { family: 'Merriweather', weights: [400, 700], fallback: 'serif', category: 'body' },
  { family: 'EB Garamond', weights: [400, 600, 700], fallback: 'serif', category: 'body' },
  { family: 'Libre Baskerville', weights: [400, 700], fallback: 'serif', category: 'body' },
  { family: 'Source Serif 4', weights: [400, 600, 700], fallback: 'serif', category: 'body' },
  { family: 'Cardo', weights: [400, 700], fallback: 'serif', category: 'body' },
];

export function fontByFamily(family) {
  return GOOGLE_FONTS.find(f => f.family === family) || null;
}
