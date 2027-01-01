# Unity group buy • spring 2027

This branch extends platform-v3. The draft is unlisted, with a tentative June pickup and no ordering dates. Its card-only setting takes effect only when the sale opens and a merchant is configured. No provider is provisioned by this code. Use Node 24. Keep the existing Square store available through the first pickup.

## Walkthrough

The [phone storefront](docs/unity/mobile.png), [checkout](docs/unity/checkout.png) and [packing sheet](docs/unity/packing.png) show simulated orders and sample dates. The deadline in the screenshots is illustrative.

1. Choose quantities by size. The first click adds the displayed minimum. Use + for singles and Remove to clear a line. Open Filters for the garden builder.
2. Use a separate order and optional pickup label for each bag. The printed sheet includes the order number. Only the owner and admins see buyer details.
3. In Details, the pickup location plus a tentative window is enough to open once ordering dates are set. Enter the confirmed start and optional end later. Changes update the site and new receipts only. To tell prior buyers, open Emails, review the message and send it. The same tab has the buyer list download and an automatic reminder 1 to 14 days before pickup, which stays off until you choose a day. Only buyers with paid plants still to collect get these emails.
4. Under Sales → Refunds select the unavailable varieties and sizes. Review affected buyers, prior refunds, and totals. Approval closes the selected sizes to new orders. Each paid card order gets one refund per batch. A later batch excludes quantities already refunded. The app prorates each original charge cumulatively and returns the remaining payment if no plants remain.
5. Keep the page open during processing. If interrupted, open Refunds → Batch history and resume. Confirm the Stripe result before taking any manual action. Once Stripe confirms success, the app updates packing quantities and submits a buyer email when configured. Check email status separately. After 23 hours without a confirmed submission, check Resend and follow up manually. A failed email never requires another refund.
6. For partial deliveries use Orders → Shortages and refunds. This individual editor records manual adjustments only. Return offline payments yourself, record the cumulative refund including any appropriate charges, and contact the buyer. Check for unpaid, collected and previously flagged orders separately. Recheck pending payments after closing. Avoid making simultaneous adjustments in the Stripe dashboard.
7. Refresh before printing. Outstanding refunds hold exports. Fully refunded orders leave both lists. Partial refunds reduce the grower count before pack rounding and appear separately on packing sheets. Never resubmit a prior grower order when updating pickup lists. For a failed or ambiguous provider result, inspect Stripe by payment intent and refund ID before reconciling. A bank reversal after success needs manual finance review.

## Decisions before publishing

| Who | Decision |
| --- | --- |
| Barbara and Glacial Ridge | Confirm varieties, half flats, delivery date, freight, price changes and whether any jumbos need later delivery. Confirm how and when to notify buyers of the final pickup window. |
| Unity and organizer | Confirm the merchant account, who can issue refunds, who funds surplus, tax treatment and whether to recover fees. Confirm cash and check handling for extra plants at church separately. |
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

The [review CSV](drafts/unity-2027.csv) contains 231 Square listings plus Cinnamon Fern and Allegheny Serviceberry. The draft offers 201 sizes across 175 varieties, including 18 additional matches from the 2027 order form. The 15 eight-pot listings, including Wild Senna and Allegheny Serviceberry, are priced in the CSV and held for packing instructions. Another 17 lack a confirmed variety or size. Those 32 entries start inactive on a fresh site. Keep them out of the sale until confirmed. The normal nine-pot rounding for regular plants does not apply to woody stock. Confirm packing and adapt the rules before enabling that group.

Bradbury’s Monarda and New England Aster each had two source rows marked regular. We treated the higher-priced rows as jumbo. The order form lists both sizes for Monarda and only regular for New England Aster. Pale Woodland Sunflower is offered only as a jumbo, so the prior regular listing stays on hold.

### Images and review

Run `node scripts/catalog-review.mjs > review.html` to generate an offline gallery of the 50 additions for volunteers. Each of the 46 species has an iNaturalist research-grade observation with a photo marked CC0 at the time of download, December 14, 2026. The [source manifest](drafts/unity-2027-photos.json) records the observed taxon, photo and observation links, source URL and file checksum. The original medium JPEGs ship as static assets in `public/catalog/unity-2027`. These are species references. In particular, the sumac, cranberry bush and pasqueflower photos do not establish the exact nursery selection. Different sizes share an image. The remaining 183 listings retain their previous images where available. Anise Hyssop also has a CC0 photo, bringing the total to 47 distinct photos on a fresh import.

## Rehearsal setup

