#!/usr/bin/env node

/**
 * Unity Plant Sale — Catalog Seeder
 *
 * Parses the Square export XLSX and upserts into the Supabase `plants` table.
 *
 * Usage:
 *   node scripts/seed-catalog.mjs [path-to-xlsx]
 *
 * Defaults to the XLSX in specs/files/ if no path given.
 */

import 'dotenv/config';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import XLSX from 'xlsx';
import { createClient } from '@supabase/supabase-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');

// --- Supabase ---
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !supabaseKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

// --- Category normalization ---
function normalizeCategory(raw) {
  const c = raw.toLowerCase();
  if (c.includes('jumbo sun')) return 'Sunny Native';
  if (c.includes('sunny native')) return 'Sunny Native';
  if (c.includes('jumbo shade perennials') || c.includes('jumbo shade')) return 'Shade Native';
  if (c.includes('shade native fern') || c.includes('jumbo native fern') || c.includes('jumbo fern')) return 'Ferns';
  if (c.includes('shade native grass') || c.includes('shade native sedge') || c.includes('jumbo shade grass') || c.includes('jumbo shade sedge')) return 'Grasses & Sedges';
  if (c.includes('grass') || c.includes('sedge') || c.includes('rush')) return 'Grasses & Sedges';
  if (c.includes('fern')) return 'Ferns';
  if (c.includes('shade native')) return 'Shade Native';
  if (c.includes('shrub') || c.includes('woody')) return 'Shrubs & Trees';
  return raw;
}

// --- Strip HTML tags ---
function stripHtml(s) {
  return s
    .replace(/<[^>]+>/g, '\n')
    .replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .trim();
}

// --- Parse description (both plain text and HTML formats) ---
function parseDescription(raw) {
  if (!raw) return {};
  const text = raw.includes('<') ? stripHtml(raw) : raw;
  const result = {};

  // Try key: value lines
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Match patterns like "Soil : W to N" or "Soil Type: Wet | Normal" or "Bloom Months: May | June"
    const match = trimmed.match(/^(Soil|Soil Type|Sun|Height|Color|Bloom|Bloom Months)\s*:?\s*(.*)$/i);
    if (match) {
      const key = match[1].toLowerCase().replace(/\s+/g, '_');
      let val = match[2].trim();

      // Normalize HTML-format values: "Wet | Normal" → "W to N"
      if (key === 'soil' || key === 'soil_type') {
        val = val
          .replace(/\|/g, 'to')
          .replace(/Wet/gi, 'W')
          .replace(/Normal/gi, 'N')
          .replace(/Dry/gi, 'D')
          .replace(/\s+to\s+/g, ' to ')
          .trim();
        result.soil = val;
      } else if (key === 'sun') {
        // Normalize "Woodland" → "W", "Partial" → "S", "Full" → "P"
        val = val
          .replace(/Woodland/gi, 'W')
          .replace(/Part(?:ial)?(?:\s*Shade)?/gi, 'S')
          .replace(/Full(?:\s*Sun)?/gi, 'P')
          .replace(/\|/g, ',')
          .trim();
        result.sun = val;
      } else if (key === 'height') {
        result.height = val;
      } else if (key === 'color') {
        result.color = val;
      } else if (key === 'bloom' || key === 'bloom_months') {
        // HTML format might have "May | June" or "May l June"
        // Convert month names to abbreviation codes
        val = val.replace(/\s*[|l]\s*/g, ' ');
        const monthMap = {
          january: 'J', february: 'F', march: 'M', april: 'A', may: 'M',
          june: 'J', july: 'J', august: 'A', september: 'S', october: 'O',
          november: 'N', december: 'D',
          jan: 'J', feb: 'F', mar: 'M', apr: 'A',
          jun: 'J', jul: 'J', aug: 'A', sep: 'S', oct: 'O', nov: 'N', dec: 'D',
        };
        // If it looks like month names, convert; otherwise keep as-is (already abbreviated)
        if (/[a-z]{3,}/i.test(val)) {
          const months = val.split(/\s+/).map(m => monthMap[m.toLowerCase()] || m);
          result.bloom_months = months.join('');
        } else {
          result.bloom_months = val.replace(/\s+/g, '');
        }
      }
    }
  }
  return result;
}

// --- Extract category from the Categories column ---
function extractCategory(cats) {
  if (!cats) return 'Uncategorized';
  // Take the first category, strip the ID in parens
  const first = cats.split(',')[0].trim();
  const name = first.replace(/\s*\([A-Z0-9]+\)\s*$/, '').replace(/\\\s*,/g, ',').trim();
  return name;
}

