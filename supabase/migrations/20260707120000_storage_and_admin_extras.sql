-- Storage buckets/policies, admin-capability fixes, and member-management RPCs.
--
-- Sections:
--   1. Storage buckets (plant-images, library-images) + object policies
--   2. sites UPDATE widened to owner + admin (spec capability matrix)
--   3. Viewer PII enforcement on orders (DB-level, not just client masking)
--   4. Member-management RPCs (list with email, add by email)
--   5. Last-owner protection on site_members


-- =============================================================
-- 1. Storage
-- =============================================================
-- Prod's plant-images bucket was created ad hoc; declaring both buckets
-- here makes `supabase db reset` self-sufficient for local dev.

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('plant-images', 'plant-images', true, 10485760),
  ('library-images', 'library-images', true, 10485760)
on conflict (id) do nothing;

-- plant-images: site owners/admins may write only under their own site's
-- slug prefix ({slug}/...). Viewers get no write access. Public read —
-- the bucket is public, but a SELECT policy is still needed for the
-- list/info APIs.
create policy plant_images_bucket_select on storage.objects for select
  using (bucket_id = 'plant-images');

create policy plant_images_bucket_insert on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'plant-images'
    and exists (
      select 1 from sites s
       where s.slug = (storage.foldername(name))[1]
         and (is_site_member(s.id, array['owner', 'admin']) or is_platform_admin())
    )
  );

create policy plant_images_bucket_update on storage.objects for update
  to authenticated
  using (
    bucket_id = 'plant-images'
    and exists (
      select 1 from sites s
       where s.slug = (storage.foldername(name))[1]
         and (is_site_member(s.id, array['owner', 'admin']) or is_platform_admin())
    )
  );

create policy plant_images_bucket_delete on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'plant-images'
    and exists (
      select 1 from sites s
       where s.slug = (storage.foldername(name))[1]
         and (is_site_member(s.id, array['owner', 'admin']) or is_platform_admin())
    )
  );

-- library-images: platform admins only. The ingest script uses the
-- service role and bypasses these; the policies cover the future
-- platform-admin UI.
create policy library_images_bucket_select on storage.objects for select
  using (bucket_id = 'library-images');

create policy library_images_bucket_write on storage.objects for all
  to authenticated
  using (bucket_id = 'library-images' and is_platform_admin())
  with check (bucket_id = 'library-images' and is_platform_admin());


-- =============================================================
-- 2. sites UPDATE: owner + admin
-- =============================================================
-- The spec's capability matrix gives site admins "Edit site settings /
-- theme". Column-level tightening (is_published, payment_config should
-- arguably stay owner-only) is deferred to the payments spec.

drop policy sites_owner_update on sites;

create policy sites_admin_update on sites for update
  using (is_site_member(id, array['owner', 'admin']) or is_platform_admin())
  with check (is_site_member(id, array['owner', 'admin']) or is_platform_admin());

-- RLS is row-level, so owner-only COLUMNS are enforced by trigger:
-- admins may edit settings/theme/publish state, but payment config, ToS
-- acceptance, slug, and platform activation stay owner/platform-admin
-- only. (Full column split revisited in the payments spec.)
create or replace function sites_protect_owner_columns()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if (new.payment_config is distinct from old.payment_config
      or new.terms_accepted_at is distinct from old.terms_accepted_at
      or new.slug is distinct from old.slug
      or new.is_active is distinct from old.is_active)
     and not (is_site_member(old.id, array['owner']) or is_platform_admin())
     and auth.uid() is not null  -- service role / postgres bypass
  then
    raise exception 'Only the site owner can change this setting';
  end if;
  return new;
end;
$$;

create trigger sites_owner_columns_guard
  before update on sites
  for each row execute function sites_protect_owner_columns();


-- =============================================================
-- 3. Viewer PII enforcement on orders
-- =============================================================
-- Spec: viewers must not see customer PII (name, email, phone). The old
-- orders_member_select let any member read full rows and relied on
-- client-side masking. Restrict base-table SELECT to owner/admin and
-- give viewers a masked view instead.
--
-- order_items carries no PII (plant_name, quantity, unit_price_cents),
-- so its member-wide SELECT policy stays as is.

drop policy orders_member_select on orders;

create policy orders_admin_select on orders for select
  using (is_site_member(site_id, array['owner', 'admin']) or is_platform_admin());

