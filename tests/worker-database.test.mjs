// Runs the Worker against the real migrations as the service_role that
// PostgREST assigns. No default grants exist here, as on Supabase projects
// created after May 30, 2026, so a missing grant fails like it would hosted.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHmac} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
import worker from '../src/api/index.js';

async function database() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key,email text);
    create function auth.uid() returns uuid language sql as 'select null::uuid';
    grant usage on schema auth to service_role;
    create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint);
    create table storage.objects(name text,bucket_id text);
    create function storage.foldername(text) returns text[] language sql as 'select null::text[]';`);
  for (const f of fs.readdirSync('supabase/migrations').sort()) {
    await db.exec(fs.readFileSync('supabase/migrations/' + f,'utf8')
      .split('create extension if not exists pg_cron')[0].replace('create extension if not exists pgcrypto;',''));
  }
  return db;
}

// The small part of PostgREST that supabase-js uses from the Worker.
async function rest(db, req, url) {
  const name = url.pathname.split('/').pop();
  const params = [];
  const bind = v => '$' + params.push(v !== null && typeof v === 'object' ? JSON.stringify(v) : v);
  let sql;
  if (url.pathname.includes('/rpc/')) {
    const args = Object.entries(await req.json()).map(([k,v]) => k + ' => ' + bind(v));
    sql = `select * from ${name}(${args})`;
  } else {
    const cols = url.searchParams.get('select') ?? '*';
    const where = [...url.searchParams].filter(([k]) => !['select','order','limit'].includes(k)).map(([k,v]) => {
      if (v === 'is.null') return k + ' is null';
      assert.ok(v.startsWith('eq.'), v);
      return k + '::text = ' + bind(v.slice(3));
    }).join(' and ');
    sql = req.method === 'PATCH'
      ? `update ${name} set ${Object.entries(await req.json()).map(([k,v]) => k + '=' + bind(v))} where ${where} returning ${cols}`
      : `select ${cols} from ${name} where ${where}`;
  }
  try {
    const rows = await db.transaction(async tx => {
      await tx.exec('set local role service_role');
      return (await tx.query(sql,params)).rows;
    });
    const single = url.pathname.includes('/rpc/') || req.headers.get('accept')?.includes('pgrst.object');
    if (single && rows.length !== 1) return Response.json({code:'PGRST116',message:'Not one row',details:rows.length + ' rows'},{status:406});
    return Response.json(single ? rows[0] : rows);
  } catch (e) {
    return Response.json({code:e.code,message:e.message},{status:e.code === '42501' ? 403 : 400});
  }
}

test('checkout, payment and replay against the real schema without default grants', async t => {
  const db = await database();
  t.after(() => db.close());
  const one = async (sql,p) => (await db.query(sql,p)).rows[0];
  const site = (await one("insert into sites(name,slug,is_published) values('Unity','unity-church',true) returning id")).id;
  const plant = (await one("insert into plants(site_id,common_name) values($1,'Anise Hyssop') returning id",[site])).id;
  const sale = (await one(`insert into sales(site_id,title,status,checkout_mode,regular_min,regular_pack,tax_percent,service_percent,
    order_opens_at,order_closes_at,pickup_estimate,pickup_location)
    values($1,'Spring','open','stripe',3,9,9.025,5,now()-interval '1 day',now()+interval '1 day','June 2027','Garden') returning id`,[site])).id;
  const line = (await one('insert into sale_plants(sale_id,site_id,plant_id,price_cents) values($1,$2,$3,216) returning id',[sale,site,plant])).id;

  const origin = 'https://sale.example.org';
  const env = {SUPABASE_URL:'https://db.example.org',SUPABASE_SERVICE_ROLE_KEY:'mock',
    SALE_ACCOUNTS:JSON.stringify({[site]:{origin,key:'sk_test_fake',webhook:'whsec_test'}})};
  let sessions = 0, amount;
  t.mock.method(globalThis,'fetch',async (input,init) => {
    const req = new Request(input,init);
    const url = new URL(req.url);
    if (url.hostname === 'db.example.org') return rest(db,req,url);
    assert.equal(url.href,'https://api.stripe.com/v1/checkout/sessions');
    sessions++;
    amount = Number(new URLSearchParams(await req.text()).get('line_items[0][price_data][unit_amount]'));
    return Response.json({id:'cs_test_1',url:'https://checkout.stripe.com/mock'});
  });
  const post = (path,body,headers) => worker.fetch(new Request(origin + path,{method:'POST',body,headers}),env);
  const cart = {key:crypto.randomUUID(),site_id:site,sale_id:sale,method:'stripe',customer_name:'Buyer',
    customer_email:'buyer@example.org',expected_total:738,items:[{sale_plant_id:line,quantity:3,price_cents:216}]};

  const low = await post('/api/create-checkout',JSON.stringify({...cart,key:crypto.randomUUID(),items:[{...cart.items[0],quantity:2}]}));
  assert.equal(low.status,409);
  assert.match((await low.json()).error,/minimum 3/);
  const cheap = await post('/api/create-checkout',JSON.stringify({...cart,key:crypto.randomUUID(),items:[{...cart.items[0],price_cents:1}]}));
  assert.match((await cheap.json()).error,/Price changed/);
  assert.equal(sessions,0);

  const res = await post('/api/create-checkout',JSON.stringify(cart));
  const placed = await res.json();
  assert.equal(res.status,200,JSON.stringify(placed));
  assert.equal(placed.url,'https://checkout.stripe.com/mock');
  assert.equal(amount,738); // 648 + 58 tax + 32 service, rounded per charge
  const order = () => one('select * from orders where id=$1',[placed.order_id]);
  assert.deepEqual([(await order()).status,(await order()).stripe_session],['pending','cs_test_1']);

  // A double tap or retry reuses the order rather than making a second one.
  assert.equal((await (await post('/api/create-checkout',JSON.stringify(cart))).json()).order_id,placed.order_id);
  assert.equal((await one('select count(*)::int n from orders')).n,1);

  const event = (over = {}) => JSON.stringify({type:'checkout.session.completed',livemode:false,data:{object:{id:'cs_test_1',
    payment_status:'paid',payment_intent:'pi_1',currency:'usd',amount_total:738,metadata:{site,order:placed.order_id},...over}}});
  const notify = (body,secret = 'whsec_test') => {
    const ts = Math.floor(Date.now() / 1000);
    return post('/api/stripe-webhook?site_id=' + site,body,
      {'stripe-signature':`t=${ts},v1=${createHmac('sha256',secret).update(ts + '.' + body).digest('hex')}`});
  };
  assert.equal((await notify(event(),'wrong')).status,400);
  assert.equal((await notify(event({amount_total:1}))).status,409);
  assert.equal((await order()).status,'pending');
  for (let i = 0; i < 2; i++) assert.equal((await notify(event())).status,200);
  assert.deepEqual([(await order()).status,(await order()).payment_intent],['paid','pi_1']);
  const status = await post('/api/order-status',JSON.stringify({order_id:placed.order_id,site_id:site,key:cart.key}));
  assert.equal((await status.json()).status,'paid');
});