// --- Parse plant name ---
function parseCommonName(name) {
  return name.split('(')[0].trim();
}

function parseBotanicalName(name) {
  // Handle nested parens like "Agastache foeniculum (BEE)"
  const match = name.match(/\(([^)]+)\)/);
  if (!match) return '';
  let botan = match[1];
  // Remove "BEE" or "- BEE" suffix
  botan = botan.replace(/\s*[-–]\s*BEE\s*$/i, '').replace(/\s*\(BEE\)\s*$/i, '').trim();
  return botan;
}

// --- Main ---
async function main() {
  const xlsxPath = process.argv[2] || resolve(projectRoot, 'specs/files/ML3GPACXMCY5R_catalog-2026-04-06-1946.xlsx');
  console.log(`Reading: ${xlsxPath}\n`);

  const workbook = XLSX.readFile(xlsxPath);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  // The Square export has a blank first row, so row 2 is the real header.
  // sheet_to_json with default opts treats row 1 as headers (__EMPTY_*).
  // We need to find the actual header row and re-parse.
  const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: '', header: 1 });
  // Find the header row (the one containing "Item Name")
  let headerIdx = rawRows.findIndex(r => r.some(c => String(c).includes('Item Name')));
  if (headerIdx === -1) headerIdx = 0;
  const headers = rawRows[headerIdx].map(h => String(h).trim());
  const rows = rawRows.slice(headerIdx + 1).map(r => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = r[i] !== undefined ? r[i] : ''; });
    return obj;
  }).filter(r => r['Item Name']);

  console.log(`Found ${rows.length} rows in spreadsheet\n`);

  const plants = [];
  let sortOrder = 0;

  for (const row of rows) {
    const name = (row['Item Name'] || '').replace(/\n/g, ' ').trim();
    if (!name) continue;

    const rawCategory = extractCategory(row['Categories'] || row['Reporting Category'] || '');
    const category = normalizeCategory(rawCategory);
    const price = parseFloat(row['Price']) || 2.25;
    const isJumbo = /jumbo/i.test(name);
    const isPollinator = /BEE/i.test(name);
    const description = row['Description'] || '';
    const parsed = parseDescription(description);

    // Stock quantity column has a long name
    const stockCol = Object.keys(row).find(k => k.startsWith('Current Quantity'));
    const stockQty = stockCol ? (parseInt(row[stockCol]) || 100) : 100;

    sortOrder++;
    plants.push({
      name,
      common_name: parseCommonName(name),
      botanical_name: parseBotanicalName(name),
      category,
      price,
      is_jumbo: isJumbo,
      is_pollinator: isPollinator,
      height: parsed.height || null,
      color: parsed.color || null,
      bloom_months: parsed.bloom_months || null,
      sun: parsed.sun || null,
      soil: parsed.soil || null,
      image_filename: null,
      image_url: null,
      stock_quantity: stockQty,
      is_active: true,
      sort_order: sortOrder,
    });
  }

  console.log(`Parsed ${plants.length} plants\n`);

  // Preview first few
  for (const p of plants.slice(0, 3)) {
    console.log(`  ${p.name}`);
    console.log(`    category: ${p.category} | price: $${p.price} | stock: ${p.stock_quantity}`);
    console.log(`    soil: ${p.soil} | sun: ${p.sun} | height: ${p.height} | color: ${p.color} | bloom: ${p.bloom_months}`);
    console.log();
  }

  // Clear existing plants and insert fresh
  console.log('Clearing existing plants...');
  const { error: deleteError } = await supabase.from('plants').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  if (deleteError) {
    console.error('Delete error:', deleteError.message);
    console.error('Have you run scripts/schema.sql in the Supabase SQL Editor?');
    process.exit(1);
  }

  // Insert in batches of 50
  console.log(`Inserting ${plants.length} plants...`);
  const batchSize = 50;
  let inserted = 0;
  for (let i = 0; i < plants.length; i += batchSize) {
    const batch = plants.slice(i, i + batchSize);
    const { error } = await supabase.from('plants').insert(batch);
    if (error) {
      console.error(`Insert error at batch ${i}:`, error.message);
      process.exit(1);
    }
    inserted += batch.length;
    process.stdout.write(`  ${inserted}/${plants.length}\r`);
  }

  console.log(`\nDone! Inserted ${inserted} plants into Supabase.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
