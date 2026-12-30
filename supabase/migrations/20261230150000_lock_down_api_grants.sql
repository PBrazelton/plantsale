-- Table and view privileges for the Data API. Safe to rerun.
--
-- Supabase projects have granted ALL on new public tables AND views to
-- anon/authenticated by default. RLS covers the tables, but site_public and
-- orders_masked run with their owner's rights and are simple enough for
-- Postgres to accept writes through them, which skips RLS. That let a
-- visitor rename a published site and a viewer delete orders.

-- The views are read-only lenses.
revoke all on site_public, orders_masked from public, anon, authenticated;
grant select on site_public to anon, authenticated;
grant select on orders_masked to authenticated;

-- Visitors never write through the API and never touch orders.
revoke insert, update, delete, truncate on all tables in schema public from anon;
revoke all on orders, order_items from anon;

-- Only the Worker creates orders. Staff keep the column-level UPDATE
-- (status, customer_notes) granted in 20261214000000.
revoke insert, delete, truncate on orders from authenticated;
revoke insert, update, delete, truncate on order_items from authenticated;

-- Newer Supabase projects grant nothing by default, not even to the service
-- role. These repeat 20261230000000_worker_grants.sql (pull request 4) so
-- either migration can land first. Orders still start only in reserve_order.
grant select on sites, sales, orders, order_items, site_members to service_role;
grant update on orders to service_role;

notify pgrst, 'reload schema';
