# Unity Plant Sale — Project Spec

## Overview

A custom storefront for Unity Church's annual native plant fundraiser, replacing the existing Square Online site at `unity-plant-sales.square.site`. The site sells ~230 Minnesota native plants with rich filtering, a simple cart, and Stripe Checkout for credit card payments. The church treasurer owns the Stripe account; funds go directly to the church's bank account.

The primary design constraint is accessibility for elderly users on older mobile devices. Touch targets must be 48px+, body text 15px+, and the UX should never require more than two taps to accomplish any task.

## Reference Files

- `unity-plant-sale-v2.jsx` — React mockup of the storefront UI. This is the design source of truth. See `CLAUDE.md` / `.impeccable.md` for current fonts/colors.
- `extract-square-images.mjs` — Node script to bulk-download product images from the existing Square catalog via their Catalog API. Outputs images to `./plant-images/` and a `_manifest.json` mapping plant names → filenames → Square image URLs.
- `CLOUDFLARE-SETUP.md` — step-by-step guide for wiring the repo up to Cloudflare Workers + Pages.

---

## Tech Stack

| Layer | Tool | Notes |
|-------|------|-------|
| Frontend | Vite + React | SPA, mobile-first |
| Styling | Inline styles / design tokens | See `src/lib/tokens.js`; no Tailwind |
| Database | Supabase (Postgres + RLS) | Hosted, free tier is sufficient |
| Auth | Supabase Auth (admin only) | Buyers don't need accounts |
| Hosting | Cloudflare Workers (with static assets) | Unified via `@cloudflare/vite-plugin`; unlimited free builds/deploys |
| Payments | Stripe Checkout (hosted) | Redirect flow, not embedded |
| Images | Supabase Storage | Public bucket `plant-images` (CDN-backed) |

---

## Data Model

### `plants`

Current schema lives in `scripts/schema.sql`. Source catalog is the Square XLSX export; `_manifest.json` from `extract-square-images.mjs` maps plant names to image filenames. Images are uploaded to Supabase Storage via `scripts/upload-images-to-storage.mjs`, which rewrites `plants.image_url` to the public CDN URL.

```sql
create table plants (
  id uuid primary key default gen_random_uuid(),
  name text not null,                    -- "Butterfly Weed (Asclepias tuberosa (BEE))"
  common_name text not null,             -- "Butterfly Weed"
  botanical_name text,                   -- "Asclepias tuberosa"
  category text not null,                -- "Sunny Native", "Shade Native", etc.
  price decimal(6,2) not null,
  is_jumbo boolean default false,
  is_pollinator boolean default false,   -- derived from "(BEE)" in name
  height text,                           -- "2-3'"
  color text,
  bloom_months text,                     -- "JJA" (raw), expanded for display
  sun text,                              -- "P, S"
  soil text,                             -- "N to D"
  image_filename text,                   -- "butterfly-weed.jpg"
  image_url text,                        -- Supabase Storage public URL
  stock_quantity integer default 100,
  is_active boolean default true,
  sort_order integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table plants enable row level security;
create policy "Public read" on plants for select using (true);
create policy "Admin write" on plants for all using (auth.role() = 'authenticated');
```

### `orders`

```sql
create table orders (
  id uuid primary key default gen_random_uuid(),
  stripe_session_id text unique,
  stripe_payment_intent text,
  customer_name text,
  customer_email text,
  customer_phone text,
  status text default 'pending',         -- pending | paid | fulfilled | cancelled
  total_cents integer not null,
  item_count integer not null,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table orders enable row level security;
create policy "Admin read" on orders for select using (auth.role() = 'authenticated');
create policy "Insert on checkout" on orders for insert with check (true);
create policy "Update via webhook" on orders for update using (true);
```

### `order_items`

```sql
create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders(id) on delete cascade,
  plant_id uuid references plants(id),
  plant_name text not null,
  quantity integer not null,
  unit_price_cents integer not null,
  created_at timestamptz default now()
);

alter table order_items enable row level security;
create policy "Admin read" on order_items for select using (auth.role() = 'authenticated');
create policy "Insert on checkout" on order_items for insert with check (true);
```

---

## Project Structure

