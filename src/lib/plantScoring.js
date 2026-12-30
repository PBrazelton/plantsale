/**
 * Garden Companion Recommendation Engine
 *
 * Scores plants as companions based on 6 horticulture dimensions:
 * 1. Growing conditions compatibility (hard filter)
 * 2. Bloom gap filling (0-30 pts)
 * 3. Height contrast (0-15 pts)
 * 4. Color harmony (0-10 pts)
 * 5. Type diversity (0-10 pts)
 * 6. Pollinator bonus (0-5 pts)
 */

import { parseSunSoil } from './helpers.js';

// =============================================
// Parsing utilities
// =============================================

// Calendar sequence: bloom codes are contiguous runs through this order
const MONTH_SEQUENCE = [
  { code: 'A', name: 'Apr' },
  { code: 'M', name: 'May' },
  { code: 'J', name: 'Jun' },
  { code: 'J', name: 'Jul' },
  { code: 'A', name: 'Aug' },
  { code: 'S', name: 'Sep' },
  { code: 'O', name: 'Oct' },
];

/**
 * Parse bloom code "JJAS" → Set(["Jun", "Jul", "Aug", "Sep"])
 *
 * Bloom codes are contiguous calendar runs. We find the best-fit
 * starting position in the calendar that matches the code sequence.
 */
export function parseBloomMonths(code) {
  if (!code) return new Set();

  // Try each possible starting position and find the one where
  // the code letters match the calendar sequence
  for (let start = 0; start <= MONTH_SEQUENCE.length - code.length; start++) {
    let match = true;
    for (let i = 0; i < code.length; i++) {
      if (code[i] !== MONTH_SEQUENCE[start + i].code) {
        match = false;
        break;
      }
    }
    if (match) {
      return new Set(
        MONTH_SEQUENCE.slice(start, start + code.length).map((m) => m.name),
      );
    }
  }

  // Fallback: parse individual characters greedily
  const months = new Set();
  let pos = 0;
  for (const c of code) {
    while (pos < MONTH_SEQUENCE.length && MONTH_SEQUENCE[pos].code !== c) pos++;
    if (pos < MONTH_SEQUENCE.length) {
      months.add(MONTH_SEQUENCE[pos].name);
      pos++;
    }
  }
  return months;
}

const ALL_MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];

