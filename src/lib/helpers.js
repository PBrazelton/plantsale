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