-- Masked lens for any site member (including viewers). Runs as owner
-- (bypasses RLS), so the membership predicate is embedded in the view.
-- customer_name is masked in SQL ("Sarah Miller" → "Sarah M."), matching
-- the client-side masking the admin UI has always shown viewers.
-- customer_notes is excluded too: buyers routinely put phone numbers and
-- emails in the notes field.
create view orders_masked
with (security_barrier = true)
as
select
  o.id,
  o.sale_id,
  o.site_id,
  case
    when split_part(o.customer_name, ' ', 2) <> ''
      then split_part(o.customer_name, ' ', 1)
           || ' ' || left(split_part(o.customer_name, ' ', 2), 1) || '.'
    else o.customer_name
  end as customer_name,
  o.status,
  o.total_cents,
  o.platform_fee_cents,
  o.item_count,
  o.created_at,
  o.updated_at
from orders o
where is_site_member(o.site_id) or is_platform_admin();

grant select on orders_masked to authenticated;


-- =============================================================
-- 4. Member-management RPCs
-- =============================================================

-- List a site's members with their emails. auth.users is not readable
-- client-side, hence the RPC. Emails are PII: owner / platform admin
-- only (the Members page is owner-only per the capability matrix).
create or replace function site_members_with_email(target_site_id uuid)
returns table (
  id uuid,
  user_id uuid,
  role text,
  email text,
  created_at timestamptz
)
  language plpgsql
  stable
  security definer
  set search_path = pg_catalog, public
as $$
begin
  if not (is_site_member(target_site_id, array['owner']) or is_platform_admin()) then
    raise exception 'Site not found or access denied';
  end if;

  return query
    select m.id, m.user_id, m.role, u.email::text, m.created_at
      from site_members m
      join auth.users u on u.id = m.user_id
     where m.site_id = target_site_id
     order by m.created_at;
end;
$$;

revoke execute on function site_members_with_email(uuid) from public;
grant execute on function site_members_with_email(uuid) to authenticated;


-- Add an existing auth user to a site by email. This is the MVP "invite"
-- — there is no email infrastructure yet, so the person must already
-- have an account. Owners may add co-owners; role is validated here
-- (the CHECK constraint would catch it too, but this gives a clean
-- message).
create or replace function add_site_member(
  p_site_id uuid,
  p_email text,
  p_role text
) returns site_members
  language plpgsql
  security definer
  set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid;
  v_member site_members;
begin
  if not (is_site_member(p_site_id, array['owner']) or is_platform_admin()) then
    raise exception 'Site not found or access denied';
  end if;

  if p_role not in ('owner', 'admin', 'viewer') then
    raise exception 'Invalid role: %. Use owner, admin, or viewer.', p_role;
  end if;

  select u.id into v_user_id
    from auth.users u
   where lower(u.email) = lower(trim(p_email));

  if v_user_id is null then
    raise exception 'No account found for %. Ask them to sign up first, then add them.', p_email;
  end if;

  if exists (
    select 1 from site_members
     where site_id = p_site_id and user_id = v_user_id
  ) then
    raise exception '% is already a member of this site.', p_email;
  end if;

  insert into site_members (site_id, user_id, role, invited_by)
    values (p_site_id, v_user_id, p_role, auth.uid())
    returning * into v_member;

  return v_member;
end;
$$;

revoke execute on function add_site_member(uuid, text, text) from public;
grant execute on function add_site_member(uuid, text, text) to authenticated;


-- =============================================================
-- 5. Last-owner protection
-- =============================================================
-- A site must always have at least one owner. Guards both deleting the
-- last owner's membership and demoting them via role update. Site
-- deletion cascades through site_members without firing row triggers'
-- business logic being relevant — but pg_trigger_depth alone can't tell
-- cascade context, so allow the delete when the parent site row is gone.

create or replace function site_members_protect_last_owner()
returns trigger
language plpgsql
as $$
begin
  if old.role = 'owner'
     and (tg_op = 'DELETE' or new.role <> 'owner')
     and exists (select 1 from sites where id = old.site_id)  -- skip during site-delete cascade
     and not exists (
       select 1 from site_members
        where site_id = old.site_id
          and role = 'owner'
          and id <> old.id
     ) then
    raise exception 'Cannot remove the last owner of a site';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger site_members_last_owner_guard
  before delete or update on site_members
  for each row execute function site_members_protect_last_owner();
