-- PlantSaleSite — Platform Schema v3
-- Structural DDL only: tables, composite FKs, CHECK constraints, indexes,
-- views, and lookup seed data.
-- RLS policies, state-machine triggers, transition RPCs, and pg_cron jobs
-- ship in a follow-up migration.

create extension if not exists pgcrypto;


-- =============================================================
-- Platform-wide lookup: plant categories
-- =============================================================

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


-- =============================================================
-- Tenants and membership
-- =============================================================

create table sites (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  tagline text,
  is_active boolean not null default true,
  is_published boolean not null default false,

  theme jsonb not null default '{}'::jsonb,
  logo_url text,

  contact_email text,
  contact_phone text,
  about text,
  terms_accepted_at timestamptz,
  payment_config jsonb not null default '{}'::jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint slug_format
    check (slug ~ '^[a-z0-9]([a-z0-9-]{1,30}[a-z0-9])$'),
  constraint slug_reserved
    check (slug not in ('admin', 'api', 'app', 'www', 'platform', 'help', 'docs', 'support'))
);

alter table sites enable row level security;

create table site_members (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references sites(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'viewer')),
  invited_by uuid references auth.users(id),
  created_at timestamptz not null default now(),

  unique (site_id, user_id)
);

create index site_members_user_idx on site_members (user_id);

alter table site_members enable row level security;

create table platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  granted_by uuid references auth.users(id),
  granted_at timestamptz not null default now(),
  notes text
);

alter table platform_admins enable row level security;


-- =============================================================
-- Platform plant library (read-public, write-platform-admin)
-- =============================================================

create table plant_library (
  id uuid primary key default gen_random_uuid(),

  -- Curator-assigned canonical key, distinct from botanical_name so
  -- cultivars and regional variants can coexist.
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
  is_pollinator_plant boolean not null default false,
  native_regions text[],

  source text,
  source_url text,
  review_status text not null default 'approved'
    check (review_status in ('pending', 'approved', 'rejected')),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index plant_library_name_idx on plant_library (common_name);
create index plant_library_botanical_idx on plant_library (botanical_name);
create index plant_library_review_idx on plant_library (review_status);

alter table plant_library enable row level security;

create table library_images (
  id uuid primary key default gen_random_uuid(),
  plant_library_id uuid not null references plant_library(id) on delete cascade,
  public_url text not null,
  license text not null check (license in ('PD', 'CC0', 'CC-BY', 'CC-BY-SA')),
  attribution text,
  source_url text,
  is_default boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),

  -- Attribution required for CC-BY and CC-BY-SA.
  constraint attribution_required
    check (license not in ('CC-BY', 'CC-BY-SA') or attribution is not null)
);

create unique index library_images_default_idx
  on library_images (plant_library_id) where is_default = true;

alter table library_images enable row level security;


-- =============================================================
-- Site catalog: plants + images
-- =============================================================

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
  is_pollinator boolean not null default false,
  is_jumbo boolean not null default false,

  library_plant_id uuid references plant_library(id),

  is_active boolean not null default true,
  sort_order integer not null default 0,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Parent side of composite FKs used by plant_images, sale_plants,
  -- order_items — prevents cross-tenant row references.
  unique (id, site_id)
);

create index plants_site_active_idx on plants (site_id, is_active, sort_order);
create index plants_library_idx on plants (library_plant_id);

alter table plants enable row level security;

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
  is_primary boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),

  foreign key (plant_id, site_id)
    references plants(id, site_id) on delete cascade,

  constraint attribution_required
    check (license not in ('CC-BY', 'CC-BY-SA') or attribution is not null)
);

create unique index plant_images_primary_idx
  on plant_images (plant_id) where is_primary = true;

create index plant_images_plant_idx on plant_images (plant_id, sort_order);

alter table plant_images enable row level security;


