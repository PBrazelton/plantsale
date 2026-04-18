#!/usr/bin/env node

/**
 * Unity Plant Sale — Glacial Ridge Attribute Scraper
 *
 * Phase 1: Crawls category pages to build a URL index of all products
 * Phase 2: Fuzzy-matches our plants to those URLs
 * Phase 3: Scrapes matched pages for attributes + descriptions
 *
 * Read-only: only fetches pages, never posts/modifies anything on Glacial Ridge.
 *
 * Usage:
 *   node scripts/scrape-glacial-ridge.mjs [--dry-run] [--limit N] [--skip-index]
 */

import 'dotenv/config';
import { writeFileSync, existsSync, readFileSync } from 'fs';
import { createClient } from '@supabase/supabase-js';
import * as cheerio from 'cheerio';

const DRY_RUN = process.argv.includes('--dry-run');
const SKIP_INDEX = process.argv.includes('--skip-index');
const LIMIT = process.argv.includes('--limit')
  ? parseInt(process.argv[process.argv.indexOf('--limit') + 1])
  : Infinity;

const BASE = 'https://glacialridgegrowers.com';
const DELAY_MS = 1200;
const CACHE_FILE = 'scripts/_gr-cache.json';
const INDEX_FILE = 'scripts/_gr-index.json';

// --- Supabase ---
const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// --- URL cache ---
let cache = {};
if (existsSync(CACHE_FILE)) {
  try { cache = JSON.parse(readFileSync(CACHE_FILE, 'utf8')); } catch {}
}
function saveCache() {
  writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
}

async function fetchPage(url) {
  if (cache[url] !== undefined) return cache[url];
  await new Promise((r) => setTimeout(r, DELAY_MS));
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'UnityPlantSale/1.0 (church fundraiser catalog enrichment)',
        Accept: 'text/html',
      },
    });
    if (res.ok) {
      const html = await res.text();
      cache[url] = html;
      saveCache();
      return html;
    }
    cache[url] = null;
    saveCache();
    return null;
  } catch {
    cache[url] = null;
    saveCache();
    return null;
  }
}

// =============================================
// PHASE 1: Build URL index from category pages
// =============================================
async function buildIndex() {
  if (SKIP_INDEX && existsSync(INDEX_FILE)) {
    console.log('Loading cached index...\n');
    return JSON.parse(readFileSync(INDEX_FILE, 'utf8'));
  }

  console.log('=== Phase 1: Building URL index from category pages ===\n');

  // All native subcategory pages with pagination
  const categorySeeds = [
    '/natives/native-perennials-shade/',
    '/natives/native-perennials-ferns/',
    '/natives/native-perennials-sun/',
    '/natives/native-grasses-sedges-rushes-shade/',
    '/natives/native-grasses-sedges-rushes-sun/',
    '/natives/jumbo-shady-perennials/',
    '/natives/jumbo-ferns/',
    '/natives/jumbo-sunny-perennial/',
    '/natives/jumbo-native-shade-grasses-sedges-rushes/',
    '/natives/jumbo-native-sun-grasses-sedges-rushes/',
    '/natives/native-woody-shrubs/',
  ];

  const allProductUrls = new Map(); // slug → full URL

  for (const catPath of categorySeeds) {
    let page = 1;
    let hasMore = true;

    while (hasMore) {
      const url = page === 1
        ? `${BASE}${catPath}`
        : `${BASE}${catPath}page/${page}/`;

      process.stdout.write(`  Crawling ${url}...`);
      const html = await fetchPage(url);

      if (!html) {
        console.log(' (end)');
        hasMore = false;
        break;
      }

      const $ = cheerio.load(html);
      const links = [];

      // Find product links - WooCommerce typically uses these patterns
      $('a[href]').each((_, el) => {
        const href = $(el).attr('href');
        if (href && href.startsWith(BASE + '/') && !href.includes('/product-category/') && !href.includes('/page/')) {
          const slug = href.replace(BASE, '').replace(/^\/|\/$/g, '');
          // Product slugs are usually long with hyphens and don't match category patterns
          if (slug && slug.includes('-') && !slug.match(/^(native|mn-hardy|annuals|herbs|vegetables|organics|fall-mums|pollinator)/)) {
            allProductUrls.set(slug, href);
          }
        }
      });

      // Check for next page
      const nextLink = $('a.next, a.woocommerce-pagination-next, .next.page-numbers').attr('href');
      if (nextLink) {
        page++;
        console.log(` found ${allProductUrls.size} products so far`);
      } else {
        console.log(` done (${allProductUrls.size} total)`);
        hasMore = false;
      }
    }
  }

  const index = [...allProductUrls.entries()].map(([slug, url]) => ({ slug, url }));
  writeFileSync(INDEX_FILE, JSON.stringify(index, null, 2));
  console.log(`\nIndex built: ${index.length} product URLs\n`);
  return index;
}