1. Run `npm ci`, `npm test` and `npm run build`. The tests use in-memory PostgreSQL with simulated Supabase auth/storage schemas and no cron daemon. They exercise the order routines and both draft import modes. Stripe, Supabase HTTP and Resend calls are simulated. To rebuild the CSV from the identical form use `pdftotext -layout ORDER-FORM-2027.pdf - | node scripts/price-draft.mjs > /tmp/review.csv` and compare before replacing. The parser relies on this PDF layout.
2. Use a separate Supabase staging project. Apply the timestamped SQL migrations in order, including pg_cron support. On an existing v3 staging database verify migration history and apply only missing migrations. Never run db:rebuild, the fixture seed or the v1 migration against hosted data. The seed has public test credentials. Keep the prior v1 database untouched. Verify Supabase Auth redirect URLs and SMTP. Restrict public signups during rehearsal.
3. Create the staging owner with Supabase Auth. To use the existing onboarding wizard with a signed-in owner, go to /create-site on the host without a default site, choose unity-church and leave unpublished. Use approved terms before public onboarding. If an existing Unity site is present verify the slug and owner first.
4. On a fresh, unpublished Unity site, generate SQL with `node scripts/unity-draft.mjs --seed-empty > /tmp/unity.sql`. It seeds the 233 listings, their available supplemental photos and the 201-item sale. For an existing catalog use `node scripts/unity-draft.mjs > /tmp/unity.sql`. It matches by common name, current or legacy botanical name, woody category and size, preserves existing primary images and active flags, and adds missing photo-backed entries only on unpublished sites. Check the notices for ambiguous matches. This script refuses to overwrite an existing spring draft. Review the SQL and apply only to staging. Verify counts, prices and pictures before publishing.
5. Supply the public build variables from .env.example. Set VITE_DEFAULT_SITE_SLUG to unity-church only for a dedicated host. Otherwise use /?site=unity-church and /admin?site=unity-church. A staging host can serve multiple sites by query parameter. Production subdomains use plantsalesite.com. Keep the same origin throughout card checkout so the browser retains its private receipt key.
6. For Cloudflare create a separate staging Worker with SPA assets, using the repo's Vite plugin. Set runtime secrets on the staging Worker only. From the checkout run `npm run build`, then `npx wrangler deploy --dry-run --name plantsale-staging`. After approving staging use `npx wrangler deploy --name plantsale-staging`. The default deploy script targets the original Worker. Check CPU time on checkout and webhook requests against [Workers Free limits](https://developers.cloudflare.com/workers/platform/pricing/). Static requests are free. Verify account usage and provider charges separately.
7. Render fallback uses the same variables in a Node 24 web service with build `npm ci --include=dev && npm run build`, start `npm start`, health path /healthz and the provided PORT. No Render database is required. Supabase provides Auth, Storage, PostgREST and PostgreSQL for both hosts.
8. On staging, set dates in the organizer's local timezone, confirm the displayed timezone, verify pickup details and contact email, and check the payment mode in Details. The new Unity draft defaults to Stripe. For a draft created before the group buy migration, manually set the pickup window, location, and Stripe mode. Verify any existing partial refunds in Stripe before migrating. Historical flags have no stored refund amount and need reconciliation from the provider before export. Check public site settings and scheduled open/close. Verify the owner, admin and viewer logins separately. Keep production closed during testing.

## Runtime configuration

[Where each credential goes](docs/unity/staging.md) · [Example refund review](docs/unity/refunds.png)

SUPABASE_URL must match VITE_SUPABASE_URL. SUPABASE_SERVICE_ROLE_KEY, SALE_ACCOUNTS and RESEND_API_KEY are server secrets. Never put them into VITE variables. SALE_ACCOUNTS is JSON indexed by sites.id, **not** the slug. Give each organization its own Stripe account configuration. Example with placeholders only

```json
{
  "REPLACE_WITH_SITE_UUID": {
    "origin": "https://your-staging-host.example",
    "key": "sk_test_REPLACE",
    "webhook": "whsec_REPLACE",
    "offline": false,
    "from": "Plant Sale <orders@verified.example>",
    "timezone": "America/Chicago"
  }
}
```

Register a Stripe test webhook at `https://your-staging-host.example/api/stripe-webhook?site_id=REPLACE_WITH_SITE_UUID` for checkout.session.completed, checkout.session.expired, charge.refunded, refund.created, refund.updated and refund.failed. Set that endpoint's signing secret. Only test keys work by default. Live checkout also requires ALLOW_LIVE=true, a live key and live webhook configuration. Live batch refunds additionally require ALLOW_LIVE_REFUNDS=true. Leave both flags false for staging. Use a separately approved production environment. Sales tax and service charge default to zero. Enter approved rates in Details only if both are calculated independently on the plant subtotal. Rates accept three decimal places and round each charge to cents. This does not determine tax jurisdiction or exemptions. Delivery donations stay separate. No platform fee or Stripe Connect onboarding is enabled. Set up a verified Resend sender and test inbox. A missing or failing sender is flagged in Orders. Stripe retries paid receipt failures. Offline email failures need manual follow-up. Provider acceptance does not prove inbox delivery.

## Volunteer rehearsal and stop conditions

- Use two test buyers. Buy 3 regular Anise Hyssop and 1 jumbo on a phone, then 4 regular on a second order. Expect $13.83 and $8.64. Use Stripe test checkout. To test optional reservations, use a separate rehearsal sale and enable offline payment in both Details and the matching server account. Pending orders should hold stock and stay out of exports. Check Stripe confirms payment through the webhook, the browser updates, and the buyer gets one email with pickup details.
- Record offline payment only after collecting it. Verify the grower CSV, print view and paste text show 9 regular and 4 jumbo. Expect 2 regular and 3 jumbo extras. The pickup list must show exactly 7 and 1 across the two buyers. Never send buyer data to the grower.
- Cancel a separate offline reservation. Abandon a Stripe session and verify expiry releases stock. Compare pending card orders with Stripe before closing. A timed-out request without an attached Stripe session can hold stock until manually reconciled. Never cancel such a hold without checking Stripe first.
- Issue a full test refund from Stripe, then verify it leaves exports. Test two waves of unavailable varieties in Refunds. Include one buyer in both. Interrupt the first batch, resume and verify one refund per affected order in Stripe. Compare emails, outstanding charges and both exports after each wave. Offline buttons record actions only. Mark paid orders fulfilled at pickup. Keep proposed cash and check sales of surplus at church separate from the online group buy.
- Verify no buyer details are visible to viewers. Repeat with another site and check separate carts, access, checkout destinations and reports. Confirm all payment and order totals against Stripe and offline records. Check Cloudflare CPU and failures. Stop if any mismatch appears. Close the sale, preserve orders, keep webhooks running and switch new orders to Square only after reconciling outstanding payments.
