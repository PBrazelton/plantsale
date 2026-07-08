# Unity Plant Sale

Church fundraiser native plant storefront.

## Stack
- Vite + React (no TypeScript)
- Supabase (Postgres + Auth + RLS + Storage for plant images)
- Cloudflare Workers (hosting + API via `@cloudflare/vite-plugin`)
- Stripe Checkout (redirect flow)

## Local Dev
- `npm run dev` → Vite + Worker together on :5177 (Cloudflare plugin runs workerd in-process)
- `npm run build && npm run preview` → production build in the Workers runtime
- Worker secrets go in `.dev.vars` (gitignored); client `VITE_*` go in `.env`
- Supabase project: see `.env`

## v3 platform data (branch platform-v3)
- **`.env` = PROD (read-only source), `.env.local` = local `supabase start` stack.**
  The v3 scripts load `.env.local` explicitly and refuse non-localhost write
  targets (`scripts/lib/env.mjs`); never point writes at `.env` creds.
- `supabase db reset` wipes local data. Full rebuild: **`npm run db:rebuild`**
  (= reset → `npm run ingest` → `npm run migrate:v3`). After a rebuild,
  browser sessions are stale — sign out/in (`admin@unity.test` / `plants!`).
- `npm run ingest` → `scripts/ingest-library.mjs`: Square XLSX + `_gr-results.json`
  facts + Wikimedia Commons images → `plant_library`/`library_images`.
  Flags: `--dry-run --limit N --skip-images --only <name> --from-prod
  --review-status pending --refresh-images --allow-remote`.
  Wikimedia responses cached in `scripts/_wm-cache.json` (gitignored-size; keep).
- `npm run migrate:v3` → `scripts/migrate-to-v3.mjs`: prod v1 `plants` → local
  v3 tenant (site/sale/plants/sale_plants/plant_images) in one pg transaction.
  Idempotent. Flags: `--owner-email --sale-status draft|preview|open
  --with-sample-orders --dry-run`.
- Theming: `sites.theme` JSONB → CSS custom properties via
  `src/components/ThemeScope.jsx`; tokens in `src/lib/tokens.js` are
  `var(--x, fallback)` strings. Admin renders OUTSIDE ThemeScope (neutral).
  `src/lib/theme.js` must stay DOM-free (imported by Node scripts).
- Onboarding: `/signup` → `/create-site` wizard → `/admin?site=<slug>`.
  Local GoTrue auto-confirms signups; **production needs SMTP configured
  before public signup** (supabase config `[auth.email]`). New-site email
  notification to platform admins is deferred — the `/platform-admin`
  Sites list ("NEW" badge) is the interim signal.
- Tenancy: bare localhost:5177 (and the prod apex) = platform landing.
  `?site=<slug>` picks the tenant locally and sticks via sessionStorage;
  `?site=` (empty) clears it. In prod, subdomains resolve tenants ONLY
  under plantsalesite.com (`tenantSlugFromHostname` in src/lib/slug.js —
  workers.dev hosts fall through to the landing). Slug rules in
  src/lib/slug.js MUST stay in sync with the DB CHECKs + slug_available().
- Exports (grower/pickup) read order_items snapshot columns only — never
  join plants. Print routes: `/admin/sales/:id/print/(grower|pickup)`.

## Key Files
- `src/api/index.js` — Cloudflare Worker; routes `/api/create-checkout` and `/api/stripe-webhook`
- `src/components/PlantCard.jsx` — main product card, matches mockup aesthetic
- `scripts/seed-catalog.mjs` — Square XLSX → Supabase `plants`
- `scripts/upload-images-to-storage.mjs` — plant-images/*.jpeg → Supabase Storage + `plants.image_url`
- `wrangler.jsonc` — Cloudflare Worker + static assets config

## Functions (Cloudflare Workers, NOT Netlify)
- Single Worker entry at `src/api/index.js` with `export default { fetch }`
- Path-based routing inside `fetch` (no file-based routing)
- Secrets on the `env` parameter, **not** `process.env` — Workers have no Node runtime
- Set prod secrets in the Cloudflare dashboard (Workers & Pages → project → Settings → Variables and Secrets)

## Design
- Fonts: Amatic SC (display headings only), DM Sans or similar clean sans-serif (body, buttons, tags, prices)
- Colors: chalkboard green (#1E2A1A), kraft (#D8CCAF), gold accent (#C4A96A), forest green buttons (#3B5D2E)
- All touch targets 48px+, body text 15px+
- Mobile-first, single-column on phone, 2-col on tablet+
- See `.impeccable.md` for full design context and principles

## Port
- Dev server: 5177 (pinned via vite.config.js strictPort)
- Managed by PM2 as `plantsale-dev`

## Notes
- Buyers have no accounts — cart is localStorage only
- The church treasurer owns the Stripe account
- Square is the legacy platform — we extracted images and catalog from it
- The mockup JSX (specs/files/unity-plant-sale-v2.jsx) is the design reference
- Plant JPEGs live in a public Supabase Storage bucket `plant-images`; local `plant-images/` is gitignored
- Cloudflare migration notes and step-by-step infra setup: `specs/files/CLOUDFLARE-SETUP.md`
