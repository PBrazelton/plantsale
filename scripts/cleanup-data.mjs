#!/usr/bin/env node

/**
 * Unity Plant Sale — Data Cleanup
 *
 * Normalizes sun, soil, bloom, color, and description fields.
 */

import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

const DRY_RUN = process.argv.includes('--dry-run');

// --- Sun normalization ---
// Target format: comma-separated from {P, S, W}
function cleanSun(raw) {
  if (!raw) return null;
  let v = raw
    .replace(/Full\s*Sun/gi, 'P')
    .replace(/Prairie/gi, 'P')
    .replace(/Savan+ah?/gi, 'S')
    .replace(/Savannah/gi, 'S')
    .replace(/Part(?:ial)?\s*(?:Shade|Sun)/gi, 'S')
    .replace(/Woodland/gi, 'W')
    .replace(/\bSun\b/gi, 'P')
    .replace(/\bl\b/g, '')         // stray separator
    .replace(/[^PSW,\s]/g, '')      // strip anything not P/S/W
    .replace(/\s+/g, ' ')
    .trim();

  // Extract unique P/S/W values and sort consistently
  const vals = new Set();
  if (v.includes('P')) vals.add('P');
  if (v.includes('S')) vals.add('S');
  if (v.includes('W')) vals.add('W');

  return vals.size > 0 ? [...vals].join(', ') : null;
}

// --- Soil normalization ---
// Target format: "X to Y" from {W, N, D}
function cleanSoil(raw) {
  if (!raw) return null;
  if (raw === 'Type:' || raw.length < 1) return null;

  let v = raw
    .replace(/Wet/gi, 'W')
    .replace(/Moist/gi, 'W')
    .replace(/Normal/gi, 'N')
    .replace(/Average/gi, 'N')
    .replace(/Dry/gi, 'D');

  // Extract unique W/N/D values
  const vals = [];
  if (v.includes('W')) vals.push('W');
  if (v.includes('N')) vals.push('N');
  if (v.includes('D')) vals.push('D');

  return vals.length > 0 ? vals.join(' to ') : null;
}

// --- Bloom normalization ---
// Target: string of month abbreviation codes (A=Apr, M=May, J=Jun/Jul, A=Aug, S=Sep, O=Oct)
// Junk values (leaked colors/descriptions) should be nulled out
const VALID_BLOOM_CHARS = new Set(['A', 'M', 'J', 'S', 'O', 'N', 'F', 'D']);
const MONTH_NAMES = {
  january: 'J', february: 'F', march: 'M', april: 'A', may: 'M',
  june: 'J', july: 'J', august: 'A', september: 'S', october: 'O',
  november: 'N', december: 'D',
};

function cleanBloom(raw) {
  if (!raw) return null;

  // Detect junk: if it contains lowercase words that aren't months, it's not bloom data
  const junkPatterns = /White|Pink|Purple|Purpe|Yeow|Yellow|Velvet|Months|flower|bark|foliage|edible|Sma/i;
  if (junkPatterns.test(raw)) return null;

  // Try to convert month names (July/August/September format)
  if (/[a-z]{4,}/i.test(raw)) {
    const parts = raw.split(/[/,|]\s*/);
    const codes = parts.map(m => MONTH_NAMES[m.trim().toLowerCase()]).filter(Boolean);
    if (codes.length > 0) return codes.join('');
  }

  // Already abbreviated — validate each char
  const clean = raw.replace(/[^AMJSOND]/g, '');
  if (clean.length > 0 && [...clean].every(c => VALID_BLOOM_CHARS.has(c))) return clean;

  return null;
}

