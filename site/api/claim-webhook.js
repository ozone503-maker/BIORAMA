// /api/claim-webhook — Stripe webhook for the TEST MODE claim flow
// Listens for checkout.session.completed, checks the signature with STRIPE_WEBHOOK_SECRET,
// refuses anything from live mode, then registers the simulated domain and builds the bowl.
// The browser's return from checkout does the same through /api/claim?action=confirm, so this is a backup path.
import { config, storeFor, verifyStripeSignature, settleStripeSession, json } from './_claim-lib.js';

export async function handle(req, env = process.env, deps = {}) {
  const cfg = config(env);
  if (cfg.mode !== 'test' || cfg.payments !== 'stripe-test') return json(404, { error: 'not found' });
  if (!cfg.webhookSecret) return json(503, { error: 'STRIPE_WEBHOOK_SECRET is not set' });
  const payload = await req.text();
  if (!verifyStripeSignature(payload, req.headers.get('stripe-signature'), cfg.webhookSecret, 300, deps.nowSec)) return json(400, { error: 'bad signature' });
  let ev; try { ev = JSON.parse(payload); } catch { return json(400, { error: 'bad json' }); }
  if (ev.livemode) return json(400, { error: 'live events are refused in test mode' });
  if (ev.type !== 'checkout.session.completed' && ev.type !== 'checkout.session.async_payment_succeeded') return json(200, { ignored: ev.type });
  const s = ev.data && ev.data.object;
  if (!s || s.metadata?.biorama_test !== '1') return json(200, { ignored: 'not a Biorama claim' });
  const r = await settleStripeSession(deps.store || storeFor(cfg), s, new URL(req.url).origin);
  // 200 on mismatches too, so Stripe doesn't retry something that will never match
  return json(200, r.ok ? { ok: true, bowl: r.claim.name } : { ok: false, error: r.error });
}

export async function POST(req) {
  try { return await handle(req); }
  catch (e) { console.error('claim webhook error', e && e.message); return json(500, { error: 'webhook failed' }); }
}
