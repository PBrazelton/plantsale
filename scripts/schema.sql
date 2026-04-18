-- Unity Plant Sale — Database Schema
-- Run this in Supabase SQL Editor to create tables

create table if not exists plants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  common_name text not null,
  botanical_name text,
  category text not null,
  price decimal(6,2) not null,
  is_jumbo boolean default false,
  is_pollinator boolean default false,
  height text,
  color text,
  bloom_months text,
  sun text,
  soil text,
  image_filename text,
  image_url text,
  stock_quantity integer default 100,
  is_active boolean default true,
  sort_order integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table plants enable row level security;
drop policy if exists "Public read" on plants;
create policy "Public read" on plants for select using (true);
drop policy if exists "Admin write" on plants;
create policy "Admin write" on plants for all using (auth.role() = 'authenticated');

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  stripe_session_id text unique,
  stripe_payment_intent text,
  customer_name text,
  customer_email text,
  customer_phone text,
  status text default 'pending',
  total_cents integer not null,
  item_count integer not null,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table orders enable row level security;
drop policy if exists "Admin read" on orders;
create policy "Admin read" on orders for select using (auth.role() = 'authenticated');
drop policy if exists "Insert on checkout" on orders;
create policy "Insert on checkout" on orders for insert with check (true);
drop policy if exists "Update via webhook" on orders;
create policy "Update via webhook" on orders for update using (true);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders(id) on delete cascade,
  plant_id uuid references plants(id),
  plant_name text not null,
  quantity integer not null,
  unit_price_cents integer not null,
  created_at timestamptz default now()
);

alter table order_items enable row level security;
drop policy if exists "Admin read" on order_items;
create policy "Admin read" on order_items for select using (auth.role() = 'authenticated');
drop policy if exists "Insert on checkout" on order_items;
create policy "Insert on checkout" on order_items for insert with check (true);
