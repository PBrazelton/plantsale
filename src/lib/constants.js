export const CATEGORIES = [
  'All Plants',
  'Sunny Native',
  'Shade Native',
  'Shrubs & Trees',
  'Grasses & Sedges',
  'Ferns',
];

export const CATEGORY_ICONS = {
  'All Plants': '\u{1F33F}',
  'Sunny Native': '\u2600\uFE0F',
  'Shade Native': '\u{1F332}',
  'Shrubs & Trees': '\u{1F333}',
  'Grasses & Sedges': '\u{1F33E}',
  'Ferns': '\u{1F343}',
};

export const COLOR_HEX = {
  Purple: '#7B4F9E',
  Violet: '#6A5ACD',
  Blue: '#4A7FB5',
  'Dark Blue': '#2A4F8B',
  'Light Blue': '#7BAFDE',
  Lavender: '#9B7FBF',
  Pink: '#D4758C',
  Rose: '#C46B8A',
  Red: '#C14B4B',
  'Dark Red': '#8B2252',
  Orange: '#D4854A',
  Yellow: '#CAAA4A',
  Cream: '#D4C99A',
  White: '#AAA298',
  Green: '#5E8B5E',
  'Red Fall Color': '#C14B4B',
  'OrangeRed Fall Color': '#D4654A',
  'Vivid Red': '#C14B4B',
};

// --- Filter dimensions ---

export const FILTER_SUN = [
  { code: 'P', label: 'Full Sun', icon: '\u2600\uFE0F' },
  { code: 'S', label: 'Part Shade', icon: '\u26C5' },
  { code: 'W', label: 'Woodland', icon: '\u{1F332}' },
];

export const FILTER_SOIL = [
  { code: 'W', label: 'Wet', icon: '\u{1F4A7}' },
  { code: 'N', label: 'Normal', icon: '\u{1F33F}' },
  { code: 'D', label: 'Dry', icon: '\u{1F335}' },
];

export const FILTER_BLOOM = [
  { code: 'spring', label: 'Spring', icon: '\u{1F338}' },
  { code: 'summer', label: 'Summer', icon: '\u2600\uFE0F' },
  { code: 'fall', label: 'Fall', icon: '\u{1F341}' },
];

export const FILTER_HEIGHT = [
  { code: 'under1', label: 'Under 1\'', icon: '\u{1F331}' },
  { code: '1to3', label: '1\' – 3\'', icon: '\u{1F33F}' },
  { code: '3to6', label: '3\' – 6\'', icon: '\u{1F333}' },
  { code: 'over6', label: '6\'+', icon: '\u{1FAB5}' },
];

export const FILTER_COLORS = [
  'White', 'Yellow', 'Purple', 'Blue', 'Pink', 'Lavender',
  'Violet', 'Red', 'Green', 'Orange', 'Cream', 'Rose',
];

export const BLOOM_NON_DISPLAY = [
  'White',
  'Purple',
  'Pink,',
  'Yellow',
  'White flowers',
  'White to',
  'Small pinkish, yellow flowers',
];
