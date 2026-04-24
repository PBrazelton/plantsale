-- Atomic order creation. Called by the Worker under service_role. Never
-- granted to anon/authenticated — the spec is explicit that buyers
-- don't write to orders directly. The Worker is the gate; later it also
-- creates the Stripe Checkout session in the same request.
--
-- Server-computes totals from sale_plants to avoid trusting client-sent
-- prices. Runs in a single transaction, so if order_insert_guard
-- rejects (sale not open), the items insert is rolled back.

create or replace function create_order(
  p_sale_id uuid,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_customer_notes text,
  p_items jsonb                                 -- [{sale_plant_id, quantity}]
) returns orders
  language plpgsql
  security definer
  set search_path = pg_catalog, public
as $$
declare
  v_order orders;
  v_site_id uuid;
  v_total_cents integer := 0;
  v_item_count integer := 0;
  v_item jsonb;
  v_sp sale_plants;
  v_plant plants;
  v_plant_name text;
  v_quantity integer;
  v_sale_plant_id uuid;
begin
  -- Basic input validation
  if p_sale_id is null then
    raise exception 'sale_id required';
  end if;
  if p_customer_name is null or length(trim(p_customer_name)) = 0 then
    raise exception 'customer_name required';
  end if;
  if p_customer_email is null or length(trim(p_customer_email)) = 0 then
    raise exception 'customer_email required';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'at least one item required';
  end if;

  -- Derive site from the sale
  select site_id into v_site_id from sales where id = p_sale_id;
  if v_site_id is null then
    raise exception 'Sale not found';
  end if;

  -- First pass: validate every cart line and compute totals using the
  -- server's sale_plants prices — never trust client-sent amounts.
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_sale_plant_id := (v_item->>'sale_plant_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;

    if v_quantity is null or v_quantity <= 0 then
      raise exception 'quantity must be a positive integer';
    end if;

    select * into v_sp from sale_plants
      where id = v_sale_plant_id
        and sale_id = p_sale_id
        and is_available = true;
    if v_sp is null then
      raise exception 'Item % is not available in this sale', v_sale_plant_id;
    end if;

    v_total_cents := v_total_cents + v_sp.price_cents * v_quantity;
    v_item_count := v_item_count + v_quantity;
  end loop;

  -- Insert the order. orders_insert_guard trigger rejects if the sale
  -- isn't open or now() is outside the order window.
  insert into orders (
    sale_id, site_id,
    customer_name, customer_email, customer_phone, customer_notes,
    total_cents, item_count
  ) values (
    p_sale_id, v_site_id,
    trim(p_customer_name), trim(p_customer_email), nullif(trim(p_customer_phone), ''), nullif(trim(p_customer_notes), ''),
    v_total_cents, v_item_count
  ) returning * into v_order;

  -- Second pass: insert the items with snapshot prices + names
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_sale_plant_id := (v_item->>'sale_plant_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;

    select * into v_sp from sale_plants where id = v_sale_plant_id;
    select * into v_plant from plants where id = v_sp.plant_id;

    v_plant_name := case
      when v_plant.botanical_name is not null
      then v_plant.common_name || ' (' || v_plant.botanical_name || ')'
      else v_plant.common_name
    end;

    insert into order_items (
      order_id, sale_id, site_id, plant_id, sale_plant_id,
      plant_name, quantity, unit_price_cents
    ) values (
      v_order.id, p_sale_id, v_site_id, v_plant.id, v_sp.id,
      v_plant_name, v_quantity, v_sp.price_cents
    );
  end loop;

  return v_order;
end;
$$;

revoke execute on function create_order(uuid, text, text, text, text, jsonb) from public;
-- Service role always has access; not grantable to anon/authenticated.