```
plantsale/
├── src/
│   ├── main.jsx
│   ├── App.jsx                    # router shell
│   ├── api/
│   │   └── index.js               # Cloudflare Worker entry (server-side API)
│   ├── components/                # Header, PlantCard, PlantGrid, CartBar, CartDrawer,
│   │                              # SearchBar, CategoryPills, FilterBar, FilterDropdown,
│   │                              # Tag, CartRecommendations, CompanionCard
│   ├── pages/
│   │   ├── Shop.jsx               # main storefront (default route)
│   │   ├── Wizard.jsx             # site-condition recommender
│   │   ├── Checkout.jsx
│   │   ├── Success.jsx
│   │   └── Admin.jsx
│   ├── hooks/
│   │   ├── useCart.jsx
│   │   └── usePlants.jsx
│   └── lib/
│       ├── supabase.js
│       ├── tokens.js              # fonts, colors, sizes
│       ├── plantScoring.js        # scoring + companion matching
│       ├── constants.js
│       └── helpers.js
├── scripts/
│   ├── extract-square-images.mjs
│   ├── scrape-glacial-ridge.mjs
│   ├── cleanup-data.mjs
│   ├── seed-catalog.mjs
│   ├── import-manifest.mjs
│   ├── upload-images-to-storage.mjs
│   ├── test-scoring.mjs
│   └── schema.sql
├── plant-images/                  # gitignored; upload via upload-images-to-storage.mjs
├── .env                           # VITE_ vars (client)
├── .dev.vars                      # Worker secrets (gitignored)
├── wrangler.jsonc                 # Cloudflare Worker + assets config
├── vite.config.js                 # includes @cloudflare/vite-plugin
├── package.json
└── CLAUDE.md
```

---

## Page / Route Map

| Route | Component | Description |
|-------|-----------|-------------|
| `/` | `Shop` | Main storefront — grid, search, category pills, filter bar, cart bar |
| `/wizard` | `Wizard` | Site-condition recommender that surfaces plants via `plantScoring` |
| `/checkout` | `Checkout` | Cart review + customer info form + "Pay Now" |
| `/success` | `Success` | Post-payment thank you page |
| `/admin` | `Admin` | Protected: order list, inventory toggles |

---

## Stripe Checkout Flow

### Happy path

1. Buyer fills cart on `/` and taps "Checkout".
2. `/checkout` collects name, email, phone.
3. Frontend POSTs to `/api/create-checkout` with cart items + customer info.
4. Worker creates a Stripe Checkout Session:
   - `mode: 'payment'`
   - `line_items` built from cart (plant name, unit price, quantity)
   - `success_url`: `/success?session_id={CHECKOUT_SESSION_ID}`
   - `cancel_url`: `/checkout`
   - `customer_email` + `metadata` (name, phone, order_id)
5. Worker writes a `pending` order + `order_items` rows to Supabase.
6. Worker returns the Stripe URL; frontend redirects.
7. Stripe handles card entry, Apple Pay, etc.
8. On success, Stripe redirects buyer to `/success?session_id=...`.

### Webhook (payment confirmation)

9. Stripe sends `checkout.session.completed` to `/api/stripe-webhook`.
10. Worker verifies signature, finds the order by `stripe_session_id`, flips status to `paid`, writes the `payment_intent` ID.
11. Optionally decrements `stock_quantity` on purchased plants.

### Worker entry: `src/api/index.js`

The Cloudflare Worker is a single default-export `{ fetch }` handler, routed
internally by pathname. Env vars (secrets) arrive on the `env` parameter, **not**
`process.env` — Workers have no Node runtime.

```js
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/create-checkout' && request.method === 'POST') {
      return handleCreateCheckout(request, env);
    }
    if (url.pathname === '/api/stripe-webhook' && request.method === 'POST') {
      return handleStripeWebhook(request, env);
    }
    return new Response('Not found', { status: 404 });
  },
};
```

Everything else (non-`/api/*` routes) is served as a static asset by the
Cloudflare platform, with `not_found_handling: "single-page-application"`
ensuring unmatched paths fall back to `index.html` so React Router works.

---

## Cart State

React context, persisted to `localStorage` (buyers have no accounts). Shape:

```js
{
  "Butterfly Weed (Asclepias tuberosa (BEE))": {
    plantId: "uuid",
    name: "Butterfly Weed (Asclepias tuberosa (BEE))",
    commonName: "Butterfly Weed",
    price: 2.25,
    quantity: 3
  }
}
```

