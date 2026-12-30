-- Supabase no longer grants service_role access to public tables by default
-- (new projects since May 30, 2026, new tables everywhere since October 30, 2026).
-- https://supabase.com/changelog/45329
-- Grant only what the Worker reads and writes. Orders are still created
-- through reserve_order alone, so no insert or delete is granted.
grant usage on schema public to service_role;
grant select on sites, sales, orders, order_items, site_members to service_role;
grant update on orders to service_role;
notify pgrst, 'reload schema';
