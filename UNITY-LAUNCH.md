# Unity group buy • spring 2027

This branch extends platform-v3. The draft is unlisted, has no schedule and starts with checkout disabled. No provider is provisioned by this code. Use Node 24. Keep the existing Square store available through the first pickup.

## Decisions before publishing

| Who | Decision |
| --- | --- |
| Barbara and Glacial Ridge | Confirm varieties, half flats, delivery date, freight, price changes and whether any jumbos need later delivery. Reserve the date before advertising. |
| Unity and organizer | Confirm the merchant account, offline collection process and deadline, who can issue refunds, who funds surplus, tax treatment and whether to recover fees. Decide how long to hold unpaid orders. |
| Site owner | Confirm public contact, pickup time and location, sale window, email sender, volunteer roles and approved prices. Test accounts first. |

[2027 wholesale catalog](https://glacialridgegrowers.com/content/Catalogue-2027.pdf), pages 8–10 and 19–22, and [order form](https://glacialridgegrowers.com/content/ORDER-FORM-2027.pdf), pages 2–6, checked December 14, 2026. The grower asks fundraisers to call before assembling their order form. Orders by January 1 qualify for 2% off. Earlier than June 1 requires full flats, after June 1 half flats depend on availability. Confirm June 1 itself directly. Some jumbo availability is around June 15. Below eight flats there is an upcharge. Confirm the equivalent flat count across sizes. For a full-flat sale use 18 and 8 before accepting orders.

| Wholesale basis | Draft customer price |
| --- | ---: |
| Standard natives, $38.80 per 18 | $2.16 |
| Regular Carex pensylvanica, $46.50 per 18 | $2.58 |
| Regular ferns, $55.65 per 18 | $3.09 |
| Jumbo natives | $7.35 |
| Jumbo ferns and Carex pensylvanica | $8.40 |
| Woody shrubs, excluded pending packing decision | $8.70 |

The draft divides flat prices by 18 and rounds to the nearest cent. Penny differences are expected. Prices omit delivery, taxes, card fees, early discounts, surcharges and extra plants. The organizer covers extras unless a different policy is approved. An order of 7 standard plants collects $15.12. Buying 9 at half the flat rate costs $19.40 before other charges.

The [review CSV](drafts/unity-2027.csv) contains all 231 previous Square listings. The draft offers 200, including 17 additional matches from the 2027 order form. The 14 eight-pot listings, including Wild Senna, are priced in the CSV and held for packing instructions. Another 17 lack a confirmed variety or size. Those 31 entries start inactive on a fresh site. Keep them out of the sale until confirmed. The normal nine-pot rounding for regular plants does not apply to woody stock. Confirm packing and adapt the rules before enabling that group.

Bradbury’s Monarda and New England Aster each had two source rows marked regular. We treated the higher-priced rows as jumbo. The order form lists both sizes for Monarda and only regular for New England Aster. Pale Woodland Sunflower is offered only as a jumbo, so the prior regular listing stays on hold.

### Images and review

Run `node scripts/catalog-review.mjs > review.html` to generate an offline gallery of the 48 additions for volunteers. Each of the 44 species has an iNaturalist research-grade observation with a photo marked CC0 at the time of download, December 14, 2026. The [source manifest](drafts/unity-2027-photos.json) records the observed taxon, photo and observation links, source URL and file checksum. The original medium JPEGs ship as static assets in `public/catalog/unity-2027`. These are species references. In particular, the sumac, cranberry bush and pasqueflower photos do not establish the exact nursery selection. Different sizes share an image. The other 183 listings retain their previous image sources where available. A fresh site only has images for the 44 species in this supplement.

## Rehearsal setup

1. Run `npm ci`, `npm test` and `npm run build`. The tests use in-memory PostgreSQL with simulated Supabase auth/storage schemas and no cron daemon. They exercise the order routines and both draft import modes. Stripe, Supabase HTTP and Resend calls are simulated. To rebuild the CSV from the identical form use `pdftotext -layout ORDER-FORM-2027.pdf - | node scripts/price-draft.mjs > /tmp/review.csv` and compare before replacing. The parser relies on this PDF layout.
2. Use a separate Supabase staging project. Apply the timestamped SQL migrations in order, including pg_cron support. On an existing v3 staging database verify migration history and apply only missing migrations. Never run db:rebuild, the fixture seed or the v1 migration against hosted data. The seed has public test credentials. Keep the prior v1 database untouched. Verify Supabase Auth redirect URLs and SMTP. Restrict public signups during rehearsal.
3. Create the staging owner with Supabase Auth. To use the existing onboarding wizard with a signed-in owner, go to /create-site on the host without a default site, choose unity-church and leave unpublished. Use approved terms before public onboarding. If an existing Unity site is present verify the slug and owner first.
4. On a fresh, unpublished Unity site, generate SQL with `node scripts/unity-draft.mjs --seed-empty > /tmp/unity.sql`. It seeds the 231 listings, their available supplemental photos and the 200-item sale. For an existing catalog use `node scripts/unity-draft.mjs > /tmp/unity.sql`. It matches by common name, current or legacy botanical name, woody category and size, preserves existing primary images and active flags, and adds missing photo-backed entries only on unpublished sites. Check the notices for ambiguous matches. This script refuses to overwrite an existing spring draft. Review the SQL and apply only to staging. Verify counts, prices and pictures before publishing.
5. Supply the public build variables from .env.example. Set VITE_DEFAULT_SITE_SLUG to unity-church only for a dedicated host. Otherwise use /?site=unity-church and /admin?site=unity-church. A staging host can serve multiple sites by query parameter. Production subdomains use plantsalesite.com. Keep the same origin throughout card checkout so the browser retains its private receipt key.
6. For Cloudflare create a separate staging Worker with SPA assets, using the repo's Vite plugin. Set runtime secrets on the staging Worker only. From the checkout run `npm run build`, then `npx wrangler deploy --dry-run --name plantsale-staging`. After approving staging use `npx wrangler deploy --name plantsale-staging`. The default deploy script targets the original Worker. Check CPU time on checkout and webhook requests against [Workers Free limits](https://developers.cloudflare.com/workers/platform/pricing/). Static requests are free. Verify account usage and provider charges separately.
7. Render fallback uses the same variables in a Node 24 web service with build `npm ci --include=dev && npm run build`, start `npm start`, health path /healthz and the provided PORT. No Render database is required. Supabase provides Auth, Storage, PostgREST and PostgreSQL for both hosts.
8. On staging, set dates in the organizer's local timezone, confirm the displayed timezone, verify pickup details and contact email, and select checkout in the Details tab. Check public site settings and scheduled open/close. Verify the owner, admin and viewer logins separately. Keep production closed during testing.

## Runtime configuration

SUPABASE_URL must match VITE_SUPABASE_URL. SUPABASE_SERVICE_ROLE_KEY, SALE_ACCOUNTS and RESEND_API_KEY are server secrets. Never put them into VITE variables. SALE_ACCOUNTS is JSON indexed by sites.id, **not** the slug. Give each organization its own Stripe account configuration. Example with placeholders only

```json
{
  "REPLACE_WITH_SITE_UUID": {
    "origin": "https://your-staging-host.example",
    "key": "sk_test_REPLACE",
    "webhook": "whsec_REPLACE",
    "offline": true,
    "from": "Plant Sale <orders@verified.example>",
    "timezone": "America/Chicago"
  }
}
```

Register a Stripe test webhook at `https://your-staging-host.example/api/stripe-webhook?site_id=REPLACE_WITH_SITE_UUID` for checkout.session.completed, checkout.session.expired and charge.refunded. Set that endpoint's signing secret. Only test keys work by default. Live checkout also requires ALLOW_LIVE=true, a live key and live webhook configuration. Use a separately approved production environment. No platform fee, Stripe Connect onboarding or automatic tax calculations are enabled. Set up a verified Resend sender and test inbox. A missing or failing sender is flagged in Orders. Stripe retries paid receipt failures. Offline email failures need manual follow-up. Provider acceptance does not prove inbox delivery.

## Volunteer rehearsal and stop conditions

- Use two test buyers. Buy 3 regular Anise Hyssop and 1 jumbo on a phone, then 4 regular on a second order. Expect $13.83 and $8.64. Use Stripe test checkout and an offline reservation. Pending orders should hold stock and stay out of exports. Check Stripe confirms payment through the webhook, the browser updates, and the buyer gets one email with pickup details.
- Record offline payment only after collecting it. Verify the grower CSV, print view and paste text show 9 regular and 4 jumbo. Expect 2 regular and 3 jumbo extras. The pickup list must show exactly 7 and 1 across the two buyers. Never send buyer data to the grower.
- Cancel a separate offline reservation. Abandon a Stripe session and verify expiry releases stock. Compare pending card orders with Stripe before closing. A timed-out request without an attached Stripe session can hold stock until manually reconciled. Never cancel such a hold without checking Stripe first.
- Issue a full test refund from Stripe, then verify it leaves exports. Partial refunds are flagged and keep original quantities. Reconcile manually before ordering. Offline buttons record actions only. Mark paid orders fulfilled at pickup. Use the existing Square process for extras only if Unity approves it.
- Verify no buyer details are visible to viewers. Repeat with another site and check separate carts, access, checkout destinations and reports. Confirm all payment and order totals against Stripe and offline records. Check Cloudflare CPU and failures. Stop if any mismatch appears. Close the sale, preserve orders, keep webhooks running and switch new orders to Square only after reconciling outstanding payments.
