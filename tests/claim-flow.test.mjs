// Tests for the test-mode claim flow. Run from the repo root: node --test tests/
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as lib from '../site/api/_claim-lib.js';
import { handle as claim } from '../site/api/claim.js';
import { handle as webhook } from '../site/api/claim-webhook.js';
import { handle as bowl } from '../site/api/test-bowl.js';

lib.setSiteRoot(join(dirname(fileURLToPath(import.meta.url)), '..', 'site'));
const ORIGIN = 'https://preview.example';
const TEST = { BIORAMA_CLAIM_MODE: 'test' };
const STRIPE = { ...TEST, STRIPE_SECRET_KEY: 'sk_test_abc123', STRIPE_WEBHOOK_SECRET: 'whsec_test' };
let store;
beforeEach(() => { store = lib.memoryStore(); store._reset(); lib._resetLimits(); });

const get = (h, path, env, deps = {}) => h(new Request(ORIGIN + path), env, { store, ...deps });
const post = (h, path, body, env, deps = {}, headers = {}) => h(new Request(ORIGIN + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ORIGIN, ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) }), env, { store, ...deps });
const j = async (r) => ({ status: r.status, body: await r.json() });

test('flow is off unless BIORAMA_CLAIM_MODE=test', async () => {
  assert.deepEqual((await j(await get(claim, '/api/claim?action=config', {}))).body, { mode: 'off' });
  assert.equal((await get(claim, '/api/claim?action=check&name=kai', {})).status, 404);
  assert.equal((await post(claim, '/api/claim?action=start', { name: 'kai' }, {})).status, 404);
  assert.equal((await get(bowl, '/api/test-bowl?name=kai', {})).status, 404);
});

test('live Stripe keys are refused', async () => {
  const c = await j(await get(claim, '/api/claim?action=config', { ...TEST, STRIPE_SECRET_KEY: 'sk_live_xyz' }));
  assert.equal(c.body.payments, 'blocked');
  const r = await j(await post(claim, '/api/claim?action=start', { name: 'tidepool' }, { ...TEST, STRIPE_SECRET_KEY: 'sk_live_xyz' }));
  assert.equal(r.status, 503);
  assert.equal(lib.config({ ...TEST, STRIPE_SECRET_KEY: 'sk_live_xyz' }).stripeKey, '');
});

test('name rules and the simulated registry', async () => {
  const chk = async (n) => (await j(await get(claim, '/api/claim?action=check&name=' + encodeURIComponent(n), TEST))).body;
  assert.equal((await chk('Tidepool.space')).available, true);
  assert.equal((await chk('Tidepool.space')).domain, 'tidepool.space');
  assert.equal((await chk('a')).available, false);
  assert.equal((await chk('-bad')).available, false);
  assert.equal((await chk('xn--abc')).available, false);
  assert.equal((await chk('has space')).available, false);
  assert.match((await chk('google')).reason, /simulated/);
  assert.match((await chk('rama')).reason, /Biorama/);
  assert.match((await chk('shock-bot')).reason, /BroBot/);
});

