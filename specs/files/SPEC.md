# PlantSaleSite — Platform Spec (v3)

> **Status:** target spec. The currently deployed site (`plantsale.paul-dfa.workers.dev`) is Unity-only and matches the v1 spec preserved at `SPEC-v1-unity.md`. This document describes where we're headed.

## The Problem

Every spring and fall, volunteers at churches, schools, scout troops, garden clubs, and Rotary chapters run plant sales as fundraisers. The workflow is brutally manual: get a PDF catalog from a grower, rekey 200+ plants into a spreadsheet or Google Form, cajole the congregation into ordering, manually aggregate orders into a master list for the grower, and on pickup day try to figure out whose plants are whose.

Generic storefront tools (Squarespace, Shopify, Square) do the payments part but none of the domain logistics. You still have to hand-upload every plant image, rewrite every care description, and build every pickup list from scratch. The same Butterfly Weed data gets re-entered independently by hundreds of people every spring.

PlantSaleSite is the tool those volunteers wish existed. A shared plant database with public-domain images and care data, a lightweight storefront per organization, a sales-cycle workflow (open → close → grower list → pickup list → done), and payment processing with a fee low enough that it meaningfully beats what Square or Squarespace takes.

## Scope

- Plant sales only. Not a general e-commerce platform. Not a fundraising platform. "Plant sale" is the universal noun, and everything in the product is shaped around that specific workflow.
- Multi-tenant, self-serve. Any org can sign up, create a site at `theirname.plantsalesite.com`, and run a sale without operator involvement.
- Each org's sales are their own data, their own Stripe account, their own customers.
- Platform collects a small per-transaction fee (0.5% + $0.10 default) via Stripe Connect to cover infrastructure.

## Goals

- A new sale-coordinator can sign up, create a site, import 200 plants from the library, open a sale, and start taking orders in under an hour.
- The grower list and pickup list — the two things volunteers actually spend hours building — come out of the system as one-click exports.
- Image and plant data are shared across sites: once a plant is in the library with a CC/PD image and care description, every future sale of that plant benefits.
- Fees are visibly lower than Square or Squarespace, and disclosed plainly.
- Unity Plant Sale (the originator) runs on this platform with no UX regression.

## Non-Goals

- Other fundraising verticals (bake sales, merch, crafts). Not this product.
- Real-time inventory or shipping logistics. Plant sales are pickup-only, and stock is "whatever the grower delivered."
- Buyer accounts. Carts live in localStorage. The audience is elderly congregants on phones; account creation is friction they don't need.
- A marketplace directory listing all sales. Every site is independent.

---

## Key Architectural Decisions

| Decision | Choice |
|---|---|
| Multi-tenancy | Shared DB, `site_id` partitioning with composite FKs on every child table; explicit RLS policies on reads AND writes; public storefront reads via locked-down views |
| State-machine enforcement | SQL triggers (order-insert guard, sale-transition guard) + security-definer RPCs for state changes |
| Tenant resolution | Subdomain: `unity.plantsalesite.com` |
| Plant data | First-class columns (sun, soil, bloom, height, color), no JSONB schema |
| Plant library | Platform-wide, MVP core, public-domain / CC images only |
| Sale lifecycle | `sales` entity with state machine (draft → preview → open → closed → fulfilling → fulfilled → archived) |
| Theming | Fully data-driven design tokens → CSS custom properties |
| Auth | Supabase Auth + `site_members` junction; `platform_admins` table for platform-level access |
| Scheduled transitions | Supabase pg_cron (sale state machine runs in-database) |
| Buyer accounts | None — localStorage cart |
| Payments | Stripe Connect Standard + application fees (deferred to payments spec) |
| Hosting | Cloudflare Pages + Workers |
| Default platform fee | 0.5% + $0.10 per transaction |

---

## Data Model

### `sites`

Top-level tenant record. One row per plant sale organization.

```sql
create table sites (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,                    -- "unity-church" → unity-church.plantsalesite.com
  name text not null,                           -- "Unity Church"
  tagline text,                                 -- optional subtitle
  is_active boolean default true,               -- platform-level suspension (PRIVATE)
  is_published boolean default false,           -- self-serve: met publish requirements (PRIVATE)

  theme jsonb default '{}'::jsonb,              -- design tokens
  logo_url text,

  contact_email text,
  contact_phone text,
  about text,                                   -- "About the organization" blurb
  terms_accepted_at timestamptz,                -- PRIVATE
  payment_config jsonb default '{}'::jsonb,     -- Stripe Connect account ID (PRIVATE)

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table sites add constraint slug_format
  check (slug ~ '^[a-z0-9]([a-z0-9-]{1,30}[a-z0-9])$');
alter table sites add constraint slug_reserved
  check (slug not in ('admin', 'api', 'app', 'www', 'platform', 'help', 'docs', 'support'));
```

`sites` mixes public storefront fields with private operational fields
(`is_active`, `is_published`, `payment_config`, `terms_accepted_at`).
**Public reads never hit the table directly.** Storefront queries go
through `site_public`:

