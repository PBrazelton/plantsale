#!/usr/bin/env node

/**
 * Unity Plant Sale — Catalog Seeder
 *
 * Parses the Square export XLSX and upserts into the Supabase `plants` table.
 *
 * Usage:
 *   1. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars (or .env file)
 *   2. Place the Square export XLSX in specs/files/
 *   3. Run: node scripts/seed-catalog.mjs
 *
 * Requires: npm install xlsx @supabase/supabase-js dotenv
 */

import { readFileSync } from 'fs';
import { resolve } from 'path';

// These will be needed when implementing:
// import XLSX from 'xlsx';
// import { createClient } from '@supabase/supabase-js';
// import 'dotenv/config';

console.log('TODO: Implement catalog seeding');
console.log('This script will:');
console.log('  1. Read the Square export XLSX');
console.log('  2. Parse plant data (name, category, price, description fields)');
console.log('  3. Normalize categories');
console.log('  4. Upsert into Supabase plants table');