test('fake checkout: claim, pay, get a simulated domain and a live test bowl', async () => {
  const s = await j(await post(claim, '/api/claim?action=start', { name: 'tidepool', owner_name: 'Kai <b>' }, TEST));
  assert.equal(s.status, 200);
  assert.equal(s.body.payments, 'fake');
  assert.match(s.body.checkout_url, /^\/claim-test-checkout\?bowl=tidepool#claim=[a-f0-9]{36}$/);
  const id = s.body.id;
  // the stored record never keeps the id itself
  assert.ok(!JSON.stringify(await store.getClaim('tidepool')).includes(id));
  // held while pending
  assert.match((await j(await get(claim, '/api/claim?action=check&name=tidepool', TEST))).body.reason, /checking out/);
  // someone else can't start it, the holder can restart
  assert.equal((await post(claim, '/api/claim?action=start', { name: 'tidepool' }, TEST)).status, 409);
  assert.equal((await post(claim, '/api/claim?action=start', { name: 'tidepool', id }, TEST)).status, 200);
  // wrong id can't pay
  assert.equal((await post(claim, '/api/claim?action=fakepay', { name: 'tidepool', id: 'nope' }, TEST)).status, 404);
  const p = await j(await post(claim, '/api/claim?action=fakepay', { name: 'tidepool', id }, TEST));
  assert.equal(p.status, 200);
  assert.equal(p.body.claim.status, 'paid');
  assert.equal(p.body.claim.registration.simulated, true);
  assert.equal(p.body.claim.registration.registrant, 'Kai <b>');
  assert.equal(p.body.claim.bowl.url, '/test-bowls/tidepool/');
  assert.equal(p.body.next, '/claim?step=4&bowl=tidepool');
  // paying twice changes nothing
  const again = await j(await post(claim, '/api/claim?action=fakepay', { name: 'tidepool', id }, TEST));
  assert.equal(again.body.claim.paid_at, p.body.claim.paid_at);
  // taken now
  assert.match((await j(await get(claim, '/api/claim?action=check&name=tidepool', TEST))).body.reason, /already been claimed/);
  // status needs the id
  assert.equal((await get(claim, '/api/claim?action=status&name=tidepool&id=nope', TEST)).status, 404);
  assert.equal((await j(await get(claim, '/api/claim?action=status&name=tidepool&id=' + id, TEST))).body.claim.domain, 'tidepool.space');
  // the bowl is served, placeholders filled and escaped
  const page = await get(bowl, '/api/test-bowl?name=tidepool&file=index.html', TEST);
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /text\/html/);
  assert.equal(page.headers.get('x-robots-tag'), 'noindex');
  const html = await page.text();
  assert.ok(!html.includes('{{'));
  assert.ok(html.includes('Kai &lt;b&gt;'));
  assert.ok(html.includes('Test mode bowl'));
  const wk = JSON.parse(await (await get(bowl, '/api/test-bowl?name=tidepool&file=.well-known/biorama.json', TEST)).text());
  assert.equal(wk.bowl.domain, 'tidepool.space');
  assert.equal((await get(bowl, '/api/test-bowl?name=tidepool&file=../../etc/passwd', TEST)).status, 404);
  const all = await j(await get(bowl, '/api/test-bowl?name=tidepool&file=__all', TEST));
  assert.equal(Object.keys(all.body.files).length, 12);
  // details rebuild the bowl
  const d = await j(await post(claim, '/api/claim?action=details', { name: 'tidepool', id, owner_name: 'Kai', tagline: 'Quiet writing garden', bio: 'Tide notes' }, TEST));
  assert.equal(d.status, 200);
  const html2 = await (await get(bowl, '/api/test-bowl?name=tidepool', TEST)).text();
  assert.ok(html2.includes('Quiet writing garden') && html2.includes('Tide notes'));
  assert.equal(d.body.claim.registration.registrant, 'Kai');
});

test('details before paying is refused', async () => {
  const s = await j(await post(claim, '/api/claim?action=start', { name: 'lavalab' }, TEST));
  assert.equal((await post(claim, '/api/claim?action=details', { name: 'lavalab', id: s.body.id, tagline: 'x' }, TEST)).status, 409);
});

test('cross-site posts are refused', async () => {
  const r = await post(claim, '/api/claim?action=start', { name: 'tidepool' }, TEST, {}, { origin: 'https://evil.example' });
  assert.equal(r.status, 403);
});

function fakeStripe() {
  const sessions = new Map(); const calls = [];
  const f = async (url, opts = {}) => {
    calls.push({ url, opts });
    assert.equal(opts.headers.authorization, 'Bearer sk_test_abc123');
    if (opts.method === 'POST') {
      const p = new URLSearchParams(opts.body);
      const s = { id: 'cs_test_' + (sessions.size + 1), url: 'https://checkout.stripe.com/c/pay/x', livemode: false, payment_status: 'unpaid', amount_total: Number(p.get('line_items[0][price_data][unit_amount]')), metadata: { bowl: p.get('metadata[bowl]'), claim_ref: p.get('metadata[claim_ref]'), biorama_test: p.get('metadata[biorama_test]') }, success_url: p.get('success_url') };
      sessions.set(s.id, s);
      return new Response(JSON.stringify(s), { status: 200 });
    }
    const s = sessions.get(url.split('/').pop());
    return new Response(JSON.stringify(s || { error: { message: 'No such session' } }), { status: s ? 200 : 404 });
  };
  return { f, sessions, calls };
}