```sql
create view site_public with (security_invoker = true) as
  select id, slug, name, tagline, theme, logo_url, contact_email, about
    from sites
   where is_active = true and is_published = true;

grant select on site_public to anon, authenticated;
```

Row-level policies on `sites` itself restrict SELECT to platform admins
and site members (see RLS section). The view is the only public lens.

Note: `attribute_schema`, `category_config` from v2 are gone. Plants have fixed columns; categories are a short platform-wide list.

### `site_members`

```sql
create table site_members (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references sites(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'viewer')),
  invited_by uuid references auth.users(id),
  created_at timestamptz default now(),
  unique (site_id, user_id)
);
```

### `platform_admins`

Platform-level access — separate from any single site. RLS policies on
platform-admin-only tables (`plant_library`, `library_images`, fee
adjustments) check membership here via
`exists (select 1 from platform_admins where user_id = auth.uid())`.

```sql
create table platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_by uuid references auth.users(id),
  granted_at timestamptz default now(),
  notes text
);
```

Starts with one row (the founder). Grow as needed; grantable by any
existing platform admin.

### `plants`

Each site's plant catalog. This accumulates across seasons — a site builds its catalog once, then pulls from it for each new sale.

```sql
create table plants (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references sites(id) on delete cascade,

  common_name text not null,
  botanical_name text,
  description text,

  sun text,
  soil text,
  height text,
  color text,
  bloom_months text,

  category text references plant_categories(code),
  is_pollinator boolean default false,
  is_jumbo boolean default false,

  library_plant_id uuid references plant_library(id),

  is_active boolean default true,
  sort_order integer default 0,

  created_at timestamptz default now(),
  updated_at timestamptz default now(),

  -- Enables composite FKs from child tables (plant_images, sale_plants,
  -- order_items) so the child cannot reference a plant in a different site.
  unique (id, site_id)
);

create index plants_site_active_idx on plants (site_id, is_active, sort_order);
```

Platform-standard categories live in a lookup table rather than a free-text
column constrained in application code — keeps DB and UI in sync and makes
adding a category a single INSERT:

```sql
create table plant_categories (
  code text primary key,
  label text not null,
  sort_order integer not null
);

insert into plant_categories (code, label, sort_order) values
  ('sunny-native',   'Sunny Native',     1),
  ('shade-native',   'Shade Native',     2),
  ('shrubs-trees',   'Shrubs & Trees',   3),
  ('grasses-sedges', 'Grasses & Sedges', 4),
  ('ferns',          'Ferns',            5),
  ('other',          'Other',            6);

grant select on plant_categories to anon, authenticated;
```

### `plant_images`

```sql
create table plant_images (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null,
  site_id uuid not null references sites(id) on delete cascade,
  storage_path text not null,
  public_url text not null,
  alt_text text,
  source text check (source in ('user-upload', 'plant-library')),
  license text check (license in ('own', 'PD', 'CC0', 'CC-BY', 'CC-BY-SA')),
  attribution text,
  is_primary boolean default false,
  sort_order integer default 0,
  created_at timestamptz default now(),

  -- Composite FK: image's site_id must match its plant's site_id.
  -- Prevents a tenant from inserting an image row pointing at a plant
  -- belonging to a different tenant.
  foreign key (plant_id, site_id)
    references plants(id, site_id) on delete cascade,

  -- Attribution required for CC-BY / CC-BY-SA
  check (license not in ('CC-BY', 'CC-BY-SA') or attribution is not null)
);

create unique index plant_images_primary_idx
  on plant_images (plant_id) where is_primary = true;
```

Using `is_primary` on the image (with a partial unique index) rather than
`plants.primary_image_id` avoids a circular FK and keeps a single source
of truth — no risk of the pointer drifting from the image set. Note: a
partial unique index enforces *at most* one primary image, not exactly
one. Application code guarantees the "first uploaded image" gets
`is_primary = true`; a plant with no images shows a placeholder.

### `sales`

A single run of a plant sale. A site runs one or two sales per year. Lifecycle is a state machine.

```sql
create table sales (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references sites(id) on delete cascade,

  title text not null,
  description text,

  status text not null default 'draft' check (status in (
    'draft', 'preview', 'open', 'closed',
    'fulfilling', 'fulfilled', 'archived'
  )),

  order_opens_at timestamptz,
  order_closes_at timestamptz,
  pickup_at timestamptz,
  pickup_location text,
  pickup_info text,

  grower_name text,
  grower_notes text,

  created_at timestamptz default now(),
  updated_at timestamptz default now(),

  -- Parent side of composite FKs from sale_plants, orders, order_items.
  unique (id, site_id),

  -- Date sanity: dates may be null during draft, but if both set,
  -- ordering must be sensible.
  check (order_opens_at is null or order_closes_at is null
         or order_opens_at < order_closes_at),
  check (order_closes_at is null or pickup_at is null
         or pickup_at >= order_closes_at),

  -- Any non-draft status requires the window + pickup fields populated.
  check (status = 'draft' or (
    order_opens_at is not null and
    order_closes_at is not null and
    pickup_at is not null and
    pickup_location is not null
  ))
);

create index sales_site_status_idx on sales (site_id, status);

-- A site can have at most one storefront-visible sale at a time.
-- 'preview' and 'open' both appear on the public storefront; overlapping
-- them confuses buyers ("which sale is this?"). Admins still close the
-- current sale before opening the next.
create unique index sales_one_visible_per_site
  on sales (site_id)
  where status in ('preview', 'open');
```

