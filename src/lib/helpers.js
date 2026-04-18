import { COLOR_HEX } from './constants';

export function expandBloom(b) {
  if (!b) return '';
  const m = { A: 'Apr', M: 'May', S: 'Sep', O: 'Oct', N: 'Nov' };
  const mo = [];
  let j = 0;
  for (const c of b.split('')) {
    if (c === 'J') {
      j++;
      mo.push(j === 1 ? 'Jun' : 'Jul');
    } else {
      j = 0;
      if (m[c]) mo.push(m[c]);
    }
  }
  return mo.length === 0
    ? b
    : mo.length === 1
      ? mo[0]
      : `${mo[0]}\u2013${mo[mo.length - 1]}`;
}

export function expandSoil(s) {
  return s
    ? s
        .replace(/\bW\b/g, 'Wet')
        .replace(/\bN\b/g, 'Normal')
        .replace(/\bD\b/g, 'Dry')
    : '';
}

export function getColorDot(c) {
  if (!c) return null;
  for (const [k, v] of Object.entries(COLOR_HEX)) {
    if (c.toLowerCase().includes(k.toLowerCase())) return v;
  }
  return '#8B7D6B';
}

export function categoryMatch(plant, filter) {
  if (filter === 'All Plants') return true;
  const c = plant.category.toLowerCase();
  if (filter === 'Sunny Native')
    return c === 'sunny native' || c === 'jumbo sun perennials';
  if (filter === 'Shade Native')
    return c === 'shade native' || c === 'jumbo shade perennials';
  if (filter === 'Shrubs & Trees')
    return c.includes('shrub') || c.includes('woody');
  if (filter === 'Grasses & Sedges')
    return c.includes('grass') || c.includes('sedge') || c.includes('rush');
  if (filter === 'Ferns') return c.includes('fern');
  return true;
}

export function parseCommonName(name) {
  return name.split('(')[0].trim();
}

export function parseBotanicalName(name) {
  return name.match(/\(([^)]+)\)/)?.[1] || '';
}

export function isPollinator(name) {
  return name.includes('BEE');
}

export function parseSunSoil(value) {
  if (!value) return [];
  return value
    .replace(/ to /g, ', ')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

// Parse a height string like "2-4'", "12\"", "18-30\"" into max height in feet
function parseMaxFeet(h) {
  if (!h) return null;
  // Extract all numbers and detect inches vs feet
  const isInches = h.includes('"') || h.includes('\u201D');
  const isFeet = h.includes("'") || h.includes('\u2019');
  const nums = h.match(/[\d.]+/g);
  if (!nums) return null;
  const max = Math.max(...nums.map(Number));
  // If only inches markers (or numbers < 1 with no marker), convert
  if (isInches && !isFeet) return max / 12;
  if (!isInches && !isFeet) return max < 2 ? max : max; // ambiguous, assume feet
  return max;
}

export function heightToBuckets(h) {
  const maxFt = parseMaxFeet(h);
  if (maxFt === null) return [];
  const buckets = [];
  if (maxFt < 1) buckets.push('under1');
  if (maxFt >= 1 && maxFt <= 3) buckets.push('1to3');
  // For ranges that span buckets (e.g. "2-5'"), include both
  const minNums = (h || '').match(/[\d.]+/g);
  const minFt = minNums ? Math.min(...minNums.map(Number)) : maxFt;
  const effectiveMin = (h.includes('"') && !h.includes("'")) ? minFt / 12 : minFt;
  if (effectiveMin < 1) buckets.push('under1');
  if (effectiveMin <= 3 && maxFt >= 1) { if (!buckets.includes('1to3')) buckets.push('1to3'); }
  if (effectiveMin <= 6 && maxFt >= 3) buckets.push('3to6');
  if (maxFt > 6) buckets.push('over6');
  return [...new Set(buckets)];
}

export function bloomToSeasons(months) {
  if (!months) return [];
  const seasons = [];
  if (/[AM]/.test(months)) seasons.push('spring');
  if (/J/.test(months)) seasons.push('summer');
  if (/[SO]/.test(months)) seasons.push('fall');
  return seasons;
}
