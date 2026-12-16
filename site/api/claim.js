// /api/claim — the bowl claim flow, TEST MODE ONLY (see CLAIM-TEST-MODE.md)
//   GET  ?action=config                     is the flow on, and which checkout runs
//   GET  ?action=check&name=x               is x.space free (simulated registry)
//   GET  ?action=status&name=x&id=<claim>   the claim, for its owner
//   POST ?action=start    {name, owner_name, id?}            hold the name, open a test checkout
//   POST ?action=fakepay  {name, id}                         built-in fake checkout (only when no Stripe test key is set)
//   POST ?action=confirm  {session_id}                       Stripe test checkout came back paid
//   POST ?action=details  {name, id, owner_name, tagline, bio, feel}   rebuild the bowl with the owner's words
import {
  config, storeFor, checkName, normalizeName, newClaimId, refOf, sameRef, provision, buildBowl, cleanDetails,
  publicClaim, stripeCreateSession, stripeGetSession, settleStripeSession, json, limited, PRICE_CENTS, RENEWAL_NOTE,
} from './_claim-lib.js';

const MAX_BODY = 8 * 1024;

export async function handle(req, env = process.env, deps = {}) {
  const cfg = config(env);
  const store = deps.store || storeFor(cfg);
  const fetchImpl = deps.fetch || fetch;
  const url = new URL(req.url);
  const origin = url.origin;
  const action = url.searchParams.get('action') || '';

  if (action === 'config') {
    return json(200, cfg.mode === 'test'
      ? { mode: 'test', payments: cfg.payments, price: PRICE_CENTS / 100, renewal: RENEWAL_NOTE, problem: cfg.problem }
      : { mode: 'off' });
  }
  if (cfg.mode !== 'test') return json(404, { error: 'The claim flow is not switched on here' });
  if (limited(req, action === 'check' ? 90 : 30)) return json(429, { error: 'Slow down a little and try again in a minute' }, { 'retry-after': '60' });

  if (req.method === 'GET') {
    if (action === 'check') return json(200, await checkName(store, url.searchParams.get('name')));
    if (action === 'status') {
      const c = await store.getClaim(normalizeName(url.searchParams.get('name')));
      const id = url.searchParams.get('id') || '';
      if (!c || !id || !sameRef(c.ref, refOf(id))) return json(404, { error: 'No claim found for this browser' });
      return json(200, { claim: publicClaim(c) });
    }
    return json(404, { error: 'not found' });
  }
  if (req.method !== 'POST') return json(405, { error: 'method not allowed' });
  const o = req.headers.get('origin');
  if (o && o !== origin) return json(403, { error: 'cross-site request refused' });
  const raw = await req.text();
  if (raw.length > MAX_BODY) return json(413, { error: 'too large' });
  let body; try { body = JSON.parse(raw || '{}'); } catch { return json(400, { error: 'bad json' }); }

  if (action === 'start') {
    if (cfg.payments === 'blocked') return json(503, { error: cfg.problem });
    const name = normalizeName(body.name);
    const prev = await store.getClaim(name);
    const mine = prev && prev.status === 'pending' && body.id && sameRef(prev.ref, refOf(body.id));
    if (!mine) {
      const chk = await checkName(store, name);
      if (!chk.available) return json(409, { error: chk.reason, check: chk });
    }
    const id = mine ? body.id : newClaimId();
    const claim = { name, domain: name + '.space', ref: refOf(id), status: 'pending', created_at: new Date().toISOString(), details: cleanDetails({ owner_name: body.owner_name || (mine && prev.details?.owner_name) }), test_mode: true };
    let checkout_url;
    if (cfg.payments === 'stripe-test') {
      let s;
      try { s = await stripeCreateSession(cfg, claim, origin, fetchImpl); }
      catch (e) { console.error('stripe session failed', e.message); return json(502, { error: "Couldn't open the test checkout just now" }); }
      claim.checkout = { provider: 'stripe-test', session: s.id };
      checkout_url = s.url;
    } else {
      claim.checkout = { provider: 'fake' };
      checkout_url = `/claim-test-checkout?bowl=${name}#claim=${id}`;
    }
    await store.putClaim(claim);
    return json(200, { id, name, domain: claim.domain, checkout_url, payments: cfg.payments });
  }

  if (action === 'fakepay') {
    if (cfg.payments !== 'fake') return json(404, { error: 'The fake checkout is off because a Stripe test key is set' });
    const c = await store.getClaim(normalizeName(body.name));
    if (!c || !body.id || !sameRef(c.ref, refOf(body.id))) return json(404, { error: 'No claim found for this checkout' });
    await provision(store, c, { origin, payment: { provider: 'fake', amount: PRICE_CENTS } });
    return json(200, { claim: publicClaim(c), next: `/claim?step=4&bowl=${c.name}` });
  }

  if (action === 'confirm') {
    if (cfg.payments !== 'stripe-test') return json(404, { error: 'Stripe test mode is not set up here' });
    let session;
    try { session = await stripeGetSession(cfg, String(body.session_id || ''), fetchImpl); }
    catch (e) { return json(400, { error: e.message }); }
    const r = await settleStripeSession(store, session, origin);
    if (!r.ok) return json(r.status, { error: r.error });
    return json(200, { claim: publicClaim(r.claim) });
  }

  if (action === 'details') {
    const c = await store.getClaim(normalizeName(body.name));
    if (!c || !body.id || !sameRef(c.ref, refOf(body.id))) return json(404, { error: 'No claim found for this browser' });
    if (c.status !== 'paid') return json(409, { error: 'Finish the test checkout first' });
    c.details = { ...c.details, ...Object.fromEntries(Object.entries(cleanDetails(body)).filter(([, v]) => v)) };
    if (c.registration && c.details.owner_name) c.registration.registrant = c.details.owner_name;
    await buildBowl(store, c, origin);
    await store.putClaim(c);
    return json(200, { claim: publicClaim(c) });
  }

  return json(404, { error: 'not found' });
}

async function run(req) {
  try { return await handle(req); }
  catch (e) { console.error('claim error', e && e.message); return json(500, { error: 'Something went wrong on our side' }); }
}
export const GET = run;
export const POST = run;
