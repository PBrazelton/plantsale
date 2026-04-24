-- PlantSaleSite — Platform Schema v3 (policies, triggers, RPCs, cron)
-- Applies on top of scripts/schema-v3.sql.
--
-- Sections:
--   1. Helper functions (SECURITY DEFINER) for RLS predicates
--   2. RLS policies per table
--   3. State-machine triggers (order-insert guard, sale-transition guard)
--   4. RPCs (sale_transition, create_site)
--   5. pg_cron job for scheduled sale-status flips


-- =============================================================
-- 1. Helper functions
-- =============================================================

-- Returns true if the caller is a platform admin.
-- SECURITY DEFINER because platform_admins has RLS; callers reading it
-- through an RLS policy would recurse.
create or replace function is_platform_admin() returns boolean
  language sql
  stable
  security definer
  set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from platform_admins where user_id = auth.uid()
  );
$$;

revoke execute on function is_platform_admin() from public;
grant execute on function is_platform_admin() to anon, authenticated;

-- Returns true if the caller is a member of the given site. Optionally
-- scopes to a role set — pass null to check any role.
create or replace function is_site_member(
  target_site_id uuid,
  roles text[] default null
) returns boolean
  language sql
  stable
  security definer
  set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from site_members
     where site_id = target_site_id
       and user_id = auth.uid()
       and (roles is null or role = any(roles))
  );
$$;

revoke execute on function is_site_member(uuid, text[]) from public;
grant execute on function is_site_member(uuid, text[]) to anon, authenticated;

-- Convenience predicate used in many storefront-read policies.
-- True when a sale is in one of the storefront-visible statuses.
create or replace function sale_is_public(status text) returns boolean
  language sql
  immutable
as $$
  select status in ('preview', 'open', 'closed', 'fulfilling');
$$;

revoke execute on function sale_is_public(text) from public;
grant execute on function sale_is_public(text) to anon, authenticated;

-- Returns true when the site is both platform-active and owner-published.
-- SECURITY DEFINER so it bypasses RLS on `sites` — anon reads on sites
-- are denied by policy, but storefront RLS policies need to probe this
-- for plants / sales / images / sale_plants.
create or replace function site_is_public(target_site_id uuid)
returns boolean
  language sql
  stable
  security definer
  set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from sites
     where id = target_site_id
       and is_active = true
       and is_published = true
  );
$$;

revoke execute on function site_is_public(uuid) from public;
grant execute on function site_is_public(uuid) to anon, authenticated;

-- Returns true when a sale is in a storefront-visible status and lives
-- on a public site. Combines the two checks storefront policies need.
create or replace function sale_is_publicly_visible(target_sale_id uuid)
returns boolean
  language sql
  stable
  security definer
  set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from sales sa
      join sites s on s.id = sa.site_id
     where sa.id = target_sale_id
       and sale_is_public(sa.status)
       and s.is_active = true
       and s.is_published = true
  );
$$;

revoke execute on function sale_is_publicly_visible(uuid) from public;
grant execute on function sale_is_publicly_visible(uuid) to anon, authenticated;


-- =============================================================
-- 2. RLS policies
-- =============================================================

-- ---- sites ---------------------------------------------------
-- Raw sites is never public. The site_public view (schema-v3.sql)
-- is the only anonymous reader.

create policy sites_member_select on sites for select
  using (is_site_member(id) or is_platform_admin());

create policy sites_owner_update on sites for update
  using (is_site_member(id, array['owner']) or is_platform_admin())
  with check (is_site_member(id, array['owner']) or is_platform_admin());

create policy sites_platform_admin_delete on sites for delete
  using (is_platform_admin());

-- Insert is not allowed via RLS — sites are created by the create_site
-- RPC below (SECURITY DEFINER), which also seeds site_members.

grant select, update, delete on sites to authenticated;


-- ---- site_members --------------------------------------------

create policy site_members_same_site_select on site_members for select
  using (is_site_member(site_id) or is_platform_admin());

