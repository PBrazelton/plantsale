// Unity Plant Sale — Stripe Webhook Handler
//
// Handles checkout.session.completed events from Stripe.
// Updates order status to 'paid' and optionally decrements stock.

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method not allowed' };
  }

  try {
    // TODO: Verify Stripe webhook signature, parse event, update order in Supabase
    // const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    // const sig = event.headers['stripe-signature'];
    // const webhookEvent = stripe.webhooks.constructEvent(event.body, sig, process.env.STRIPE_WEBHOOK_SECRET);

    return {
      statusCode: 501,
      body: JSON.stringify({ error: 'Webhook handler not yet configured' }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
}
