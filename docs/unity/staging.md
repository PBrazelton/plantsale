# Unity staging credentials

Use a separate staging Supabase project, Stripe sandbox and test inboxes. Keep real values out of Git, chat, screenshots and the volunteer email. A Cloudflare login, Supabase password and database connection string are never required by the application.

## 1. Public build settings

Open [Cloudflare](https://dash.cloudflare.com/) → Workers & Pages → your staging Worker → Settings → Build → Build variables and secrets. If building locally instead, put these in the ignored `.env.local` file beside package.json **before** running `npm run build`. Changing these values requires a rebuild.

| Name | Value |
| --- | --- |
| VITE_SUPABASE_URL | Staging project URL from [Supabase](https://supabase.com/dashboard) → project → Connect |
| VITE_SUPABASE_ANON_KEY | Public publishable key or legacy anon key from Project Settings → API Keys |
| VITE_DEFAULT_SITE_SLUG | `unity-church` for a dedicated host. Leave blank for a shared host and use `/?site=unity-church` |

## 2. Private runtime settings

In the same Worker, open Settings → Variables and Secrets → Add. Use the **Secret** type for all keys and the complete SALE_ACCOUNTS value. Save and deploy to staging. Secrets stored only in the build environment are unavailable at runtime.

| Name | Value |
| --- | --- |
| SUPABASE_URL | Same URL as VITE_SUPABASE_URL |
| SUPABASE_SERVICE_ROLE_KEY | Server-only Supabase secret key or legacy service_role key from the staging project's API Keys |
| SALE_ACCOUNTS | Use `{}` for browsing only. For checkout, replace the placeholders in the JSON below, then paste the entire object as one secret without outer quotes |
| RESEND_API_KEY | [Resend](https://resend.com/api-keys) sending key. Leave unset until a verified sender and test inboxes are ready |
| ALLOW_LIVE | `false` |
| ALLOW_LIVE_REFUNDS | `false` |

```json
{
  "REPLACE_WITH_SITE_UUID": {
    "origin": "https://YOUR-STAGING-WORKER.workers.dev",
    "key": "sk_test_REPLACE",
    "webhook": "whsec_REPLACE",
    "offline": false,
    "from": "Unity Plants <orders@YOUR_VERIFIED_DOMAIN>",
    "timezone": "America/Chicago"
  }
}
```

Use the Unity row's **id** from Supabase Table Editor → sites, distinct from the Supabase project reference. Create the site first. Set origin to the exact HTTPS host used for checkout. Each organization gets its own entry and Stripe settings.

In [Stripe](https://dashboard.stripe.com/), select the sandbox, copy the test secret key from API keys, then create an event destination in Workbench → Webhooks. Use the HTTPS URL below with the same site UUID. Copy that destination’s signing secret into the webhook field.

```text
https://YOUR-STAGING-WORKER.workers.dev/api/stripe-webhook?site_id=REPLACE_WITH_SITE_UUID
```

Subscribe to `checkout.session.completed`, `checkout.session.expired`, `charge.refunded`, `refund.created`, `refund.updated` and `refund.failed`. Webhook signatures and payment metadata must match this site. The Stripe test environment can still send **real email** via Resend. Use controlled test addresses only.

## 3. Buyer email

Apply `20270101000000_buyer_emails.sql` before deploying the matching code. Pickup updates, reminders and receipts share the same `from` address and `RESEND_API_KEY`. Replies go to the site's contact email. The hourly cron trigger in `wrangler.jsonc` sends reminders and retries, and does nothing until the key is set. It runs on Cloudflare only, so a Render host sends updates but no reminders or hourly retries.

Once the key is set, this sends **real email** to every paid order on the site, including staging orders. Place staging orders with test inboxes you control. [Resend's free plan](https://resend.com/docs/knowledge-base/account-quotas-and-limits) allows 100 emails per UTC day, receipts included. Anything refused over that limit is retried hourly.

## Alternatives

- With Render, use the staging web service → Environment → Environment Variables for the same names. Rebuild after changing build values. Only the three VITE variables can be public.
- For local Vite and Wrangler, copy [.env.example](../../.env.example) to `.env.local` and [.dev.vars.example](../../.dev.vars.example) to `.dev.vars`. Both destination files are ignored by Git. Use the actual local origin and Stripe CLI forwarding secret for local webhooks.
- For deployment, follow the [rehearsal guide](../../UNITY-LAUNCH.md). Apply all missing migrations, including `20261214020000_variety_refunds.sql`, before using the new admin screen. No secrets need to be committed.
