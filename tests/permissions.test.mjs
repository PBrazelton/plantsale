import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

const latest = fs.readdirSync('supabase/migrations').sort();
const lockdown = latest.find(f=>f.endsWith('_lock_down_api_grants.sql'));

// Supabase has shipped two sets of defaults: older projects grant everything
// on new public tables and views to the API roles, newer ones grant nothing.
async function database(legacyGrants) {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key,email text);
    create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
    grant usage on schema auth to anon,authenticated,service_role;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
    create table storage.objects(name text,bucket_id text);
    create function storage.foldername(text) returns text[] language sql as 'select null::text[]';`);
  if (legacyGrants) await db.exec(`
    alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
    alter default privileges in schema public grant execute on functions to anon,authenticated,service_role;`);
  for (const f of latest) {
    await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8')
      .split('create extension if not exists pg_cron')[0].replace('create extension if not exists pgcrypto;',''));
  }
  return db;
}

for (const legacy of [true,false]) test(`API roles with ${legacy ? 'legacy' : 'no'} default grants`, async t => {
  const db = await database(legacy);
  t.after(()=>db.close());
  const one = async (sql,args) => (await db.query(sql,args)).rows[0];
  const as = async (role,uid='') => {
    await db.exec('reset role');
    await db.query("select set_config('test.uid',$1,false)",[uid]);
    if (role) await db.exec('set role '+role);
  };
  const denied = sql => assert.rejects(db.exec(sql),/permission denied/,sql);
  const count = async table => (await one(`select count(*)::int n from ${table}`)).n;

  const site = (await one("insert into sites(slug,name,is_published) values('unity-church','Unity',true) returning id")).id;
  const plant = (await one("insert into plants(site_id,common_name) values($1,'Aster') returning id",[site])).id;
  const sale = (await one(`insert into sales(site_id,title,status,order_opens_at,order_closes_at,pickup_at,pickup_location,checkout_mode)
    values($1,'Spring','open',now()-interval '1 day',now()+interval '1 day',now()+interval '3 days','Garden','stripe') returning id`,[site])).id;
  const line = (await one('insert into sale_plants(sale_id,plant_id,site_id,price_cents) values($1,$2,$3,216) returning id',[sale,plant,site])).id;
  const users = {};
  for (const role of ['admin','viewer','stranger']) {
    users[role] = crypto.randomUUID();
    await db.query('insert into auth.users(id) values($1)',[users[role]]);
    if (role !== 'stranger') await db.query('insert into site_members(site_id,user_id,role) values($1,$2,$3)',[site,users[role],role]);
  }

  // The Worker's path: reserve, attach the Stripe session, mark paid.
  await as('service_role');
  const order = await one("select * from reserve_order($1,$2,$3,'hash','stripe','Sarah Miller','s@example.org','555',$4)",
    [site,sale,crypto.randomUUID(),JSON.stringify([{sale_plant_id:line,quantity:3,price_cents:216}])]);
  await one('select id,slug from sites');
  await one('select role from site_members');
  assert.equal((await one("update orders set status='paid',payment_intent='pi_1' where id=$1 returning status",[order.id])).status,'paid');

  const writes = [
    "insert into orders(sale_id,site_id,customer_name,customer_email,total_cents,item_count) select sale_id,site_id,'x','x',1,1 from orders",
    'delete from orders', "update orders set total_cents=1", "update orders set payment_intent='x'",
    'delete from order_items', 'update order_items set quantity=1',
    'delete from orders_masked', "update orders_masked set status='fulfilled'",
    "update site_public set slug='hijacked'", 'delete from site_public',
    "insert into site_public(slug,name) values('fake-site','x')",
  ];

  await as('anon');
  for (const sql of [...writes,'select * from orders','select * from order_items','select * from orders_masked',
    "update orders set status='fulfilled'","update plants set common_name='x'",'delete from sale_plants']) await denied(sql);
  for (const table of ['site_public','plants','sales','sale_plants']) assert.equal(await count(table),1,table);

  await as('authenticated',users.stranger);
  for (const sql of writes) await denied(sql);
  for (const table of ['orders','order_items','orders_masked','site_members']) assert.equal(await count(table),0,table);
  await db.exec("update orders set status='fulfilled'; update plants set common_name='x'");

  await as('authenticated',users.viewer);
  for (const sql of writes) await denied(sql);
  assert.equal(await count('orders'),0);
  assert.equal((await one('select customer_name from orders_masked')).customer_name,'Sarah M.');
  await db.exec("update orders set status='fulfilled'; update plants set common_name='x'");

  await as('authenticated',users.admin);
  for (const sql of writes) await denied(sql);
  const seen = await one('select customer_email,status from orders');
  assert.deepEqual(seen,{customer_email:'s@example.org',status:'paid'});
  assert.equal((await one("update plants set common_name='Blue Aster' where common_name='Aster' returning common_name")).common_name,'Blue Aster');
  assert.equal((await one("update orders set status='fulfilled' returning status")).status,'fulfilled');

  // Views that bypass RLS must never be writable by an API role.
  await as();
  await db.exec(fs.readFileSync('supabase/migrations/'+lockdown,'utf8'));
  const open = (await db.query(`select c.relname,r.rolname from pg_class c, pg_roles r
    where c.relkind='v' and c.relnamespace='public'::regnamespace and r.rolname in ('anon','authenticated')
      and has_table_privilege(r.oid,c.oid,'insert,update,delete')`)).rows;
  assert.deepEqual(open,[]);
});
