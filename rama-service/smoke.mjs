import { readFileSync } from 'node:fs';
for (const l of readFileSync('.env.local','utf8').split('\n')) { const m = l.match(/^([A-Z_]+)="?(.*?)"?$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2]; }
Object.assign(process.env, { RAMA_SITE_KEY: 'local-test-key-0123456789abcdef', RAMA_MODEL_PROVIDER: 'openai-compatible', RAMA_MODEL_KEY: process.env.XAI_API_KEY, RAMA_MODEL: process.env.M || 'grok-4.7', RAMA_MODEL_BASE_URL: 'https://api.x.ai/v1' });
const { POST, GET } = await import('./api/rama.js');
const H = { authorization: 'Bearer local-test-key-0123456789abcdef', 'x-owner-github': 'smoke-test', 'content-type': 'application/json' };
const call = async (method, action, body, h = H) => { const r = await (method === 'POST' ? POST : GET)(new Request(`http://x/api/rama?bowl=garden&action=${action}`, { method, headers: h, body: body && JSON.stringify(body) })); return [r.status, await r.text()]; };
console.log('nokey', (await call('GET', 'state', null, { 'x-owner-github': 'x' }))[0]);
console.log('urlkey', (await (GET)(new Request('http://x/api/rama?bowl=garden&action=state&key=abc')).then(r=>r.status)));
let [s, t] = await call('POST', 'handoff', { owner_name: 'Kai', bowl_domain: 'garden.space', variant: 'Writing garden' }); console.log('handoff', s, t.slice(0,200));
[s, t] = await call('POST', 'messages', { type: 'taste.set', fields: { tone: 'plain, warm, a little funny', aesthetic: 'cozy garden' } }); console.log('taste', s, JSON.parse(t).messages[0].text.slice(0,80));
let t0 = Date.now(); [s, t] = await call('POST', 'messages', { type: 'say', text: process.env.P || 'Write a post about my garden in my voice' }); const j = JSON.parse(t); if(!j.messages){console.log('RAW',s,t.slice(0,300));process.exit(1)}
console.log('model', s, ((Date.now()-t0)/1000).toFixed(1)+'s', JSON.stringify(j.messages.map(m => m.type + ': ' + (m.text||'').slice(0, 200))));
const p = j.messages.find(m => m.type === 'proposal');
if (p) { [s, t] = await call('POST', 'messages', { type: 'approve', proposal_id: p.proposal_id }); console.log('approve', s, JSON.parse(t).messages.map(m => m.type + ': ' + m.text.slice(0, 100)), JSON.parse(t).state.bucket.text); }
[s, t] = await call('GET', 'events'); console.log('events', s, t.slice(0, 300).replace(/\n/g, ' | '));
[s, t] = await call('POST', 'messages', { type: 'undo' }); console.log('undo', s, JSON.parse(t).messages[0].text.slice(0, 90));
