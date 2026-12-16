// The same loop on a real Git repository, plus the tripwire workflow's check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Rama, MemoryLedger } from '../src/rama.js';
import { ScriptedPlanner } from '../src/planner.js';
import { LocalGitRepo } from '../src/backends/localgit.js';
import { bowlFiles, first, fixedClock } from './helpers.js';

function freshRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'bowl-'));
  return { dir, repo: LocalGitRepo.init(dir, bowlFiles()) };
}

test('real git: apply, trailers, undo, and history only ever grows', async (t) => {
  const { dir, repo } = freshRepo();
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const rama = new Rama({ bowlId: 'kai', repo, planner: new ScriptedPlanner(), ledger: new MemoryLedger(), now: fixedClock() });
  const say = (text) => rama.message({ type: 'say', text });
  const original = await repo.readFile('theme.css');

  await say('just do it');
  const a = await say('make the background darker');
  assert.ok(first(a, 'applied'), JSON.stringify(a.messages));
  const count1 = Number(repo.git('rev-list', '--count', 'HEAD'));
  assert.match(repo.git('show', '-s', '--format=%B', 'HEAD'), /Rama-Action: 1\/150\nRama-Kinds: theme.colors\nRequested-By: owner/);
  assert.equal(repo.git('show', '-s', '--format=%an', 'HEAD'), 'rama[bot]');

  const u = await say('undo that');
  assert.ok(first(u, 'reverted'));
  assert.equal(await repo.readFile('theme.css'), original);
  assert.equal(Number(repo.git('rev-list', '--count', 'HEAD')), count1 + 1, 'undo is a new commit, never a rewrite');
  assert.match(repo.git('show', '-s', '--format=%B', 'HEAD'), /Rama-Undoes: [0-9a-f]{40}/);
});

// Pull the node script out of rama-guard.yml and run it against a repo where a
// rogue "Rama" commit touched index.html.
test('tripwire workflow: flags a bot commit outside the allow-list, ignores the owner', async (t) => {
  const { dir, repo } = freshRepo();
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const yml = readFileSync(fileURLToPath(new URL('../../bowl/.github/workflows/rama-guard.yml', import.meta.url)), 'utf8');
  const script = yml.split("node - <<'EOF'\n")[1].split('\n          EOF')[0].split('\n').map((l) => l.replace(/^ {10}/, '')).join('\n');
  const scriptPath = join(dir, '..', `guard-${Date.now()}.cjs`);
  writeFileSync(scriptPath, script);
  t.after(() => rmSync(scriptPath, { force: true }));

  const before = repo.git('rev-parse', 'HEAD');
  await repo.ownerCommit([{ path: 'index.html', content: '<html>owner is allowed</html>' }], 'owner edit');
  await repo.commit([{ path: 'theme.css', content: ':root { --bg: #000; }' }], 'Rama: fine change');
  await repo.commit([{ path: 'index.html', content: '<script>bad()</script>' }], 'Rama: rogue change');
  await repo.commit([{ path: 'feed.json', content: JSON.stringify({ version: 'https://jsonfeed.org/version/1.1', items: [{ id: 'x', shared: false }] }) }], 'Rama: leak');
  const after = repo.git('rev-parse', 'HEAD');
  const out = join(dir, 'gh_output');
  writeFileSync(out, '');
  execFileSync('node', [scriptPath], { cwd: dir, env: { ...process.env, BEFORE: before, AFTER: after, RAMA_BOT: 'rama[bot]', GITHUB_OUTPUT: out } });
  const report = JSON.parse(readFileSync(join(dir, 'rama-guard-report.json'), 'utf8'));
  assert.equal(report.length, 2);
  assert.match(report.map((r) => r.reasons.join(';')).join('|'), /touched index\.html/);
  assert.match(report.map((r) => r.reasons.join(';')).join('|'), /unshared item into feed\.json/);
  assert.match(readFileSync(out, 'utf8'), /bad=2/);
});
