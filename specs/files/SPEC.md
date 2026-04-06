# Unity Plant Sale — Project Spec

## Overview

A custom storefront for Unity Church's annual native plant fundraiser, replacing the existing Square Online site at `unity-plant-sales.square.site`. The site sells ~230 Minnesota native plants with rich filtering, a simple cart, and Stripe Checkout for credit card payments. The church treasurer owns the Stripe account; funds go directly to the church's bank account.

The primary design constraint is accessibility for elderly users on older mobile devices. Touch targets must be 48px+, body text 15px+, and the UX should never require more than two taps to accomplish any task.

## Reference Files

- `unity-plant-sale-v2.jsx` — React mockup of the storefront UI. This is the design source of truth. Fonts: Amatic SC (display), Crimson Pro (body). Aesthetic: farmer's market chalkboard header, seed-packet plant cards, kraft paper texture background.
- `extract-square-images.mjs` — Node script to bulk-download product images from the existing Square catalog via their Catalog API. Outputs images to `./plant-images/` and a `_manifest.json` mapping plant names → filenames → Square image URLs.

---

## Tech Stack

| Layer | Tool | Notes |
|-------|------|-------|
| Frontend | Vite + React | SPA, mobile-first |
| Styling | Inline styles / CSS modules | Matching the mockup's inline style approach is fine; no Tailwind needed |
| Database | Supabase (Postgres + RLS) | Hosted, free tier is sufficient |
| Auth | Supabase Auth (admin only) | Buyers don't need accounts |
| Hosting | Netlify | Static site + serverless functions |
| Payments | Stripe Checkout (hosted) | Redirect flow, not embedded |
| Images | Static assets or Supabase Storage | Downloaded from Square via extraction script |

---

## Data Model

### `plants`

The source catalog is in the Square export spreadsheet. The extraction script's `_manifest.json` maps items to image filenames.

```sql
create table plants (
  id uuid primary key default gen_random_uuid(),
  name text not null,                    -- "Butterfly Weed (Asclepias tuberosa (BEE))"
  common_name text not null,             -- "Butterfly Weed"
  botanical_name text,                   -- "Asclepias tuberosa"
  category text not null,                -- "Sunny Native", "Shade Native", etc.
  price decimal(6,2) not null,           -- 2.25, 3.00, 7.00, 8.00
  is_jumbo boolean default false,
  is_pollinator boolean default false,   -- derived from "(BEE)" in name
  height text,                           -- "2-3'"
  color text,                            -- "Orange"
  bloom_months text,                     -- "JJA" (raw), expanded for display
  sun text,                              -- "P, S"
  soil text,                             -- "N to D"
  image_filename text,                   -- "butterfly-weed.jpg"
  image_url text,                        -- public URL (Supabase Storage or static)
  stock_quantity integer default 100,    -- from Square export "Current Quantity" column
  is_active boolean default true,        -- toggle visibility without deleting
  sort_order integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- RLS: public read, admin write
alter table plants enable row level security;
create policy "Public read" on plants for select using (true);
create policy "Admin write" on plants for all using (auth.role() = 'authenticated');
```

### `orders`

```sql
create table orders (
  id uuid primary key default gen_random_uuid(),
  stripe_session_id text unique,         -- Stripe Checkout session ID
  stripe_payment_intent text,            -- for refund reference
  customer_name text,
  customer_email text,
  customer_phone text,
  status text default 'pending',         -- pending | paid | fulfilled | cancelled
  total_cents integer not null,
  item_count integer not null,
  notes text,                            -- customer pickup notes, etc.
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
  plant_name text not null,              -- denormalized for order history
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
unity-plant-sale/
├── public/
│   └── plant-images/              # downloaded from Square via extraction script
├── src/
│   ├── main.jsx
│   ├── App.jsx                    # router shell
│   ├── components/
│   │   ├── Header.jsx             # chalkboard header
│   │   ├── SearchBar.jsx
│   │   ├── CategoryPills.jsx      # horizontal scrolling filter
│   │   ├── PlantCard.jsx          # seed-packet card
│   │   ├── PlantGrid.jsx          # filtered grid layout
│   │   ├── CartBar.jsx            # sticky bottom cart
│   │   ├── CartDrawer.jsx         # expandable cart detail
│   │   └── Tag.jsx                # attribute pill (sun, soil, bloom, etc.)
│   ├── pages/
│   │   ├── Shop.jsx               # main storefront (default route)
│   │   ├── Checkout.jsx           # pre-checkout review + customer info form
│   │   ├── Success.jsx            # post-payment confirmation
│   │   └── Admin.jsx              # protected: order list, inventory management
│   ├── hooks/
│   │   ├── useCart.jsx             # cart state (localStorage-persisted)
│   │   └── usePlants.jsx          # Supabase query + client-side filtering
│   ├── lib/
│   │   ├── supabase.js            # Supabase client init
│   │   ├── constants.js           # categories, color map, bloom expansion
│   │   └── helpers.js             # expandBloom(), expandSoil(), sanitize, etc.
│   └── styles/
│       └── fonts.css              # Google Fonts imports
├── netlify/
│   └── functions/
│       ├── create-checkout.js     # creates Stripe Checkout session
│       └── stripe-webhook.js      # handles checkout.session.completed
├── scripts/
│   ├── extract-square-images.mjs  # image extraction (provided)
│   ├── seed-catalog.mjs           # parse Square export → insert into Supabase
│   └── import-manifest.mjs        # map _manifest.json image filenames → plants table
├── .env                           # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY,
│                                  # STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET
├── netlify.toml
├── package.json
├── vite.config.js
└── CLAUDE.md
```

