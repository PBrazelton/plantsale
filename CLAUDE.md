# Unity Plant Sale

Church fundraiser native plant storefront.

## Stack
- Vite + React (no TypeScript)
- Supabase (Postgres + Auth + RLS)
- Netlify (hosting + serverless functions)
- Stripe Checkout (redirect flow)

## Local Dev
- `npm run dev` → Vite dev server on :5173
- `netlify dev` → full stack with functions on :8888
- Supabase project: [set after creation]

## Key Files
- `src/components/PlantCard.jsx` — the main product card, matches mockup aesthetic
- `netlify/functions/create-checkout.js` — Stripe session creation
- `netlify/functions/stripe-webhook.js` — payment confirmation handler
- `scripts/seed-catalog.mjs` — Square export → Supabase

## Design
- Fonts: Amatic SC (display headings only), DM Sans or similar clean sans-serif (body, buttons, tags, prices)
- Colors: chalkboard green (#1E2A1A), kraft (#D8CCAF), gold accent (#C4A96A), forest green buttons (#3B5D2E)
- All touch targets 48px+, body text 15px+
- Mobile-first, single-column on phone, 2-col on tablet+
- See `.impeccable.md` for full design context and principles

## Port
- Dev server: 5177 (pinned via vite.config.js strictPort)
- Managed by PM2 as `plantsale-dev`

## Notes
- Buyers have no accounts — cart is localStorage only
- The church treasurer owns the Stripe account
- Square is the legacy platform — we extracted images and catalog from it
- The mockup JSX (specs/files/unity-plant-sale-v2.jsx) is the design reference