create policy site_members_owner_insert on site_members for insert
  with check (is_site_member(site_id, array['owner']) or is_platform_admin());

create policy site_members_owner_delete on site_members for delete
  using (is_site_member(site_id, array['owner']) or is_platform_admin());

create policy site_members_owner_update on site_members for update
  using (is_site_member(site_id, array['owner']) or is_platform_admin())
  with check (is_site_member(site_id, array['owner']) or is_platform_admin());

grant select, insert, update, delete on site_members to authenticated;


-- ---- platform_admins -----------------------------------------
-- First platform admin must be seeded via the Supabase SQL Editor
-- as the postgres role (bypasses RLS):
--   insert into platform_admins (user_id) values ('<your-user-uuid>');

create policy platform_admins_self_or_admin_select on platform_admins for select
  using (user_id = auth.uid() or is_platform_admin());

create policy platform_admins_admin_write on platform_admins for all
  using (is_platform_admin())
  with check (is_platform_admin());

grant select, insert, update, delete on platform_admins to authenticated;


-- ---- plant_categories ----------------------------------------

alter table plant_categories enable row level security;

create policy plant_categories_public_select on plant_categories for select
  using (true);

create policy plant_categories_admin_write on plant_categories for all
  using (is_platform_admin())
  with check (is_platform_admin());


-- ---- plant_library -------------------------------------------

create policy plant_library_approved_public_select on plant_library for select
  using (review_status = 'approved' or is_platform_admin());

create policy plant_library_admin_write on plant_library for all
  using (is_platform_admin())
  with check (is_platform_admin());

grant select on plant_library to anon, authenticated;
grant insert, update, delete on plant_library to authenticated;


-- ---- library_images ------------------------------------------

create policy library_images_public_select on library_images for select
  using (
    exists (
      select 1 from plant_library pl
       where pl.id = plant_library_id
         and (pl.review_status = 'approved' or is_platform_admin())
    )
  );

create policy library_images_admin_write on library_images for all
  using (is_platform_admin())
  with check (is_platform_admin());

grant select on library_images to anon, authenticated;
grant insert, update, delete on library_images to authenticated;


-- ---- plants --------------------------------------------------
-- Visible to anon if site is published + active AND plant is_active.
-- Members see all plants in their site regardless of is_active.

create policy plants_select on plants for select
  using (
    is_site_member(site_id)
    or is_platform_admin()
    or (is_active = true and site_is_public(site_id))
  );

create policy plants_admin_write on plants for all
  using (is_site_member(site_id, array['owner', 'admin']) or is_platform_admin())
  with check (is_site_member(site_id, array['owner', 'admin']) or is_platform_admin());

grant select on plants to anon, authenticated;
grant insert, update, delete on plants to authenticated;


-- ---- plant_images --------------------------------------------
-- Follow parent plant's visibility.

create policy plant_images_select on plant_images for select
  using (
    is_site_member(site_id)
    or is_platform_admin()
    or site_is_public(site_id)
  );

create policy plant_images_admin_write on plant_images for all
  using (is_site_member(site_id, array['owner', 'admin']) or is_platform_admin())
  with check (is_site_member(site_id, array['owner', 'admin']) or is_platform_admin());

grant select on plant_images to anon, authenticated;
grant insert, update, delete on plant_images to authenticated;


-- ---- sales ---------------------------------------------------
-- Anon sees sales in storefront-visible statuses. Members see everything
-- in their site. Direct UPDATEs are allowed for non-status fields;
-- status changes are validated by the transition-guard trigger and
-- typically flow through sale_transition() RPC.

create policy sales_select on sales for select
  using (
    is_site_member(site_id)
    or is_platform_admin()
    or (sale_is_public(status) and site_is_public(site_id))
  );

create policy sales_admin_write on sales for all
  using (is_site_member(site_id, array['owner', 'admin']) or is_platform_admin())
  with check (is_site_member(site_id, array['owner', 'admin']) or is_platform_admin());

grant select on sales to anon, authenticated;
grant insert, update, delete on sales to authenticated;