State transitions:
- `draft → preview` or `draft → open`: admin action
- `preview → open`: automatic at `order_opens_at`
- `open → closed`: automatic at `order_closes_at`, or admin manual
- `closed → fulfilling`: admin manual (after grower order placed)
- `fulfilling → fulfilled`: admin manual (after pickup day)
- `fulfilled → archived`: automatic after 60 days, or admin manual

Automatic transitions run via **Supabase pg_cron** — a minute-granularity
scheduled job executes the three state-flipping `UPDATE` statements. No
Worker cron or external scheduler; it stays inside the DB (no network
hop, no auth hand-off, fewer failure modes). Outbound work like pickup
reminder emails will use Cloudflare Workers Cron when those land.

### `sale_plants`

What's actually being offered in a given sale, with per-sale price and stock. Separate from `plants` because prices and availability vary season to season.

```sql
create table sale_plants (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null,
  plant_id uuid not null,
  site_id uuid not null,

  price_cents integer not null check (price_cents > 0),
  stock_limit integer check (stock_limit is null or stock_limit > 0),

  is_available boolean default true,
  sort_order integer default 0,

  created_at timestamptz default now(),

  -- Composite FKs: sale_plant's site must match both its sale and its plant.
  foreign key (sale_id, site_id)
    references sales(id, site_id) on delete cascade,
  foreign key (plant_id, site_id)
    references plants(id, site_id) on delete restrict,

  unique (sale_id, plant_id),
  -- Parent side of order_items composite FK.
  unique (id, sale_id)
);
```

`stock_limit` is nullable because most plant sales are "order what you want, we order the total from the grower." Some sites may want hard limits on specific items.

### `orders` and `order_items`

Orders belong to a specific sale, not just a site.

```sql
create table orders (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null,
  site_id uuid not null,

  customer_name text not null,
  customer_email text not null,
  customer_phone text,
  customer_notes text,

  status text not null default 'pending' check (status in (
    'pending', 'paid', 'fulfilled', 'cancelled', 'refunded'
  )),
  total_cents integer not null check (total_cents >= 0),
  platform_fee_cents integer check (platform_fee_cents is null or platform_fee_cents >= 0),
  item_count integer not null check (item_count > 0),

  -- stripe_* fields added in payments spec

  created_at timestamptz default now(),
  updated_at timestamptz default now(),

  -- Composite FK ties order's site to its sale's site.
  foreign key (sale_id, site_id)
    references sales(id, site_id),

  -- Parent side of order_items composite FK.
  unique (id, sale_id),
  unique (id, site_id)
);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  sale_id uuid not null,
  site_id uuid not null,
  plant_id uuid,
  sale_plant_id uuid,

  -- Snapshots — the authoritative data for exports and receipts.
  -- Never join to plants for display; plant_id may be null if the
  -- underlying plant was deleted after the order.
  plant_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price_cents integer not null check (unit_price_cents > 0),

  created_at timestamptz default now(),

  -- Order item's site must match its order's site and sale.
  foreign key (order_id, sale_id)
    references orders(id, sale_id) on delete cascade,
  foreign key (order_id, site_id)
    references orders(id, site_id) on delete cascade,

  -- If the referencing plant/sale_plant exists, it must belong to the
  -- same site/sale. Both are nullable so deletes don't cascade-destroy
  -- order history.
  foreign key (plant_id, site_id)
    references plants(id, site_id) on delete set null,
  foreign key (sale_plant_id, sale_id)
    references sale_plants(id, sale_id) on delete set null
);
```

**Exports use snapshot columns (`plant_name`, `unit_price_cents`), never
joins to `plants`.** Once an order is placed, its contents are historical
— renaming or deleting the plant after the fact must not alter past
grower/pickup lists.

### `plant_library` and `library_images` (platform-level)

Curated plant reference data with PD/CC-licensed images. Sites import from here into their own `plants` table.

```sql
create table plant_library (
  id uuid primary key default gen_random_uuid(),

  -- Curator-assigned canonical key. Distinct from botanical_name because
  -- the library legitimately holds cultivars and regional variants that
  -- share a botanical name ("Echinacea purpurea" plus "E. purpurea 'Magnus'").
  -- Automated ingestion populates a provisional key that curators can
  -- rewrite during review. Null allowed for pending-review imports.
  canonical_key text unique,

  common_name text not null,
  botanical_name text,
  family text,
  description text,

  sun text,
  soil text,
  height text,
  color text,
  bloom_months text,

  category text references plant_categories(code),
  is_pollinator_plant boolean default false,
  native_regions text[],

  source text,                                  -- 'USDA PLANTS' | 'Wikimedia' | curator name
  source_url text,
  review_status text not null default 'approved'
    check (review_status in ('pending', 'approved', 'rejected')),

  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table library_images (
  id uuid primary key default gen_random_uuid(),
  plant_library_id uuid not null references plant_library(id) on delete cascade,
  public_url text not null,
  license text not null check (license in ('PD', 'CC0', 'CC-BY', 'CC-BY-SA')),
  attribution text,
  source_url text,
  is_default boolean default false,
  sort_order integer default 0,
  created_at timestamptz default now(),

  check (license not in ('CC-BY', 'CC-BY-SA') or attribution is not null)
);

create unique index library_images_default_idx
  on library_images (plant_library_id) where is_default = true;

create index plant_library_name_idx on plant_library (common_name);
```

