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

async function handleCreateCheckout(request, env) {
  try {
    const body = await request.json();
    const { items, name, email, phone } = body;
    // TODO: create Stripe Checkout Session with env.STRIPE_SECRET_KEY,
    // insert pending order + order_items via env.SUPABASE_SERVICE_ROLE_KEY,
    // return { url: session.url }
    return Response.json({ error: 'Stripe integration not yet configured' }, { status: 501 });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}

async function handleStripeWebhook(request, env) {
  try {
    // TODO: verify signature via env.STRIPE_WEBHOOK_SECRET,
    // on checkout.session.completed → update orders.status = 'paid' and payment_intent
    return Response.json({ error: 'Webhook handler not yet configured' }, { status: 501 });
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
