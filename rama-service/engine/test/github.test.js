// The GitHub backend and the model planner, checked against fake transports.
// These prove the request shapes. They are not a live run against GitHub.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { GitHubRepo, appJwt } from '../src/backends/github.js';
import { ModelPlanner, parseModelPlan } from '../src/model.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = privateKey.export({ type: 'pkcs1', format: 'pem' });

test('app JWT is RS256, short-lived, issued by the app', () => {
  const now = 1_800_000_000;
  const jwt = appJwt(12345, pem, now);
  const [h, p, s] = jwt.split('.');
  const payload = JSON.parse(Buffer.from(p, 'base64url').toString());
  assert.deepEqual(JSON.parse(Buffer.from(h, 'base64url').toString()), { alg: 'RS256', typ: 'JWT' });
  assert.equal(payload.iss, '12345');
  assert.ok(payload.exp - payload.iat <= 600);
  const v = createVerify('RSA-SHA256');
  v.update(`${h}.${p}`);
  assert.ok(v.verify(publicKey, Buffer.from(s, 'base64url')));
});

function fakeGitHub() {
  const calls = [];
  const fetchImpl = async (url, opts = {}) => {
    const body = opts.body ? JSON.parse(opts.body) : null;
    calls.push({ url, method: opts.method || 'GET', body, auth: opts.headers && opts.headers.Authorization });
    const ok = (data, status = 200) => ({ ok: true, status, json: async () => data });
    if (url.endsWith('/access_tokens')) return ok({ token: 'ghs_test', expires_at: new Date(Date.now() + 3600e3).toISOString() }, 201);
    if (url.includes('/git/ref/heads/main')) return ok({ object: { sha: 'head1' } });
    if (url.includes('/git/commits/head1')) return ok({ sha: 'head1', tree: { sha: 'tree1' }, message: 'x' });
    if (url.endsWith('/git/blobs')) return ok({ sha: 'blob' + calls.length }, 201);
    if (url.endsWith('/git/trees')) return ok({ sha: 'tree2' }, 201);
    if (url.endsWith('/git/commits')) return ok({ sha: 'commit2' }, 201);
    if (url.includes('/git/refs/heads/main')) return ok({ object: { sha: 'commit2' } });
    if (url.includes('/rules/branches/main')) return ok([{ type: 'non_fast_forward' }, { type: 'deletion' }, { type: 'pull_request' }]);
    return { ok: false, status: 404, json: async () => ({}) };
  };
  return { calls, fetchImpl };
}

test('installation token is narrowed to one repo and contents + metadata only', async () => {
  const { calls, fetchImpl } = fakeGitHub();
  const gh = new GitHubRepo({ appId: 1, privateKey: pem, installationId: 99, owner: 'kai', repo: 'bowl', fetchImpl });
  await gh.headSha();
  const tok = calls.find((c) => c.url.endsWith('/app/installations/99/access_tokens'));
  assert.deepEqual(tok.body, { repositories: ['bowl'], permissions: { contents: 'write', metadata: 'read' } });
  await gh.headSha();
  assert.equal(calls.filter((c) => c.url.endsWith('/access_tokens')).length, 1, 'token is reused until near expiry');
});

test('commit: blobs, tree on the current head, fast-forward only', async () => {
  const { calls, fetchImpl } = fakeGitHub();
  const gh = new GitHubRepo({ appId: 1, privateKey: pem, installationId: 99, owner: 'kai', repo: 'bowl', fetchImpl });
  const { sha } = await gh.commit([{ path: 'theme.css', content: ':root{}' }, { path: 'content/posts/old.md', content: null }], 'Rama: test');
  assert.equal(sha, 'commit2');
  const tree = calls.find((c) => c.url.endsWith('/git/trees'));
  assert.equal(tree.body.base_tree, 'tree1');
  assert.deepEqual(tree.body.tree[1], { path: 'content/posts/old.md', mode: '100644', type: 'blob', sha: null });
  const commit = calls.find((c) => c.url.endsWith('/git/commits') && c.method === 'POST');
  assert.deepEqual(commit.body.parents, ['head1']);
  const ref = calls.find((c) => c.method === 'PATCH');
  assert.deepEqual(ref.body, { sha: 'commit2', force: false });
  assert.ok(calls.filter((c) => c.url.includes('api.github.com/repos')).every((c) => c.auth === 'Bearer ghs_test'));
});

test('protections are read with metadata access and need both rules', async () => {
  const { fetchImpl } = fakeGitHub();
  const gh = new GitHubRepo({ appId: 1, privateKey: pem, installationId: 99, owner: 'kai', repo: 'bowl', fetchImpl });
  assert.deepEqual(await gh.protections(), { nonFastForward: true, deletion: true, defaultBranch: 'main' });
});

test('model planner: instructions come from the bowl\'s own agent files', async () => {
  let sent;
  const fetchImpl = async (url, opts) => {
    sent = { url, headers: opts.headers, body: JSON.parse(opts.body) };
    return { ok: true, json: async () => ({ content: [{ type: 'text', text: '{"type":"change","summary":"Darker.","kinds":["theme.colors"],"changes":[{"path":"theme.css","content":":root{}","plain":"x"}]}' }] }) };
  };
  const files = { 'agent/persona.md': 'I am Rama.', 'agent/standing-orders.md': 'Orders.', 'agent/boundaries.md': '- "Never use pink."' };
  const ctx = { read: async (p) => files[p] || null, posts: async () => [], now: () => new Date(), lastRamaChange: null };
  const planner = new ModelPlanner({ provider: 'anthropic', apiKey: 'k', model: 'claude-sonnet-5-5', fetchImpl });
  const plan = await planner.plan('make it darker', ctx);
  assert.equal(plan.type, 'change');
  assert.equal(sent.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(sent.headers['anthropic-version'], '2023-06-01');
  assert.match(sent.body.system, /=== agent\/persona.md ===\nI am Rama\./);
  assert.match(sent.body.system, /Never use pink/);
  assert.match(sent.body.messages[0].content, /make it darker/);
});

test('model output that isn\'t a clean plan becomes one plain question', () => {
  assert.equal(parseModelPlan('sure thing!').type, 'clarify');
  assert.equal(parseModelPlan('{"type":"change","changes":[]}').type, 'clarify');
  assert.equal(parseModelPlan('```json\n{"type":"reply","text":"hi"}\n```').text, 'hi');
});