Public read for everyone (approved rows only); writes gated to platform admins.

---

## Security Model — RLS Policies & State Enforcement

The tenant boundary must be enforced in the database, not in application
code. Supabase exposes PostgREST; any client with the anon key can issue
raw queries, so "filter by site_id in app code" is not a security
boundary. Every table gets explicit policies.

### Principles

- **No table with tenant data is publicly readable without a policy.** Default
  is deny; every `SELECT` needs a policy that justifies exposure.
- **Composite FKs enforce cross-tenant integrity** (already baked into the
  schema above). `site_id` on a child row is not trust-worthy on its own;
  the composite FK to `(parent_id, site_id)` guarantees the parent is in
  the same tenant.
- **Public storefront reads go through views, not base tables.** `site_public`
  is the single public lens on `sites`. Similar projection views exist
  for `plants`, `sale_plants`, and `sales` (see below).
- **No raw `sites` access for anonymous users.** Anyone who hits the raw
  table can see `is_active`, `payment_config`, `terms_accepted_at` — all
  operational. Hide it.
- **Orders + order_items are never publicly readable.** PII. Members only.

### Policy sketch per table

| Table | anon SELECT | authenticated SELECT | INSERT / UPDATE / DELETE |
|---|---|---|---|
| `sites` | ❌ (use `site_public` view) | site members + platform admins | owner + platform admin |
| `site_members` | ❌ | members of same site | owner + platform admin |
| `platform_admins` | ❌ | platform admins only | existing platform admins |
| `plants` | ✅ where site is published + `is_active = true` | same, plus members see all | members (write); restrict deletes if referenced |
| `plant_images` | ✅ where parent plant is publicly readable | same | members (write) |
| `sales` | ✅ where `status in ('preview','open','closed','fulfilling')` | same, plus members see drafts | members (status transitions via RPC only) |
| `sale_plants` | ✅ where parent sale is publicly readable and `is_available = true` | same | members |
| `orders` | ❌ | members of same site | INSERT gated to `sale.status = 'open'` via trigger; updates only by service role during Stripe webhook |
| `order_items` | ❌ | members of same site | same gating as `orders` |
| `plant_library` | ✅ `review_status = 'approved'` | same | platform admins only |
| `library_images` | ✅ (library-public) | same | platform admins only |
| `plant_categories` | ✅ | ✅ | platform admins only |

### State-machine enforcement

The storefront shouldn't be the only thing keeping an order off a draft
sale. Two database mechanisms protect the sale lifecycle:

1. **`order_insert_guard` trigger (BEFORE INSERT on `orders` and `order_items`)**
   — rejects the insert unless the target sale's `status = 'open'` and
   `now()` is between `order_opens_at` and `order_closes_at`. Stripe
   webhook processing uses the service role which bypasses RLS but *not*
   triggers.

2. **`sale_status_transition_guard` trigger (BEFORE UPDATE on `sales`)**
   — validates that `OLD.status → NEW.status` is one of the allowed
   transitions (see Sale Lifecycle section). Platform admins can bypass
   via an explicit "admin override" flag for data-repair scenarios.

3. **State transitions from the UI go through a security-definer RPC**
   (`sale_transition(sale_id, to_status)`) rather than direct `UPDATE`s.
   The RPC checks site membership + role + transition legality. RLS
   on `sales` allows members to UPDATE only via this RPC (or disallows
   direct UPDATE entirely and forces everything through RPCs).

### Scheduled transitions (pg_cron)

```sql
-- Runs every minute; flips sales whose window boundaries have passed.
select cron.schedule('sale_auto_transition', '* * * * *', $$
  update sales set status = 'open', updated_at = now()
   where status = 'preview' and order_opens_at <= now();
  update sales set status = 'closed', updated_at = now()
   where status = 'open' and order_closes_at <= now();
  update sales set status = 'archived', updated_at = now()
   where status = 'fulfilled' and updated_at < now() - interval '60 days';
$$);
```

Because pg_cron runs every minute, sale open/close times have up to 59s
of imprecision. For plant sales with multi-day windows, that's fine —
document it and move on.

### Role access within a site

| Capability | owner | admin | viewer |
|---|:---:|:---:|:---:|
| View site catalog (plants) | ✅ | ✅ | ✅ |
| View current sale + orders | ✅ | ✅ | ✅ |
| View customer PII (name, email, phone) | ✅ | ✅ | ❌ |
| Edit plants, add to sale | ✅ | ✅ | ❌ |
| Transition sale state | ✅ | ✅ | ❌ |
| Run exports (grower, pickup) | ✅ | ✅ | ❌ |
| Edit site settings / theme | ✅ | ✅ | ❌ |
| Manage members, invite / remove | ✅ | ❌ | ❌ |
| Manage Stripe Connect / payments | ✅ | ❌ | ❌ |
| Delete the site | ✅ | ❌ | ❌ |

