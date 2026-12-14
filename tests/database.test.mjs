import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
export const db = new PGlite()
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create table auth.users(id uuid primary key,email text);
create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create schema storage; create table storage.buckets(id text primary key,name text, public boolean,file_size_limit bigint);
create table storage.objects(name text,bucket_id text);
create function storage.foldername(text) returns text[] language sql as 'select null::text[]';`)
for(const f of fs.readdirSync('supabase/migrations').sort()){
 let sql=fs.readFileSync('supabase/migrations/'+f,'utf8').split('create extension if not exists pg_cron')[0].replace('create extension if not exists pgcrypto;','')
 try{await db.exec(sql)}catch(e){console.log(f,e.message,sql.slice(e.position-90,e.position+50));process.exit(1)}
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {buildDraft} from '../scripts/unity-draft.mjs';
test('draft, pack snapshots, stock, retry, price and site isolation', async t=>{
  t.after(()=>db.close());
  async function insert(table,values){
    const params=Object.values(values).map((_,i)=>'$'+(i+1)).join(',');
    return (await db.query('insert into '+table+' ('+Object.keys(values).join(',')+') values ('+params+') returning id',Object.values(values))).rows[0].id;
  }
  const site_id=await insert('sites',{name:'Unity',slug:'unity-church',is_published:true});
  const other=await insert('sites',{name:'Other',slug:'other',is_published:true});
  for (const is_jumbo of [true,false]) await insert('plants',{site_id,common_name:'Anise Hyssop',botanical_name:'Agastache foeniculum',is_jumbo});
  await db.exec(buildDraft());
  const [sale]=(await db.query('select * from sales')).rows;
  assert.equal(sale.status,'draft');
  assert.equal(sale.checkout_mode,'stripe');
  const [reg,jumbo]=(await db.query('select * from sale_plants order by price_cents')).rows;
  assert.equal(reg.price_cents,216);
  assert.equal(jumbo.price_cents,735);
  await db.exec("update sales set status='open',order_opens_at=now()-interval '1 hour',order_closes_at=now()+interval '1 day',pickup_at=now()+interval '3 days',pickup_location='Garden'; update sale_plants set stock_limit=5");
  const a={sale_plant_id:reg.id,quantity:3,price_cents:216};
  const b={sale_plant_id:jumbo.id,quantity:1,price_cents:735};
  const reserve=(items,key=crypto.randomUUID(),tenant=site_id,hash='test')=>db.query(
    "select * from reserve_order($1,$2,$3,$4,'offline','Tester','test@example.org',null,$5)",[tenant,sale.id,key,hash,JSON.stringify(items)]);
  await assert.rejects(reserve([a]),/unavailable/);
  await db.exec("update sales set checkout_mode='both'");
  await assert.rejects(reserve([a],crypto.randomUUID(),other));
  await assert.rejects(reserve([{...a,quantity:2}]),/minimum/);
  await assert.rejects(reserve([{...a,price_cents:50}]),/Price changed/);
  await assert.rejects(reserve([a,a]),/duplicate/);
  const id=crypto.randomUUID();
  const order=(await reserve([a,b],id)).rows[0];
  assert.equal(order.total_cents,1383);
  assert.equal((await reserve([a,b],id)).rows[0].id,order.id);
  await assert.rejects(reserve([a],id,site_id,'different'),/new checkout/);
  await assert.rejects(reserve([a]),/stock/);
  assert.deepEqual((await db.query('select pack_size from order_items order by unit_price_cents')).rows.map(r=>r.pack_size),[9,4]);
  await assert.rejects(db.exec('update sales set regular_pack=18'),/locked/);
  await db.exec("update orders set status='cancelled'");
  await reserve([{...a,quantity:4}]);
  await db.exec("update sales set status='closed'");
  await assert.rejects(reserve([b]),/not open/);
  await db.exec("update sites set slug='original' where slug='unity-church'");
  const empty = await insert('sites',{name:'Staging',slug:'unity-church'});
  await db.exec(buildDraft(true));
  assert.equal((await db.query('select count(*)::int n from sale_plants where site_id=$1',[empty])).rows[0].n,201);
  const summary=await db.query(`select count(*)::int as plants,
    count(*) filter(where p.is_active)::int as active,
    count(*) filter(where i.license='CC0')::int as photos,
    count(distinct i.public_url)::int as unique_photos
    from plants p left join plant_images i on p.id=i.plant_id and p.site_id=i.site_id and i.is_primary
    where p.site_id=$1`,[empty]);
  assert.deepEqual(summary.rows[0],{plants:233,active:201,photos:56,unique_photos:47});
  const variants=await db.query(`select p.is_jumbo,sp.price_cents from plants p
    join sale_plants sp on sp.plant_id=p.id where p.site_id=$1 and p.botanical_name='Monarda bradburiana'
    order by p.is_jumbo`,[empty]);
  assert.deepEqual(variants.rows,[{is_jumbo:false,price_cents:216},{is_jumbo:true,price_cents:735}]);
  assert.equal((await db.query('select count(*)::int n from plant_images where site_id=$1',[other])).rows[0].n,0);
  // Simulate the role and user ID PostgREST assigns to volunteer sessions.
  const uid=crypto.randomUUID();
  await db.query('insert into auth.users(id) values($1)',[uid]);
  await insert('site_members',{site_id,user_id:uid,role:'admin'});
  await db.query("select set_config('test.uid',$1,false)",[uid]);
  await db.exec('set role authenticated');
  await assert.rejects(db.exec("update orders set status='fulfilled' where status='pending'"),/reconciled/);
  assert.equal((await db.query("update orders set status='paid' where status='pending' returning id")).rows.length,1);
  await db.exec("update orders set status='fulfilled' where status='paid'");
  await assert.rejects(db.exec("update orders set total_cents=1"),/permission denied/);
  assert.equal((await db.query("select * from sales where status='draft'")).rows.length,0);
  await db.exec("reset role; update site_members set role='viewer'; set role authenticated");
  assert.equal((await db.query("select * from orders")).rows.length,0);
  const masked=(await db.query("select * from orders_masked")).rows;
  assert.equal(masked.length,2);
  assert.ok(!('customer_email' in masked[0]));
  await db.exec('reset role; set role anon');
  await assert.rejects(reserve([a]),/permission denied/);
  await db.exec('reset role');
  // A separate sale tests changed totals, card reconciliation and volunteer isolation.
  const target=(await db.query('select * from sales where site_id=$1',[empty])).rows[0];
  assert.equal(target.pickup_estimate,'June 2027');
  await db.query("select set_config('test.uid','',false)");
  await db.query("update sites set contact_email='test@example.org',terms_accepted_at=now(),is_published=true where id=$1",[empty]);
  await db.query("select set_config('test.uid',$1,false)",[uid]);
  await db.query(`update sales set status='open', checkout_mode='stripe',tax_percent=9.025, service_percent=5,
    order_opens_at=now()-interval '1 day',order_closes_at=now()+interval '1 day' where id=$1`,[target.id]);
  await assert.rejects(db.query("update sales set pickup_estimate='' where id=$1",[target.id]),/schedule/);
  const lines=(await db.query(`select sp.id sale_plant_id,price_cents,3 as quantity from sale_plants sp
    where sale_id=$1 and price_cents=216 limit 2`,[target.id])).rows;
  const key=crypto.randomUUID();
  const card=total=>db.query(`select * from reserve_order($1,$2,$3,'hash','stripe','Tester','test@example.org',null,$4,'Garden',$5)`,
    [empty,target.id,key,JSON.stringify(lines),total]);
  await assert.rejects(card(1296),/total changed/);
  const buyer=(await card(1478)).rows[0];
  assert.deepEqual([buyer.pickup_label,buyer.tax_cents,buyer.service_cents,buyer.total_cents],['Garden',117,65,1478]);
  assert.equal((await card(1478)).rows[0].total_cents,1478);
  await db.query("update orders set status='paid' where id=$1",[buyer.id]);
  const [x,y]=(await db.query('select id from order_items where order_id=$1',[buyer.id])).rows;
  const adjust=(version,n,confirm=false,extra=0)=>db.query('select record_shortages($1,$2,$3,$4,$5)',
    [buyer.id,version,JSON.stringify({[x.id]:n,[y.id]:0}),confirm,extra]);
  const readOrder=async()=> (await db.query('select * from orders where id=$1',[buyer.id])).rows[0];
  await db.exec('set role authenticated');
  await assert.rejects(adjust(0,1),/unavailable/);
  await db.exec('reset role');
  await insert('site_members',{user_id:uid,site_id:empty,role:'admin'});
  await db.exec('set role authenticated');
  await assert.rejects(adjust(0,4),/quantities/);
  await adjust(0,1);
  assert.equal((await readOrder()).refund_review,true);
  await assert.rejects(adjust(0,2),/changed/);
  await assert.rejects(adjust(1,1,true),/cumulative/);
  await assert.rejects(db.query("update orders set status='fulfilled' where id=$1",[buyer.id]),/shortages/);
  await adjust(1,0);
  assert.equal((await readOrder()).refund_review,false);
  await db.exec('reset role');
  await db.query("update orders set refunded_cents=216,refund_review=true where id=$1",[buyer.id]);
  await db.exec('set role authenticated');
  await adjust(3,1,true);
  assert.equal((await readOrder()).refund_review,false);
  await assert.rejects(adjust(4,0),/quantities/);
  await db.exec('reset role');
  await db.query("update orders set refunded_cents=452,refund_review=true where id=$1",[buyer.id]);
  await db.exec('set role authenticated');
  await adjust(5,2,true,20);
  assert.equal((await readOrder()).refunded_cents,452);
  const packed=(await db.query('select quantity,short_qty,refunded_qty from order_items where id=$1',[x.id])).rows[0];
  assert.deepEqual(packed,{quantity:3,short_qty:2,refunded_qty:2});
  await assert.rejects(db.exec('update order_items set short_qty=0'),/permission denied/);
  await db.exec('reset role');
  await db.query("update site_members set role='viewer' where site_id=$1",[empty]);
  await db.exec('set role authenticated');
  await assert.rejects(adjust(6,2,true,20),/unavailable/);
  // Batch preview is site-scoped, tied to exact sizes and purchased prices.
  const ids=lines.map(l=>l.sale_plant_id);
  const preview=async plants=>(await db.query('select preview_unavailable($1,$2) as plan',[target.id,plants])).rows[0].plan;
  const approve=async (plants,plan,batch=crypto.randomUUID())=>(await db.query(
    "select approve_unavailable($1,$2,$3,$4,'test') as id",[target.id,plants,JSON.stringify(plan),batch])).rows[0].id;
  const finish=async (job,state,ref)=>(await db.query('select * from finish_refund($1,$2,$3)',[job,state,ref])).rows[0];
  await assert.rejects(preview(ids),/unavailable/);
  await db.exec('reset role');
  await db.query("update site_members set role='admin' where site_id=$1",[empty]);
  await db.query("update orders set payment_intent='pi_batch' where id=$1",[buyer.id]);
  // Add a new order for both varieties plus offline and unpaid orders.
  await db.query("update sales set checkout_mode='both' where id=$1",[target.id]);
  async function purchase(method,status,pi) {
    const row=(await db.query("select * from reserve_order($1,$2,$3,'more',$4,'Sam','buyer@example.org',null,$5,'School',1478)",
      [empty,target.id,crypto.randomUUID(),method,JSON.stringify(lines)])).rows[0];
    await db.query('update orders set status=$1,payment_intent=$2 where id=$3',[status,pi,row.id]);
    return row.id;
  }
  const second=await purchase('stripe','paid','pi_second');
  await purchase('offline','paid',null);
  const late=await purchase('offline','pending',null);
  await db.exec('set role authenticated');
  await assert.rejects(preview([reg.id]),/Check selected/);
  const plan=await preview([ids[0]]);
  assert.equal(plan.filter(p=>p.route==='stripe').length,2);
  assert.ok(plan.some(p=>p.route==='offline'));
  assert.ok(plan.some(p=>p.route==='unpaid'));
  assert.equal(plan.find(p=>p.order_id===second).amount,740); // 648 + 59 + 33
  const tampered=structuredClone(plan);
  tampered[0].amount=9999;
  await assert.rejects(approve([ids[0]],tampered),/changed/);
  const batch=await approve([ids[0]],plan);
  assert.equal(await approve([ids[0]],plan,batch),batch);
  await assert.rejects(approve([ids[0]],plan),/changed/);
  const jobs=(await db.query('select * from refund_jobs where batch_id=$1',[batch])).rows;
  assert.equal(jobs.length,3);
  assert.equal(jobs.filter(j=>j.state==='offline').length,1);
  assert.equal((await db.query('select is_available from sale_plants where id=$1',[ids[0]])).rows[0].is_available,false);
  const j=jobs.find(r=>r.order_id===second);
  await assert.rejects(finish(j.id,'succeeded','re_bad'),/permission denied/);
  await assert.rejects(db.exec("update refund_jobs set state='succeeded'"),/permission denied/);
  await assert.rejects(adjust(7,2),/progress/);
  await db.exec('reset role; set role service_role');
  await finish(j.id,'pending','re_first');
  await assert.rejects(finish(j.id,'succeeded','re_different'),/Invalid refund/);
  await finish(j.id,'succeeded','re_first');
  await finish(j.id,'succeeded','re_first');
  await finish(jobs.find(r=>r.order_id===buyer.id).id,'failed','re_failed');
  await db.exec('reset role; set role authenticated');
  assert.equal((await readOrder()).refund_review,true);
  const firstPaid=(await db.query('select * from orders where id=$1',[second])).rows[0];
  assert.equal(firstPaid.refunded_cents,740);
  assert.equal(firstPaid.refund_review,false);
  const wave=await preview(ids);
  const next=wave.find(r=>r.order_id===second);
  assert.equal(next.amount,738);
  assert.equal(next.full,true);
  assert.equal(next.lines.length,1);
  assert.equal(wave.find(r=>r.order_id===buyer.id).route,'review');
  const batch2=await approve(ids,wave);
  const j2=(await db.query('select id from refund_jobs where batch_id=$1',[batch2])).rows[0];
  await db.exec('reset role; set role service_role');
  await finish(j2.id,'succeeded','re_second');
  await db.exec('reset role; set role authenticated');
  assert.equal((await db.query('select status from orders where id=$1',[second])).rows[0].status,'refunded');
  assert.ok(!(await preview(ids)).some(p=>p.order_id===second));
  await db.query("update orders set status='paid' where id=$1",[late]);
  await assert.rejects(db.query("update orders set status='fulfilled' where id=$1",[late]),/unavailable varieties/);
  assert.equal((await preview(ids)).find(p=>p.order_id===late).route,'offline');
  await db.exec('reset role; set role anon');
  await assert.rejects(preview(ids),/permission denied/);
});
