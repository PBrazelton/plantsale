# Unity Plant Sale

Church fundraiser native plant storefront.

## Stack
- Vite + React (no TypeScript)
- Supabase (Postgres + Auth + RLS + Storage for plant images)
- Cloudflare Workers (hosting + API via `@cloudflare/vite-plugin`)
- Stripe Checkout (redirect flow)

## Local Dev
- `npm run dev` → Vite + Worker together on :5177 (Cloudflare plugin runs workerd in-process)
- `npm run build && npm run preview` → production build in the Workers runtime
- Worker secrets go in `.dev.vars` (gitignored); client `VITE_*` go in `.env`
- Supabase project: see `.env`

## Key Files
- `src/api/index.js` — Cloudflare Worker; routes `/api/create-checkout` and `/api/stripe-webhook`
- `src/components/PlantCard.jsx` — main product card, matches mockup aesthetic
- `scripts/seed-catalog.mjs` — Square XLSX → Supabase `plants`
- `scripts/upload-images-to-storage.mjs` — plant-images/*.jpeg → Supabase Storage + `plants.image_url`
- `wrangler.jsonc` — Cloudflare Worker + static assets config

## Functions (Cloudflare Workers, NOT Netlify)
- Single Worker entry at `src/api/index.js` with `export default { fetch }`
- Path-based routing inside `fetch` (no file-based routing)
- Secrets on the `env` parameter, **not** `process.env` — Workers have no Node runtime
- Set prod secrets in the Cloudflare dashboard (Workers & Pages → project → Settings → Variables and Secrets)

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
- Plant JPEGs live in a public Supabase Storage bucket `plant-images`; local `plant-images/` is gitignored
- Cloudflare migration notes and step-by-step infra setup: `specs/files/CLOUDFLARE-SETUP.md`
