-- Opt in per sale. Existing catalogs stay browseable until configured.
alter table sales
  add column regular_min integer not null default 1 check (regular_min between 1 and 999),
  add column jumbo_min integer not null default 1 check (jumbo_min between 1 and 999),
  add column regular_pack integer not null default 1 check (regular_pack between 1 and 999),
  add column jumbo_pack integer not null default 1 check (jumbo_pack between 1 and 999),
  add column checkout_mode text not null default 'disabled'
    check (checkout_mode in ('disabled','stripe','offline','both'));

alter table order_items add column pack_size integer not null default 1 check (pack_size > 0);
alter table orders
  add column checkout_key uuid unique,
  add column checkout_hash text,
  add column payment_method text check (payment_method in ('stripe','offline')),
  add column stripe_session text unique,
  add column payment_intent text unique,
  add column refund_review boolean not null default false,
  add column email_sent_at timestamptz,
  add column email_error boolean not null default false;

-- Limit volunteer edits to status. Stripe settles through the Worker alone.
revoke update on orders from authenticated, anon;
grant update(status,customer_notes) on orders to authenticated;
create function checkout_transition_guard() returns trigger language plpgsql as $$
begin
  if new.status <> old.status and current_user = 'authenticated' then
    if not ((old.status='paid' and new.status='fulfilled')
      or (old.payment_method='offline' and old.status='pending' and new.status in ('paid','cancelled'))
      or (old.payment_method='offline' and old.status in ('paid','fulfilled') and new.status='refunded')) then
      raise exception 'Payment must be reconciled before changing status';
    end if;
  end if;
  return new;
end;
$$;
create trigger checkout_transition before update on orders for each row execute function checkout_transition_guard();

-- Serialize reservations within a sale and snapshot pack sizes. A retry of
-- the same checkout returns its original order, even at the stock limit.
create function reserve_order(p_site_id uuid, p_sale_id uuid, p_key uuid, p_hash text,
  p_method text, p_name text, p_email text, p_phone text, p_items jsonb)
returns orders language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  s sales;
  o orders;
  line jsonb;
  sp sale_plants;
  p plants;
  qty integer;
  minimum integer;
  seen uuid[] := '{}';
begin
  select * into strict s from sales where id=p_sale_id and site_id=p_site_id for update;
  if not site_is_public(p_site_id) or p_method is null or p_method not in ('stripe','offline')
    or s.checkout_mode not in (p_method,'both') or p_key is null or p_hash is null then
    raise exception 'Checkout unavailable';
  end if;
  select * into o from orders where checkout_key=p_key;
  if found then
    if o.sale_id <> s.id or o.checkout_hash is distinct from p_hash or o.status in ('cancelled','refunded') then
      raise exception 'Start a new checkout';
    end if;
    return o;
  end if;
  if s.order_closes_at <= now() then raise exception 'Sale has closed'; end if;
  if jsonb_array_length(p_items) not between 1 and 500 then raise exception 'Invalid cart'; end if;
  for line in select * from jsonb_array_elements(p_items) loop
    select * into sp from sale_plants where id=(line->>'sale_plant_id')::uuid
      and sale_id=s.id and is_available for share;
    if not found or sp.id=any(seen) then raise exception 'Unavailable or duplicate plant'; end if;
    seen := array_append(seen,sp.id);
    select * into p from plants where id=sp.plant_id and is_active for share;
    if not found then raise exception 'Inactive plant'; end if;
    minimum := case when p.is_jumbo then s.jumbo_min else s.regular_min end;
    qty := (line->>'quantity')::integer;
    if qty is null or qty not between minimum and 999 then raise exception 'Invalid quantity for % (minimum %)',p.common_name,minimum; end if;
    if sp.price_cents is distinct from (line->>'price_cents')::integer then
      raise exception 'Price changed for %. Remove and re-add it.',p.common_name;
    end if;
    if sp.stock_limit is not null and qty + (
      select coalesce(sum(i.quantity),0) from order_items i join orders r on r.id=i.order_id
      where i.sale_plant_id=sp.id and r.status not in ('cancelled','refunded')
    ) > sp.stock_limit then raise exception 'Insufficient stock for %',p.common_name; end if;
  end loop;
  o := create_order(s.id,p_name,p_email,p_phone,null,p_items);
  update order_items i set pack_size=case when pl.is_jumbo then s.jumbo_pack else s.regular_pack end
    from plants pl where i.order_id=o.id and pl.id=i.plant_id;
  update orders set checkout_key=p_key,checkout_hash=p_hash,payment_method=p_method
    where id=o.id returning * into o;
  return o;
end;
$$;
revoke execute on function reserve_order(uuid,uuid,uuid,text,text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function reserve_order(uuid,uuid,uuid,text,text,text,text,text,jsonb) to service_role;
revoke execute on function create_order(uuid,text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function create_order(uuid,text,text,text,text,jsonb) to service_role;

create function freeze_pack_rules() returns trigger language plpgsql security definer set search_path=pg_catalog,public as $$
begin
  if (old.regular_pack,old.jumbo_pack) is distinct from (new.regular_pack,new.jumbo_pack)
    and exists(select 1 from orders where sale_id=old.id) then
    raise exception 'Pack sizes are locked after the first order';
  end if;
  return new;
end;
$$;
create trigger sales_pack_rules before update on sales for each row execute function freeze_pack_rules();
notify pgrst, 'reload schema';