-- ---- sale_plants ---------------------------------------------
-- Anon sees sale_plants whose parent sale is publicly readable AND the
-- item is marked available. Members see everything.

create policy sale_plants_select on sale_plants for select
  using (
    is_site_member(site_id)
    or is_platform_admin()
    or (is_available = true and sale_is_publicly_visible(sale_id))
  );

create policy sale_plants_admin_write on sale_plants for all
  using (is_site_member(site_id, array['owner', 'admin']) or is_platform_admin())
  with check (is_site_member(site_id, array['owner', 'admin']) or is_platform_admin());

grant select on sale_plants to anon, authenticated;
grant insert, update, delete on sale_plants to authenticated;


-- ---- orders + order_items ------------------------------------
-- Never public. PII lives here.
-- Buyer checkout flow never writes directly — the Worker creates orders
-- using the service role (which bypasses RLS but still hits the insert
-- guard trigger below).

create policy orders_member_select on orders for select
  using (is_site_member(site_id) or is_platform_admin());

-- Admins can update status (mark fulfilled, cancel, refund) and notes.
create policy orders_admin_update on orders for update
  using (is_site_member(site_id, array['owner', 'admin']) or is_platform_admin())
  with check (is_site_member(site_id, array['owner', 'admin']) or is_platform_admin());

-- No policy for INSERT: only service role can create orders.
-- No policy for DELETE: refunds are status changes, not deletions.

grant select, update on orders to authenticated;


create policy order_items_member_select on order_items for select
  using (is_site_member(site_id) or is_platform_admin());

-- No UPDATE policy on order_items: snapshots are immutable. If a line
-- item needs to change, the admin adjusts total_cents and notes on the
-- parent order and leaves the historical item alone.

grant select on order_items to authenticated;


-- =============================================================
-- 3. Triggers — state-machine enforcement
-- =============================================================

-- Rejects INSERTs into orders unless the target sale is open and
-- now() is within the order window. Fires under service role too
-- (triggers run regardless of RLS bypass).
create or replace function order_insert_guard()
returns trigger
language plpgsql
as $$
declare
  s_status text;
  s_opens timestamptz;
  s_closes timestamptz;
begin
  select status, order_opens_at, order_closes_at
    into s_status, s_opens, s_closes
    from sales
   where id = new.sale_id;

  if s_status is null then
    raise exception 'Sale % not found', new.sale_id;
  end if;

  if s_status <> 'open' then
    raise exception 'Sale is not open (status: %)', s_status;
  end if;

  if s_opens is not null and now() < s_opens then
    raise exception 'Sale has not yet opened';
  end if;

  if s_closes is not null and now() > s_closes then
    raise exception 'Sale has closed';
  end if;

  return new;
end;
$$;

create trigger orders_insert_guard
  before insert on orders
  for each row execute function order_insert_guard();


-- Freezes financial / tenancy fields on orders. Admins can update status
-- (fulfilled, cancelled, refunded), customer contact details, and notes
-- via the orders_admin_update policy, but sale_id/site_id/total_cents/
-- item_count/platform_fee_cents are set once at insert and never change.
-- Refunds are a status change, not a totals edit.
create or replace function orders_freeze_immutable_fields()
returns trigger
language plpgsql
as $$
begin
  if new.sale_id is distinct from old.sale_id
     or new.site_id is distinct from old.site_id
     or new.total_cents is distinct from old.total_cents
     or new.item_count is distinct from old.item_count
     or new.platform_fee_cents is distinct from old.platform_fee_cents then
    raise exception 'Cannot modify financial or tenancy fields on an existing order';
  end if;
  return new;
end;
$$;

create trigger orders_freeze_immutable
  before update on orders
  for each row execute function orders_freeze_immutable_fields();


