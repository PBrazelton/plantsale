#!/usr/bin/env node

/**
 * Unity backfill (SPEC build-order step 3 / §Backfill plan).
 *
 * Reads Unity's real catalog from the PROD v1 `plants` table (read-only,
 * .env creds) and writes the v3 shape to the LOCAL stack (.env.local) in
 * ONE transaction via the `pg` client:
 *
 *   site (unity-church, theme = UNITY_THEME) → owner membership +
 *   platform admin → sale → plants (ids preserved) → sale_plants +
 *   plant_images → post-commit smoke test through anon RLS.
 *
 * Idempotent: starts by deleting the unity-church tenant (seed.sql
 * fixtures or a previous run) and asserts nothing is left behind before
 * re-inserting.
 *
 * Usage:
 *   node scripts/migrate-to-v3.mjs [--owner-email <email>]
 *     [--sale-status draft|preview|open] [--with-sample-orders] [--dry-run]
 */

import pg from 'pg';
import { createTargetClient, createTargetAnonClient, createProdSourceClient, localDbUrl } from './lib/env.mjs';
import { botanicalKey, categoryToCode, cleanBotanicalName, cleanCommonName } from './lib/catalog-parsers.mjs';
import { UNITY_THEME } from '../src/lib/theme.js';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] !== undefined ? args[i + 1] : dflt;
};

const OWNER_EMAIL = opt('--owner-email', 'admin@unity.test');
const SALE_STATUS = opt('--sale-status', 'open');
const WITH_SAMPLE_ORDERS = flag('--with-sample-orders');
const DRY_RUN = flag('--dry-run');

const SLUG = 'unity-church';
const SITE_SCOPED_TABLES = ['order_items', 'orders', 'sale_plants', 'plant_images', 'sales', 'plants', 'site_members'];
// site_members is NOT deleted explicitly — the last-owner guard blocks
// that while the site exists. The sites cascade removes members after the
// site row is gone, which the guard deliberately permits.
const EXPLICIT_DELETE_TABLES = SITE_SCOPED_TABLES.filter(t => t !== 'site_members');

if (!['draft', 'preview', 'open'].includes(SALE_STATUS)) {
  console.error(`Invalid --sale-status: ${SALE_STATUS}`);
  process.exit(1);
}

function saleSchedule(status) {
  const day = 24 * 3600 * 1000;
  const now = Date.now();
  if (status === 'draft') {
    return { opens: null, closes: null, pickup: null, location: null };
  }
  // Non-draft statuses must satisfy the non_draft_requires_schedule CHECK.
  const location = 'Unity Church parking lot — 733 Mississippi Blvd, St. Paul';
  if (status === 'preview') {
    return {
      opens: new Date(now + 7 * day), closes: new Date(now + 21 * day),
      pickup: new Date(now + 28 * day), location,
    };
  }
  return {
    opens: new Date(now - 1 * day), closes: new Date(now + 14 * day),
    pickup: new Date(now + 21 * day), location,
  };
}

async function ensureUser(db, targetClient, email) {
  const { rows } = await db.query('select id from auth.users where lower(email) = lower($1)', [email]);
  if (rows.length) return rows[0].id;
  console.log(`Auth user ${email} not found locally — creating (password: plants!)`);
  const { data, error } = await targetClient.auth.admin.createUser({
    email,
    password: 'plants!',
    email_confirm: true,
  });
  if (error) throw new Error(`createUser failed: ${error.message}`);
  return data.user.id;
}

