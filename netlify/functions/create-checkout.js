// Unity Plant Sale — Create Stripe Checkout Session
//
// POST body: { items: [{ plantId, plantName, priceCents, quantity }], name, email, phone }
// Returns: { url: "https://checkout.stripe.com/..." }

export async function handler(event) {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: 'Method not allowed' };
  }

  try {
    const body = JSON.parse(event.body);
    const { items, name, email, phone } = body;

    // TODO: Import Stripe, create checkout session, write pending order to Supabase
    // const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    // const session = await stripe.checkout.sessions.create({ ... });

    return {
      statusCode: 501,
      body: JSON.stringify({ error: 'Stripe integration not yet configured' }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message }),
    };
  }
}
