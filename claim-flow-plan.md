# Biorama $5 Bowl Claim Flow: Research and Plan (researched Oct 18, 2026 HST)

## 1. .space prices right now (first year / renewal / WHOIS privacy)
| Registrar | 1st yr | Renewal | Privacy | Source |
|---|---|---|---|---|
| Spaceship | $0.96 (promo, 1 per customer); $1.18 per NameBeta | $13.88 (lowest found) | free | https://domainoffer.net/tld/space/spaceship , https://namebeta.com/zh/tlds/space |
| Namecheap | $0.98 | $33.28 | free | https://namebeta.com/zh/tlds/space |
| Porkbun | $1.96 (this matches Jessie's ~$1.98) | $26.26 | free | https://namebeta.com/zh/tlds/space |
| Dynadot | $2.50 | $21.62 | free | same |
| GoDaddy | $0.99 | $49.99 | free | same |
| Cloudflare | $4.99 | $25.20 | free | same |
| Hostinger | $0.99 | $32.99 | free | same |
Vercel Domains: no current .space price found. Check it in the dashboard. The registry is Radix.
Caution: sub-$1 promos are usually limited to 1 per customer or household. That works fine when each user buys their own domain. It does NOT work if Biorama buys 100 from one account. Renewals vary a lot: $13.88 at Spaceship, ~$22 at Dynadot, $26 at Porkbun, $33 at Namecheap. Point users at Spaceship or Porkbun.

## 2. How the user ends up as registrant
a) **The user buys the domain themselves (recommended).** After they pay, onboarding deep-links them to the registrar search for their name (e.g. spaceship.com or porkbun.com search). They pay the ~$1–2 and own the domain and the renewals from day one. Cost to Biorama: $0. There's no transfer lock problem because the domain is never transferred. Downside: one manual step for the user (buy the domain, then add DNS records).
b) **Registrar API, registering on their behalf with their contact details.** Namecheap's API needs 20+ domains, a $50 balance, or $50 spent in the last 2 years. There's no API fee, and you supply full Registrant/Admin/Tech/Billing contacts (https://www.namecheap.com/support/knowledgebase/article.aspx/9739/63/api-faq/ , https://www.namecheap.com/support/api/methods/domains/create/). Namecheap has no formal reseller program (https://www.namecheap.com/support/knowledgebase/article.aspx/754/63/do-you-have-a-domain-reseller-program/). Dynadot's REGISTER call takes a registrant_contact and a reseller customer_id and needs prepaid balance (https://www.dynadot.com/domain/api). Porkbun's API exists but isn't a reseller service. Problems: Biorama pays first-year cost at regular rather than promo prices (Dynadot $2.50), needs a prepaid deposit (~$50+), and the domain still sits in Biorama's registrar account. So renewals bill Biorama unless the domain is pushed. Collecting real names, addresses and phones also creates ICANN-accuracy and PII obligations. Not checked: ResellerClub/OpenSRS minimums (OpenSRS historically needed a sizable deposit), so verify before choosing them.
c) **Biorama buys, then pushes or transfers.** An account-to-account push (Namecheap/Porkbun/Dynadot) inside the same registrar is free and isn't blocked by the ICANN 60-day lock, but it only works if the user makes an account at that registrar. Moving to a different registrar is blocked for 60 days after registration. Promo pricing is 1 per customer, so 100 domains cost regular price. It also needs a manual push per domain or API support. This is the most complex option and the worst fit for "no manual steps."

## 3. Connecting the domain to the bowl
- The Vercel REST API adds a domain to a project (POST /v10/projects/{id}/domains), then you poll for verification/config status. The user sets an apex A record using the value shown on the project's domain card (often 76.76.21.21; newer projects may show e.g. 216.198.79.1) and a www CNAME to the card's target. The alternative is switching nameservers to ns1/ns2.vercel-dns.com. SSL is issued automatically. https://vercel.com/kb/guide/a-record-and-caa-with-vercel
- **Hobby: 50 domains per project.** Pro: unlimited (100k soft limit). https://vercel.com/docs/limits , https://vercel.com/docs/platforms/multi-tenant-platforms/limits . 100 bowls means 100 apex domains (200 if www is also added) in one project, which isn't possible on Hobby. Splitting across 2–4 Hobby projects is technically possible, but the guidelines treat circumventing limits as a violation.
- Multi-tenant (one project, routed by hostname) is officially supported (Vercel multi-tenant docs above).
- **Hobby is non-commercial only.** Any site that requests or processes payment, advertises a product for sale, or is paid for hosting counts as commercial (https://vercel.com/docs/limits/fair-use-guidelines). Selling $5 bowls on biorama.space and hosting paid bowls is commercial, so this needs **Pro at $20/mo** (includes $20 usage credit) (https://vercel.com/pricing).

## 4. Payment
Use a Stripe Payment Link plus a `checkout.session.completed` webhook to a Vercel function (verify the signature). That function creates the repo from bowl-template, adds the domain to the project, and provisions Rama. Fee: 2.9% + $0.30 for domestic cards, so **$0.445 on $5**. International cards add 1.5% (+$0.075) (https://stripe.com/pricing , https://stripe.com/pricing/local-payment-methods).

## Recommended plan (cheapest that's fully self-serve on Biorama's side)
1. The user pays $5 via a Stripe Payment Link with custom fields for bowl name and email.
2. The webhook function creates the bowl record. One multi-tenant Vercel project serves all bowls by hostname (no repo per bowl at first; or generate a repo from the template via GitHub API if it's needed). Rama gets configured, and the bowl goes live right away at name.biorama.space using a wildcard subdomain (needs Vercel nameservers on biorama.space).
3. Onboarding page: "Get your own .space". Deep-link to a Spaceship search (renewal $13.88) or Porkbun (matches the $1.96 figure). The user buys it in their own name and pays the ~$1–2 and all renewals. They paste the domain into the page. The function calls the Vercel API to add it and shows the exact A/CNAME records (or offers a nameserver change), then polls until it's Valid and flips the bowl to the custom domain.
Per-bowl economics for $5: Stripe $0.45, domain $0 (the user pays ~$1–2 directly), and hosting ≈ $0.20/bowl/month if Vercel Pro's $20/mo is spread across 100 bowls. Net is ≈ $4.55 before Pro. If Biorama paid for the domain instead (option b, Dynadot $2.50), net drops to ≈ $2.05 and needs a $50+ deposit.
**Automatable:** payment, bowl creation, subdomain, Rama setup, adding the domain via API, DNS verification polling, notification emails.
**Not automatable without option (b):** the user's domain purchase and DNS entry. These are 2 guided steps for the user, not BroBot steps.
**Needs Jessie's accounts or approval:** Stripe account plus Payment Link, a Vercel Pro upgrade ($20/mo) on ozone503-6682, a Vercel API token with domain scope stored as an env var, a GitHub token if per-bowl repos are wanted, and moving biorama.space nameservers to Vercel for wildcard subdomains.
**Risks:** Hobby's commercial-use ban plus its 50-domain cap together effectively force Pro. Users may fail the DNS step (mitigate with the nameserver option, clear copy, and the subdomain fallback). Promo prices change and are 1 per customer. Renewal sticker shock ($14–$50/yr depending on registrar), so state it upfront. Stripe refunds and disputes don't return the fee. If Biorama is ever the registrant (b/c), it takes on renewal and ownership liability.
