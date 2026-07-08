#!/usr/bin/env node

/**
 * Platform library ingest (SPEC build-order step 2).
 *
 * Seeds `plant_library` + `library_images` on the LOCAL Supabase stack from:
 *   1. The Square export XLSX (canonical Unity catalog)
 *   2. Optionally the prod v1 `plants` table (--from-prod, attribute gap-fill)
 *   3. scripts/_gr-results.json structured attributes (facts only — scraped
 *      prose never enters the library; descriptions are template-generated)
 *   4. Wikimedia Commons for openly-licensed images (PD/CC0/CC-BY/CC-BY-SA)
 *
 * Idempotent: plant_library upserts on canonical_key; images update the
 * existing default row per plant. Wikimedia responses are cached in
 * scripts/_wm-cache.json.
 *
 * Usage:
 *   node scripts/ingest-library.mjs [--dry-run] [--limit N] [--skip-images]
 *     [--only <name>] [--from-prod] [--review-status approved|pending]
 *     [--refresh-images] [--allow-remote] [--xlsx <path>]
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { resolve } from 'path';
import { createTargetClient, createProdSourceClient, projectRoot } from './lib/env.mjs';
import {
  readSquareCatalog, botanicalKey, cleanBotanicalName, cleanCommonName,
  categoryToCode, normalizeSun, normalizeSoil, normalizeBloom,
  buildFactDescription, slugify,
} from './lib/catalog-parsers.mjs';

// --- CLI args ---
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] !== undefined ? args[i + 1] : dflt;
};

const DRY_RUN = flag('--dry-run');
const LIMIT = parseInt(opt('--limit', '0'), 10) || 0;
const SKIP_IMAGES = flag('--skip-images');
const ONLY = opt('--only', null)?.toLowerCase() ?? null;
const FROM_PROD = flag('--from-prod');
const DEFAULT_REVIEW_STATUS = opt('--review-status', 'approved');
const REFRESH_IMAGES = flag('--refresh-images');
const ALLOW_REMOTE = flag('--allow-remote');
const XLSX_PATH = opt('--xlsx', resolve(projectRoot, 'specs/files/ML3GPACXMCY5R_catalog-2026-04-06-1946.xlsx'));

const GR_RESULTS = resolve(projectRoot, 'scripts/_gr-results.json');
const WM_CACHE_FILE = resolve(projectRoot, 'scripts/_wm-cache.json');
const WM_DELAY_MS = 700;
const WM_USER_AGENT = 'PlantSaleSite/1.0 (plant library ingest; paul@brazelton.net)';
const BUCKET = 'library-images';

// --- Wikimedia cache (same pattern as _gr-cache in scrape-glacial-ridge) ---
let wmCache = {};
if (existsSync(WM_CACHE_FILE)) {
  try { wmCache = JSON.parse(readFileSync(WM_CACHE_FILE, 'utf8')); } catch {}
}
function saveWmCache() {
  writeFileSync(WM_CACHE_FILE, JSON.stringify(wmCache, null, 2));
}

// =====================================================================
// 1–3. Build the deduped record set
// =====================================================================

function mergeAttrs(target, source) {
  for (const k of ['sun', 'soil', 'height', 'color', 'bloom_months']) {
    if (!target[k] && source[k]) target[k] = source[k];
  }
}

async function buildRecords() {
  // 1. Square XLSX — the canonical Unity list.
  const xlsxRecords = readSquareCatalog(XLSX_PATH);
  console.log(`XLSX: ${xlsxRecords.length} rows`);

  // Dedup by botanical key (jumbo variants collapse into one library row).
  const byKey = new Map();
  const noBotanical = [];
  for (const rec of xlsxRecords) {
    const bk = botanicalKey(rec.botanical_name);
    if (!bk?.key) {
      noBotanical.push(rec);
      continue;
    }
    const existing = byKey.get(bk.key);
    if (existing) {
      // Prefer the non-jumbo variant's presentation fields.
      if (existing.is_jumbo && !rec.is_jumbo) {
        existing.common_name = rec.common_name;
        existing.sort_order = rec.sort_order;
      }
      existing.is_pollinator_plant = existing.is_pollinator_plant || rec.is_pollinator_plant;
      if (existing.category !== rec.category) existing.category_conflict = true;
      mergeAttrs(existing, rec);
    } else {
      byKey.set(bk.key, { ...rec, typo_fixed: bk.typoFixed });
    }
  }
  // Keyless records (no botanical name) dedup by slug of common name.
  for (const rec of noBotanical) {
    const key = `common:${slugify(rec.common_name)}`;
    if (!byKey.has(key)) byKey.set(key, { ...rec, no_botanical: true });
  }
  console.log(`Deduped to ${byKey.size} library candidates (${noBotanical.length} without botanical name)`);

  // 2. Optional prod gap-fill: rows missing from the XLSX + attribute gaps.
  if (FROM_PROD) {
    const { client: prod } = createProdSourceClient();
    const { data: prodPlants, error } = await prod
      .from('plants')
      .select('name, common_name, botanical_name, category, sun, soil, height, color, bloom_months, is_pollinator');
    if (error) throw new Error(`prod read failed: ${error.message}`);
    let added = 0, enriched = 0;
    for (const p of prodPlants) {
      const bk = botanicalKey(p.botanical_name || '');
      const key = bk?.key || `common:${slugify(cleanCommonName(p.common_name || p.name))}`;
      const existing = byKey.get(key);
      if (existing) {
        const before = JSON.stringify([existing.sun, existing.soil, existing.height, existing.color, existing.bloom_months]);
        mergeAttrs(existing, p);
        if (JSON.stringify([existing.sun, existing.soil, existing.height, existing.color, existing.bloom_months]) !== before) enriched++;
      } else {
        byKey.set(key, {
          raw_name: p.name,
          common_name: cleanCommonName(p.common_name || p.name),
          botanical_name: cleanBotanicalName(p.botanical_name),
          category: categoryToCode(p.category),
          is_pollinator_plant: !!p.is_pollinator,
          sun: p.sun, soil: p.soil, height: p.height, color: p.color,
          bloom_months: p.bloom_months,
          sort_order: 9000,
          typo_fixed: bk?.typoFixed || false,
          no_botanical: !bk?.key,
        });
        added++;
      }
    }
    console.log(`Prod gap-fill: +${added} plants, ${enriched} enriched (attributes only — prose never copied)`);
  }

  // 3. Glacial Ridge enrichment — structured facts only, never prose.
  if (existsSync(GR_RESULTS)) {
    const gr = JSON.parse(readFileSync(GR_RESULTS, 'utf8'));
    let enriched = 0;
    for (const g of gr) {
      const bk = botanicalKey((g.name.match(/\(([^)]+)\)/)?.[1]) || '');
      if (!bk?.key) continue;
      const rec = byKey.get(bk.key);
      if (!rec) continue;
      const facts = {
        sun: normalizeSun(g.scraped.sun),
        soil: normalizeSoil(g.scraped.soil),
        height: g.scraped.height || null,
        color: g.scraped.color || null,
        bloom_months: normalizeBloom(g.scraped.bloom_months),
      };
      const before = JSON.stringify([rec.sun, rec.soil, rec.height, rec.color, rec.bloom_months]);
      mergeAttrs(rec, facts);
      if (JSON.stringify([rec.sun, rec.soil, rec.height, rec.color, rec.bloom_months]) !== before) {
        enriched++;
        rec.gr_source_url = g.url;
      }
    }
    console.log(`Glacial Ridge: enriched ${enriched} records (structured attributes only)`);
  }

  let records = [...byKey.values()];
  if (ONLY) {
    records = records.filter(r =>
      r.common_name.toLowerCase().includes(ONLY) ||
      (r.botanical_name || '').toLowerCase().includes(ONLY));
  }
  if (LIMIT > 0) records = records.slice(0, LIMIT);
  return records;
}

// =====================================================================
// 4. Library rows + upsert
// =====================================================================

function toLibraryRow(rec) {
  // Hand-curated typo fixes stay approved; only genuinely low-confidence
  // rows (no botanical name, category conflict between sources) go pending.
  let review = DEFAULT_REVIEW_STATUS;
  if (rec.no_botanical || rec.category_conflict) review = 'pending';

  return {
    canonical_key: rec.botanical_name ? slugify(rec.botanical_name) : slugify(rec.common_name),
    common_name: rec.common_name,
    botanical_name: rec.botanical_name || null,
    description: buildFactDescription(rec),
    sun: rec.sun || null,
    soil: rec.soil || null,
    height: rec.height || null,
    color: rec.color || null,
    // Bloom codes are all-caps initials ("JJAS"); anything else is junk
    // that leaked from a malformed description line.
    bloom_months: rec.bloom_months && /^[A-Z]+$/.test(rec.bloom_months) ? rec.bloom_months : null,
    category: rec.category,
    is_pollinator_plant: !!rec.is_pollinator_plant,
    native_regions: ['minnesota'],
    source: 'ingest:unity-square',
    source_url: rec.gr_source_url || null,
    review_status: review,
  };
}

// =====================================================================
// 5. Wikimedia Commons images
// =====================================================================

const LICENSE_MAP = [
  [/^(public domain|pd)/i, 'PD'],
  [/^cc0/i, 'CC0'],
  [/^cc[ -]by[ -]sa/i, 'CC-BY-SA'],
  [/^cc[ -]by/i, 'CC-BY'],
];

const REJECT_TITLE = /map|distribution|range|herbarium|illustration|botanical print|seed|specimen/i;

function mapLicense(shortName) {
  if (!shortName) return null;
  for (const [re, code] of LICENSE_MAP) {
    if (re.test(shortName.trim())) return code;
  }
  return null; // GFDL-only, fair use, "Copyrighted free use", etc. → reject
}

function stripTags(html) {
  return html ? html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim() : '';
}

async function wmSearch(botanical) {
  const cacheKey = botanical.toLowerCase();
  if (!REFRESH_IMAGES && wmCache[cacheKey] !== undefined) return wmCache[cacheKey];

  await new Promise(r => setTimeout(r, WM_DELAY_MS));
  const params = new URLSearchParams({
    action: 'query', format: 'json',
    generator: 'search', gsrnamespace: '6', gsrlimit: '8',
    gsrsearch: `"${botanical}" filetype:bitmap`,
    prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiurlwidth: '1200',
  });
  try {
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
      headers: { 'User-Agent': WM_USER_AGENT },
    });
    const json = res.ok ? await res.json() : null;
    wmCache[cacheKey] = json;
    saveWmCache();
    return json;
  } catch {
    wmCache[cacheKey] = null;
    saveWmCache();
    return null;
  }
}

// Pick the best acceptable candidate from a Commons search response.
function pickCandidate(json) {
  const pages = json?.query?.pages;
  if (!pages) return null;
  const candidates = Object.values(pages).sort((a, b) => (a.index ?? 99) - (b.index ?? 99));
  for (const page of candidates) {
    if (REJECT_TITLE.test(page.title || '')) continue;
    const info = page.imageinfo?.[0];
    if (!info) continue;
    if (!/^image\/(jpeg|png)$/.test(info.mime || '')) continue;
    const meta = info.extmetadata || {};
    const license = mapLicense(meta.LicenseShortName?.value);
    if (!license) continue;
    const artist = stripTags(meta.Artist?.value);
    if ((license === 'CC-BY' || license === 'CC-BY-SA') && !artist) continue; // attribution required
    return {
      title: page.title,
      thumbUrl: info.thumburl || info.url,
      mime: info.mime,
      license,
      attribution: license === 'PD' || license === 'CC0'
        ? (artist ? `${artist}, via Wikimedia Commons` : null)
        : `${artist}, via Wikimedia Commons, ${stripTags(meta.LicenseShortName.value)}`,
      sourceUrl: info.descriptionurl,
    };
  }
  return null;
}

async function ensureBucket(supabase) {
  const { data: buckets } = await supabase.storage.listBuckets();
  if (!buckets?.some(b => b.name === BUCKET)) {
    await supabase.storage.createBucket(BUCKET, { public: true, fileSizeLimit: 10 * 1024 * 1024 });
  }
}

async function attachImage(supabase, libraryRow, stats) {
  // Skip when a default image already exists (unless refreshing).
  const { data: existing } = await supabase
    .from('library_images')
    .select('id')
    .eq('plant_library_id', libraryRow.id)
    .eq('is_default', true)
    .maybeSingle();
  if (existing && !REFRESH_IMAGES) { stats.skipped++; return; }

  if (!libraryRow.botanical_name) { stats.missed++; return; }
  const json = await wmSearch(libraryRow.botanical_name);
  const candidate = json ? pickCandidate(json) : null;
  if (!candidate) { stats.missed++; return; }

  // Download the 1200px thumb and re-host in our Storage — extension and
  // contentType follow the actual mime (Commons serves PNG and JPEG).
  // The polite delay applies to downloads too: when the API responses are
  // all cache hits, back-to-back downloads get throttled by Wikimedia.
  const ext = candidate.mime === 'image/png' ? 'png' : 'jpg';
  await new Promise(r => setTimeout(r, WM_DELAY_MS));
  let imgRes = await fetch(candidate.thumbUrl, { headers: { 'User-Agent': WM_USER_AGENT } });
  if (imgRes.status === 429) {
    await new Promise(r => setTimeout(r, 5000));
    imgRes = await fetch(candidate.thumbUrl, { headers: { 'User-Agent': WM_USER_AGENT } });
  }
  if (!imgRes.ok) { stats.missed++; return; }
  const bytes = Buffer.from(await imgRes.arrayBuffer());
  const path = `plants/${libraryRow.id}/primary.${ext}`;
  const { error: upErr } = await supabase.storage.from(BUCKET)
    .upload(path, bytes, { contentType: candidate.mime, upsert: true });
  if (upErr) { console.warn(`  upload failed for ${libraryRow.common_name}: ${upErr.message}`); stats.missed++; return; }
  const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);

  const row = {
    plant_library_id: libraryRow.id,
    public_url: pub.publicUrl,
    license: candidate.license,
    attribution: candidate.attribution,
    source_url: candidate.sourceUrl,
    is_default: true,
    sort_order: 0,
  };
  // Idempotency: update the existing default row or insert a new one.
  // Single-threaded here; the library_images_default_idx partial unique
  // index is the backstop.
  const { error } = existing
    ? await supabase.from('library_images').update(row).eq('id', existing.id)
    : await supabase.from('library_images').insert(row);
  if (error) { console.warn(`  image row failed for ${libraryRow.common_name}: ${error.message}`); stats.missed++; return; }
  stats.attached++;
}

// =====================================================================
// Main
// =====================================================================

async function main() {
  const records = await buildRecords();
  const rows = records.map(toLibraryRow);
  const pending = rows.filter(r => r.review_status === 'pending');

  console.log(`\n${rows.length} library rows (${rows.length - pending.length} approved, ${pending.length} pending)`);
  if (pending.length) {
    console.log('Pending (low confidence):');
    for (const p of pending) console.log(`  - ${p.common_name} (${p.botanical_name || 'no botanical name'})`);
  }

  if (DRY_RUN) {
    console.log('\nSample rows:');
    for (const r of rows.slice(0, 3)) console.log(JSON.stringify(r, null, 2));
    console.log('\n--dry-run: no writes performed.');
    return;
  }

  const { client: supabase, url } = createTargetClient({ allowRemote: ALLOW_REMOTE });
  console.log(`\nWriting to ${url}`);

  // Upsert plant_library in batches (canonical_key is the conflict target).
  let upserted = 0;
  const libraryRows = [];
  for (let i = 0; i < rows.length; i += 50) {
    const batch = rows.slice(i, i + 50);
    const { data, error } = await supabase
      .from('plant_library')
      .upsert(batch, { onConflict: 'canonical_key' })
      .select('id, common_name, botanical_name');
    if (error) {
      console.error(`Upsert error at batch ${i}: ${error.message}`);
      process.exit(1);
    }
    libraryRows.push(...data);
    upserted += batch.length;
    process.stdout.write(`  upserted ${upserted}/${rows.length}\r`);
  }
  console.log(`\nUpserted ${upserted} plant_library rows.`);

  if (!SKIP_IMAGES) {
    await ensureBucket(supabase);
    const stats = { attached: 0, skipped: 0, missed: 0 };
    let n = 0;
    for (const libRow of libraryRows) {
      n++;
      process.stdout.write(`  images ${n}/${libraryRows.length} (ok ${stats.attached}, cached-skip ${stats.skipped}, missed ${stats.missed})\r`);
      await attachImage(supabase, libRow, stats);
    }
    console.log(`\nImages: ${stats.attached} attached, ${stats.skipped} already present, ${stats.missed} not found/rejected.`);
  }

  console.log('\nDone.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