The `viewer` role is designed for read-only access without PII exposure —
a bookkeeper who needs to see aggregate totals but not customer data.
RLS on `orders` and `order_items` excludes viewers from the PII columns
via a separate projection view or column-level policy.

---

## Sale Lifecycle & Workflow

The product's spine. Every screen in the admin is shaped by the current sale's state.

### States and what buyers see

| State | Storefront behavior |
|---|---|
| No sale exists | "Our next plant sale is being planned — check back soon" |
| `draft` | Same as no sale (sale is invisible) |
| `preview` | Catalog is browsable; "Sale opens [date]" banner; no Add-to-Cart buttons |
| `open` | Full storefront; ordering works |
| `closed` | "The sale is closed. Orders placed will be ready for pickup on [date]." |
| `fulfilling` | Same as closed, plus pickup info prominent |
| `fulfilled` | Same as no sale (archive accessible separately if admin wants) |
| `archived` | Not visible |

### Admin workflow for a typical sale

1. **Create sale.** Admin clicks "New Sale," enters title, order window dates, pickup date and location. Sale is in `draft`.
2. **Add plants.** Admin browses the site's `plants` catalog and/or the platform `plant_library`. For each plant they want in this sale, they set a price and optional stock limit — creates a `sale_plants` row.
3. **Review.** Admin previews the storefront in a private mode. Sanity-checks prices and images.
4. **Open (or schedule).** Admin clicks "Open Now" (→ `open`) or "Open on Schedule" (→ `preview`, auto-flips at `order_opens_at`).
5. **Orders come in.** Buyers see the storefront, add plants, check out. Orders accumulate in `pending`; become `paid` once Stripe confirms.
6. **Close.** Either automatic at `order_closes_at` or admin clicks "Close Sale Now." Status → `closed`.
7. **Grower export.** Admin clicks "Export Grower List." Gets a CSV/PDF aggregated by plant with total quantities. Sends to grower, places order.
8. **Pickup prep.** Admin clicks "Export Pickup List." Gets a PDF organized by customer, each with their plants checkboxed for volunteers to tick off on pickup day.
9. **Transition to `fulfilling`.** Admin clicks "Mark as Fulfilling" after placing the grower order.
10. **Pickup day.** Volunteers use the pickup list. No system interaction needed.
11. **Mark fulfilled.** Admin clicks "Mark Fulfilled" after pickup day. Sale auto-archives in 60 days.

### Repeat-sale shortcut

When creating a new sale, admin can "Clone from previous sale" — copies all `sale_plants` entries (plants, prices, stock limits) to the new sale. Dates get reset. This is the major time-save for sites on their 2nd+ sale.

---

## Exports

### Grower list

CSV and PDF formats. Groups by plant, sums quantities.

```
PLANT                       QTY    UNIT    EXT
Anise Hyssop                 12    $2.25   $27.00
Anise Hyssop JUMBO            4    $7.00   $28.00
Butterfly Weed               47    $2.25  $105.75
Butterfly Weed Jumbo          8    $7.00   $56.00
Cardinal Flower              18    $2.25   $40.50
...
─────────────────────────────────────────────────
TOTAL                       312           $892.50
```

Additional "pasteable" format for the coordinator who emails/faxes a grower who wants quantities only:

```
12 Anise Hyssop
4 Anise Hyssop Jumbo
47 Butterfly Weed
...
```

### Pickup list

PDF, printable. Checkboxes for volunteers.

```
Spring 2026 Plant Sale — Pickup List
Pickup: Saturday April 18, 2026, 9am–12pm at Unity Church
────────────────────────────────────────────────────────

☐ Jane Smith — jane@example.com — (612) 555-1234
  Notes: "Arriving around 10am"

  ☐ 2× Butterfly Weed                            $4.50
  ☐ 1× Wild Bergamot                             $2.25
  ☐ 3× Purple Coneflower                         $6.75
                                    ─────────────
                                    Total        $13.50

────────────────────────────────────────────────────────

☐ Bob Jones — bob@example.com — (612) 555-5678

  ☐ 5× Purple Coneflower                        $11.25
                                    ─────────────
                                    Total        $11.25

────────────────────────────────────────────────────────
```

Both exports generated on-demand from `orders` + `order_items` joined to `plants`. No background jobs needed — a few hundred orders renders in milliseconds.

---

## Theming — Data-Driven Design Tokens

Every site has a `theme` JSONB that drives the look via CSS custom properties. Layout is fixed (ensures accessibility rules hold across sites); everything visual is configurable.

Unity's theme is extracted from the current live site — source of truth is `src/lib/tokens.js` (DM Sans for body text, not Crimson Pro as the illustrative structure below shows). When we port Unity into the platform, the starting `sites.theme` for `unity-church` should be a direct serialization of the current token file, not the example structure.

### Token structure (illustrative — not Unity's actual theme)

