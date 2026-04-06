#!/usr/bin/env node

/**
 * Unity Plant Sale — Image Manifest Importer
 *
 * Maps _manifest.json image filenames to the plants table.
 *
 * Usage:
 *   1. Run extract-square-images.mjs first to generate plant-images/_manifest.json
 *   2. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars
 *   3. Run: node scripts/import-manifest.mjs
 */

console.log('TODO: Implement manifest import');
console.log('This script will:');
console.log('  1. Read plant-images/_manifest.json');
console.log('  2. Match item_name to plants.name in Supabase');
console.log('  3. Update image_filename for each matched plant');
