// In-memory bowl repo. Used by the tests and the phone demo.
// Behaves like a protected Git branch: commits append, nothing rewrites history.

function hash(text) {
  // Small stable hash for fake commit ids. Not crypto, just names.
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619);
    h2 = Math.imul(h2 + c, 2246822519);
  }
  return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0')).slice(0, 12);
}

export class MemoryRepo {
  constructor(files = {}, { protections = { nonFastForward: true, deletion: true }, author = 'owner' } = {}) {
    this.commits = [];
    this._protections = { ...protections, defaultBranch: 'main' };
    this.commitRaw(Object.entries(files).map(([path, content]) => ({ path, content })), 'Bowl created from template', author);
  }

  get head() { return this.commits[this.commits.length - 1]; }

  async headSha() { return this.head.sha; }

  async readFile(path, ref) {
    const c = ref ? this.commits.find((x) => x.sha === ref) : this.head;
    if (!c) return null;
    return Object.prototype.hasOwnProperty.call(c.files, path) ? c.files[path] : null;
  }

  async listFiles(prefix = '') {
    return Object.keys(this.head.files).filter((p) => p.startsWith(prefix)).sort();
  }

  async getCommit(sha) {
    const c = this.commits.find((x) => x.sha === sha);
    return c ? { sha: c.sha, parent: c.parent, message: c.message, author: c.author, paths: c.paths, date: c.date } : null;
  }

  async log(n = 20) {
    return this.commits.slice(-n).reverse().map((c) => ({ sha: c.sha, parent: c.parent, message: c.message, author: c.author, paths: c.paths, date: c.date }));
  }

  async protections() { return { ...this._protections }; }

  // Owner-side write (the owner editing by hand on GitHub). Not gated.
  async ownerCommit(changes, message) { return this.commitRaw(changes, message, 'owner'); }

  async commit(changes, message) { return this.commitRaw(changes, message, 'rama[bot]'); }

  commitRaw(changes, message, author) {
    const parent = this.commits.length ? this.head : null;
    const files = parent ? { ...parent.files } : {};
    for (const { path, content } of changes) {
      if (content === null) delete files[path];
      else files[path] = content;
    }
    const date = new Date().toISOString();
    const sha = hash((parent ? parent.sha : '') + message + date + this.commits.length + JSON.stringify(changes.map((c) => c.path)));
    this.commits.push({ sha, parent: parent ? parent.sha : null, message, author, files, paths: changes.map((c) => c.path), date });
    return { sha };
  }
}