```jsonc
{
  "colors": {
    "bg": "#D8CCAF",
    "bgPattern": "kraft-dots",
    "surface": "#FFFDF5",
    "surfaceBorder": "#C4B896",
    "ink": "#2C2416",
    "inkMuted": "#8B7D6B",
    "accent": "#3B5D2E",
    "accentContrast": "#F0EBE0",
    "gold": "#C4A96A",
    "header": {
      "bg": "#1E2A1A",
      "text": "#F0EBE0",
      "subtext": "rgba(240,235,224,0.55)",
      "accent": "#C4A96A"
    }
  },
  "fonts": {
    "display": { "family": "Amatic SC", "weights": [400, 700], "fallback": "cursive" },
    "body":    { "family": "Crimson Pro", "weights": [300, 400, 500, 600], "fallback": "serif" },
    "mono":    { "family": "DM Sans", "weights": [400, 500, 600, 700], "fallback": "sans-serif" }
  },
  "radius": { "card": 4, "button": 6, "input": 8 },
  "shadow": { "card": "2px 3px 0 #C4B896, 0 4px 12px rgba(60,45,20,0.12)" },
  "headerCopy": {
    "kicker": "✦  Unity Church Fundraiser  ✦",
    "heading": "Native Plant Sale",
    "subheading": "Minnesota-grown natives for your garden"
  }
}
```

### Admin theme editor

- Color pickers with live card + header preview
- Font picker from ~40 curated Google Fonts (plant-friendly options: organic serifs, handlettering display, clean sans)
- Background pattern picker from ~6 platform-provided patterns (solid, kraft dots, subtle noise, linen, grid, diagonal stripes)
- Logo uploader — optional, replaces or complements the text heading
- Header copy editor (kicker, heading, subheading)
- Theme presets: "Rustic Farmers Market" (Unity's), "Clean Modern," "Cottage Garden," "Bold Prairie." Each is a `theme` JSONB blob applied in one click.

---

## Plant Library — MVP Core

The thing that makes this better than Squarespace. A platform-wide reference of native plants with PD/CC-licensed images and canonical care data.

### Sources

- **USDA PLANTS Database** — public domain botanical data and images
- **Wikimedia Commons** — filter to PD, CC0, CC-BY, CC-BY-SA
- **iNaturalist research-grade observations** — filter to CC-BY, CC0
- Curator-added entries (you, over time)

### Ingestion

A Node script (`scripts/ingest-library.mjs`) pulls from each source, normalizes fields, filters for acceptable licenses, deduplicates by botanical name, and upserts into `plant_library` + `library_images`. Runs periodically (weekly is plenty — nothing about native plant taxonomy moves fast).

### Import flow in admin

`/admin/plants/import` — search by common or botanical name. Results show plant data and a default image. Admin selects one or many plants; clicking "Add to catalog" creates `plants` rows for the site with `library_plant_id` set and copies the default `library_image` into `plant_images` with provenance preserved.

### Attribution

For any image with a non-PD license (CC-BY, CC-BY-SA), the attribution text is shown on the plant card — small, subtle, but visible. This is both legally required and good hygiene.

### Launch seeding

Before platform launch, seed the library with ~500 common North American native plants using the Unity catalog as a starting inventory and expanding outward. Every Unity plant should be in the library so the first-site migration is an "import from library" rather than one-off data entry.

---

## Companion Engine

See existing `SPEC-COMPANIONS.md`. With the plant-only scope, this is always on — no feature flag. Runs against the current sale's `sale_plants` (plus the site's broader `plants` catalog for cross-reference).

No spec changes from the existing companion doc. The scoring algorithm, parsing utilities, and UI integration all apply as written. The only note: `getCompanions` takes a plant from the current sale context, and `getCartRecommendations` aggregates across the current sale's cart.

---

## Self-Serve Onboarding

### Signup flow

1. Landing page at `plantsalesite.com` — explains the product, screenshots, pricing (0.5% + $0.10), signup button.
2. `/signup` — email + password. Email verification required.
3. `/create-site` wizard:
   - **Step 1 — Slug.** Real-time availability check. Validates format.
   - **Step 2 — Basic info.** Organization name, contact email, phone, optional "about" blurb.
   - **Step 3 — Theme preset.** Four options with previews. Editable later.
   - **Step 4 — Accept ToS.** Records in `sites.terms_accepted_at`.
4. Site is created with `is_published = false`. User inserted into `site_members` as `owner`. Redirected to `/admin`.

### Path to publishing a site

