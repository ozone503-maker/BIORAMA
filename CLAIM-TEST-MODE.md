# Bowl claim flow, test mode

Someone can claim a bowl on /claim, go through a checkout and get their own .space address, without any real charge and without buying a real domain

## What happens

1. Step 3 of /claim shows a name box instead of the email button
2. Typing a name checks it against a simulated .space registry: BroBot names, Biorama's own names and a short list of famous names count as taken, and so does any bowl already claimed in test mode
3. "Claim yourname.space for $99 (test)" holds the name for 30 minutes and opens a checkout
   - With a Stripe test key: a real Stripe Checkout page in test mode, paid with the test card 4242 4242 4242 4242
   - With no Stripe key: a pretend checkout page on the site with a Pay button, no card at all
4. When the checkout comes back paid, the server
   - writes a simulated domain registration in the owner's name (first year included, renewal about $22 a year, the DNS records it would point at Vercel). Nothing is bought
   - builds the bowl from `site/bowl-template/` with the owner's details and serves it at `/test-bowls/<name>/` with a "Test mode bowl" bar and a noindex header
5. Back on /claim the name is locked in step 4, and step 7 links to the live test bowl and offers it as a zip
6. "Build it" in step 6 rebuilds the hosted test bowl with the owner's tagline and words

Repo and hosting in the owner's own GitHub and Vercel are skipped in test mode. That part needs their accounts and is the next piece for live mode

## Safety rails

- The whole flow is off unless `BIORAMA_CLAIM_MODE=test`. With it off, /claim keeps the email button and every claim endpoint answers 404, so merging this changes nothing until the env var is set
- A live Stripe key (`sk_live_...`) is refused. Only `sk_test_` or `rk_test_` keys work, and live sessions or live webhook events are rejected
- No live mode exists in this code. Real payments and real domain registration are not built
- Stored claims hold no email, card or address (Stripe keeps those). The secret claim id stays in the claimer's browser; the store only keeps its hash
- Claims and bowls are saved in Vercel Blob under `claims-test/`, apart from the news files

## Setup on Vercel

Set these on the Vercel project that serves the site. Putting them on the Preview environment only keeps them off biorama.space

| Env var | Needed | What it is |
|---|---|---|
| `BIORAMA_CLAIM_MODE` | yes | `test` switches the flow on |
| `BLOB_READ_WRITE_TOKEN` | yes | Vercel Blob token. The news service already uses Blob, so this may be set. Without it the flow refuses to start on Vercel |
| `STRIPE_SECRET_KEY` | optional | Stripe test secret key, starts `sk_test_`. Leave it out to use the pretend checkout |
| `STRIPE_WEBHOOK_SECRET` | optional | Signing secret of a Stripe test webhook, starts `whsec_` |

Stripe webhook (optional, a backup to the return page): in Stripe's test mode, add an endpoint `https://<your deployment>/api/claim-webhook` for the event `checkout.session.completed`, then copy its signing secret into `STRIPE_WEBHOOK_SECRET`. Preview deployments behind Vercel's login won't receive it; the return page still finishes the claim

## Files

- `site/api/claim.js` the claim API (config, name check, start, pretend pay, Stripe confirm, details)
- `site/api/claim-webhook.js` Stripe test webhook
- `site/api/test-bowl.js` serves `/test-bowls/<name>/`
- `site/api/_claim-lib.js` shared code: names, simulated registry, storage, bowl build, Stripe test calls
- `site/claim-flow.js` the browser side, loaded by `site/claim.html`
- `site/claim-test-checkout.html` the pretend checkout
- `tests/claim-flow.test.mjs` run with `node --test tests/claim-flow.test.mjs`