test('Stripe test mode: start, return from checkout, confirm', async () => {
  const st = fakeStripe();
  const s = await j(await post(claim, '/api/claim?action=start', { name: 'moonroom', owner_name: 'Ana' }, STRIPE, { fetch: st.f }));
  assert.equal(s.status, 200);
  assert.equal(s.body.checkout_url, 'https://checkout.stripe.com/c/pay/x');
  const sess = st.sessions.get('cs_test_1');
  assert.equal(sess.amount_total, 9900);
  assert.equal(sess.success_url, ORIGIN + '/claim?step=4&bowl=moonroom&paid={CHECKOUT_SESSION_ID}');
  // fake checkout is off when Stripe is on
  assert.equal((await post(claim, '/api/claim?action=fakepay', { name: 'moonroom', id: s.body.id }, STRIPE)).status, 404);
  // not paid yet
  assert.equal((await post(claim, '/api/claim?action=confirm', { session_id: 'cs_test_1' }, STRIPE, { fetch: st.f })).status, 402);
  // only test sessions are looked up
  assert.equal((await post(claim, '/api/claim?action=confirm', { session_id: 'cs_live_1' }, STRIPE, { fetch: st.f })).status, 400);
  sess.payment_status = 'paid';
  const c = await j(await post(claim, '/api/claim?action=confirm', { session_id: 'cs_test_1' }, STRIPE, { fetch: st.f }));
  assert.equal(c.status, 200);
  assert.equal(c.body.claim.status, 'paid');
  assert.equal(c.body.claim.payment.provider, 'stripe-test');
  // a live session is refused even if it somehow appears
  sess.livemode = true;
  const store2 = lib.memoryStore();
  const r = await lib.settleStripeSession(store2, sess, ORIGIN);
  assert.equal(r.ok, false);
});

const sign = (payload, secret, t) => `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex')}`;

test('webhook: signature checked, live events refused, paid claim provisioned', async () => {
  const st = fakeStripe();
  const s = await j(await post(claim, '/api/claim?action=start', { name: 'webhooked' }, STRIPE, { fetch: st.f }));
  const sess = { ...st.sessions.get('cs_test_1'), payment_status: 'paid' };
  const ev = JSON.stringify({ type: 'checkout.session.completed', livemode: false, data: { object: sess } });
  const now = 1_800_000_000;
  const wh = (payload, sig, env = STRIPE) => webhook(new Request(ORIGIN + '/api/claim-webhook', { method: 'POST', headers: { 'stripe-signature': sig }, body: payload }), env, { store, nowSec: now });
  assert.equal((await wh(ev, sign(ev, 'whsec_wrong', now))).status, 400);
  assert.equal((await wh(ev, sign(ev, 'whsec_test', now - 1000))).status, 400); // too old
  const live = JSON.stringify({ type: 'checkout.session.completed', livemode: true, data: { object: sess } });
  assert.equal((await wh(live, sign(live, 'whsec_test', now))).status, 400);
  assert.equal((await wh(ev, sign(ev, 'whsec_test', now), TEST)).status, 404); // off without Stripe
  const ok = await j(await wh(ev, sign(ev, 'whsec_test', now)));
  assert.deepEqual(ok.body, { ok: true, bowl: 'webhooked' });
  assert.equal((await store.getClaim('webhooked')).status, 'paid');
  assert.ok(await store.getBowl('webhooked'));
  // a forged ref doesn't match
  const forged = JSON.stringify({ type: 'checkout.session.completed', livemode: false, data: { object: { ...sess, metadata: { ...sess.metadata, bowl: 'other', claim_ref: 'x' } } } });
  assert.equal((await j(await wh(forged, sign(forged, 'whsec_test', now)))).body.ok, false);
  void s;
});