-- Validates sale status transitions. Archived is terminal.
-- Allowed transitions:
--   draft      → preview, open, archived
--   preview    → draft, open, archived
--   open       → closed, archived
--   closed     → open, fulfilling, archived
--   fulfilling → closed, fulfilled, archived
--   fulfilled  → archived
--   archived   → (none)
create or replace function sale_status_transition_guard()
returns trigger
language plpgsql
as $$
declare
  allowed boolean;
begin
  allowed := case old.status
    when 'draft'      then new.status in ('preview', 'open', 'archived')
    when 'preview'    then new.status in ('draft', 'open', 'archived')
    when 'open'       then new.status in ('closed', 'archived')
    when 'closed'     then new.status in ('open', 'fulfilling', 'archived')
    when 'fulfilling' then new.status in ('closed', 'fulfilled', 'archived')
    when 'fulfilled'  then new.status in ('archived')
    when 'archived'   then false
    else false
  end;

  if not allowed then
    raise exception 'Invalid sale status transition: % → %',
      old.status, new.status;
  end if;

  return new;
end;
$$;

create trigger sales_status_transition_guard
  before update on sales
  for each row
  when (old.status is distinct from new.status)
  execute function sale_status_transition_guard();


-- =============================================================
-- 4. RPCs
-- =============================================================

-- Transition a sale to a target status. Checks site membership +
-- required role, then performs the UPDATE (which triggers the
-- transition guard for legality).
create or replace function sale_transition(
  target_sale_id uuid,
  target_status text
) returns sales
  language plpgsql
  security definer
  set search_path = pg_catalog, public
as $$
declare
  v_site_id uuid;
  v_sale sales;
begin
  select site_id into v_site_id from sales where id = target_sale_id;

  -- Collapse "not found" and "permission denied" into one message so
  -- attackers can't use a UUID-probe side-channel to enumerate sales.
  if v_site_id is null
     or not (is_site_member(v_site_id, array['owner', 'admin']) or is_platform_admin()) then
    raise exception 'Sale not found or access denied';
  end if;

  update sales set status = target_status
   where id = target_sale_id
  returning * into v_sale;

  return v_sale;
end;
$$;

revoke execute on function sale_transition(uuid, text) from public;
grant execute on function sale_transition(uuid, text) to authenticated;


-- Create a site + seed the caller as owner in one transaction.
-- Used by the signup/create-site flow.
create or replace function create_site(
  p_slug text,
  p_name text,
  p_contact_email text default null,
  p_theme jsonb default '{}'::jsonb
) returns sites
  language plpgsql
  security definer
  set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_site sites;
begin
  if v_user_id is null then
    raise exception 'Must be authenticated to create a site';
  end if;

  insert into sites (slug, name, contact_email, theme)
    values (p_slug, p_name, p_contact_email, p_theme)
    returning * into v_site;

  insert into site_members (site_id, user_id, role)
    values (v_site.id, v_user_id, 'owner');

  return v_site;
end;
$$;

revoke execute on function create_site(text, text, text, jsonb) from public;
grant execute on function create_site(text, text, text, jsonb) to authenticated;


-- =============================================================
-- 5. pg_cron — scheduled state transitions
-- =============================================================
-- In Supabase, enable via the dashboard (Database → Extensions → pg_cron)
-- or with the command below. The cron schema is created automatically.

create extension if not exists pg_cron;

-- Idempotent: drop any existing job of this name before scheduling.
-- Re-running this migration won't fail with "job already exists".
do $$
begin
  perform cron.unschedule(jobid)
    from cron.job
   where jobname = 'sale_auto_transition';
exception when others then
  -- First run: cron.job may not have an entry yet; that's fine.
  null;
end $$;

-- Runs every minute. Up to 59s of imprecision on open/close times;
-- acceptable for multi-day sale windows.
select cron.schedule(
  'sale_auto_transition',
  '* * * * *',
  $$
    update sales set status = 'open'
     where status = 'preview' and order_opens_at <= now();

    update sales set status = 'closed'
     where status = 'open' and order_closes_at <= now();

    update sales set status = 'archived'
     where status = 'fulfilled' and updated_at < now() - interval '60 days';
  $$
);