/** Parse height string → midpoint in inches */
export function parseHeightInches(str) {
  if (!str) return null;
  const isInches = /[""\u201D]/.test(str);
  const nums = str.match(/[\d.]+/g);
  if (!nums) return null;
  const values = nums.map(Number);
  const mid = values.reduce((a, b) => a + b, 0) / values.length;
  if (isInches && !/'/.test(str)) return mid;
  return mid * 12; // feet to inches
}

/** Classify height inches → tier */
export function heightTier(inches) {
  if (inches === null) return null;
  if (inches < 12) return 'ground';
  if (inches <= 36) return 'mid';
  return 'tall';
}

/** Classify category → type */
export function plantType(category) {
  if (!category) return 'forb';
  const c = category.toLowerCase();
  if (c.includes('grass') || c.includes('sedge') || c.includes('rush')) return 'grass';
  if (c.includes('fern')) return 'fern';
  if (c.includes('shrub') || c.includes('woody')) return 'shrub';
  return 'forb';
}

/** Normalize compound color to primary key */
export function normalizeColor(str) {
  if (!str) return null;
  const primaries = [
    'Purple', 'Violet', 'Blue', 'Lavender', 'Pink', 'Rose',
    'Red', 'Orange', 'Yellow', 'Cream', 'White', 'Green',
  ];
  for (const p of primaries) {
    if (str.toLowerCase().includes(p.toLowerCase())) return p;
  }
  return null;
}

// =============================================
// Color harmony table
// =============================================

const COMPLEMENTARY = {
  Purple: { Yellow: 10, Cream: 8 },
  Yellow: { Purple: 10, Violet: 10, Lavender: 8, Blue: 8 },
  Blue: { Orange: 10, Yellow: 8, Pink: 8 },
  Orange: { Blue: 10, Purple: 8 },
  Pink: { Blue: 8 },
  Red: { White: 8 },
  Lavender: { Yellow: 8, Cream: 8 },
  Violet: { Yellow: 10, Cream: 8 },
  White: { Red: 8 },
  Cream: { Purple: 8, Violet: 8, Lavender: 8 },
};

const ANALOGOUS = {
  Purple: { Pink: 5, Lavender: 5, Violet: 5 },
  Pink: { Purple: 5, Red: 5, Rose: 5 },
  Blue: { Violet: 5, Lavender: 5 },
  Violet: { Purple: 5, Blue: 5 },
  Lavender: { Purple: 5, Blue: 5 },
  Yellow: { Orange: 5, Cream: 5 },
  Orange: { Yellow: 5, Red: 5 },
  Red: { Pink: 5, Orange: 5 },
  Rose: { Pink: 5, Red: 5 },
};

function colorHarmonyScore(refColor, candidateColor) {
  if (!refColor || !candidateColor) return candidateColor ? 0 : 3; // no color = textural (grass/fern)
  if (refColor === candidateColor) return 0;
  const comp = COMPLEMENTARY[refColor]?.[candidateColor] || 0;
  if (comp) return comp;
  const anal = ANALOGOUS[refColor]?.[candidateColor] || 0;
  return anal;
}

// =============================================
// Scoring
// =============================================

function scoreCandidate(candidate, context) {
  const {
    sunSet, soilSet, bloomCoverage, dominantTier, dominantType,
    dominantColor, hasPollinators, cartNames,
  } = context;

  // Skip plants already in cart
  if (cartNames.has(candidate.name)) return null;

  // --- Hard filter: growing conditions ---
  const candSun = new Set(parseSunSoil(candidate.sun));
  const candSoil = new Set(parseSunSoil(candidate.soil));

  const sunOverlap = [...candSun].some((s) => sunSet.has(s));
  const soilOverlap = [...candSoil].some((s) => soilSet.has(s));

  // Must match at least one axis
  if (!sunOverlap && !soilOverlap) return null;

  let scores = { bloom: 0, height: 0, color: 0, type: 0, pollinator: 0 };

  // --- Bloom gap (0-30) ---
  const candBloom = parseBloomMonths(candidate.bloom_months);
  let bloomGap = 0;
  if (candBloom.size > 0) {
    for (const month of candBloom) {
      if (!bloomCoverage.has(month)) {
        bloomGap += 5;
      } else {
        bloomGap += 2; // reinforcement
      }
    }
  }
  scores.bloom = Math.min(bloomGap, 30);

  // --- Height contrast (0-15) ---
  const candInches = parseHeightInches(candidate.height);
  const candTier = heightTier(candInches);
  if (candTier && dominantTier && candTier !== dominantTier) {
    scores.height = 15;
  }

  // --- Color harmony (0-10) ---
  const candColor = normalizeColor(candidate.color);
  scores.color = colorHarmonyScore(dominantColor, candColor);

  // --- Type diversity (0-10) ---
  const candType = plantType(candidate.category);
  if (candType !== dominantType) {
    scores.type = 10;
  }

  // --- Pollinator bonus (0-5) ---
  if (candidate.is_pollinator) {
    scores.pollinator = hasPollinators ? 2 : 5;
  }

  const total = scores.bloom + scores.height + scores.color + scores.type + scores.pollinator;

  // Determine primary reason
  const reasons = [
    { key: 'bloom', score: scores.bloom, text: buildBloomReason(candBloom, bloomCoverage) },
    { key: 'height', score: scores.height, text: candTier === 'ground' ? 'Low ground layer' : candTier === 'tall' ? 'Tall backdrop' : 'Mid-height companion' },
    { key: 'color', score: scores.color, text: candColor && dominantColor ? `${candColor} + ${dominantColor} pairing` : 'Adds textural contrast' },
    { key: 'type', score: scores.type, text: candType === 'grass' ? 'Adds grass texture' : candType === 'fern' ? 'Adds fern texture' : candType === 'shrub' ? 'Structural shrub' : 'Different plant type' },
    { key: 'pollinator', score: scores.pollinator, text: 'Pollinator plant' },
  ].sort((a, b) => b.score - a.score);

  const reason = reasons[0].score > 0 ? reasons[0].text : 'Compatible companion';

  return { plant: candidate, score: total, reason, scores };
}

function buildBloomReason(candBloom, coverage) {
  const gaps = [...candBloom].filter((m) => !coverage.has(m));
  if (gaps.length > 0) {
    return `Fills ${gaps[0]}${gaps.length > 1 ? `–${gaps[gaps.length - 1]}` : ''} bloom gap`;
  }
  return 'Extends bloom season';
}

/** Build scoring context from a single plant or cart items */
function buildContext(plants, cart = {}) {
  const sunSet = new Set();
  const soilSet = new Set();
  const bloomCoverage = new Set();
  const tiers = { ground: 0, mid: 0, tall: 0 };
  const types = { forb: 0, grass: 0, fern: 0, shrub: 0 };
  const colors = {};
  let pollinatorCount = 0;
  const cartNames = new Set(Object.values(cart).map(item => item.name));

  for (const p of plants) {
    parseSunSoil(p.sun).forEach((s) => sunSet.add(s));
    parseSunSoil(p.soil).forEach((s) => soilSet.add(s));
    parseBloomMonths(p.bloom_months).forEach((m) => bloomCoverage.add(m));

    const tier = heightTier(parseHeightInches(p.height));
    if (tier) tiers[tier]++;

    const type = plantType(p.category);
    types[type]++;

    const color = normalizeColor(p.color);
    if (color) colors[color] = (colors[color] || 0) + 1;

    if (p.is_pollinator) pollinatorCount++;
  }

  // Find dominant values
  const dominantTier = Object.entries(tiers).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const dominantType = Object.entries(types).sort((a, b) => b[1] - a[1])[0]?.[0] || 'forb';
  const dominantColor = Object.entries(colors).sort((a, b) => b[1] - a[1])[0]?.[0] || null;

  return {
    sunSet,
    soilSet,
    bloomCoverage,
    dominantTier,
    dominantType,
    dominantColor,
    hasPollinators: pollinatorCount > 0,
    cartNames,
  };
}

// =============================================
// Public API
// =============================================

/**
 * Get companion recommendations for a single plant.
 */
export function getCompanions(plant, catalog, cart = {}, limit = 4) {
  const context = buildContext([plant], cart);

  const scored = catalog
    .map((c) => scoreCandidate(c, context))
    .filter(Boolean)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      // Tiebreaker: prefer non-jumbo, then lower price, then alpha
      if (a.plant.is_jumbo !== b.plant.is_jumbo) return a.plant.is_jumbo ? 1 : -1;
      if (a.plant.price !== b.plant.price) return a.plant.price - b.plant.price;
      return (a.plant.common_name || '').localeCompare(b.plant.common_name || '');
    });

  return scored.slice(0, limit);
}

