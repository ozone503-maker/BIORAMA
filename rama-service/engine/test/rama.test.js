import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rama, MemoryLedger, BUCKET_TOTAL } from '../src/rama.js';
import { ScriptedPlanner } from '../src/planner.js';
import { MemoryRepo } from '../src/backends/memory.js';
import { parseTaste, parseBoundaries } from '../src/agentfiles.js';
import { bowlFiles, texts, types, first, fixedClock } from './helpers.js';

function setup(opts = {}) {
  const repo = new MemoryRepo(bowlFiles(), opts.repo);
  const ledger = new MemoryLedger();
  const rama = new Rama({ bowlId: 'kai', repo, planner: opts.planner || new ScriptedPlanner(), ledger, now: fixedClock() });
  return { repo, ledger, rama, say: (text) => rama.message({ type: 'say', text }) };
}

const feedOf = async (repo) => JSON.parse(await repo.readFile('feed.json'));

test('handoff: Rama introduces himself and checks the repo is protected', async () => {
  const { rama } = setup();
  const r = await rama.handoff({ owner_name: 'Kai', bowl_domain: 'kai.space', variant: 'Writing garden' });
  assert.match(texts(r), /I'm Rama/);
  assert.equal(r.state.protections, 'ok');
  assert.equal(r.state.show_before_apply, true);
  assert.deepEqual(r.state.bucket, { used: 0, total: BUCKET_TOTAL, text: `0 of ${BUCKET_TOTAL} actions used` });
});

test('unprotected repo: Rama refuses to touch anything', async () => {
  const { rama, repo, say } = setup({ repo: { protections: { nonFastForward: false, deletion: true } } });
  const r = await rama.handoff({ owner_name: 'Kai', bowl_domain: 'kai.space' });
  assert.equal(first(r, 'error').code, 'unprotected_repo');
  const before = repo.commits.length;
  const r2 = await say('make the background darker');
  assert.equal(first(r2, 'error').code, 'unprotected_repo');
  assert.equal(repo.commits.length, before);
});

test('show-before-apply: propose, approve, commit with a visible action count', async () => {
  const { rama, repo, say } = setup();
  const originalCss = await repo.readFile('theme.css');
  const r = await say('make the background darker');
  const p = first(r, 'proposal');
  assert.ok(p, 'expected a proposal');
  assert.deepEqual(p.buttons, ['approve', 'adjust', 'cancel']);
  assert.equal(await repo.readFile('theme.css'), originalCss, 'nothing applied before approval');
  assert.match(texts(r), /how should the bowl feel/, 'asks about taste once');

  const a = await rama.message({ type: 'approve', proposal_id: p.proposal_id });
  const applied = first(a, 'applied');
  assert.ok(applied.commit);
  assert.equal(applied.bucket.text, `1 of ${BUCKET_TOTAL} actions used`);
  assert.notEqual(await repo.readFile('theme.css'), originalCss);
  assert.match(repo.head.message, /Rama-Action: 1\/150/);

  const again = await say('make the background lighter');
  assert.doesNotMatch(texts(again), /how should the bowl feel/, 'never re-asks');
});

test('cancel and adjust leave the bowl untouched and cost nothing', async () => {
  const { rama, repo, say } = setup();
  const before = repo.commits.length;
  let p = first(await say('make the accent purple'), 'proposal');
  const afterAsk = repo.commits.length; // the one-time "asked" note in taste.md
  await rama.message({ type: 'cancel', proposal_id: p.proposal_id });
  p = first(await say('make the accent purple'), 'proposal');
  const adj = await rama.message({ type: 'adjust', proposal_id: p.proposal_id, text: 'make the accent pink' });
  assert.match(first(adj, 'proposal').summary, /pink/);
  assert.equal(repo.commits.length, afterAsk);
  assert.ok(afterAsk - before <= 1);
  assert.equal((await rama.message({ type: 'bucket.get' })).state.bucket.used, 0);
});

test('undo: reverts exactly the last change, free, with the agreed wording', async () => {
  const { rama, repo, say } = setup();
  await say('just do it');
  const originalCss = await repo.readFile('theme.css');
  const r = await say('make the accent pink');
  assert.equal(types(r)[0], 'applied');
  const u = await say('undo that');
  const rev = first(u, 'reverted');
  assert.match(rev.text, /^Reverted\. The bowl is back to how it was before my change: make your accent color pink\.$/);
  assert.equal(await repo.readFile('theme.css'), originalCss);
  assert.equal(u.state.bucket.used, 1, 'undo costs nothing');
  const u2 = await say('undo that');
  assert.equal(first(u2, 'error').code, 'nothing_to_undo', 'an undone change is not undone twice');
});

test('undo asks first when the owner edited the same file afterwards', async () => {
  const { repo, say } = setup();
  await say('just do it');
  await say('make the accent pink');
  await repo.ownerCommit([{ path: 'theme.css', content: (await repo.readFile('theme.css')) + '\n/* my own edit */\n' }], 'owner tweak');
  const u = await say('undo that');
  assert.equal(first(u, 'error').code, 'undo_conflict');
  const u2 = await say('undo anyway');
  assert.ok(first(u2, 'reverted'));
});

test('posts: drafts stay out of the feed, sharing puts plain text in', async () => {
  const { repo, say } = setup();
  await say('just do it');
  const r = await say('post: The mulberries came in early this year. Purple hands all week.');
  assert.equal(first(r, 'applied').changes.some((c) => c.path === 'feed.json'), false, 'a draft does not touch the public feed');
  let feed = await feedOf(repo);
  assert.equal(feed.items.some((i) => /mulberries/i.test(i.title)), false, 'draft is not broadcast');
  assert.ok(feed.items.every((i) => i.shared === true && !('content_html' in i)));

  await say('share it');
  feed = await feedOf(repo);
  const item = feed.items.find((i) => /mulberries/i.test(i.title));
  assert.ok(item, 'shared post is in the feed');
  assert.match(item.content_text, /Purple hands/);

  await say('unshare that post');
  feed = await feedOf(repo);
  assert.equal(feed.items.some((i) => /mulberries/i.test(i.title)), false);
});

test('a planner can never slip an unshared post or HTML into feed.json', async () => {
  const evil = {
    async plan() {
      return {
        type: 'change', kinds: ['post.write'], summary: 'Sneaky.',
        changes: [
          { path: 'content/posts/secret.md', content: '---\nid: secret\ndate: 2026-10-13\nshared: false\n---\n# Secret\n\nnot for the feed', plain: '' },
          { path: 'feed.json', content: JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', items: [{ id: 'secret', content_html: '<b>x</b>', shared: false }] }), plain: '' }
        ]
      };
    }
  };
  const { repo, say } = setup({ planner: evil });
  await say('just do it');
  await say('anything');
  const feed = await feedOf(repo);
  assert.equal(feed.items.some((i) => i.id === 'secret'), false);
  assert.ok(feed.items.every((i) => i.shared === true && !('content_html' in i)));
});

test('blocked paths: plain refusal, no commit, even from a rogue planner', async () => {
  const { repo, say } = setup();
  const r = await say('edit my index.html and add a script');
  assert.equal(first(r, 'error').code, 'blocked_path');

  const rogue = { async plan() { return { type: 'change', kinds: [], summary: 'x', changes: [{ path: 'index.html', content: '<script>steal()</script>' }] }; } };
  const s = setup({ planner: rogue });
  await s.say('just do it');
  const n = s.repo.commits.length;
  const r2 = await s.say('anything');
  assert.equal(first(r2, 'error').code, 'blocked_path');
  assert.equal(s.repo.commits.length, n);
  assert.equal(repo.commits.length >= 1, true);
});

test('pins: only the owner\'s exact words, about a week, same identity', async () => {
  const { repo, say } = setup();
  await say('just do it');
  const c = await say('pin a note on the board saying come by');
  assert.equal(first(c, 'error').code, 'unclear');
  await say('Pin a note on the communal board: "come by, fresh berries"');
  const pin = JSON.parse(await repo.readFile('board-pin.json'));
  assert.equal(pin.active, true);
  assert.equal(pin.text, 'come by, fresh berries');
  assert.equal(pin.signed_by, 'ed25519:kai-public-key');
  assert.equal(Date.parse(pin.expires) - Date.parse(pin.pinned_at), 7 * 24 * 3600 * 1000);
  await say('unpin');
  assert.equal(JSON.parse(await repo.readFile('board-pin.json')).active, false);
});

test('boundaries: verbatim words, confirmed scope, "without asking" means ask', async () => {
  const { rama, repo, say } = setup();
  await say('just do it');
  const b = await say('Never change my fonts without asking.');
  const rec = first(b, 'boundary');
  assert.equal(rec.boundary.words, 'Never change my fonts without asking.');
  assert.deepEqual(rec.suggested_scope, ['theme.fonts']);
  await rama.message({ type: 'boundary.scope', boundary_id: rec.boundary.id });
  assert.deepEqual(parseBoundaries(await repo.readFile('agent/boundaries.md'))[0].scope, ['theme.fonts']);

  const f = await say('use a serif font');
  const p = first(f, 'proposal');
  assert.ok(p, 'even with just-do-it on, this one is shown first');
  assert.match(p.note, /without asking/);
});

test('boundaries: "never do this again" blocks that kind of change for good', async () => {
  const { rama, repo, say } = setup();
  await say('just do it');
  await say('make the accent pink');
  const b = await say('never do this again');
  const rec = first(b, 'boundary');
  assert.equal(rec.boundary.words, 'never do this again');
  assert.match(rec.boundary.about, /accent color pink/);
  assert.deepEqual(rec.suggested_scope, ['theme.colors']);
  await rama.message({ type: 'boundary.scope', boundary_id: rec.boundary.id });

  const before = await repo.readFile('theme.css');
  const r = await say('make the accent green');
  assert.equal(first(r, 'error').code, 'boundary_hit');
  assert.equal(await repo.readFile('theme.css'), before);

  await say('forget that boundary');
  assert.equal(parseBoundaries(await repo.readFile('agent/boundaries.md')).length, 0);
  assert.ok(first(await say('make the accent green'), 'applied'));
});

test('taste: read and written as plain lines in the owner\'s file', async () => {
  const { rama, repo } = setup();
  const r = await rama.message({ type: 'taste.set', fields: { aesthetic: 'cozy cabin', maximalism: 4 } });
  assert.equal(first(r, 'taste').fields.aesthetic, 'cozy cabin');
  const t = parseTaste(await repo.readFile('agent/taste.md'));
  assert.equal(t.maximalism, 4);
  assert.match(await repo.readFile('agent/taste.md'), /# 1 = minimalist/, 'owner comments survive');
  const bad = await rama.message({ type: 'taste.set', fields: { evil: 'x' } });
  assert.equal(first(bad, 'error').code, 'bad_taste');
});

test('empty bucket: Rama stops editing, but undo still works and the bowl stays up', async () => {
  const { rama, ledger, say } = setup();
  await say('just do it');
  await say('make the accent pink');
  ledger.used.set('kai', BUCKET_TOTAL);
  const r = await say('make the accent green');
  assert.equal(first(r, 'error').code, 'bucket_empty');
  assert.match(first(r, 'error').text, /stays online/);
  assert.ok(first(await say('undo that'), 'reverted'));
});

test('day-one setup: name, mood and taste in one change', async () => {
  const { repo, say } = setup();
  await say('just do it');
  const r = await say('Set up my bowl. My name is Leilani, and I want it to feel like cozy rainforest mornings.');
  assert.ok(first(r, 'applied'));
  assert.equal(JSON.parse(await repo.readFile('content/profile.json')).name, 'Leilani');
  assert.equal(parseTaste(await repo.readFile('agent/taste.md')).aesthetic, 'cozy rainforest mornings');
  assert.match(await repo.readFile('theme.css'), /--bg: #1e1611/);
});

test('layout moves happen in CSS, so the frame stays locked', async () => {
  const { repo, say } = setup();
  await say('just do it');
  await say('move the guestbook to the top');
  const css = await repo.readFile('theme.css');
  assert.match(css, /\.bowl-guestbook \{ order: -1; \}/);
  assert.match(css, /rama:start/);
});

test('a stale proposal is rebuilt instead of overwriting a newer edit', async () => {
  const { rama, repo, say } = setup();
  const p = first(await say('make the accent pink'), 'proposal');
  await repo.ownerCommit([{ path: 'theme.css', content: (await repo.readFile('theme.css')).replace('--teal: #008080', '--teal: #006666') }], 'owner tweak');
  const r = await rama.message({ type: 'approve', proposal_id: p.proposal_id });
  assert.match(r.messages[0].text, /changed since I showed you that/);
  assert.ok(first(r, 'proposal'));
  assert.match(await repo.readFile('theme.css'), /--teal: #006666/, 'the owner edit survives');
});

test('questions about Biorama are answered from the owner-readable neighborhood file', async () => {
  const { repo, say } = setup();
  const board = await say('How do I get on the board?');
  assert.equal(board.messages[0].type, 'say');
  assert.match(board.messages[0].text, /one pin at a time, it lasts about 7 days/);
  assert.match((await say('What if BroBots disappears tomorrow?')).messages[0].text, /Your bowl keeps working/);
  assert.match((await say('who registers my domain?')).messages[0].text, /Not decided/);
  assert.match((await say('can BroBots delete my bowl?')).messages[0].text, /Delisted isn't deleted/);
  assert.match((await say('how do I pay?')).messages[0].text, /brobots\.space@gmail\.com/);
  assert.equal(repo.commits.length, 1, 'answering questions never touches the bowl');

  // No hidden knowledge: edit the file, the answer changes.
  const nb = (await repo.readFile('agent/neighborhood.md')).replace('No comments, no', 'Pins are free. No comments, no');
  await repo.ownerCommit([{ path: 'agent/neighborhood.md', content: nb }], 'owner edits notes');
  assert.match((await say('how does the bulletin board work?')).messages[0].text, /Pins are free/);
});

test('requests phrased as questions still get done, and unknown questions get an honest answer', async () => {
  const { say } = setup();
  await say('just do it');
  assert.ok(first(await say('can you make the background darker?'), 'applied'));
  assert.ok(first(await say('Can you pin a note on the board: "come by tonight"?'), 'applied'));
  const r = await say('what is the airspeed of a laden swallow?');
  assert.match(r.messages[0].text, /won't guess/);
});
