import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker from '../src/api/index.js';
import { findOrIssue, refundMode } from '../src/api/refunds.js';

const config={key:'sk_test_fake',webhook:'whsec_fake',from:'Test <plants@example.org>'};
const site=crypto.randomUUID(), sale=crypto.randomUUID(), id=crypto.randomUUID();
const job={id,site_id:site,sale_id:sale,state:'approved',mode:'test',order_id:crypto.randomUUID(),amount:648,
  prior_cents:0,extras:0,lines:[{name:'Wild Lupine',price:216,qty:3}]};
const order={id:job.order_id,site_id:site,sale_id:sale,payment_intent:'pi_sandbox',payment_method:'stripe',status:'paid',
  total_cents:1300,refunded_cents:0,active_refund:id,customer_email:'tester@example.org'};
const metadata={order:order.id,site,job:id};
const refund={id:'re_test',amount:648,currency:'usd',status:'succeeded',metadata,livemode:false,payment_intent:order.payment_intent};
const payment={id:order.payment_intent,status:'succeeded',amount_received:1300,currency:'usd',metadata,livemode:false,latest_charge:{amount_refunded:0}};
const env={SUPABASE_URL:'https://db.example.org',SUPABASE_SERVICE_ROLE_KEY:'mock',SALE_ACCOUNTS:JSON.stringify({[site]:config}),RESEND_API_KEY:'mock'};
const req=(token='mock',extra={})=>new Request('https://worker.example.org/api/refund-job',{
  method:'POST',headers:token?{Authorization:'Bearer '+token}:{},
  body:JSON.stringify({site_id:site,sale_id:sale,job_id:id,mode:'test',...extra}),
});
test('live refunds require both flags, and refund requests require a current site admin',async t=>{
  const live={...config,key:'sk_live_example'};
  assert.equal(refundMode(live,{ALLOW_LIVE:'true'}),null);
  assert.equal(refundMode(live,{ALLOW_LIVE_REFUNDS:'true'}),null);
  assert.equal(refundMode(live,{ALLOW_LIVE:'true',ALLOW_LIVE_REFUNDS:'true'}),'live');
  assert.equal((await worker.fetch(req(null),env)).status,401);
  t.mock.method(globalThis,'fetch',async input=>{
    const url=new URL(input.url||input);
    assert.equal(url.hostname,'db.example.org');
    if (url.pathname==='/auth/v1/user') return Response.json({id:crypto.randomUUID()});
    assert.equal(url.pathname,'/rest/v1/site_members');
    assert.equal(url.searchParams.get('site_id'),'eq.'+site);
    return Response.json([{role:'viewer'}]);
  });
  assert.equal((await worker.fetch(req(),env)).status,403);
});

