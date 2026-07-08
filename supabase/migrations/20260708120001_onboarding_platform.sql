-- Self-serve onboarding + platform-admin support.
--
-- Sections:
--   1. slug_available RPC (anonymous signup wizard)
--   2. create_site extended (phone, about, ToS acceptance)
--   3. site_public + checkout_enabled (display-only signal for buyers)
--   4. order_insert_guard rejects display-only sites
--   5. sale_transition server-enforces the open/preview readiness gates
--   6. library_images.storage_path (curation uploads)


-- =============================================================
-- 1. slug_available
-- =============================================================
-- Anonymous wizard users can't SELECT sites, so availability is an RPC.
-- Enumeration is acceptable — slugs become public subdomains anyway.
-- The format regex and reserved list MUST stay in sync with the
-- slug_format / slug_reserved CHECKs on sites and src/lib/slug.js.

create or replace function slug_available(p_slug text) returns boolean
  language sql
  stable
  security definer
  set search_path = pg_catalog, public
as $$
  select p_slug ~ '^[a-z0-9]([a-z0-9-]{1,30}[a-z0-9])$'
     and p_slug not in ('admin', 'api', 'app', 'www', 'platform', 'help', 'docs', 'support')
     and not exists (select 1 from sites where slug = p_slug);
$$;

revoke execute on function slug_available(text) from public;
grant execute on function slug_available(text) to anon, authenticated;


-- =============================================================
-- 2. create_site — extended for the wizard
-- =============================================================
-- Signature changes, so DROP the old one first: CREATE OR REPLACE with
-- new defaults would create an overload PostgREST can't disambiguate.

drop function create_site(text, text, text, jsonb);

create or replace function create_site(
  p_slug text,
  p_name text,
  p_contact_email text default null,
  p_theme jsonb default '{}'::jsonb,
  p_contact_phone text default null,
  p_about text default null,
  p_accept_terms boolean default false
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

  -- Pre-validate for clean messages instead of raw CHECK violations.
  if not slug_available(p_slug) then
    raise exception 'That address is taken or not allowed — pick another.';
  end if;
  if p_name is null or length(trim(p_name)) = 0 then
    raise exception 'Organization name is required';
  end if;

  insert into sites (slug, name, contact_email, theme, contact_phone, about, terms_accepted_at)
    values (
      p_slug,
      trim(p_name),
      nullif(trim(coalesce(p_contact_email, '')), ''),
      p_theme,
      nullif(trim(coalesce(p_contact_phone, '')), ''),
      nullif(trim(coalesce(p_about, '')), ''),
      case when p_accept_terms then now() else null end
    )
    returning * into v_site;

  insert into site_members (site_id, user_id, role)
    values (v_site.id, v_user_id, 'owner');

  return v_site;
end;
$$;

revoke execute on function create_site(text, text, text, jsonb, text, text, boolean) from public;
grant execute on function create_site(text, text, text, jsonb, text, text, boolean) to authenticated;


-- =============================================================
-- 3. site_public + checkout_enabled
-- =============================================================
-- payment_config is private; buyers only need the derived boolean.
-- CREATE OR REPLACE VIEW may only APPEND columns — checkout_enabled
-- goes last, existing columns keep their order. NOTE: this stays a
-- definer-rights view (no security_invoker) — anon has no SELECT policy
-- on sites; the WHERE clause here IS the public filter.

create or replace view site_public as
select
  id, slug, name, tagline, theme, logo_url, contact_email, about,
  coalesce(payment_config->>'mode', 'order-capture') <> 'display-only' as checkout_enabled
from sites
where is_active and is_published;

grant select on site_public to anon, authenticated;


-- =============================================================
-- 4. order_insert_guard — display-only sites take no orders
-- =============================================================
-- The Worker runs as service role: it bypasses RLS but not triggers.
-- The message is buyer-facing (the Worker surfaces it verbatim).

create or replace function order_insert_guard()
returns trigger
language plpgsql
as $$
declare
  s_status text;
  s_opens timestamptz;
  s_closes timestamptz;
  s_mode text;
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

  select coalesce(payment_config->>'mode', 'order-capture')
    into s_mode
    from sites
   where id = new.site_id;

  if s_mode = 'display-only' then
    raise exception 'This site does not accept online orders.';
  end if;

  return new;
end;
$$;


-- =============================================================
-- 5. sale_transition — server-side readiness gates
-- =============================================================
-- Schedule completeness and one-visible-sale are already enforced by
-- CHECK constraint and partial unique index; this closes the two gates
-- that previously lived only in the UI preflight: site published and
-- at least 3 available plants.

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
  v_available integer;
begin
  select site_id into v_site_id from sales where id = target_sale_id;

  -- Collapse "not found" and "permission denied" into one message so
  -- attackers can't use a UUID-probe side-channel to enumerate sales.
  if v_site_id is null
     or not (is_site_member(v_site_id, array['owner', 'admin']) or is_platform_admin()) then
    raise exception 'Sale not found or access denied';
  end if;

  if target_status in ('open', 'preview') then
    if not exists (
      select 1 from sites
       where id = v_site_id and is_published = true
    ) then
      raise exception 'Publish the site before opening a sale.';
    end if;

    select count(*) into v_available
      from sale_plants
     where sale_id = target_sale_id and is_available = true;
    if v_available < 3 then
      raise exception 'A sale needs at least 3 available plants before opening (currently %).', v_available;
    end if;
  end if;

  update sales set status = target_status
   where id = target_sale_id
  returning * into v_sale;

  return v_sale;
end;
$$;

revoke execute on function sale_transition(uuid, text) from public;
grant execute on function sale_transition(uuid, text) to authenticated;


-- =============================================================
-- 6. Publish gate — server-side
-- =============================================================
-- The dashboard checklist and Settings gate publishing client-side;
-- this trigger makes the compliance conditions (name, contact email,
-- accepted ToS) real. Service role / postgres bypass for backfills.

create or replace function sites_publish_gate()
returns trigger
language plpgsql
as $$
begin
  if new.is_published and not old.is_published
     and auth.uid() is not null
     and (new.name is null or length(trim(new.name)) = 0
          or new.contact_email is null
          or new.terms_accepted_at is null)
  then
    raise exception 'Publishing requires a site name, contact email, and accepted terms of service.';
  end if;
  return new;
end;
$$;

create trigger sites_publish_gate_guard
  before update on sites
  for each row
  when (old.is_published is distinct from new.is_published)
  execute function sites_publish_gate();


-- =============================================================
-- 7. library_images.storage_path
-- =============================================================
-- Ingested rows are URL-only; curation uploads record their object path
-- so deletion can remove the bytes too.

alter table library_images add column storage_path text;

notify pgrst, 'reload schema';
