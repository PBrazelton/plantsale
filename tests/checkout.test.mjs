import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {changeQuantity,canOrder,withSaleMinimums,belowMinimum,minimumReason} from '../src/lib/cart.js';
import {aggregateGrower,growerCsv,pasteText,groupPickup} from '../src/lib/exports.js';
import {sessionForm,verifyStripe,stripeChange} from '../src/api/payments.js';
import worker,{validCart} from '../src/api/index.js';

const regular = {name:'Anise Hyssop',common_name:'Anise Hyssop',sale_plant_id:'reg',price:2.16,minimum:3};
const jumbo = {...regular, sale_plant_id:'jum',price:7.35,minimum:1,is_jumbo:true};
test('independent sizes, single additions, drawer removal and minimums',()=>{
  let cart = changeQuantity({},regular,1);
  cart = changeQuantity(cart,jumbo,1);
  assert.equal(cart.reg.quantity,3);
  assert.equal(cart.jum.commonName,'Anise Hyssop JUMBO');
  assert.equal(Math.round((cart.reg.quantity*cart.reg.price + cart.jum.price)*100),1383);
  cart = changeQuantity(cart,cart.reg,1);
  assert.equal(cart.reg.quantity,4);
  cart = changeQuantity(cart,cart.jum,-1);
  assert.deepEqual(Object.keys(cart),['reg']);
  assert.equal(changeQuantity({}, {...regular, minimum:1},1).reg.quantity,1);
});
test('saved carts follow the current sale minimum without changing quantities',()=>{
  const sale={regular_min:3,jumbo_min:1,regular_pack:9,jumbo_pack:4};
  const line=(salePlantId,quantity,commonName,rest)=>({salePlantId,name:commonName,commonName,price:2,quantity,minimum:1,...rest});
  const saved={
    a:line('a',2,'Aster'), b:line('b',1,'Aster JUMBO'), c:line('c',3,'Lupine',{is_jumbo:false}),
    d:line('d',1,'Lupine',{is_jumbo:true}),
  };
  const cart=withSaleMinimums(saved,sale);
  assert.deepEqual(Object.values(cart).map(i=>[i.quantity,i.minimum]),[[2,3],[1,1],[3,3],[1,1]]);
  assert.deepEqual(belowMinimum(Object.values(cart)).map(i=>i.salePlantId),['a']);
  assert.equal(changeQuantity(cart,cart.a,1).a.quantity,3);
  assert.equal(changeQuantity(cart,cart.a,-2).a,undefined);
  assert.deepEqual(belowMinimum(Object.values(withSaleMinimums(cart,{...sale,regular_min:1}))),[]);
  assert.match(minimumReason(sale),/9 regular or 4 jumbo/);
  assert.equal(minimumReason({regular_min:1,jumbo_min:1,regular_pack:9,jumbo_pack:4}),null);
  assert.equal(minimumReason({regular_min:3,jumbo_min:1,regular_pack:1,jumbo_pack:1}),null);
});
test('round once per variety, leave pickup exact and exclude unpaid/cancelled/refunded',()=>{
  const order = (status,n,price)=>({status,order_items:[
    {plant_name:'Aster',quantity:n,unit_price_cents:price,pack_size:9},
    {plant_name:'Aster JUMBO',quantity:1,unit_price_cents:735,pack_size:4},
  ]});
  const orders=['paid','fulfilled','pending','refunded','cancelled'].map((s,i)=>order(s,3+i,215+i));
  const g=aggregateGrower(orders);
  assert.deepEqual([g.totalQty,g.totalBuy,g.totalExtra],[9,13,4]);
  assert.equal(pasteText(g),'9 Aster\n4 Aster JUMBO');
  assert.match(growerCsv(g),/Aster,7,9,9,2,\$15.09/);
  assert.equal(groupPickup(orders)[0].items[0].quantity,3);
  assert.equal(aggregateGrower([order('paid',18,216)]).lines[0].extra,0);
  assert.equal(aggregateGrower([order('paid',19,216)]).lines[0].buy,27);
});
const order={id:crypto.randomUUID(),site_id:crypto.randomUUID(),stripe_session:'cs_mock',payment_method:'stripe',
  status:'pending',customer_email:'buyer@example.org',item_count:4,total_cents:1383};
const cart={key:crypto.randomUUID(),site_id:order.site_id,sale_id:crypto.randomUUID(),method:'stripe',
  customer_name:'Buyer',customer_email:order.customer_email,items:[{sale_plant_id:crypto.randomUUID(),quantity:3,price_cents:216}]};