-- =============================================================
-- Sales and what's on offer
-- =============================================================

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

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Parent side of composite FKs from sale_plants, orders, order_items.
  unique (id, site_id),

  constraint dates_open_before_close
    check (order_opens_at is null or order_closes_at is null
           or order_opens_at < order_closes_at),
  constraint pickup_after_close
    check (order_closes_at is null or pickup_at is null
           or pickup_at >= order_closes_at),

  -- Any non-draft status requires the window and pickup fields.
  constraint non_draft_requires_schedule
    check (status = 'draft' or (
      order_opens_at is not null and
      order_closes_at is not null and
      pickup_at is not null and
      pickup_location is not null
    ))
);

create index sales_site_status_idx on sales (site_id, status);

-- At most one storefront-visible sale per site at a time.
create unique index sales_one_visible_per_site
  on sales (site_id)
  where status in ('preview', 'open');

alter table sales enable row level security;

create table sale_plants (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null,
  plant_id uuid not null,
  site_id uuid not null,

  price_cents integer not null check (price_cents > 0),
  stock_limit integer check (stock_limit is null or stock_limit > 0),

  is_available boolean not null default true,
  sort_order integer not null default 0,

  created_at timestamptz not null default now(),

  foreign key (sale_id, site_id)
    references sales(id, site_id) on delete cascade,
  foreign key (plant_id, site_id)
    references plants(id, site_id) on delete restrict,

  unique (sale_id, plant_id),
  -- Parent side of order_items composite FK.
  unique (id, sale_id)
);

create index sale_plants_sale_idx on sale_plants (sale_id, sort_order);
create index sale_plants_plant_idx on sale_plants (plant_id);

alter table sale_plants enable row level security;


-- =============================================================
-- Orders and line items
-- =============================================================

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

  -- stripe_* fields are added in the payments migration.

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  foreign key (sale_id, site_id)
    references sales(id, site_id),

  unique (id, sale_id),
  unique (id, site_id)
);

create index orders_sale_status_idx on orders (sale_id, status);
create index orders_site_created_idx on orders (site_id, created_at desc);

alter table orders enable row level security;

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  sale_id uuid not null,
  site_id uuid not null,
  plant_id uuid,
  sale_plant_id uuid,

  -- Snapshots. Authoritative for exports and receipts — never join to
  -- plants for display; plant_id may be null after the plant is deleted.
  plant_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price_cents integer not null check (unit_price_cents > 0),

  created_at timestamptz not null default now(),

  foreign key (order_id, sale_id)
    references orders(id, sale_id) on delete cascade,
  foreign key (order_id, site_id)
    references orders(id, site_id) on delete cascade,
  foreign key (plant_id, site_id)
    references plants(id, site_id) on delete set null,
  foreign key (sale_plant_id, sale_id)
    references sale_plants(id, sale_id) on delete set null
);

create index order_items_order_idx on order_items (order_id);
create index order_items_site_idx on order_items (site_id);

alter table order_items enable row level security;


-- =============================================================
-- Public-facing projection: site_public
-- =============================================================

-- Runs with the view owner's permissions (classic "secure view" pattern).
-- The WHERE clause is the security boundary — anything that gets through
-- is considered public. Anon users cannot SELECT from sites directly
-- (RLS denies), so this view is the single public lens.
create view site_public as
  select id, slug, name, tagline, theme, logo_url, contact_email, about
    from sites
   where is_active = true and is_published = true;

grant select on site_public to anon, authenticated;


-- =============================================================
-- updated_at maintenance
-- =============================================================

create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger sites_updated_at
  before update on sites
  for each row execute function set_updated_at();

create trigger plant_library_updated_at
  before update on plant_library
  for each row execute function set_updated_at();

create trigger plants_updated_at
  before update on plants
  for each row execute function set_updated_at();

create trigger sales_updated_at
  before update on sales
  for each row execute function set_updated_at();

create trigger orders_updated_at
  before update on orders
  for each row execute function set_updated_at();
