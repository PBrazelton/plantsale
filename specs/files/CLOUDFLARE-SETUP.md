# Unity Plant Sale — Cloudflare Setup

Step-by-step guide for wiring the repo up to Cloudflare Workers + Pages.

## Prerequisites

- GitHub account (`PBrazelton/plantsale` already exists)
- Cloudflare account (free tier works)
- Node.js 20+ on your Mac
- `wrangler` CLI authenticated (`npx wrangler login`)

This repo is **already scaffolded** as a Vite + React project, so the
"`npm create cloudflare@latest`" bootstrap step doesn't apply here —
the migration adds Cloudflare pieces to the existing project.

---

## Part 1: Install Cloudflare Tooling

```bash
npm install --save-dev wrangler @cloudflare/vite-plugin
```

`@cloudflare/vite-plugin` integrates the Workers runtime into the Vite dev
server, so `npm run dev` serves both the React app and the Worker in a
single process using real `workerd` (not an emulator).

---

## Part 2: Configure `vite.config.js`

```js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { cloudflare } from '@cloudflare/vite-plugin';

export default defineConfig({
  plugins: [react(), cloudflare()],
  server: { port: 5177, strictPort: true },
  preview: { port: 5177 },
});
```

Port 5177 is pinned because PM2 manages the dev server as `plantsale-dev`.

---

## Part 3: Add `wrangler.jsonc`

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "unity-plant-sale",
  "main": "src/api/index.js",
  "compatibility_date": "2025-04-01",
  "assets": {
    "not_found_handling": "single-page-application"
  }
}
```

- `main` → the Worker entry (server-side `/api/*` handler)
- `assets.not_found_handling: "single-page-application"` → unmatched routes
  fall back to `index.html` so React Router works

---

## Part 4: Create the Worker Entry

`src/api/index.js`:

```js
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
  // TODO: create Stripe Checkout Session, insert pending order, return redirect URL
  return Response.json({ error: 'Stripe integration not yet configured' }, { status: 501 });
}

async function handleStripeWebhook(request, env) {
  // TODO: verify signature, update order status on checkout.session.completed
  return Response.json({ error: 'Webhook handler not yet configured' }, { status: 501 });
}
```

Env vars arrive on `env`, not `process.env` — Workers have no Node runtime.

---

## Part 5: Local Secrets

`.dev.vars` (gitignored) holds Worker secrets for local dev:

```
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

Client-side `VITE_` vars stay in `.env`.

---

## Part 6: Local Dev

```bash
# Frontend + Worker, one command (thanks to @cloudflare/vite-plugin)
npm run dev

# Build + preview in the Workers runtime
npm run build
npm run preview
```

No separate `wrangler dev` needed — the Vite plugin runs the Worker in-process.

---

## Part 7: Connect the Repo to Cloudflare

### Via Dashboard

1. dash.cloudflare.com → **Workers & Pages** → **Create**
2. **Pages** → **Connect to Git**
3. Authorize GitHub (if first time), pick `PBrazelton/plantsale`
4. Build config:
   - **Framework preset**: None (Vite plugin handles it)
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Root directory**: `/` (default)
5. **Save and Deploy**

### Via CLI (alternative — faster for one-offs)

```bash
npm run build
npx wrangler deploy
```

First time it asks for account selection.

---

## Part 8: Production Environment Variables

Cloudflare dashboard → `unity-plant-sale` → **Settings** → **Variables and Secrets**.

Server-side secrets (**type: Secret**):
| Variable | Notes |
|----------|-------|
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-side only — never expose** |
| `STRIPE_SECRET_KEY` | `sk_live_...` once live; `sk_test_...` for staging |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` from the Stripe webhook config |

Client-side build-time vars (**type: Plain text** — baked into the bundle):
| Variable | Notes |
|----------|-------|
| `VITE_SUPABASE_URL` | Same URL as server-side; fine to be public |
| `VITE_SUPABASE_ANON_KEY` | Anon key — safe for client |
| `VITE_STRIPE_PUBLISHABLE_KEY` | `pk_live_...` / `pk_test_...` |

Client `VITE_` vars are **baked in at build time**, so changing them requires a redeploy.

---

## Part 9: Register the Stripe Webhook

Once the site has a live URL (e.g., `unity-plant-sale.pages.dev`):

1. dashboard.stripe.com → **Developers** → **Webhooks** → **Add endpoint**
2. URL: `https://unity-plant-sale.pages.dev/api/stripe-webhook`
3. Event: `checkout.session.completed`
4. Copy the **Signing secret** (`whsec_...`)
5. Set it as `STRIPE_WEBHOOK_SECRET` in Cloudflare (and `.dev.vars` locally)

---

## Part 10: Custom Domain (optional, when ready)

1. Cloudflare project → **Custom domains** → **Set up**
2. Enter your domain (e.g., `plants.unitychurch.org`)
3. SSL cert is issued automatically

If DNS is already on Cloudflare it's instant; otherwise add a CNAME to the Pages URL.

---

## Daily Workflow Cheatsheet

```bash
# Local dev (frontend + Worker in one process)
npm run dev

# Production build + preview
npm run build && npm run preview

# Manual deploy (only if not using Git auto-deploy)
npm run build && npx wrangler deploy

# With Git integration, just:
git push origin main
```

---

## Troubleshooting

**"No account id found"** → `npx wrangler login`

**`.dev.vars not found` warning** → `touch .dev.vars`

**`VITE_*` undefined** → rebuild after changing `.env`; restart dev server locally

**Build fails on Cloudflare** → set `NODE_VERSION=20` as an env var in the project settings

**Worker 500s locally** → check `.dev.vars` is present and Worker imports don't assume Node APIs (no `fs`, no `process`, etc.)
