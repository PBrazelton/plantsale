import { createClient } from '@supabase/supabase-js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/create-checkout' && request.method === 'POST') {
      return handleCreateCheckout(request, env);
    }
    if (url.pathname === '/api/stripe-webhook' && request.method === 'POST') {
      return handleStripeWebhook(request, env);
    }

    return new Response('Not found', { status: 404 });
  },
};

function jsonError(message, status = 400) {
  return Response.json({ error: message }, { status });
}

async function handleCreateCheckout(request, env) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return jsonError('Server not configured', 500);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonError('Invalid JSON body');
  }

  const { sale_id, items, customer_name, customer_email, customer_phone, customer_notes } = body;

  if (!sale_id || !Array.isArray(items) || items.length === 0 || !customer_name || !customer_email) {
    return jsonError('Missing required fields');
  }

  const cleanItems = items
    .filter((i) => i && i.sale_plant_id && Number.isInteger(i.quantity) && i.quantity > 0)
    .map((i) => ({ sale_plant_id: i.sale_plant_id, quantity: i.quantity }));

  if (cleanItems.length === 0) {
    return jsonError('Cart is empty or malformed');
  }

  const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false },
  });

  const { data: order, error } = await supabase.rpc('create_order', {
    p_sale_id: sale_id,
    p_customer_name: customer_name,
    p_customer_email: customer_email,
    p_customer_phone: customer_phone || null,
    p_customer_notes: customer_notes || null,
    p_items: cleanItems,
  });

  if (error) {
    // Trigger / validation errors come back here. Surface the PostgreSQL
    // message so the frontend can show "Sale has closed" etc.
    return jsonError(error.message);
  }

  // TODO (payments spec): create a Stripe Checkout session against the
  // site's connected account with application_fee_amount, then return
  // `{ url: session.url }` so the frontend can redirect. Until then the
  // frontend routes straight to /success with the order ID.
  return Response.json({
    order_id: order.id,
    total_cents: order.total_cents,
    item_count: order.item_count,
  });
}

async function handleStripeWebhook(request, env) {
  // TODO: signature verify, flip orders.status = 'paid' on
  // checkout.session.completed
  return jsonError('Webhook handler not yet configured', 501);
}
