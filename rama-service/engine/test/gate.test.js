import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedPath, checkChanges, checkFeed, checkPin, checkCss, GateError, guard } from '../src/allowlist.js';
import { MemoryRepo } from '../src/backends/memory.js';

test('allow-list: the paths Rama may write', () => {
  for (const p of ['feed.json', 'board-pin.json', 'theme.css', 'css/extra.css', 'agent/taste.md', 'agent/boundaries.md',
    'content/posts/hello.md', 'content/profile.json', 'content/notes.txt', 'assets/cat.png', 'images/sun.jpg', 'content/pics/a.webp']) {
    assert.equal(isAllowedPath(p), true, p);
  }
});

test('allow-list: the frame, identity, instructions and tricks are refused', () => {
  for (const p of ['index.html', 'guestbook.html', '.well-known/biorama.json', 'agent/persona.md', 'agent/standing-orders.md',
    'agent/takes.md', 'agent/sources.md', 'agent/chat-protocol.md', '.github/workflows/rama-guard.yml', 'README.md',
    'content/page.html', 'content/../index.html', '/feed.json', './feed.json', 'content//x.md', 'Theme.css',
    'assets/logo.svg', 'rama.js', 'content/rama.js', 'content/.git/config', 'content\\x.md', 'feed.json ', 'content/x.js', 'css/x.css.html']) {
    assert.equal(isAllowedPath(p), false, p);
  }
});

const feed = (items) => JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', title: 't', items });

test('feed gate: only shared plain-text items get in', () => {
  checkFeed(feed([{ id: 'a', content_text: 'hi', shared: true }]));
  assert.throws(() => checkFeed(feed([{ id: 'a', content_text: 'hi', shared: false }])), { code: 'unshared_in_feed' });
  assert.throws(() => checkFeed(feed([{ id: 'a', content_text: 'hi' }])), { code: 'unshared_in_feed' });
  assert.throws(() => checkFeed(feed([{ id: 'a', content_html: '<img onerror=x>', shared: true }])), { code: 'html_in_feed' });
  assert.throws(() => checkFeed(feed([{ id: 'a', content_text: 'x', shared: true }, { id: 'a', content_text: 'y', shared: true }])), { code: 'bad_feed' });
  assert.throws(() => checkFeed('{not json'), { code: 'bad_feed' });
});

test('pin gate: short, about a week, and never re-signed', () => {
  const base = { active: true, text: 'come by', pinned_at: '2026-10-13T00:00:00Z', expires: '2026-10-20T00:00:00Z', signed_by: 'key-a' };
  checkPin(JSON.stringify(base), JSON.stringify({ ...base, active: false }));
  assert.throws(() => checkPin(JSON.stringify({ ...base, expires: '2026-11-13T00:00:00Z' })), { code: 'pin_too_long_lived' });
  assert.throws(() => checkPin(JSON.stringify({ ...base, text: 'x'.repeat(281) })), { code: 'pin_too_long' });
  assert.throws(() => checkPin(JSON.stringify({ ...base, signed_by: 'key-b' }), JSON.stringify(base)), { code: 'identity_change' });
  assert.throws(() => checkPin(JSON.stringify({ ...base, script: 'x' })), { code: 'bad_pin' });
});

test('css gate: no script tricks, no remote stylesheets', () => {
  checkCss('theme.css', ':root { --bg: #000; } body { background: url("assets/bg.png"); }');
  assert.throws(() => checkCss('theme.css', 'a { background: url(javascript:alert(1)) }'), { code: 'unsafe_css' });
  assert.throws(() => checkCss('theme.css', '@import url("https://evil.example/x.css");'), { code: 'unsafe_css' });
  assert.throws(() => checkCss('theme.css', 'x</style><script>'), { code: 'unsafe_css' });
});

test('images must be real image bytes', async () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]);
  await checkChanges([{ path: 'assets/a.png', content: png }]);
  await assert.rejects(checkChanges([{ path: 'assets/a.png', content: new Uint8Array([60, 115, 99, 114]) }]), { code: 'bad_image' });
  await assert.rejects(checkChanges([{ path: 'assets/a.png', content: '<svg onload=x>' }]), { code: 'bad_image' });
});

test('guarded repo: a blocked path never reaches history', async () => {
  const raw = new MemoryRepo({ 'index.html': '<html>', 'theme.css': ':root{}' });
  const repo = guard(raw);
  const before = raw.commits.length;
  await assert.rejects(repo.commit([{ path: 'theme.css', content: ':root{--bg:#000;}' }, { path: 'index.html', content: '<script>x</script>' }], 'sneaky'), GateError);
  assert.equal(raw.commits.length, before);
  assert.equal(await raw.readFile('index.html'), '<html>');
  await repo.commit([{ path: 'theme.css', content: ':root{--bg:#000;}' }], 'fine');
  assert.equal(raw.commits.length, before + 1);
});

test('deletes: only content and images', async () => {
  await checkChanges([{ path: 'content/posts/a.md', content: null }]);
  await assert.rejects(checkChanges([{ path: 'feed.json', content: null }]), { code: 'blocked_delete' });
  await assert.rejects(checkChanges([{ path: 'agent/boundaries.md', content: null }]), { code: 'blocked_delete' });
});