test('ambiguous Stripe response, retry and email failure never reissue a refund',async t=>{
  let record={...job}, issues=0, emails=0, settled=0;
  const mock=t.mock.method(globalThis,'fetch',async(input,init)=>{
    const request=new Request(input,init);
    const url=new URL(request.url);
    if(url.hostname==='api.resend.com'){
      emails++;
      assert.equal(request.headers.get('Idempotency-Key'),'refund/'+job.id);
      const message=await request.json();
      assert.deepEqual(message.to,[order.customer_email]);
      assert.match(message.text,/3 × Wild Lupine/);
      assert.match(message.text,/refunded \$6.48/);
      return Response.json({}, {status:emails===1?503:200});
    }
    if(url.hostname==='api.stripe.com'){
      if(url.pathname==='/v1/payment_intents/pi_sandbox') return Response.json(payment);
      if(request.method==='GET') return Response.json({data:issues?[refund]:[],has_more:false});
      assert.equal(url.pathname,'/v1/refunds');
      assert.equal(request.headers.get('Idempotency-Key'),'variety/'+job.id);
      const payload=new URLSearchParams(await request.text());
      assert.equal(payload.get('amount'),'648');
      assert.equal(payload.get('payment_intent'),'pi_sandbox');
      assert.equal(payload.get('metadata[job]'),id);
      issues++;
      throw Error('Simulated disconnect after Stripe saved the refund');
    }
    assert.equal(url.hostname,'db.example.org');
    switch(url.pathname){
      case '/auth/v1/user':return Response.json({id:crypto.randomUUID()});
      case '/rest/v1/site_members':return Response.json([{role:'admin'}]);
      case '/rest/v1/refund_jobs':
        if (request.method==='PATCH') Object.assign(record,await request.json());
        if(request.method==='GET') {
          assert.equal(url.searchParams.get('site_id'),'eq.'+site);
          assert.equal(url.searchParams.get('sale_id'),'eq.'+sale);
        }
        return Response.json(request.headers.get('Accept')?.includes('object')?record:[record]);
      case '/rest/v1/orders':return Response.json(order);
      case '/rest/v1/rpc/finish_refund':
        assert.deepEqual(await request.json(),{p_job:id,p_state:'succeeded',p_stripe:refund.id});
        settled++;record={...record,state:'succeeded',stripe_refund:refund.id};return Response.json(record);
      default: throw Error(url.pathname);
    }
  });
  const send=()=>worker.fetch(req('mock',{amount:99999,payment_intent:'pi_ignore'}),env);
  assert.equal((await send()).status,503);
  assert.equal(issues,1,JSON.stringify(mock.mock.calls.map(c=>c.error?.message)));
  assert.deepEqual(await (await send()).json(),{state:'succeeded',emailed:false});
  assert.deepEqual(await (await send()).json(),{state:'succeeded',emailed:true});
  assert.deepEqual(await (await send()).json(),{state:'succeeded',emailed:true});
  assert.deepEqual([issues,settled,emails],[1,1,2]);
});

test('provider review holds for stale attempts or unrelated payments, and validates matched metadata',async t=>{
  let data=[];
  t.mock.method(globalThis,'fetch',async(input,init)=>{
    assert.equal(init.method,'GET');
    return Response.json({data,has_more:false});
  });
  assert.equal((await findOrIssue({...job,first_attempt:'2020-01-01'},order,config)).state,'review');
  data=[{...refund,metadata:{}}];
  assert.equal((await findOrIssue({...job,first_attempt:new Date().toISOString()},order,config)).state,'review');
  data=[{...refund,amount:999}];
  await assert.rejects(findOrIssue(job,order,config),/Mismatched/);
  for (const status of ['pending','failed','succeeded']) {
    data=[{...refund,status}];
    assert.equal((await findOrIssue(job,order,config)).state,status);
  }
});

test('signed refund event resolves a pending job without a second creation request',async t=>{
  let updates=0;
  t.mock.method(globalThis,'fetch',async (input,init)=>{
    const r=new Request(input,init);
    const url=new URL(r.url);
    if(url.hostname==='api.stripe.com'){
      assert.equal(r.method,'GET');
      return Response.json({data:[refund],has_more:false});
    }
    if(url.pathname.endsWith('/refund_jobs')) return Response.json([{...job,first_attempt:'2026-01-01',state:'pending',stripe_refund:refund.id}]);
    if(url.pathname.endsWith('/orders')) return Response.json(order);
    if(url.pathname.endsWith('/finish_refund')){
      updates++;
      return Response.json({...job,state:'succeeded',emailed_at:new Date().toISOString()});
    }
    throw Error(url.pathname);
  });
  const raw=JSON.stringify({type:'refund.updated',livemode:false,data:{object:refund}});
  const now=Math.floor(Date.now()/1000);
  const signature='t='+now+',v1='+createHmac('sha256',config.webhook).update(now+'.'+raw).digest('hex');
  const notify=sig=>worker.fetch(new Request('https://worker.example.org/api/stripe-webhook?site_id='+site,
    {method:'POST',headers:{'stripe-signature':sig},body:raw}),env);
  assert.equal((await notify('bad')).status,400);
  assert.equal(updates,0);
  assert.equal((await notify(signature)).status,200);
  assert.equal(updates,1);
});