Before `is_published` can be true:
- Name set, contact email set, ToS accepted, theme configured (default is fine)
- Stripe Connect account connected (or opt into "display-only" mode — storefront works, but there's no checkout; useful for sites that take payment in person at pickup)

### Path to opening a sale

Before a sale can move to `open` or `preview`:
- Title, order_opens_at, order_closes_at, pickup_at, pickup_location all set
- At least 3 `sale_plants` rows with is_available = true
- Site is published

Admin dashboard shows a checklist for whatever's next (publish site → create first sale → add plants → open).

### Platform admin oversight

- Email notification on new site creation
- `/platform-admin` dashboard listing sites with status and recent activity
- Suspend (flips `is_active = false`) or delete
- No approval required for site creation or sale opening — self-serve

### Trust & safety (still flagged)

Open for anyone to sign up means open for anyone to misuse. Before platform goes public (beyond Unity and a couple of hand-invited test sites):
- Content policy (what's prohibited)
- DMCA takedown process for user-uploaded images
- Terms of Service drafted by someone who knows nonprofit/platform law
- Abuse reporting path

For Unity-only launch: deferred. For third-site onward: required.

---

## Multi-Tenancy & Tenant Resolution

- Shared Supabase database
- Every table with domain data carries `site_id`, and every child table uses a composite FK `(parent_id, site_id) → parent(id, site_id)` so a row cannot reference a parent in a different tenant even if `site_id` is set directly.
- Every table has explicit RLS policies for both SELECT and write operations — see the Security Model section above for the per-table matrix. Public storefront reads go through locked-down views (`site_public`, etc.), never base tables.
- The Supabase service role bypasses RLS but not triggers; Stripe webhook handlers use the service role and still respect state-machine invariants.

### Tenant resolution

- Production: wildcard DNS `*.plantsalesite.com` → Cloudflare Pages. App reads `window.location.hostname`, extracts slug, looks up site.
- Unknown slug → platform landing page (not 404).
- Custom domains later: add `sites.custom_domain` column, resolver checks it before subdomain parsing.
- Local dev: `VITE_DEFAULT_SITE_SLUG` env var or `?site=unity-church` query param.

---

## Images & Copyright

Two tracks:
1. **Platform library images** — PD, CC0, CC-BY, CC-BY-SA only. Attribution tracked and displayed. Ingested from USDA, Wikimedia, iNaturalist.
2. **User-uploaded images** — ToS makes the uploader responsible for having rights. Platform DMCA takedown process.

Storage layout:
```
plant-images/                       (site-uploaded)
└── {site_slug}/
    └── plants/
        └── {plant_id}/
            ├── primary.jpg
            └── detail-1.jpg

library-images/                     (platform-managed)
└── plants/
    └── {plant_library_id}/
        ├── primary.jpg
        └── detail-1.jpg
```

---

## Platform Fees via Stripe Connect

Deferred to the payments spec for implementation. Committed model:

- Stripe Connect Standard — each site has its own Stripe account, owns its reputation, handles its own KYC/disputes.
- Every Checkout session includes `payment_intent_data.application_fee_amount`.
- Default fee: **0.5% + $0.10 per transaction.** Math: on a $30 order (typical), platform takes $0.25, Stripe takes ~$1.17, the site nets ~$28.58. Compared to Squarespace Commerce (~3% + $0.30 = ~$1.20 platform cut) that's a meaningful difference over a $3K sale — $25 vs $120 in platform fees.
- Fee shown plainly on our `/checkout` page *before* redirecting to Stripe — we render a receipt that includes the platform fee breakdown. (Stripe Checkout's hosted page doesn't natively render an `application_fee_amount` as a separate line item; disclosure happens app-side. Validate the exact UX when the payments spec lands.) Admin dashboard has an "About fees" section.
- Configurable per-site via platform admin (can waive for specific orgs, or adjust as costs change). Use Stripe's Platform Pricing Tool rather than hardcoding.

---

## Admin UI Scope (MVP)

Routes under `/admin/*`, gated by auth + site membership.

**Dashboard**
- `/admin` — next-step checklist, current sale status, recent orders

**Sales**
- `/admin/sales` — list of all sales (past, current, upcoming, draft)
- `/admin/sales/new` — create sale (with optional "clone from previous" flow)
- `/admin/sales/:id` — sale detail with status controls, plants, orders, exports
- `/admin/sales/:id/plants` — manage what's in the sale (add from catalog, set prices/stock)
- `/admin/sales/:id/orders` — order list for this sale
- `/admin/sales/:id/exports` — grower list, pickup list, raw CSV

**Plants (site catalog)**
- `/admin/plants` — site's plant catalog (across all sales)
- `/admin/plants/new` — add plant manually
- `/admin/plants/import` — search + import from platform library
- `/admin/plants/:id` — edit plant

**Images**
- `/admin/images` — per-plant image management

**Settings**
- `/admin/settings` — site info
- `/admin/settings/theme` — theme editor
- `/admin/settings/members` — invite admins (owner only)
- `/admin/settings/payments` — Stripe Connect (owner only)

### Platform-admin routes

`/platform-admin/*`, gated by platform-admin flag.
- Sites list with status, activity, last sale
- Site suspension/deletion
- Plant library management — add/edit plants, upload library images
- Fee adjustment per site
- Abuse reports (phase 3)

---

## Migration From Unity-Specific Plan

Mapping the existing live schema (Unity-only, deployed at `plantsale.paul-dfa.workers.dev`) to the platform model.

### Shape diff

| Today (v1) | Platform (v3) |
|---|---|
| `plants.price` (decimal) | `sale_plants.price_cents` (integer cents) |
| `plants.stock_quantity` (integer) | `sale_plants.stock_limit` (nullable; unlimited by default) |
| `plants.image_url` (Storage CDN URL) | `plant_images.public_url`, one row flagged `is_primary = true` |
| `plants.image_filename` | `plant_images.storage_path` (or derivable from it) |
| `plants.category` (free text, Unity's 5 values) | `plants.category` FK → `plant_categories.code` |
| Single implicit "sale" | One `sales` row: "Spring 2026 Native Plant Sale", seeded in whatever status reflects current reality |
| No Supabase `orders` table (Stripe stubs) | `orders` + `order_items` — no historical data to migrate |
| Inline tokens in `src/lib/tokens.js` | `sites.theme` JSONB for `unity-church` |
| `/plant-images/` static folder | Storage bucket re-keyed to `{site_slug}/plants/{plant_id}/primary.jpg` |

### Backfill plan (single transaction)

1. **Create `sites` row** for `unity-church` with current contact/theme data. Copy `src/lib/tokens.js` into `theme` JSONB.
2. **Create `sales` row** for "Spring 2026 Native Plant Sale." Status and dates match current reality (likely `draft` or `preview` given no orders exist yet).
3. **For each current `plants` row:**
   - Insert into new `plants` table with `site_id = unity`. Keep `id` stable so any external references survive.
   - Remap `category` free-text value to `plant_categories.code` (Unity uses "Sunny Native", "Shade Native", "Shrubs & Trees", "Grasses & Sedges", "Ferns" — all 1:1 with the standard codes).
   - Insert into `sale_plants` with `price_cents = round(price * 100)` and `stock_limit = stock_quantity`. (Consider whether `stock_quantity = 100` default should become `stock_limit = NULL` = unlimited; it probably should, since Unity ordered "whatever sold" from the grower.)
   - Insert into `plant_images` with `public_url = image_url`, `storage_path` derived from current Storage layout, `is_primary = true`, `source = 'user-upload'`, `license = 'own'` (conservative; revisit per image if needed).
4. **Re-key the Storage bucket.** Current layout is `plant-images/<filename>.jpeg`; new layout is `plant-images/unity-church/plants/{plant_id}/primary.jpeg`. Rewrite `plant_images.storage_path` and `public_url` to match. (Or leave the Storage side alone and update the URLs in the DB to the existing locations — less churn, less risk. Prefer this unless there's a reason to renormalize.)
5. **No order data to migrate.** The current Worker's `/api/create-checkout` is a 501 stub; no orders have been placed through this deploy. Any Square-era order history lives elsewhere and isn't in scope.
6. **Add Unity's owner** to `site_members` as `owner`, and Paul to `platform_admins`.

Run the whole thing as a transaction in a migration script (`scripts/migrate-to-v3.mjs`) against a copy of the live DB first, verify the storefront still renders against the new schema, then apply to prod under a maintenance window.

### Parallel-run vs cutover

The live deploy is on a Cloudflare Worker. The v3 work happens on a feature branch with its own preview deploy (`<branch>-plantsale.paul-dfa.workers.dev`). Migration validates on a copy of the prod DB against the preview frontend. Cutover merges the branch + runs the migration in one window. Memory rule: no push/deploy without explicit ask, even for the merge.

### Build order

1. Schema: `sites`, `site_members`, `platform_admins`, `plants`, `plant_images`, `sales`, `sale_plants`, `orders`, `order_items`, `plant_library`, `library_images`. Plus pg_cron job for sale state transitions.
2. Seed platform library: ingest USDA/Wikimedia. Prioritize plants that appear in Unity's catalog.
3. Create Unity as first site. Import Unity's plants from the library (with custom-additions for any not-in-library).
4. Build site-context React provider (subdomain → site lookup).
5. Wire Unity's current styling into `sites.theme`; refactor components to CSS custom properties.
6. Port storefront components to render current sale's `sale_plants`.
7. Admin UI: sales management, plant catalog, imports.
8. Grower and pickup exports.
9. Self-serve signup + create-site wizard.
10. End-to-end test with a throwaway test site.
11. Defer: Stripe Connect payments (separate spec).

---

## Deferred / Future Work

**Next spec: payments.** Stripe Connect OAuth onboarding, Checkout session creation on connected accounts, application fee routing, webhook dispatch by site, refund flow.

**Phase 2:**
- Library ingestion pipeline automation
- Repeat-sale analytics (YoY comparisons, top-selling plants)
- Automated reminder emails to buyers (pickup day approaching)
- Trust & safety: content policy, DMCA, abuse reporting

**Phase 3:**
- Custom domains per site
- Waitlist for sold-out plants
- Multi-language support (Spanish most likely)

---

## Open Questions

1. **Domain.** PlantSaleSite.com (and .org defensively) assumed. Verify availability before committing.
2. **Library curation.** Automated ingestion gets you to 80%; the last 20% (quality, region tagging, best-image selection) is manual. Budget a few weekends of curation before launch.
3. **Default platform fee.** 0.5% + $0.10 is a starting point. Revisit after first season's real infrastructure costs are known.
4. **Legal.** ToS, Privacy Policy, platform agreement needed before opening public signup. Unity-only launch is low-risk.
5. **Supabase pricing.** Free tier handles Unity alone. Library image storage may push to Pro ($25/mo) fairly quickly. Budget for it.
