-- An estimated window can stand in for an exact pickup appointment.
alter table sales drop constraint non_draft_requires_schedule;
alter table sales
  add column pickup_estimate text,
  add column pickup_end_at timestamptz,
  add column sale_timezone text,
  add column tax_percent numeric(6,3) not null default 0 check (tax_percent between 0 and 100),
  add column service_percent numeric(6,3) not null default 0 check (service_percent between 0 and 100),
  add constraint pickup_interval check (pickup_end_at is null or (pickup_at is not null and pickup_end_at > pickup_at)),
  add constraint non_draft_requires_schedule check (
    status in ('draft','archived') or (
      order_opens_at is not null and order_closes_at is not null
      and nullif(trim(pickup_location),'') is not null
      and (pickup_at is not null or nullif(trim(pickup_estimate),'') is not null)
    )
  );

alter table orders
  add column pickup_label text check (length(pickup_label) <= 80),
  add column tax_cents integer not null default 0 check (tax_cents >= 0),
  add column service_cents integer not null default 0 check (service_cents >= 0),
  add column refunded_cents integer not null default 0 check (refunded_cents between 0 and total_cents),
  add column refunded_extras_cents integer not null default 0 check (refunded_extras_cents between 0 and tax_cents+service_cents),
  add column allocation_version integer not null default 0;
alter table order_items
  add column short_qty integer not null default 0 check (short_qty between 0 and quantity),
  add column refunded_qty integer not null default 0 check (refunded_qty between 0 and short_qty);

-- Snapshot charges before the immutable order total is written.
create function price_order() returns trigger language plpgsql as $$
begin
  select round(new.total_cents * tax_percent / 100), round(new.total_cents * service_percent / 100)
    into strict new.tax_cents, new.service_cents from sales where id=new.sale_id;
  new.total_cents := new.total_cents + new.tax_cents + new.service_cents;
  return new;
end;
$$;
create trigger price_order before insert on orders for each row execute function price_order();

-- Keep the existing stock checks and order snapshots. Only the wrapper is
-- callable from PostgREST. Apply each charge to the original subtotal once.
alter function reserve_order(uuid,uuid,uuid,text,text,text,text,text,jsonb) rename to reserve_plant_lines;
revoke execute on function reserve_plant_lines(uuid,uuid,uuid,text,text,text,text,text,jsonb) from service_role;
create function reserve_order(p_site_id uuid, p_sale_id uuid, p_key uuid, p_hash text,
  p_method text, p_name text, p_email text, p_phone text, p_items jsonb,
  p_label text default null, p_expected_total integer default null)
returns orders language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  s sales;
  o orders;
  retry boolean;
begin
  select * into strict s from sales where id=p_sale_id and site_id=p_site_id for update;
  retry := exists(select 1 from orders where checkout_key=p_key);
  o := reserve_plant_lines(p_site_id,p_sale_id,p_key,p_hash,p_method,p_name,p_email,p_phone,p_items);
  if retry then return o; end if;
  if (p_expected_total is null and (o.tax_cents+o.service_cents)>0) or p_expected_total <> o.total_cents then
    raise exception 'The total changed. Reload checkout and review the new amount.';
  end if;
  update orders set pickup_label=nullif(trim(p_label),'') where id=o.id returning * into o;
  return o;
end;
$$;
revoke execute on function reserve_order(uuid,uuid,uuid,text,text,text,text,text,jsonb,text,integer) from public,anon,authenticated;
grant execute on function reserve_order(uuid,uuid,uuid,text,text,text,text,text,jsonb,text,integer) to service_role;

-- The webhook reports a cumulative dollar amount, never individual plants.
-- A new amount invalidates outstanding edits. Ignore older or replayed events.
create function guard_refunds() returns trigger language plpgsql as $$
begin
  if new.refunded_cents < old.refunded_cents then return null; end if;
  if new.status='refunded' then
    new.refunded_cents := new.total_cents;
    new.refund_review := false;
  elsif new.status='fulfilled' and old.status='paid' and old.refund_review then
    raise exception 'Resolve shortages and refunds before pickup';
  end if;
  if new.refunded_cents <> old.refunded_cents then
    new.allocation_version := old.allocation_version + 1;
  end if;
  return new;
end;
$$;
create trigger orders_refunds before update on orders for each row execute function guard_refunds();

-- Quantities are absolute, never deltas. Original purchase snapshots stay
-- intact. Only confirm after checking all lines against the actual refund.
create function record_shortages(p_order uuid, p_version integer, p_lines jsonb,
  p_confirm boolean, p_other_cents integer default 0)
returns void language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  o orders;
  line order_items;
  missing integer;
  value integer := 0;
  allocated integer := 0;
  had_pending boolean := false;
  count_missing integer := 0;
  pending boolean := false;
  lines integer := 0;
begin
  select * into o from orders where id=p_order and is_site_member(site_id,array['admin','owner']) for update;
  if not found or o.status not in ('paid','fulfilled') or o.payment_method is null then
    raise exception 'Order unavailable';
  end if;
  if p_version is distinct from o.allocation_version then raise exception 'Order changed. Reload and review refunds.'; end if;
  if jsonb_typeof(p_lines) is distinct from 'object' or p_confirm is null
    or p_other_cents is null or p_other_cents not between 0 and o.tax_cents+o.service_cents then
    raise exception 'Invalid allocation';
  end if;
  for line in select * from order_items where order_id=o.id loop
    missing := (p_lines->>line.id::text)::integer;
    if missing is null or missing not between line.refunded_qty and line.quantity then
      raise exception 'Check shortage quantities';
    end if;
    lines := lines + 1;
    count_missing := count_missing + missing;
    had_pending := had_pending or line.short_qty > line.refunded_qty;
    allocated := allocated + line.refunded_qty * line.unit_price_cents;
    value := value + missing * line.unit_price_cents;
    pending := pending or missing > line.refunded_qty;
    update order_items set short_qty=missing,
      refunded_qty=case when p_confirm then missing else refunded_qty end where id=line.id;
  end loop;
  if lines=0 or (select count(*) from jsonb_object_keys(p_lines)) <> lines then
    raise exception 'Check order lines';
  end if;
  if p_confirm then
    value := value + p_other_cents;
    if p_other_cents < o.refunded_extras_cents or value <= 0 or value < o.refunded_cents or
      (o.payment_method='stripe' and value <> o.refunded_cents) then
      raise exception 'Match the cumulative refund first';
    end if;
    if count_missing = o.item_count and value <> o.total_cents then
      raise exception 'Refund the full payment when no plants remain';
    end if;
  end if;
  update orders set
    allocation_version=o.allocation_version+1,
    refunded_extras_cents=case when p_confirm then p_other_cents else o.refunded_extras_cents end,
    refunded_cents=case when p_confirm then value else o.refunded_cents end,
    status=case when p_confirm and value=o.total_cents then 'refunded' else o.status end,
    refund_review=case when p_confirm then false else pending
      or allocated + o.refunded_extras_cents <> o.refunded_cents
      or (o.refund_review and not had_pending) end
    where id=o.id;
end;
$$;
revoke execute on function record_shortages(uuid,integer,jsonb,boolean,integer) from public,anon;
grant execute on function record_shortages(uuid,integer,jsonb,boolean,integer) to authenticated;
notify pgrst, 'reload schema';