const session={id:order.stripe_session,payment_status:'paid',payment_intent:'pi_1',currency:'usd',amount_total:1383,
  metadata:{site:order.site_id,order:order.id}};
test('sale window, malformed cart, server-only merchant settings',async()=>{
  const sale={status:'open',checkout_mode:'both',order_opens_at:'2026-01-01',order_closes_at:'2026-02-01'};
  assert.ok(canOrder(sale,{checkout_enabled:true},Date.parse('2026-01-02')));
  assert.ok(!canOrder(sale,{checkout_enabled:true},Date.parse('2026-02-01')));
  assert.ok(validCart(cart));
  assert.ok(!validCart({...cart,items:[...cart.items,null]}));
  assert.ok(!validCart({...cart,items:[...cart.items,...cart.items]}));
  const res=await worker.fetch(new Request('https://example.org/api/create-checkout',{method:'POST',body:JSON.stringify(cart)}),
    {SUPABASE_URL:'https://example.org',SUPABASE_SERVICE_ROLE_KEY:'mock',SALE_ACCOUNTS:JSON.stringify({[cart.site_id]:{key:'sk_live_fake',origin:'https://example.org',webhook:'fake'}})});
  assert.equal(res.status,503);
});
test('signed webhook, tolerance and tampering',async()=>{
  const h='t=1000,v1='+createHmac('sha256','secret').update('1000.{}').digest('hex');
  assert.ok(await verifyStripe('{}',h,'secret',1000000));
  assert.ok(!await verifyStripe('{ }',h,'secret',1000000));
  assert.ok(!await verifyStripe('{}',h,'secret',1301000));
});
test('amount, tenant, duplicate, expiry, full and partial refunds',()=>{
  const form=sessionForm(order,{origin:'https://example.org'},'unity-church');
  assert.equal(form.get('line_items[0][price_data][unit_amount]'),'1383');
  const completed='checkout.session.completed';
  const paid={...order,...stripeChange(completed,session,order)};
  assert.equal(paid.status,'paid');
  assert.equal(stripeChange(completed,session,paid),null);
  for(const patch of [{currency:'cad'},{id:'cs_other'},{amount_total:1},{metadata:{}},{payment_status:'unpaid'}])
    assert.equal(stripeChange(completed,{...session,...patch},order),null);
  assert.equal(stripeChange('checkout.session.expired',session,order).status,'cancelled');
  const refund={currency:'usd',payment_intent:'pi_1',amount:1383,amount_refunded:1383};
  assert.equal(stripeChange('charge.refunded',refund,paid).status,'refunded');
  assert.ok(stripeChange('charge.refunded',{...refund,amount_refunded:50},paid).refund_review);
});

test('Worker through Stripe session, verified webhook, retry after email failure and replay', async t=>{
  const config={origin:'https://sale.example.org',key:'sk_test_fake',webhook:'whsec_test',from:'sale@example.org'};
  const env={SUPABASE_URL:'https://db.example.org',SUPABASE_SERVICE_ROLE_KEY:'mock',SALE_ACCOUNTS:JSON.stringify({[order.site_id]:config}),RESEND_API_KEY:'fake'};
  const record={...order,sale_id:cart.sale_id,stripe_session:null};
  let emails=0;
  const calls=[];
  t.mock.method(globalThis,'fetch',async (input,init)=>{
    const req=new Request(input,init);
    const url=new URL(req.url);
    calls.push(url.pathname);
    if(url.hostname==='api.stripe.com'){
      assert.equal(req.headers.get('idempotency-key'),record.id);
      return Response.json({url:'https://checkout.stripe.com/mock',id:session.id});
    }
    if(url.hostname==='api.resend.com'){
      emails++;
      assert.equal(req.headers.get('idempotency-key'),'order/'+order.id);
      assert.match((await req.json()).text,/Paid\n3 × Anise/);
      return Response.json({}, {status:emails===1 ? 503 : 200});
    }
    if(url.hostname!=='db.example.org') throw Error('Unexpected endpoint');
    switch(url.pathname){
      case '/rest/v1/sites': return Response.json({slug:'unity-church',id:record.site_id});
      case '/rest/v1/rpc/reserve_order': return Response.json(record);
      case '/rest/v1/sales': return Response.json({title:'Spring',pickup_at:'2027-06-20T15:00:00Z',pickup_location:'Garden'});
      case '/rest/v1/order_items': return Response.json([{quantity:3,plant_name:'Anise Hyssop',unit_price_cents:216}]);
      case '/rest/v1/orders':
        if(req.method==='PATCH') Object.assign(record,await req.json());
        return Response.json(record);
      default: throw Error(url.pathname);
    }
  });
  const checkout=await worker.fetch(new Request(config.origin+'/api/create-checkout',{method:'POST',body:JSON.stringify(cart)}),env);
  assert.equal(checkout.status,200,calls.join(','));
  assert.equal(record.stripe_session,session.id);
  assert.equal(record.status,'pending');
  const body=JSON.stringify({type:'checkout.session.completed',livemode:false,data:{object:session}});
  const ts=Math.floor(Date.now()/1000);
  const sig='t='+ts+',v1='+createHmac('sha256',config.webhook).update(ts+'.'+body).digest('hex');
  const notify=(signature=sig)=>worker.fetch(new Request(config.origin+'/api/stripe-webhook?site_id='+order.site_id,
    {method:'POST',body,headers:{'stripe-signature':signature}}),env);
  assert.equal((await notify('bad')).status,400);
  assert.equal((await notify()).status,503);
  assert.equal(record.status,'paid');
  assert.equal(record.email_error,true);
  assert.equal((await notify()).status,200);
  assert.ok(record.email_sent_at);
  assert.equal((await notify()).status,200);
  assert.equal(emails,2);
});

