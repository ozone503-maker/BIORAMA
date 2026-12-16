// A real Git repo on disk, driven by the git command line. Node only.
// Used by the tests to prove commits, history and undo work on actual Git.

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';

export class LocalGitRepo {
  constructor(dir, { protections = { nonFastForward: true, deletion: true } } = {}) {
    this.dir = dir;
    this._protections = { ...protections, defaultBranch: 'main' };
  }

  static init(dir, files, opts) {
    mkdirSync(dir, { recursive: true });
    const repo = new LocalGitRepo(dir, opts);
    repo.git('init', '-q', '-b', 'main');
    repo.git('config', 'user.email', 'owner@example.space');
    repo.git('config', 'user.name', 'owner');
    repo.git('config', 'commit.gpgsign', 'false');
    for (const [p, c] of Object.entries(files)) repo.write(p, c);
    repo.git('add', '-A');
    repo.git('commit', '-q', '-m', 'Bowl created from template');
    return repo;
  }

  git(...args) {
    return execFileSync('git', args, { cwd: this.dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
  }

  write(path, content) {
    const full = join(this.dir, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }

  async headSha() { return this.git('rev-parse', 'HEAD'); }

  async readFile(path, ref) {
    try {
      return execFileSync('git', ['show', `${ref || 'HEAD'}:${path}`], { cwd: this.dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    } catch { return null; }
  }

  async listFiles(prefix = '') {
    const out = this.git('ls-tree', '-r', '--name-only', 'HEAD');
    return out ? out.split('\n').filter((p) => p.startsWith(prefix)).sort() : [];
  }

  async getCommit(sha) {
    try {
      const [full, parent, author, date, message] = this.git('show', '-s', '--format=%H%n%P%n%an%n%cI%n%s', sha).split('\n');
      const paths = this.git('diff-tree', '--no-commit-id', '--name-only', '-r', '--root', full).split('\n').filter(Boolean);
      return { sha: full, parent: parent ? parent.split(' ')[0] : null, author, date, message, paths };
    } catch { return null; }
  }

  async log(n = 20) {
    const shas = this.git('log', `-${n}`, '--format=%H').split('\n').filter(Boolean);
    const out = [];
    for (const s of shas) out.push(await this.getCommit(s));
    return out;
  }

  async protections() { return { ...this._protections }; }

  async ownerCommit(changes, message) { return this._commit(changes, message, 'owner'); }

  async commit(changes, message) { return this._commit(changes, message, 'rama[bot]'); }

  _commit(changes, message, author) {
    for (const { path, content } of changes) {
      const full = join(this.dir, path);
      if (content === null) { if (existsSync(full)) rmSync(full); }
      else this.write(path, content);
    }
    this.git('add', '-A');
    execFileSync('git', ['-c', `user.name=${author}`, '-c', `user.email=${author.replace(/\W/g, '')}@example.space`, 'commit', '-q', '-m', message], { cwd: this.dir });
    return { sha: this.git('rev-parse', 'HEAD') };
  }
}
