-- One provider refund per affected order per approval. Rows double as an
-- audit log and durable work queue. Clients can only read their site's jobs.
create table refund_jobs (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null,
  site_id uuid not null,
  sale_id uuid not null,
  order_id uuid not null,
  approved_by uuid not null,
  mode text not null check (mode in ('test','live','offline')),
  created_at timestamptz not null default now(),
  lines jsonb not null,
  amount integer not null check (amount > 0),
  extras integer not null check (extras >= 0),
  prior_cents integer not null,
  state text not null check (state in ('approved','pending','succeeded','failed','review','offline')),
  stripe_refund text unique,
  first_attempt timestamptz,
  email_attempt timestamptz,
  emailed_at timestamptz,
  unique(batch_id,order_id),
  foreign key(order_id,site_id) references orders(id,site_id),
  foreign key(order_id,sale_id) references orders(id,sale_id)
);
create unique index one_active_refund on refund_jobs(order_id) where state in ('approved','pending');
create index refund_history on refund_jobs(sale_id,created_at desc);
alter table refund_jobs enable row level security;
revoke all on refund_jobs from public, anon, authenticated;
grant select on refund_jobs to authenticated;
grant select, update on refund_jobs to service_role;
create policy refund_history_members on refund_jobs for select to authenticated
  using (is_site_member(site_id,array['owner','admin']));
alter table orders add column active_refund uuid;
-- A checkout already at Stripe can settle after a variety is withdrawn.
-- Keep it visible for a later wave, without charging back an unapproved order.
alter table order_items add column withdrawn boolean not null default false;

-- A manual allocation cannot race an approved refund. Cumulative charge
-- events for this job may arrive before the individual refund's result.
create function protect_active_refund() returns trigger language plpgsql as $$
begin
  if old.status='paid' and new.status='fulfilled' and exists (
    select from order_items where order_id=old.id and withdrawn and refunded_qty<quantity
  ) then raise exception 'Check unavailable varieties in Refunds first'; end if;
  if old.active_refund is not null and new.active_refund is not null then
    if new.refunded_cents is distinct from old.refunded_cents or new.status <> old.status
       or new.allocation_version <> old.allocation_version or not new.refund_review then
      raise exception 'An approved refund is in progress. Check Refunds.';
    end if;
  end if;
  return new;
end;
$$;
create trigger protect_active_refund before update on orders for each row execute function protect_active_refund();

-- The browser never prices refunds. Use the actual purchase snapshots and
-- allocate the original tax and service amounts cumulatively, in cents.
create function preview_unavailable(p_sale uuid, p_plants uuid[])
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  tenant uuid;
  result jsonb;
begin
  select site_id into tenant from sales where id=p_sale and is_site_member(site_id,array['owner','admin']);
  if not found then raise exception 'Sale unavailable'; end if;
  if coalesce(cardinality(p_plants),0)=0 or cardinality(p_plants) <>
    (select count(*) from sale_plants where sale_id=p_sale and id=any(p_plants)) then
    raise exception 'Check selected varieties';
  end if;
  with affected as (
    select i.order_id, sum((i.quantity-i.refunded_qty)*i.unit_price_cents)::integer as plants,
      jsonb_agg(jsonb_build_object('id',i.id,'name',i.plant_name,'qty',i.quantity-i.refunded_qty,
        'price',i.unit_price_cents) order by i.id) as lines
    from order_items i join orders o on o.id=i.order_id
    where i.sale_id=p_sale and i.sale_plant_id=any(p_plants) and i.refunded_qty<i.quantity
      and o.status in ('pending','paid','fulfilled')
    group by i.order_id
  ), priced as (
    select o.*,a.plants,a.lines,
      o.total_cents-o.tax_cents-o.service_cents as subtotal,
      o.refunded_cents-o.refunded_extras_cents+a.plants as removed,
      case when o.active_refund is not null then 'processing'
           when o.refund_review then 'review'
           when o.status='pending' then 'unpaid'
           when o.status='fulfilled' then 'collected'
           when o.payment_method='offline' then 'offline'
           when o.payment_method='stripe' and o.payment_intent is not null then 'stripe'
           else 'manual' end as route
    from affected a join orders o on o.id=a.order_id
  ), amounts as (
    select *, greatest(0,round(tax_cents::numeric*removed/subtotal)
      +round(service_cents::numeric*removed/subtotal)-refunded_extras_cents)::integer as extras
    from priced
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'order_id',id,'buyer',customer_name,'label',pickup_label,'version',allocation_version,
    'lines',lines,'route',route,'prior',refunded_cents,'extras',extras,'amount',plants+extras,
    'full',removed=subtotal) order by customer_name,id),'[]'::jsonb) into result from amounts;
  return result;
end;
$$;
revoke execute on function preview_unavailable(uuid,uuid[]) from public,anon;
grant execute on function preview_unavailable(uuid,uuid[]) to authenticated;

