#!/usr/bin/env node

/**
 * Unity Plant Sale — Image Manifest Importer
 *
 * Maps _manifest.json image filenames to the plants table in Supabase.
 *
 * Usage:
 *   node scripts/import-manifest.mjs
 */

import 'dotenv/config';
import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(__dirname, '..');

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !supabaseKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseKey);

async function main() {
  const manifestPath = resolve(projectRoot, 'plant-images/_manifest.json');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  console.log(`Loaded manifest with ${manifest.length} entries\n`);

  // Get all plants from DB
  const { data: plants, error } = await supabase.from('plants').select('id, name');
  if (error) {
    console.error('Failed to fetch plants:', error.message);
    process.exit(1);
  }
  console.log(`Found ${plants.length} plants in DB\n`);

  // Build a lookup: normalize plant name → plant record
  const plantsByName = {};
  for (const p of plants) {
    plantsByName[p.name.toLowerCase().replace(/\n/g, ' ').trim()] = p;
  }

  let matched = 0;
  let unmatched = 0;
  const unmatchedNames = [];

  // Group manifest entries by item_name (some plants have multiple images, use first)
  const byName = {};
  for (const entry of manifest) {
    const key = entry.item_name.toLowerCase().replace(/\n/g, ' ').trim();
    if (!byName[key]) byName[key] = entry;
  }

  for (const [key, entry] of Object.entries(byName)) {
    const plant = plantsByName[key];
    if (!plant) {
      unmatched++;
      unmatchedNames.push(entry.item_name);
      continue;
    }

    // Retry up to 3 times with backoff
    let success = false;
    for (let attempt = 0; attempt < 3 && !success; attempt++) {
      if (attempt > 0) await new Promise(r => setTimeout(r, 1000 * attempt));
      // Only set image_filename here. image_url is populated by
      // scripts/upload-images-to-storage.mjs (Supabase Storage CDN URL).
      const { error: updateError } = await supabase
        .from('plants')
        .update({ image_filename: entry.filename })
        .eq('id', plant.id);

      if (updateError) {
        if (attempt === 2) console.error(`  Failed to update "${plant.name}":`, updateError.message);
      } else {
        success = true;
      }
    }
    if (success) matched++;

    // Small delay to avoid rate limits
    if (matched % 20 === 0) await new Promise(r => setTimeout(r, 200));
  }

  console.log(`\nMatched: ${matched}`);
  console.log(`Unmatched: ${unmatched}`);
  if (unmatchedNames.length) {
    console.log('\nUnmatched manifest entries:');
    unmatchedNames.forEach(n => console.log(`  - ${n}`));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
