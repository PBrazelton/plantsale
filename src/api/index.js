import { noticeRequest, runNotices } from './notices.js';
import { refundRequest, refundEvent } from './refunds.js';
import { pickupText } from '../lib/sale.js';
import { dollars } from '../lib/exports.js';
import { createClient } from '@supabase/supabase-js';
import { fingerprint, sessionForm, stripeChange, verifyStripe } from './payments.js';

const fail = (error, status = 400) => Response.json({error}, {status});
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const ok = () => Response.json({received:true});
async function read(query) {
  const {data,error} = await query;
  if (error) throw new Error('Database request failed');
  return data;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method !== 'POST') return fail('Not found',404);
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return fail('Checkout unavailable',503);
    const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {auth:{persistSession:false}});
    try {
      // Server-only allowlist keyed by immutable site UUID, never a caller-supplied merchant.
      const configs = JSON.parse(env.SALE_ACCOUNTS || '{}');
      if (url.pathname === '/api/refund-job') return await refundRequest(request,db,configs,env);
      if (url.pathname === '/api/pickup-email') return await noticeRequest(request,db,configs,env);
      if (url.pathname === '/api/stripe-webhook') {
        const site = url.searchParams.get('site_id');
        if (!uuid.test(site) || !configs[site]) return fail('Unknown account');
        return await webhook(request, db, site, configs[site], env);
      }
      if (url.pathname === '/api/order-status') {
        const b = await request.json().catch(() => null);
        if (!uuid.test(b?.order_id) || !uuid.test(b?.site_id) || !uuid.test(b?.key)) return fail('Invalid reference');
        const row = await read(db.from('orders').select('status,email_sent_at')
          .eq('site_id', b.site_id).eq('id', b.order_id).eq('checkout_key', b.key).maybeSingle());
        if (!row) return fail('Order not found', 404);
        return Response.json({status:row.status, emailed:!!row.email_sent_at}, {headers:{'Cache-Control':'no-store'}});
      }
      if (url.pathname !== '/api/create-checkout') return fail('Not found',404);
      if (Number(request.headers.get('content-length')) > 100000) return fail('Cart too large',413);
      const body = await request.json().catch(() => null);
      if (!validCart(body)) return fail('Check your cart and contact details');
      return await checkout(db, configs, env, body);
    } catch {
      if (url.pathname === '/api/refund-job') return fail('Check refund history, then resume the same batch.',503);
      if (url.pathname === '/api/pickup-email') return fail('Could not confirm the email. Check the history below before sending again.',503);
      return fail('Unable to confirm checkout. Retry with the same cart.',503);
    }
  },

  // Hourly, from the cron trigger in wrangler.jsonc.
  async scheduled(event, env) {
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY || !env.RESEND_API_KEY) return;
    const db = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {auth:{persistSession:false}});
    await runNotices(db, JSON.parse(env.SALE_ACCOUNTS || '{}'), env);
  },
};

export function validCart(b) {
  return !!(b && uuid.test(b.sale_id) && uuid.test(b.key) && uuid.test(b.site_id) &&
    ['stripe','offline'].includes(b.method) &&
    typeof b.customer_name === 'string' && b.customer_name.trim() && b.customer_name.length <= 150 &&
    typeof b.customer_email === 'string' && b.customer_email.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.customer_email) &&
    (b.customer_phone == null || (typeof b.customer_phone === 'string' && b.customer_phone.length <= 50)) &&
    (b.pickup_label == null || (typeof b.pickup_label === 'string' && b.pickup_label.length <= 80 && !/[\r\n]/.test(b.pickup_label))) &&
    (b.expected_total == null || (Number.isSafeInteger(b.expected_total) && b.expected_total > 0)) &&
    Array.isArray(b.items) && b.items.length && b.items.length <= 500 &&
    b.items.every(i => i && uuid.test(i.sale_plant_id) && Number.isInteger(i.quantity) &&
      i.quantity > 0 && i.quantity <= 999 && Number.isSafeInteger(i.price_cents) && i.price_cents > 0) &&
    new Set(b.items.map(i=>i.sale_plant_id)).size === b.items.length);
}