---

## Page / Route Map

| Route | Component | Description |
|-------|-----------|-------------|
| `/` | `Shop` | Main storefront. Plant grid with search, category filter, cart bar. |
| `/checkout` | `Checkout` | Cart review, customer name/email/phone form, "Pay Now" button. |
| `/success` | `Success` | Post-payment thank you page with order summary. |
| `/admin` | `Admin` | Protected. Login via Supabase Auth. View orders, toggle plant visibility, adjust stock. |

---

## Stripe Checkout Flow

### Happy path

1. Buyer fills cart on `/` and taps "Checkout" on the cart bar.
2. `/checkout` shows cart summary and collects name, email, phone.
3. Buyer taps "Pay Now" → frontend POSTs to `/.netlify/functions/create-checkout` with cart items + customer info.
4. Netlify function creates a Stripe Checkout Session:
   - `mode: 'payment'`
   - `line_items`: built from cart (plant name, unit price, quantity)
   - `success_url`: `/success?session_id={CHECKOUT_SESSION_ID}`
   - `cancel_url`: `/checkout`
   - `customer_email`: from form
   - `metadata`: `{ customer_name, customer_phone }`
5. Function also writes a `pending` order + order_items to Supabase.
6. Function returns the Checkout Session URL → frontend redirects buyer to Stripe.
7. Stripe handles card entry, Apple Pay, etc.
8. On success, Stripe redirects buyer to `/success?session_id=...`

### Webhook (payment confirmation)

9. Stripe sends `checkout.session.completed` to `/.netlify/functions/stripe-webhook`.
10. Webhook verifies signature, finds the order by `stripe_session_id`, updates status to `paid`, writes the `payment_intent` ID.
11. Optionally decrements `stock_quantity` on purchased plants.

### Netlify function: `create-checkout.js`

```js
// Key fields for the Stripe session
{
  payment_method_types: ['card'],
  mode: 'payment',
  line_items: cartItems.map(item => ({
    price_data: {
      currency: 'usd',
      product_data: { name: item.plantName },
      unit_amount: item.priceCents,  // e.g. 225 for $2.25
    },
    quantity: item.quantity,
  })),
  success_url: `${process.env.URL}/success?session_id={CHECKOUT_SESSION_ID}`,
  cancel_url: `${process.env.URL}/checkout`,
  customer_email: body.email,
  metadata: {
    order_id: supabaseOrderId,
    customer_name: body.name,
    customer_phone: body.phone,
  },
}
```

---

## Cart State

Cart lives in a React context, persisted to `localStorage` (not Supabase — buyers have no accounts). Shape:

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

The `useCart` hook exposes: `cart`, `addToCart(plant, delta)`, `clearCart()`, `cartCount`, `cartTotal`.

Note: the mockup JSX uses in-memory React state for the cart. For the real build, swap to `localStorage`-backed context so the cart survives page refreshes and route transitions.

---

## Catalog Seeding

The `scripts/seed-catalog.mjs` script should:

1. Read the Square export XLSX (the uploaded spreadsheet).
2. Parse each row: extract `name`, `common_name` (everything before first `(`), `botanical_name` (inside first parens), `category`, `price`, `is_jumbo`, `is_pollinator` (contains "BEE"), and the structured description fields (soil, sun, height, color, bloom).
3. Match against `_manifest.json` to set `image_filename`.
4. Upsert into the Supabase `plants` table.

The description field has two formats in the spreadsheet:
- **Plain text**: `"Soil : N\nSun: P,S\nHeight: 2-4'\nColor: Purple\nBloom: JJAS"` — parse by splitting on `\n` and matching `key: value`.
- **HTML**: `"<p>Pleasant licorice smell...</p><p><strong>Bloom Months:</strong></p><p>May | June</p>..."` — strip HTML tags first, then parse same way.