Hook API: `cart`, `addToCart(plant, delta)`, `clearCart()`, `cartCount`, `cartTotal`.

---

## Catalog Seeding

`scripts/seed-catalog.mjs`:

1. Read the Square XLSX export.
2. Parse each row: extract `name`, `common_name` (before first `(`), `botanical_name` (inside first parens), `category`, `price`, `is_jumbo`, `is_pollinator` (contains `BEE`), and structured description fields (soil, sun, height, color, bloom).
3. Match against `_manifest.json` to set `image_filename`.
4. Upsert into Supabase `plants`.

Description field has two formats in the spreadsheet:
- **Plain text**: `"Soil : N\nSun: P,S\nHeight: 2-4'\nColor: Purple\nBloom: JJAS"` — split on `\n`, match `key: value`.
- **HTML**: `"<p>Pleasant licorice smell...</p><p><strong>Bloom Months:</strong></p>..."` — strip tags first, then same.

Category normalization (Square → display):
- `Sunny Native` + `Jumbo Sun Perennials` → `"Sunny Native"`
- `Shade Native` + `Jumbo Shade Perennials` → `"Shade Native"`
- `Native Woody Shrubs` → `"Shrubs & Trees"`
- Sun/Shade grasses and sedges → merged into `"Grasses & Sedges"` (the sun/shade distinction comes from each plant's `sun` field)
- Sun/Shade ferns → `"Ferns"`

---

## Image Handling

Images live in a **public Supabase Storage bucket** named `plant-images`. The app reads `plant.image_url` directly (PlantCard, CompanionCard, Wizard).

Workflow:
1. `scripts/extract-square-images.mjs` → downloads Square catalog images into `plant-images/` + `_manifest.json`.
2. `scripts/upload-images-to-storage.mjs` → uploads every file to the Storage bucket and rewrites `plants.image_url` to the CDN URL.

The local `plant-images/` folder is gitignored (~100 MB of JPEGs). Re-run the upload script after any catalog refresh.

---

## Admin Page (MVP)

Protected by Supabase Auth (email/password — one account for the church admin).

### Features
- **Order list**: date, name, email, item count, total, status; expandable to line items; mark-as-fulfilled button.
- **Inventory toggle**: on/off switch for `is_active` (hide sold-out plants without deleting).
- **Stock view**: read-only quantities (stretch goal: editable).

### Not in MVP
- Image upload (use the upload script).
- Price editing (change in DB or re-run seed).
- Analytics/reporting.

---

## Environment Variables

### Frontend (Vite — prefixed `VITE_`, in `.env`)
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
VITE_STRIPE_PUBLISHABLE_KEY=pk_live_...
```

### Worker (server-side, in `.dev.vars` locally + Cloudflare dashboard for prod)
```
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

Workers have no `process.env` — access these via the `env` parameter on the fetch handler.

---

## Deploy

See `CLOUDFLARE-SETUP.md` for the full infra wiring. Quick summary:

- Repo connected to Cloudflare via Workers & Pages → Git integration
- `npm run build` → `dist/`; Cloudflare serves `dist/` as static assets and runs `src/api/index.js` as the Worker
- Environment variables set in the Cloudflare dashboard (secrets for server-side, plain text for `VITE_` build-time vars)
- Auto-deploy on push to `main`; preview deploys per branch

---

## Implementation Order

1. **Scaffold** (done): Vite + React, Supabase client, CLAUDE.md, Cloudflare Vite plugin wired in.
2. **Supabase setup** (done): schema.sql applied, RLS policies, Storage bucket seeded.
3. **Seed script** (done): Square export → `plants`.
4. **Image pipeline** (done): extract → upload-to-storage → rewrite `image_url`.
5. **Storefront UI** (done): grid, cards, search, category pills, filter bar, cart bar + drawer.
6. **Wizard** (done): site-condition recommender with plant scoring.
7. **Checkout page** (scaffolded): needs Stripe wiring.
8. **Stripe integration** (TODO): real create-checkout Worker + pending order insert.
9. **Webhook** (TODO): signature verify + order status update.
10. **Success page** (scaffolded): needs session lookup.
11. **Admin page** (scaffolded): Supabase Auth + order list + inventory toggles.
12. **Deploy** (in progress): connect GitHub repo to Cloudflare, set prod env vars, register Stripe webhook.
