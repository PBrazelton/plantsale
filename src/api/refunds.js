import { dollars } from '../lib/exports.js';

const safeRetry = since => Date.now() - Date.parse(since) < 23 * 3600000;
const bad = (error,status) => Response.json({error},{status});
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
async function read(query) {
  const {data,error} = await query;
  if (error) throw new Error('Refund data unavailable');
  return data;
}

export function refundMode(config, env) {
  if (!config?.webhook) return null;
  if (config.key?.startsWith('sk_test_')) return 'test';
  return config.key?.startsWith('sk_live_') && env.ALLOW_LIVE === 'true' &&
    env.ALLOW_LIVE_REFUNDS === 'true' ? 'live' : null;
}

// One approved order per request bounds Worker subrequests. An interrupted
// browser can resume from the persisted history, including any missed email.
export async function refundRequest(request, db, configs, env) {
  const token = request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) return bad('Sign in again.',401);
  const {data,error} = await db.auth.getUser(token);
  if (error || !data?.user?.id) return bad('Sign in again.',401);
  const body = await request.json().catch(()=>null);
  if (!uuid.test(body?.site_id) || !uuid.test(body.sale_id) ||
      (body.job_id != null && !uuid.test(body.job_id))) return bad('Invalid refund request.',400);
  const site = body.site_id;
  const member = await read(db.from('site_members').select('role')
    .eq('site_id',site).eq('user_id',data.user.id).maybeSingle());
  if (!['owner','admin'].includes(member?.role)) return bad('Admin access required.',403);
  const config = configs[site];
  const mode = refundMode(config,env);
  if (!mode) return bad('Refunds are disabled. Check the Stripe account settings.',503);
  if (!body.job_id) return Response.json({mode, email:!!(config.from && env.RESEND_API_KEY)});
  if (body.mode !== mode) return bad('Payment environment changed. Review again.',409);
  const job = await read(db.from('refund_jobs').select('*').eq('site_id',site)
    .eq('sale_id',body.sale_id).eq('id',body.job_id).maybeSingle());
  if (!job || job.mode!==mode) return bad('Refund unavailable in this environment.',404);
  const result = await processJob(db, job, config, env);
  return Response.json(result,{headers:{'Cache-Control':'no-store'}});
}

async function stripe(config,path,post) {
  const res = await fetch('https://api.stripe.com/v1/'+path, {
    method:post ? 'POST' : 'GET',
    headers:{Authorization:'Bearer '+config.key, ...(post && {'Idempotency-Key':'variety/'+post.id})},
    body:post?.body,
  });
  // Do not assume a network failure means no refund happened.
  if (!res.ok) throw new Error('Check Stripe and resume with the same approval.');
  return res.json();
}

function matches(refund,job,order,config) {
  return refund.id?.startsWith('re_') && refund.currency==='usd' &&
    refund.livemode === config.key.startsWith('sk_live_') &&
    refund.payment_intent===order.payment_intent && refund.amount===job.amount &&
    refund.metadata?.site===job.site_id && refund.metadata?.order===job.order_id &&
    refund.metadata?.job===job.id && (!job.stripe_refund || refund.id===job.stripe_refund);
}

export async function findOrIssue(job,order,config) {
  const intent = encodeURIComponent(order.payment_intent);
  // Recovery even after the idempotency retention window. Never infer an
  // allocation from the dollar amount of an unrelated Dashboard refund.
  const list = await stripe(config,'refunds?limit=100&payment_intent='+intent);
  if (!Array.isArray(list.data) || list.has_more) throw new Error('Inspect provider history.');
  let refund = list.data.find(r=>r.metadata?.job===job.id);
  if (!refund && job.stripe_refund) {
    refund = await stripe(config,'refunds/'+encodeURIComponent(job.stripe_refund));
  }
  if (!refund && job.stripe_refund) throw new Error('Missing Stripe result.');
  if (!refund) {
    const others = list.data.filter(r=>!['failed','canceled'].includes(r.status));
    if (others.some(r=>r.status!=='succeeded') ||
        others.reduce((n,r)=>n+r.amount,0)!==job.prior_cents || !safeRetry(job.first_attempt)) {
      return {state:'review',id:null};
    }
    const payment = await stripe(config,'payment_intents/'+intent+'?expand[]=latest_charge');
    if (payment.id!==order.payment_intent || payment.currency!=='usd' || payment.status!=='succeeded' ||
        payment.amount_received!==order.total_cents || payment.metadata?.site!==job.site_id ||
        payment.metadata?.order!==job.order_id || payment.latest_charge?.amount_refunded!==job.prior_cents ||
        payment.livemode!==config.key.startsWith('sk_live_')) return {state:'review',id:null};
    refund = await stripe(config,'refunds',{id:job.id, body:new URLSearchParams({
      payment_intent:order.payment_intent,amount:String(job.amount),
      'metadata[site]':job.site_id,'metadata[order]':job.order_id,'metadata[job]':job.id,
    })});
  }
  if (!matches(refund,job,order,config)) throw new Error('Mismatched Stripe refund.');
  return {id:refund.id,state:refund.status==='succeeded' ? 'succeeded' :
    ['failed','canceled'].includes(refund.status) ? 'failed' : 'pending'};
}