// =============================================
// PHASE 1.5: Search for unmatched plants
// =============================================
async function searchForMissed(plants, index) {
  console.log('=== Phase 1.5: Searching for unmatched plants ===\n');

  const existingSlugs = new Set(index.map(e => e.slug));
  let found = 0;

  for (const plant of plants) {
    // Build a search query from botanical name (most reliable)
    const botanical = (plant.botanical_name || '').replace(/\s*\(BEE\)\s*/gi, '').trim();
    if (!botanical) continue;

    const query = encodeURIComponent(botanical);
    const searchUrl = `${BASE}/search.php?search_query=${query}&section=product`;

    const html = await fetchPage(searchUrl);
    if (!html) continue;

    const $ = cheerio.load(html);

    // Extract product URLs from search results
    $('a[href]').each((_, el) => {
      const href = $(el).attr('href') || '';
      if (!href.startsWith(BASE + '/')) return;
      const slug = href.replace(BASE + '/', '').replace(/\/$/, '');
      if (!slug || !slug.includes('-') || existingSlugs.has(slug)) return;
      // Filter: slug should contain genus or species from the botanical name
      const parts = botanical.toLowerCase().split(/\s+/);
      const genus = parts[0] || '';
      const species = parts[1] || '';
      if (genus && slug.includes(genus.toLowerCase())) {
        existingSlugs.add(slug);
        index.push({ slug, url: href.replace(/\/$/, '') + '/' });
        found++;
      }
    });
  }

  // Save updated index
  writeFileSync(INDEX_FILE, JSON.stringify(index, null, 2));
  console.log(`Search discovered ${found} additional product URLs (${index.length} total)\n`);
  return index;
}

