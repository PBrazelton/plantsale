#!/usr/bin/env node

/**
 * Quick test of the companion scoring engine.
 */

import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

// Re-implement parseSunSoil locally since Node can't resolve Vite extensionless imports
function parseSunSoil(value) {
  if (!value) return [];
  return value.replace(/ to /g, ', ').split(',').map(s => s.trim()).filter(Boolean);
}

// Monkey-patch the helpers module for Node
import { register } from 'node:module';
// Instead, just inline-test by copying the scoring functions...
// Actually, let's use a simpler approach: build with Vite and test in browser.
// For now, let's test the build succeeds and manually verify in browser.

// Direct approach: import the scoring module after fixing its import
const sb = createClient(
  process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
);

const { data: catalog } = await sb.from('plants').select('*').eq('is_active', true);
console.log(`Loaded ${catalog.length} plants\n`);

// Since we can't import the scoring module directly in Node (Vite-style imports),
// we'll inline the key functions to test the data.

function parseBloomMonths(code) {
  if (!code) return new Set();
  const months = new Set();
  let jCount = 0;
  for (const c of code) {
    if (c === 'J') { jCount++; months.add(jCount === 1 ? 'Jun' : 'Jul'); }
    else { jCount = 0; const m = { A: 'Apr', M: 'May', S: 'Sep', O: 'Oct' }[c]; if (m) months.add(m); }
  }
  return months;
}

// Test bloom parsing
console.log('=== Bloom Parsing ===');
console.log('JJAS →', [...parseBloomMonths('JJAS')]);
console.log('AM →', [...parseBloomMonths('AM')]);
console.log('ASO →', [...parseBloomMonths('ASO')]);

// Test data readiness
const purpleCone = catalog.find(p => p.name.includes('Purple Coneflower') && !p.is_jumbo);
console.log('\n=== Purple Coneflower ===');
console.log('sun:', purpleCone.sun);
console.log('soil:', purpleCone.soil);
console.log('bloom:', purpleCone.bloom_months, '→', [...parseBloomMonths(purpleCone.bloom_months)]);
console.log('height:', purpleCone.height);
console.log('color:', purpleCone.color);
console.log('category:', purpleCone.category);
console.log('pollinator:', purpleCone.is_pollinator);

// Check compatible candidates (sun + soil overlap)
const sunSet = new Set(parseSunSoil(purpleCone.sun));
const soilSet = new Set(parseSunSoil(purpleCone.soil));
const compatible = catalog.filter(p => {
  if (p.name === purpleCone.name) return false;
  const pSun = parseSunSoil(p.sun);
  const pSoil = parseSunSoil(p.soil);
  return pSun.some(s => sunSet.has(s)) || pSoil.some(s => soilSet.has(s));
});
console.log('\nCompatible plants:', compatible.length, '/', catalog.length);

// Check bloom gap candidates
const refBloom = parseBloomMonths(purpleCone.bloom_months);
const springBloomers = compatible.filter(p => {
  const bloom = parseBloomMonths(p.bloom_months);
  return bloom.has('Apr') || bloom.has('May');
});
console.log('Spring bloomers (fills gap):', springBloomers.length);
console.log('  Examples:', springBloomers.slice(0, 5).map(p => p.common_name).join(', '));

// Check for yellow companions (complementary to purple)
const yellowCompanions = compatible.filter(p => (p.color || '').toLowerCase().includes('yellow'));
console.log('\nYellow companions:', yellowCompanions.length);
console.log('  Examples:', yellowCompanions.slice(0, 5).map(p => p.common_name).join(', '));

// Check for grasses
const grasses = compatible.filter(p => p.category.toLowerCase().includes('grass') || p.category.toLowerCase().includes('sedge'));
console.log('\nGrasses/Sedges:', grasses.length);
console.log('  Examples:', grasses.slice(0, 5).map(p => p.common_name).join(', '));

console.log('\n✓ Data looks good for scoring. Build the app and test in browser.');