export async function processJob(db,job,config,env,fromEvent=false) {
  const order = await read(db.from('orders').select('*').eq('site_id',job.site_id)
    .eq('sale_id',job.sale_id).eq('id',job.order_id).single());
  if (['approved','pending'].includes(job.state)) {
    if (order.active_refund!==job.id || order.status!=='paid' || order.payment_method!=='stripe' ||
        !order.payment_intent || order.refunded_cents!==job.prior_cents ||
        job.prior_cents+job.amount>order.total_cents) throw new Error('Order changed.');
    if (!job.first_attempt) {
      const claimed = await read(db.from('refund_jobs').update({first_attempt:new Date().toISOString()})
        .eq('id',job.id).eq('state','approved').is('first_attempt',null).select('*').maybeSingle());
      if (!claimed) throw new Error('Already processing.');
      job=claimed;
    }
    // Webhook delivery can reconcile a known refund, never initiate one.
    if (fromEvent && !job.stripe_refund) throw new Error('Missing refund ID.');
    const result=await findOrIssue(job,order,config);
    job=await read(db.rpc('finish_refund',{p_job:job.id,p_state:result.state,p_stripe:result.id}));
  }
  if (job.state==='succeeded' && !job.emailed_at && config.from && env.RESEND_API_KEY) {
    if (!job.email_attempt) {
      const started=await read(db.from('refund_jobs').update({email_attempt:new Date().toISOString()})
        .eq('id',job.id).is('email_attempt',null).select('*').maybeSingle());
      if (!started) return {state:job.state,emailed:false};
      job=started;
    }
    if (safeRetry(job.email_attempt)) {
      const text=[
        'The grower could not supply the following plants from order #'+order.id.slice(0,8)+'.',
        ...job.lines.map(i=>i.qty+' × '+i.name+' · '+dollars(i.qty*i.price)),
        job.extras && 'Refunded tax and service charges · '+dollars(job.extras),
        'We refunded '+dollars(job.amount)+' to your original payment method. Your bank may take several days to post it.',
        job.amount+job.prior_cents===order.total_cents ? 'Your whole order has now been refunded. No pickup is needed.' :
          'Your remaining plants are still on your order.',
      ].filter(Boolean).join('\n');
      const res=await fetch('https://api.resend.com/emails',{method:'POST',headers:{
        Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'refund/'+job.id,
      },body:JSON.stringify({from:config.from,to:[order.customer_email],subject:'Plant order #'+order.id.slice(0,8)+' refund',text})});
      if (res.ok) job=await read(db.from('refund_jobs').update({emailed_at:new Date().toISOString()})
        .eq('id',job.id).select('*').single());
    }
  }
  return {state:job.state,emailed:!!job.emailed_at};
}

export async function refundEvent(db,obj,site,config,env) {
  if (!uuid.test(obj.metadata?.job) || !obj.id?.startsWith('re_')) return;
  const job=await read(db.from('refund_jobs').select('*').eq('id',obj.metadata.job)
    .eq('order_id',obj.metadata.order).eq('site_id',site).maybeSingle());
  if (!job || job.mode!==(config.key.startsWith('sk_live_')?'live':'test') || (job.stripe_refund && job.stripe_refund!==obj.id)) return;
  if (job.state==='succeeded' && ['failed','canceled'].includes(obj.status)) {
    await read(db.rpc('flag_returned_refund',{p_job:job.id,p_stripe:obj.id}));
    return;
  }
  const result=await processJob(db,{...job,stripe_refund:obj.id},config,env,true);
  if (result.state==='succeeded' && !result.emailed && config.from && env.RESEND_API_KEY)
    throw new Error('Retry refund notification.');
}