// =============================================
// PHASE 2: Fuzzy match our plants to URLs
// =============================================
function slugify(s) {
  return s.toLowerCase().replace(/['']/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function fuzzyMatch(plant, index) {
  const common = (plant.common_name || '').replace(/\s*jumbo\s*/i, '').trim();
  const botanical = plant.botanical_name || '';
  const slugCommon = slugify(common);
  const slugBotan = slugify(botanical);
  const botanParts = botanical.toLowerCase().split(/\s+/);
  const genus = botanParts[0] || '';
  const species = botanParts[1] || '';

  let bestMatch = null;
  let bestScore = 0;

  for (const entry of index) {
    const s = entry.slug.toLowerCase();
    let score = 0;

    // Exact botanical match (genus + species in slug)
    if (genus && species && s.includes(slugify(genus)) && s.includes(slugify(species))) {
      score += 50;
    } else if (genus && s.includes(slugify(genus))) {
      score += 15;
    }

    // Common name match
    if (slugCommon && s.includes(slugCommon)) {
      score += 30;
    } else {
      // Partial common name: check individual words (3+ chars)
      const words = common.toLowerCase().split(/\s+/).filter(w => w.length >= 3);
      const wordHits = words.filter(w => s.includes(slugify(w))).length;
      if (wordHits >= 2) score += 15;
    }

    // Penalize if slug contains "sold-out" or other noise
    if (s.includes('sold-out')) score -= 5;

    // Prefer 18ct variants (standard size, not jumbo)
    if (s.includes('-18ct')) score += 2;

    if (score > bestScore) {
      bestScore = score;
      bestMatch = entry;
    }
  }

  // Require minimum confidence
  return bestScore >= 40 ? bestMatch : null;
}

// =============================================
// PHASE 3: Scrape matched pages
// =============================================
function parsePlantPage(html) {
  const $ = cheerio.load(html);
  const result = {};

  // Description — try multiple selectors
  const descTab = $('.woocommerce-Tabs-panel--description').text().trim();
  const shortDesc = $('.woocommerce-product-details__short-description').text().trim();
  // Glacial Ridge uses .tab-content#tab-description
  let panelDesc = $('#tab-description').text().trim().replace(/\s+/g, ' ');
  if (!panelDesc) {
    // Fallback: scan all .tab-content divs
    $('.tab-content').each((_, el) => {
      const t = $(el).text().trim().replace(/\s+/g, ' ');
      if (t.length > 15 && t.length < 1000 && !t.includes('Write a Review') && !t.includes('fb-comments') && !t.includes('login to the control') && !panelDesc) {
        panelDesc = t;
      }
    });
  }
  result.description = (descTab || shortDesc || panelDesc || '').replace(/\s+/g, ' ').trim();

  // Parse structured attributes from full page text
  const fullText = $('body').text();
  const attrPatterns = [
    { key: 'bloom_months', pat: /Bloom\s*(?:Months?)?\s*[:：]\s*([^\n]+)/i },
    { key: 'color', pat: /(?:Flower\s*)?Color\s*[:：]\s*([^\n]+)/i },
    { key: 'height', pat: /Height\s*[:：]\s*([^\n]+)/i },
    { key: 'soil', pat: /Soil\s*(?:Type)?\s*[:：]\s*([^\n]+)/i },
    { key: 'sun', pat: /Sun\s*(?:Exposure)?\s*[:：]\s*([^\n]+)/i },
  ];

  for (const { key, pat } of attrPatterns) {
    const match = fullText.match(pat);
    if (match) {
      let val = match[1].trim()
        .replace(/\s*\|\s*/g, ', ')  // pipe separator only (not the letter l)
        .replace(/\s+l\s+/g, ', ')   // standalone l as separator (surrounded by spaces)
        .replace(/\s+/g, ' ')
        .replace(/\s*(Add to cart|Quantity|Reviews|Description|SKU|Categor).*$/i, '')
        .trim();
      if (val && val.length < 100) result[key] = val;
    }
  }

  const title = $('h1.product_title, h1.entry-title').first().text().trim();
  if (title) result.page_title = title;

  return result;
}

function normalizeSun(raw) {
  if (!raw) return null;
  return raw
    .replace(/Prairie/gi, 'P')
    .replace(/Savannah/gi, 'S')
    .replace(/Woodland/gi, 'W')
    .replace(/Full\s*Sun/gi, 'P')
    .replace(/Part(?:ial)?\s*(?:Shade|Sun)/gi, 'S')
    .replace(/Shade/gi, 'W')
    .replace(/,\s*/g, ', ')
    .trim();
}

function normalizeSoil(raw) {
  if (!raw) return null;
  return raw
    .replace(/Wet/gi, 'W')
    .replace(/Normal/gi, 'N')
    .replace(/Dry/gi, 'D')
    .replace(/Moist/gi, 'N')
    .replace(/,\s*/g, ' to ')
    .trim();
}

function normalizeBloom(raw) {
  if (!raw) return null;
  const monthMap = {
    january: 'J', february: 'F', march: 'M', april: 'A', may: 'M',
    june: 'J', july: 'J', august: 'A', september: 'S', october: 'O',
    november: 'N', december: 'D',
  };
  const parts = raw.split(/[,]\s*/);
  const codes = parts.map(m => monthMap[m.trim().toLowerCase()] || m.trim());
  if (codes.every(c => c.length === 1)) return codes.join('');
  return raw;
}

// =============================================
// Main
// =============================================
async function main() {
  // Phase 1: Build index from category pages
  let index = await buildIndex();

  // Get our plants
  const { data: plants, error } = await supabase
    .from('plants')
    .select('id, name, common_name, botanical_name, height, color, bloom_months, sun, soil, description')
    .eq('is_active', true)
    .order('name');

  if (error) { console.error('DB error:', error.message); process.exit(1); }

  // Group by botanical name (jumbo shares page with regular)
  const byBotan = {};
  for (const p of plants) {
    const key = (p.botanical_name || p.common_name || p.name).toLowerCase().trim();
    if (!byBotan[key]) byBotan[key] = [];
    byBotan[key].push(p);
  }

  // Phase 2: First match pass
  console.log('=== Phase 2: Matching plants to Glacial Ridge URLs ===\n');
  console.log(`${plants.length} plants in DB, ${index.length} products indexed\n`);

  const results = [];
  let matched = 0;
  let missed = 0;
  let processed = 0;
  const missedPlants = [];
  const missedGroups = []; // groups that didn't match — for search phase

  for (const [key, group] of Object.entries(byBotan)) {
    if (processed >= LIMIT) break;
    processed++;

    const rep = group[0];
    const match = fuzzyMatch(rep, index);

    if (match) {
      const html = await fetchPage(match.url);
      if (html) {
        const data = parsePlantPage(html);
        if (Object.keys(data).length > 0) {
          matched++;
          console.log(`✓ ${rep.common_name.padEnd(40)} → ${match.slug}`);
          for (const plant of group) {
            results.push({ id: plant.id, name: plant.name, scraped: data, url: match.url });
          }
          continue;
        }
      }
    }

    missed++;
    missedGroups.push({ key, group });
  }

  console.log(`\nFirst pass: ${matched} matched, ${missed} missed\n`);

  // Phase 1.5: Search for missed plants, then re-match
  if (missedGroups.length > 0) {
    const missedReps = missedGroups.map(g => g.group[0]);
    index = await searchForMissed(missedReps, index);

    console.log('=== Phase 2b: Re-matching after search discovery ===\n');
    let recovered = 0;
    const stillMissed = [];

    for (const { key, group } of missedGroups) {
      const rep = group[0];
      const match = fuzzyMatch(rep, index);

      if (match) {
        const html = await fetchPage(match.url);
        if (html) {
          const data = parsePlantPage(html);
          if (Object.keys(data).length > 0) {
            recovered++;
            matched++;
            missed--;
            console.log(`✓ ${rep.common_name.padEnd(40)} → ${match.slug}`);
            for (const plant of group) {
              results.push({ id: plant.id, name: plant.name, scraped: data, url: match.url });
            }
            continue;
          }
        }
      }

      stillMissed.push(rep.common_name + (rep.botanical_name ? ` (${rep.botanical_name})` : ''));
      console.log(`✗ ${rep.common_name}`);
    }

    missedPlants.push(...stillMissed);
    console.log(`\nRecovered ${recovered} plants via search`);
  }

  console.log(`\n========================================`);
  console.log(`  Matched: ${matched} / ${processed} unique plants`);
  console.log(`  Missed:  ${missed}`);
  console.log(`  Plants covered: ${results.length} (including jumbo variants)`);
  console.log(`========================================\n`);

  writeFileSync('scripts/_gr-results.json', JSON.stringify(results, null, 2));
  writeFileSync('scripts/_gr-missed.json', JSON.stringify(missedPlants, null, 2));
  console.log('Results: scripts/_gr-results.json');
  console.log('Missed:  scripts/_gr-missed.json\n');

  if (DRY_RUN) {
    console.log('[DRY RUN] Skipping database updates.');
    return;
  }

  // Update Supabase
  console.log('Updating Supabase...');
  let updated = 0;
  for (const r of results) {
    const s = r.scraped;
    const updates = {};

    if (s.description) updates.description = s.description;
    if (s.sun) updates.sun = normalizeSun(s.sun);
    if (s.soil) updates.soil = normalizeSoil(s.soil);
    if (s.bloom_months) updates.bloom_months = normalizeBloom(s.bloom_months);
    if (s.height) updates.height = s.height;
    if (s.color) updates.color = s.color;

    if (Object.keys(updates).length > 0) {
      const { error: err } = await supabase.from('plants').update(updates).eq('id', r.id);
      if (err) {
        console.error(`  Failed: ${r.name} — ${err.message}`);
      } else {
        updated++;
      }
      if (updated % 20 === 0) await new Promise(r => setTimeout(r, 200));
    }
  }

  console.log(`\nDone! Updated ${updated} plants in Supabase.`);
}

main().catch((err) => { console.error(err); process.exit(1); });