create function approve_unavailable(p_sale uuid, p_plants uuid[], p_review jsonb, p_batch uuid, p_mode text)
returns uuid language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  tenant uuid;
  plan jsonb;
  entry jsonb;
  job refund_jobs;
begin
  select site_id into tenant from sales where id=p_sale and is_site_member(site_id,array['owner','admin']) for update;
  if not found or p_batch is null or p_mode is null or p_mode not in ('live','test','offline') then raise exception 'Sale unavailable'; end if;
  if exists(select 1 from refund_jobs where sale_id=p_sale and batch_id=p_batch and approved_by=auth.uid()) then
    return p_batch;
  end if;
  perform 1 from orders where sale_id=p_sale order by id for update;
  plan := preview_unavailable(p_sale,p_plants);
  if plan is distinct from p_review then raise exception 'Orders changed. Preview again.'; end if;
  for entry in select * from jsonb_array_elements(plan) loop
    if entry->>'route' not in ('stripe','offline') then continue; end if;
    if p_mode='offline' and entry->>'route'='stripe' then raise exception 'Check Stripe settings'; end if;
    insert into refund_jobs(batch_id,site_id,sale_id,order_id,approved_by,mode,lines,amount,extras,prior_cents,state)
    values(p_batch,tenant,p_sale,(entry->>'order_id')::uuid,auth.uid(),case when entry->>'route'='offline' then 'offline' else p_mode end,entry->'lines',
      (entry->>'amount')::integer,(entry->>'extras')::integer,(entry->>'prior')::integer,
      case when entry->>'route'='stripe' then 'approved' else 'offline' end)
    returning * into job;
    update order_items set short_qty=quantity where order_id=job.order_id and sale_plant_id=any(p_plants);
    update orders set refund_review=true, allocation_version=allocation_version+1,
      active_refund=case when job.state='approved' then job.id end where id=job.order_id;
  end loop;
  if job.id is null then raise exception 'No new refunds to approve'; end if;
  update order_items set withdrawn=true where sale_id=p_sale and sale_plant_id=any(p_plants);
  update sale_plants set is_available=false where sale_id=p_sale and id=any(p_plants);
  return p_batch;
end;
$$;
revoke execute on function approve_unavailable(uuid,uuid[],jsonb,uuid,text) from public,anon;
grant execute on function approve_unavailable(uuid,uuid[],jsonb,uuid,text) to authenticated;

-- Called only by the Worker, after checking the Stripe response or signed
-- event. Updating the job, financial record and packing lines is atomic.
create function finish_refund(p_job uuid, p_state text, p_stripe text)
returns refund_jobs language plpgsql security definer set search_path=pg_catalog,public as $$
declare
  j refund_jobs;
  o orders;
begin
  select * into strict j from refund_jobs where id=p_job for update;
  if j.state not in ('approved','pending') then return j; end if;
  if p_state is null or p_state not in ('succeeded','pending','failed','review')
     or (p_state in ('succeeded','pending') and nullif(p_stripe,'') is null)
     or (j.stripe_refund is not null and p_stripe is distinct from j.stripe_refund) then
    raise exception 'Invalid refund result';
  end if;
  select * into strict o from orders where id=j.order_id and active_refund=j.id
    and status='paid' and payment_method='stripe' and refunded_cents=j.prior_cents for update;
  if p_state='succeeded' then
    update order_items i set refunded_qty=quantity
      where i.order_id=o.id and exists(select from jsonb_array_elements(j.lines) l where l->>'id'=i.id::text);
    update orders set active_refund=null, refund_review=false,
      refunded_cents=j.prior_cents+j.amount, refunded_extras_cents=o.refunded_extras_cents+j.extras,
      status=case when j.prior_cents+j.amount=o.total_cents then 'refunded' else 'paid' end
      where id=o.id;
  elsif p_state in ('failed','review') then
    update orders set active_refund=null, refund_review=true,allocation_version=allocation_version+1 where id=o.id;
  end if;
  update refund_jobs set state=p_state,stripe_refund=p_stripe where id=j.id returning * into j;
  return j;
end;
$$;
revoke execute on function finish_refund(uuid,text,text) from public,anon,authenticated;
grant execute on function finish_refund(uuid,text,text) to service_role;

-- A bank can return funds after an apparently successful refund. Keep
-- the original ledger intact and stop packing for manual investigation.
create function flag_returned_refund(p_job uuid,p_stripe text)
returns void language plpgsql security definer set search_path=pg_catalog,public as $$
declare target uuid;
begin
  update refund_jobs set state='review' where id=p_job and stripe_refund=p_stripe and state='succeeded'
    returning order_id into target;
  if found then
    update orders set refund_review=true where id=target and status<>'refunded';
  end if;
end;
$$;
revoke execute on function flag_returned_refund(uuid,text) from public,anon,authenticated;
grant execute on function flag_returned_refund(uuid,text) to service_role;
notify pgrst, 'reload schema';