Category normalization (Square → display):
- `Sunny Native` + `Jumbo Sun Perennials` → `"Sunny Native"`
- `Shade Native` + `Jumbo Shade Perennials` → `"Shade Native"`
- `Native Woody Shrubs` → `"Shrubs & Trees"`
- `Sun Native Grasses, Sedges & Rushes` + `Jumbo Sun Grasses, Sedges and Rushes` → `"Grasses & Sedges"` (merge sun/shade grasses into one; the sun/shade distinction comes from the `sun` field on each plant)
- `Shade Native Grasses, Sedges and Rushes` + `Jumbo Shade Grasses, Sedges and Rushes` → `"Grasses & Sedges"`
- `Shade Native Ferns` + `Jumbo Native Ferns` → `"Ferns"`

---

## Image Handling

Two options, decide at scaffold time:

### Option A: Static assets (simpler)
- Run `extract-square-images.mjs` to download images to `./public/plant-images/`.
- Reference as `/plant-images/butterfly-weed.jpg` in the app.
- Images deploy with the Netlify build. Free, fast, no extra infra.
- Downside: adding/changing images requires a redeploy.

### Option B: Supabase Storage (more flexible)
- Upload images to a public Supabase Storage bucket `plant-images`.
- Store the public URL in `plants.image_url`.
- Admin page can upload/replace images without a redeploy.
- Slightly more setup.

Recommendation: **start with Option A**, migrate to B later if the admin needs image management.

---

## Admin Page (MVP)

Protected by Supabase Auth (email/password login — create one account for the church admin).

### Features
- **Order list**: table of orders sorted by date. Columns: date, name, email, item count, total, status. Tap to expand and see line items. Button to mark as "fulfilled" (for pickup day tracking).
- **Inventory toggle**: list of plants with on/off switch for `is_active`. Lets admin hide sold-out plants without deleting them.
- **Stock view**: simple read-only view of current quantities (stretch goal: editable).

### Not in MVP
- Image upload (use static assets for now).
- Price editing (change in DB directly or via seed script re-run).
- Analytics/reporting.

---

## Environment Variables

### Frontend (Vite — prefixed `VITE_`)
```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
VITE_STRIPE_PUBLISHABLE_KEY=pk_live_...
```

### Netlify Functions (server-side)
```
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...     # service role for writing orders
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

---

## Netlify Config

```toml
# netlify.toml
[build]
  command = "npm run build"
  publish = "dist"
  functions = "netlify/functions"

[dev]
  command = "npm run dev"
  port = 5173

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200
```

---

## CLAUDE.md

```markdown
# Unity Plant Sale

Church fundraiser native plant storefront.

## Stack
- Vite + React (no TypeScript)
- Supabase (Postgres + Auth + RLS)
- Netlify (hosting + serverless functions)
- Stripe Checkout (redirect flow)

## Local Dev
- `npm run dev` → Vite dev server on :5173
- `netlify dev` → full stack with functions on :8888
- Supabase project: [set after creation]

## Key Files
- `src/components/PlantCard.jsx` — the main product card, matches mockup aesthetic
- `netlify/functions/create-checkout.js` — Stripe session creation
- `netlify/functions/stripe-webhook.js` — payment confirmation handler
- `scripts/seed-catalog.mjs` — Square export → Supabase

## Design
- Fonts: Amatic SC (display), Crimson Pro (body)
- Colors: chalkboard green (#1E2A1A), kraft (#D8CCAF), gold accent (#C4A96A), forest green buttons (#3B5D2E)
- All touch targets 48px+, body text 15px+
- Mobile-first, single-column on phone, 2-col on tablet+

## Port
- Dev server: 5173

## Notes
- Buyers have no accounts — cart is localStorage only
- The church treasurer owns the Stripe account
- Square is the legacy platform — we extracted images and catalog from it
- The mockup JSX (unity-plant-sale-v2.jsx) is the design reference
```

---

## Implementation Order

1. **Scaffold**: Vite + React, install deps (`@supabase/supabase-js`, `react-router-dom`), Netlify config, CLAUDE.md.
2. **Supabase setup**: Create project, run schema SQL, set RLS policies.
3. **Seed script**: Parse Square export → populate `plants` table.
4. **Image extraction**: Run `extract-square-images.mjs`, copy to `public/plant-images/`, run `import-manifest.mjs` to update `image_filename` in DB.
5. **Storefront UI**: Port mockup components into the real project. Hook up `usePlants` to Supabase query. Implement `useCart` with localStorage.
6. **Checkout page**: Cart review + customer info form.
7. **Stripe integration**: `create-checkout` function, test with Stripe test keys.
8. **Webhook**: `stripe-webhook` function, order status updates.
9. **Success page**: Order confirmation display.
10. **Admin page**: Supabase Auth login, order list, inventory toggles.
11. **Deploy**: Netlify production deploy, Stripe live keys, webhook endpoint registration.