import {groupSizes} from '../src/lib/cart.js';
import {saleTotal,pickupText} from '../src/lib/sale.js';

test('paired sizes retain both line IDs, unambiguous removal and price totals',()=>{
  const plants=[jumbo,regular].map(x=>({...x,botanical_name:'Agastache foeniculum'}));
  assert.deepEqual(groupSizes(plants)[0].map(x=>x.sale_plant_id),['reg','jum']);
  assert.equal(groupSizes([regular,jumbo]).length,2);
  assert.equal(groupSizes([...plants,plants[0]]).length,3);
  const c=changeQuantity({},regular,3);
  assert.equal(changeQuantity(c,regular,-1).reg.quantity,3);
  assert.deepEqual(changeQuantity(c,regular,-3),{});
  assert.deepEqual(saleTotal(1383,{tax_percent:9.025,service_percent:5}),
    {subtotal:1383,tax:125,service:69,total:1577});
  assert.equal(saleTotal(1383,{}).total,1383);
  assert.ok(!validCart({...cart,pickup_label:'a'.repeat(81)}));
  assert.ok(!validCart({...cart,expected_total:1.1}));
});

test('tentative pickup and confirmed window in sale time',()=>{
  const sale={pickup_location:'Garden',pickup_estimate:'June 2027',sale_timezone:'America/Chicago'};
  assert.match(pickupText(sale),/Pickup expected in June 2027 at Garden/);
  const text=pickupText({...sale,pickup_at:'2027-06-16T17:00:00Z',pickup_end_at:'2027-06-17T01:00:00Z'});
  assert.match(text,/12:00 PM.*8:00 PM/);
  assert.doesNotMatch(text,/Tentative/);
});

test('multiple bags stay separate, refunds reduce grower counts and remain on slips',()=>{
  const item={plant_name:'Wild Lupine',quantity:6,short_qty:2,refunded_qty:2,pack_size:9,unit_price_cents:216};
  const one={customer_name:'Sam',pickup_label:'Home',status:'paid',order_items:[item]};
  const two={...one,pickup_label:'Garden',order_items:[{...item,short_qty:0,refunded_qty:0,quantity:5}]};
  const bags=groupPickup([one,two]);
  assert.deepEqual(bags.map(b=>[b.pickup_label,b.items[0].pack_qty]),[['Home',4],['Garden',5]]);
  assert.equal(bags[0].items[0].refunded_qty,2);
  assert.equal(aggregateGrower([one,two]).totalBuy,9);
  assert.equal(aggregateGrower([one,two]).totalCents,1944);
  const record={...order,status:'paid',payment_intent:'pi_1',refunded_cents:432};
  const charge={currency:'usd',payment_intent:'pi_1',amount:1383,amount_refunded:432};
  for(const cents of [0,216,432,1500]) assert.equal(stripeChange('charge.refunded',{...charge,amount_refunded:cents},record),null);
  assert.equal(stripeChange('charge.refunded',{...charge,amount_refunded:648},record).refunded_cents,648);
});