/**
 * Get recommendations based on cart gaps.
 */
export function getCartRecommendations(cartItems, catalog, limit = 5) {
  if (!cartItems || cartItems.length === 0) return [];

  // Resolve cart items to full plant objects from catalog
  const cartPlants = cartItems
    .map((item) => catalog.find((p) => p.sale_plant_id === item.salePlantId))
    .filter(Boolean);

  if (cartPlants.length === 0) return [];

  const cart = {};
  cartItems.forEach((item) => { cart[item.name] = item; });

  const context = buildContext(cartPlants, cart);

  const scored = catalog
    .map((c) => scoreCandidate(c, context))
    .filter(Boolean)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.plant.is_jumbo !== b.plant.is_jumbo) return a.plant.is_jumbo ? 1 : -1;
      if (a.plant.price !== b.plant.price) return a.plant.price - b.plant.price;
      return (a.plant.common_name || '').localeCompare(b.plant.common_name || '');
    });

  return scored.slice(0, limit);
}

/**
 * Auto-build a balanced garden given site conditions.
 */
export function buildGarden(conditions, catalog, count = 8) {
  const { sun, soil, goal = 'mixed' } = conditions;

  // Filter to compatible plants
  let compatible = catalog.filter((p) => {
    const pSun = parseSunSoil(p.sun);
    const pSoil = parseSunSoil(p.soil);
    const sunOk = pSun.includes(sun);
    const soilOk = pSoil.includes(soil);
    return sunOk && soilOk;
  });

  if (compatible.length === 0) return [];

  // Goal-based type distribution
  // 'flowers' = mostly forbs, no shrubs, minimal grass
  // 'texture' = heavy grass/fern/sedge, some forbs for color
  // 'mixed'   = balanced (original behavior)
  const typeTargets = {
    flowers: { forbMax: count, grassMin: 0, shrubMax: 0 },
    texture: { forbMax: Math.ceil(count * 0.3), grassMin: Math.ceil(count * 0.4), shrubMax: count },
    mixed:   { forbMax: Math.ceil(count * 0.6), grassMin: Math.max(1, Math.floor(count * 0.15)), shrubMax: Math.min(2, Math.floor(count * 0.15)) },
  };
  const targets = typeTargets[goal] || typeTargets.mixed;

  // For 'flowers' goal, filter out shrubs entirely
  if (goal === 'flowers') {
    compatible = compatible.filter((p) => plantType(p.category) !== 'shrub');
  }

  const selected = [];
  const usedNames = new Set();

  // Build iteratively, scoring each pick against what's already selected
  while (selected.length < count && selected.length < compatible.length) {
    const cart = {};
    selected.forEach((p) => { cart[p.name] = { name: p.name }; });

    const context = buildContext(selected.length > 0 ? selected : [{ sun, soil, bloom_months: '', height: '', color: '', category: '', is_pollinator: false }], cart);
    context.cartNames = usedNames;

    const scored = compatible
      .filter((c) => !usedNames.has(c.name))
      .map((c) => scoreCandidate(c, context))
      .filter(Boolean)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (a.plant.is_jumbo !== b.plant.is_jumbo) return a.plant.is_jumbo ? 1 : -1;
        return a.plant.price - b.plant.price;
      });

    if (scored.length === 0) break;

    let pick = scored[0].plant;

    const forbCount = selected.filter((p) => plantType(p.category) === 'forb').length;
    const grassCount = selected.filter((p) => plantType(p.category) === 'grass').length;
    const shrubCount = selected.filter((p) => plantType(p.category) === 'shrub').length;
    const pickType = plantType(pick.category);

    // Enforce shrub cap
    if (pickType === 'shrub' && shrubCount >= targets.shrubMax) {
      const nonShrub = scored.find((s) => plantType(s.plant.category) !== 'shrub');
      if (nonShrub) pick = nonShrub.plant;
    }

    // If forbs are at cap, try non-forb
    if (forbCount >= targets.forbMax && plantType(pick.category) === 'forb') {
      const nonForb = scored.find((s) => plantType(s.plant.category) !== 'forb');
      if (nonForb) pick = nonForb.plant;
    }

    // For texture goal, or if grassMin not met and running low on slots, prefer grass
    if (grassCount < targets.grassMin && selected.length >= count - targets.grassMin) {
      const grass = scored.find((s) => plantType(s.plant.category) === 'grass');
      if (grass) pick = grass.plant;
    }

    selected.push(pick);
    usedNames.add(pick.name);
  }

  return selected;
}