async function main() {
  // --- Read prod v1 catalog (read-only) ---
  const { client: prod, url: prodUrl } = createProdSourceClient();
  console.log(`Reading v1 catalog from ${prodUrl}`);
  const { data: v1Plants, error: prodErr } = await prod
    .from('plants')
    .select('id, name, common_name, botanical_name, category, price, is_jumbo, is_pollinator, height, color, bloom_months, sun, soil, description, image_filename, image_url, stock_quantity, is_active, sort_order')
    .order('sort_order');
  if (prodErr) throw new Error(`prod read failed: ${prodErr.message}`);
  console.log(`  ${v1Plants.length} v1 plants`);

  if (DRY_RUN) {
    const sample = v1Plants[0];
    console.log('\nSample v1 row:', JSON.stringify(sample, null, 2));
    console.log(`\nWould create: 1 site, 1 ${SALE_STATUS} sale, ${v1Plants.length} plants, ` +
      `${v1Plants.length} sale_plants, ${v1Plants.filter(p => p.image_url).length} plant_images`);
    console.log('--dry-run: no writes performed.');
    return;
  }

  const { client: target } = createTargetClient({});
  const db = new pg.Client({ connectionString: localDbUrl() });
  await db.connect();

  try {
    const ownerId = await ensureUser(db, target, OWNER_EMAIL);
    // One dev fixture user per role so every admin perspective is
    // reviewable after a rebuild (the dev role switcher lists these).
    const staffId = await ensureUser(db, target, 'staff@unity.test');
    const viewerId = await ensureUser(db, target, 'viewer@unity.test');

    // Library rows for botanical matching (service path — sees pending too).
    const { rows: libRows } = await db.query('select id, botanical_name, common_name from plant_library');
    const libByKey = new Map();
    for (const lr of libRows) {
      const bk = botanicalKey(lr.botanical_name || '');
      if (bk?.key) libByKey.set(bk.key, lr.id);
    }
    console.log(`  ${libRows.length} library rows loaded for matching`);

    await db.query('begin');

    // 1. Remove the fixture/previous tenant. Child tables are deleted
    // explicitly, children first — the sites cascade alone can fire the
    // plants cascade while sale_plants still holds its RESTRICT FK, and
    // orders' composite FK to sales has no ON DELETE action at all.
    const { rows: oldSites } = await db.query('select id from sites where slug = $1', [SLUG]);
    if (oldSites.length) {
      const oldId = oldSites[0].id;
      for (const table of EXPLICIT_DELETE_TABLES) {
        await db.query(`delete from ${table} where site_id = $1`, [oldId]);
      }
      await db.query('delete from sites where id = $1', [oldId]);
      for (const table of SITE_SCOPED_TABLES) {
        const { rows } = await db.query(`select count(*)::int as n from ${table} where site_id = $1`, [oldId]);
        if (rows[0].n !== 0) throw new Error(`cleanup left ${rows[0].n} rows in ${table}`);
      }
      console.log('  removed existing unity-church tenant (clean)');
    }

    // 2. Site — theme is the direct serialization of src/lib/theme.js.
    // terms_accepted_at: Unity predates the signup wizard; the church
    // accepted terms out-of-band, and publish gating requires it.
    const { rows: [site] } = await db.query(
      `insert into sites (slug, name, is_active, is_published, contact_email, about, theme, terms_accepted_at)
       values ($1, $2, true, true, $3, $4, $5::jsonb, now())
       returning id`,
      [SLUG, 'Unity Church', 'office@unitychurch.org',
        'Unity Church of Minneapolis — native plant fundraiser since 2012.',
        JSON.stringify(UNITY_THEME)]
    );
    const siteId = site.id;

    // 3. Owner membership + platform admin.
    await db.query(
      `insert into site_members (site_id, user_id, role) values ($1, $2, 'owner')`,
      [siteId, ownerId]);
    await db.query(
      `insert into site_members (site_id, user_id, role) values ($1, $2, 'admin'), ($1, $3, 'viewer')`,
      [siteId, staffId, viewerId]);
    await db.query(
      `insert into platform_admins (user_id) values ($1) on conflict (user_id) do nothing`,
      [ownerId]);

    // 4. Sale. Inserting directly in the target status is legal — the
    // transition guard only fires on UPDATE; the schedule CHECK applies.
    const sched = saleSchedule(SALE_STATUS);
    const { rows: [sale] } = await db.query(
      `insert into sales (site_id, title, description, status,
         order_opens_at, order_closes_at, pickup_at, pickup_location, grower_name)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       returning id`,
      [siteId, 'Spring 2026 Native Plant Sale',
        'Annual fundraiser. Minnesota-grown natives.',
        SALE_STATUS, sched.opens, sched.closes, sched.pickup, sched.location,
        'Glacial Ridge Native Plants']
    );
    const saleId = sale.id;

    // 5–7. Plants (ids preserved), library links, sale_plants, images.
    let unmatched = [], noImage = 0;
    for (const p of v1Plants) {
      const bk = botanicalKey(p.botanical_name || '');
      const libraryId = bk?.key ? libByKey.get(bk.key) ?? null : null;
      if (!libraryId) unmatched.push(p.name);

      await db.query(
        `insert into plants (id, site_id, common_name, botanical_name, description,
           sun, soil, height, color, bloom_months, category,
           is_pollinator, is_jumbo, library_plant_id, is_active, sort_order)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
        // Names are cleaned (dangling "(BEE", doubled JUMBO) — jumbo and
        // pollinator live in their boolean columns in v3.
        [p.id, siteId, cleanCommonName(p.common_name || p.name), cleanBotanicalName(p.botanical_name) || null,
          p.description || null, p.sun, p.soil, p.height, p.color, p.bloom_months,
          categoryToCode(p.category), !!p.is_pollinator, !!p.is_jumbo,
          libraryId, p.is_active !== false, p.sort_order ?? 0]
      );

      // Spec: stock_limit NULL (unlimited) — Unity ordered "whatever sold";
      // the v1 default stock_quantity=100 was a Square artifact.
      await db.query(
        `insert into sale_plants (sale_id, plant_id, site_id, price_cents, stock_limit, is_available, sort_order)
         values ($1,$2,$3,$4,null,$5,$6)`,
        [saleId, p.id, siteId, Math.round(Number(p.price) * 100), p.is_active !== false, p.sort_order ?? 0]
      );

      if (p.image_url) {
        // Leave Storage as-is (spec's low-risk option): keep prod CDN URLs.
        await db.query(
          `insert into plant_images (plant_id, site_id, storage_path, public_url, is_primary, source, license)
           values ($1,$2,$3,$4,true,'user-upload','own')`,
          [p.id, siteId, p.image_filename || p.image_url.split('/').pop(), p.image_url]
        );
      } else {
        noImage++;
      }
    }

    await db.query('commit');

    console.log(`\nCommitted:`);
    console.log(`  site ${SLUG} (${siteId})`);
    console.log(`  sale "${SALE_STATUS}" (${saleId})`);
    console.log(`  ${v1Plants.length} plants / sale_plants; ${v1Plants.length - noImage} images (${noImage} without)`);
    console.log(`  library links: ${v1Plants.length - unmatched.length}/${v1Plants.length} matched`);
    if (unmatched.length) {
      console.log('  unmatched (no library_plant_id):');
      for (const n of unmatched) console.log(`    - ${n}`);
    }

    if (WITH_SAMPLE_ORDERS && SALE_STATUS === 'open') {
      const { rows: spRows } = await db.query(
        'select id from sale_plants where sale_id = $1 order by sort_order limit 4', [saleId]);
      const mk = (i, q) => ({ sale_plant_id: spRows[i].id, quantity: q });
      const { error: o1 } = await target.rpc('create_order', {
        p_sale_id: saleId, p_customer_name: 'Jane Smith', p_customer_email: 'jane@example.com',
        p_customer_phone: '612-555-1234', p_customer_notes: 'Arriving around 10am Saturday.',
        p_items: [mk(0, 3), mk(1, 2), mk(2, 1)],
      });
      const { error: o2 } = await target.rpc('create_order', {
        p_sale_id: saleId, p_customer_name: 'Bob Jones', p_customer_email: 'bob@example.com',
        p_customer_phone: null, p_customer_notes: null, p_items: [mk(3, 5)],
      });
      if (o1 || o2) console.warn(`  sample orders: ${o1?.message || ''} ${o2?.message || ''}`);
      else console.log('  2 sample orders created');
    }

    // Post-commit smoke test THROUGH anon RLS — proves the storefront path.
    const { client: anon } = createTargetAnonClient();
    const { data: pubSite, error: e1 } = await anon.from('site_public').select('slug, name, theme').eq('slug', SLUG).maybeSingle();
    const { count, error: e2 } = await anon.from('sale_plants').select('id', { count: 'exact', head: true }).eq('sale_id', saleId);
    if (e1 || e2 || !pubSite) {
      console.error(`SMOKE TEST FAILED: ${e1?.message || e2?.message || 'site_public returned nothing'}`);
      process.exit(1);
    }
    const themeOk = pubSite.theme?.colors?.accent === UNITY_THEME.colors.accent;
    console.log(`\nSmoke (anon RLS): site_public ✓  theme ${themeOk ? '✓' : '✗ MISMATCH'}  visible sale_plants: ${count}`);
    if (SALE_STATUS === 'draft' && count === 0) {
      console.log('  (0 is expected for a draft sale — not publicly visible)');
    }
  } catch (err) {
    try { await db.query('rollback'); } catch {}
    throw err;
  } finally {
    await db.end();
  }

  console.log('\nDone.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