async function checkout(db, configs, env, b) {
  const config = configs[b.site_id];
  if (!config || (b.method === 'offline' && config.offline !== true)) return fail('Checkout unavailable',503);
  if (b.method === 'stripe' && (!config.origin || !config.webhook ||
      !(config.key?.startsWith('sk_test_') || (config.key?.startsWith('sk_live_') && env.ALLOW_LIVE === 'true')))) {
    return fail('Card payments unavailable',503);
  }
  const site = await read(db.from('sites').select('id,slug').eq('id',b.site_id).single());
  const {data:order,error} = await db.rpc('reserve_order',{
    p_site_id:site.id, p_sale_id:b.sale_id, p_method:b.method, p_key:b.key, p_hash:await fingerprint(b),
    p_name:b.customer_name, p_email:b.customer_email, p_phone:b.customer_phone ?? null, p_items:b.items,
    p_label:b.pickup_label || null, p_expected_total:b.expected_total ?? null,
  });
  if (error) return fail(error.code === 'P0001' ? error.message : 'Please review your order',409);
  if (b.method === 'offline' || order.status !== 'pending') {
    const emailed = await receipt(db, order, config, env);
    return Response.json({order_id:order.id, emailed});
  }
  const response = await fetch('https://api.stripe.com/v1/checkout/sessions',{
    method:'POST', headers:{Authorization:'Bearer ' + config.key, 'Idempotency-Key':order.id},
    body:sessionForm(order,config,site.slug),
  });
  const session = await response.json();
  if (!response.ok || !session.url || !session.id) {
    // An ambiguous timeout must retry the same Stripe key, never create a second charge.
    if ([400,401,403].includes(response.status) && !order.stripe_session) {
      await read(db.from('orders').update({status:'cancelled'}).eq('id',order.id).eq('status','pending').is('stripe_session',null));
      return fail('Card checkout unavailable. Please try again later.',409);
    }
    return fail('Unable to start payment. Please retry.',503);
  }
  await read(db.from('orders').update({stripe_session:session.id}).eq('id',order.id)
    .eq('status','pending').select('id').single());
  return Response.json({url:session.url, order_id:order.id});
}

async function webhook(request, db, site, config, env) {
  const raw = await request.text();
  if (!await verifyStripe(raw,request.headers.get('stripe-signature'),config.webhook)) return fail('Invalid signature');
  const event = JSON.parse(raw);
  if (event.livemode !== config.key?.startsWith('sk_live_')) return fail('Wrong environment');
  const refund = ['refund.created','refund.updated','refund.failed'].includes(event.type);
  if (!refund && !['checkout.session.completed','checkout.session.expired','charge.refunded'].includes(event.type)) return ok();
  const obj = event.data.object;
  if (obj.metadata?.site !== site || !uuid.test(obj.metadata.order)) return ok();
  if (refund) {
    await refundEvent(db,obj,site,config,env);
    return ok();
  }
  let order = await read(db.from('orders').select('*').eq('id',obj.metadata.order).eq('site_id',site).single());
  if (event.type === 'charge.refunded' && order.status === 'pending') return fail('Retry after settlement',503);
  // An individual refund event carries the job and definitive status.
  if (event.type === 'charge.refunded' && order.active_refund) return fail('Retry after refund settlement',503);
  const change = stripeChange(event.type,obj,order);
  if (change) {
    order = await read(db.from('orders').update(change).eq('id',order.id).eq('site_id',site)
      .eq('status',order.status).select('*').single());
  } else if (order.status === 'pending') return fail('Settlement mismatch',409);
  if (event.type === 'checkout.session.completed' && order.status === 'paid' &&
      order.stripe_session === obj.id && !await receipt(db,order,config,env) && config.from && env.RESEND_API_KEY) {
    return fail('Retry receipt',503);
  }
  return ok();
}

async function receipt(db, order, config, env) {
  if (order.email_sent_at) return true;
  let sent = false;
  if (config.from && env.RESEND_API_KEY) {
    try {
      const sale = await read(db.from('sales').select('title,pickup_at,pickup_end_at,pickup_estimate,pickup_location,pickup_info,sale_timezone').eq('id',order.sale_id).single());
      const items = await read(db.from('order_items').select('quantity,plant_name,unit_price_cents').eq('order_id',order.id).order('id'));
      const pickup = pickupText(sale, config.timezone || 'UTC');
      const text = [sale.title, order.status === 'pending' ? 'Payment due offline. Contact the organizer to arrange payment.' : 'Paid',
        ...items.map(i=>i.quantity+' × '+i.plant_name+' $'+(i.quantity*i.unit_price_cents/100).toFixed(2)),
        order.tax_cents && 'Sales tax ' + dollars(order.tax_cents),
        order.service_cents && 'Service charge ' + dollars(order.service_cents),
        'Total ' + dollars(order.total_cents), order.pickup_label && 'Bag label: ' + order.pickup_label,
        pickup, sale.pickup_info].filter(Boolean).join('\n');
      const res = await fetch('https://api.resend.com/emails',{method:'POST',
        headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'order/'+order.id},
        body:JSON.stringify({from:config.from,to:[order.customer_email],subject:'Plant order #'+order.id.slice(0,8),text}),
      });
      sent = res.ok;
    } catch { sent = false; }
  }
  await read(db.from('orders').update(sent ? {email_sent_at:new Date().toISOString(), email_error:false} : {email_error:true})
    .eq('id',order.id).is('email_sent_at',null));
  return sent;
}