// --- Color normalization ---
// Simplify compound colors to primary color for filtering
function cleanColor(raw) {
  if (!raw) return null;

  // Map compound/noisy values to clean primary colors
  const v = raw.trim();

  // Strip junk descriptors
  if (/Bark is|Foliage|edible|Peeling/i.test(v)) {
    // Try to extract a real color from the mess
    const colorMatch = v.match(/\b(White|Yellow|Pink|Purple|Blue|Red|Orange|Green|Lavender|Violet|Cream|Rose)\b/i);
    return colorMatch ? colorMatch[1] : null;
  }

  // Simplify compound colors to first/primary
  const simplify = {
    'Red and Yellow': 'Red',
    'Red & Yellow': 'Red',
    'Pink and Yellow': 'Pink',
    'White to Cream': 'White',
    'White to Pink': 'Pink',
    'White and Pale Pink': 'Pink',
    'Purple/White': 'Purple',
    'Pale pink to pale purple': 'Pink',
    'Yellow w/red eye': 'Yellow',
    'Red fall color; White': 'White',
    'Red Fall Color Purple Fruit': 'Red',
    'Red Fall Color': 'Red',
    'OrangeRed Fall Color': 'Orange',
    'Orange-Red Fall Color; Yellow': 'Orange',
    'Green, Cream': 'Green',
    'Vivid Red Color in Winter': 'Red',
    'Vivid Red': 'Red',
    'Light Blue': 'Blue',
    'Dark Blue': 'Blue',
    'Dark Red': 'Red',
    'Pink,': 'Pink',
    'Velvet': 'Purple',
  };

  if (simplify[v]) return simplify[v];

  // If it's a clean single color, return as-is
  const validColors = ['White', 'Yellow', 'Purple', 'Blue', 'Pink', 'Lavender', 'Violet', 'Red', 'Green', 'Orange', 'Cream', 'Rose'];
  if (validColors.includes(v)) return v;

  // Try to extract first valid color
  for (const c of validColors) {
    if (v.toLowerCase().includes(c.toLowerCase())) return c;
  }

  return v;
}

// --- Description cleanup ---
function cleanDescription(raw) {
  if (!raw) return null;
  return raw
    .replace(/[;-]\s*READY MID-JUNE\s*/gi, '')
    .replace(/[;-]\s*SHADY JUMBO\s*/gi, '')
    .replace(/[;-]\s*SOLD OUT[^;]*/gi, '')
    .replace(/[;-]\s*SUNNY JUMBO\s*/gi, '')
    .replace(/[;-]\s*LIMITED \d{4}\s*/gi, '')
    .replace(/\s+/g, ' ')
    .trim() || null;
}

// --- Main ---
async function main() {
  const { data: plants, error } = await supabase
    .from('plants')
    .select('id, name, sun, soil, bloom_months, color, description');

  if (error) { console.error(error.message); process.exit(1); }
  console.log(`Processing ${plants.length} plants...\n`);

  let changed = 0;
  const changes = [];

  for (const p of plants) {
    const updates = {};
    let modified = false;

    const newSun = cleanSun(p.sun);
    if (newSun !== p.sun) { updates.sun = newSun; modified = true; }

    const newSoil = cleanSoil(p.soil);
    if (newSoil !== p.soil) { updates.soil = newSoil; modified = true; }

    const newBloom = cleanBloom(p.bloom_months);
    if (newBloom !== p.bloom_months) { updates.bloom_months = newBloom; modified = true; }

    const newColor = cleanColor(p.color);
    if (newColor !== p.color) { updates.color = newColor; modified = true; }

    const newDesc = cleanDescription(p.description);
    if (newDesc !== p.description) { updates.description = newDesc; modified = true; }

    if (modified) {
      changed++;
      const diffs = Object.entries(updates).map(([k, v]) => {
        const old = p[k === 'bloom_months' ? 'bloom_months' : k];
        return `${k}: ${JSON.stringify(old)} → ${JSON.stringify(v)}`;
      });
      if (changed <= 20) {
        console.log(`${p.name}`);
        diffs.forEach(d => console.log(`  ${d}`));
      }
      changes.push({ id: p.id, updates });
    }
  }

  console.log(`\n${changed} plants need updates\n`);

  if (DRY_RUN) {
    console.log('[DRY RUN] No changes written.');
    return;
  }

  let updated = 0;
  for (const { id, updates } of changes) {
    const { error: err } = await supabase.from('plants').update(updates).eq('id', id);
    if (err) console.error(`  Failed: ${err.message}`);
    else updated++;
    if (updated % 30 === 0) await new Promise(r => setTimeout(r, 200));
  }

  console.log(`Done! Updated ${updated} plants.`);
}

main().catch(err => { console.error(err); process.exit(1); });
