const encode = s => new TextEncoder().encode(s);
const hex = buf => Array.from(new Uint8Array(buf), n => n.toString(16).padStart(2, '0')).join('');
export async function fingerprint(body) {
  return hex(await crypto.subtle.digest('SHA-256', encode(JSON.stringify(body))));
}

export async function verifyStripe(raw, header, secret, now = Date.now()) {
  if (!secret || !header) return false;
  const parts = header.split(',').map(x => x.trim());
  const timestamp = parts.find(x => x.startsWith('t='))?.slice(2);
  if (!/^\d+$/.test(timestamp) || Math.abs(now / 1000 - Number(timestamp)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', encode(secret), { name:'HMAC', hash:'SHA-256' }, false, ['verify']);
  for (const sig of parts.filter(x => /^v1=[a-f0-9]{64}$/.test(x))) {
    const bytes = Uint8Array.from(sig.slice(3).match(/../g), b => parseInt(b, 16));
    if (await crypto.subtle.verify('HMAC', key, bytes, encode(timestamp + '.' + raw))) return true;
  }
  return false;
}

export function sessionForm(order, config, slug) {
  const origin = new URL(config.origin).origin;
  const query = '?site=' + encodeURIComponent(slug);
  return new URLSearchParams({
    mode: 'payment',
    'payment_method_types[0]': 'card',
    customer_email: order.customer_email,
    'metadata[order]': order.id,
    'metadata[site]': order.site_id,
    'payment_intent_data[metadata][order]': order.id,
    'payment_intent_data[metadata][site]': order.site_id,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': String(order.total_cents),
    'line_items[0][price_data][product_data][name]': 'Plant order #' + order.id.slice(0, 8) + ' · ' + order.item_count + ' plants',
    success_url: origin + '/success' + query + '&order=' + order.id,
    cancel_url: origin + '/checkout' + query + '&cancelled=1',
  });
}

// Verify tenant, session, amount, currency and lifecycle independently of
// the signature. Never use the browser return URL to settle an order.
export function stripeChange(type, obj, order) {
  if (order.payment_method !== 'stripe' || obj.currency !== 'usd') return null;
  if (type === 'charge.refunded') {
    if (!obj.payment_intent || order.payment_intent !== obj.payment_intent ||
        obj.amount !== order.total_cents || !['paid','fulfilled'].includes(order.status)) return null;
    const cents = obj.amount_refunded;
    if (!Number.isSafeInteger(cents) || cents <= (order.refunded_cents ?? 0) || cents > obj.amount) return null;
    return cents === obj.amount
      ? {status:'refunded', refunded_cents:cents, refund_review:false}
      : {refunded_cents:cents, refund_review:true};
  }
  if (obj.metadata?.order !== order.id || obj.metadata.site !== order.site_id ||
      order.stripe_session !== obj.id || obj.amount_total !== order.total_cents ||
      order.status !== 'pending') return null;
  if (type === 'checkout.session.expired') return {status:'cancelled'};
  if (type === 'checkout.session.completed' && obj.payment_status === 'paid' && obj.payment_intent) {
    return {status:'paid', payment_intent:obj.payment_intent};
  }
  return null;
}
