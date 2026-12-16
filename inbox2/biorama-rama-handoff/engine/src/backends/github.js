// The real write path: a GitHub App installed by the owner on one bowl repo.
// Node only (signs the app's JWT with node:crypto).
//
// Every call mints a short-lived installation token narrowed to ONE repository
// and ONLY contents:write + metadata:read, even if the app were ever granted more.
// Tokens expire after an hour; we refresh five minutes early and never store them.

import { createSign } from 'node:crypto';

const API = 'https://api.github.com';
const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif)$/;

function b64url(input) {
  return Buffer.from(input).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
}

export function appJwt(appId, privateKeyPem, nowSec = Math.floor(Date.now() / 1000)) {
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = b64url(JSON.stringify({ iat: nowSec - 60, exp: nowSec + 540, iss: String(appId) }));
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  const sig = signer.sign(privateKeyPem).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${header}.${payload}.${sig}`;
}

export class GitHubRepo {
  constructor({ appId, privateKey, installationId, owner, repo, branch = 'main', fetchImpl = globalThis.fetch, now = () => Date.now() }) {
    Object.assign(this, { appId, privateKey, installationId, owner, repo, branch, fetchImpl, now });
    this._token = null;
  }

  async token() {
    if (this._token && this._token.expiresAt - this.now() > 5 * 60 * 1000) return this._token.value;
    const jwt = appJwt(this.appId, this.privateKey, Math.floor(this.now() / 1000));
    const res = await this.fetchImpl(`${API}/app/installations/${this.installationId}/access_tokens`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${jwt}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' },
      body: JSON.stringify({ repositories: [this.repo], permissions: { contents: 'write', metadata: 'read' } })
    });
    if (!res.ok) throw new Error(`GitHub refused a token (${res.status}). The owner may have revoked Rama.`);
    const data = await res.json();
    this._token = { value: data.token, expiresAt: Date.parse(data.expires_at) };
    return data.token;
  }

  async api(method, path, body) {
    const res = await this.fetchImpl(`${API}/repos/${this.owner}/${this.repo}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${await this.token()}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      const err = new Error(`GitHub ${method} ${path} failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return res.status === 204 ? {} : res.json();
  }

  async headSha() {
    const ref = await this.api('GET', `/git/ref/heads/${this.branch}`);
    return ref.object.sha;
  }

  async readFile(path, ref) {
    const data = await this.api('GET', `/contents/${path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(ref || this.branch)}`);
    if (!data || Array.isArray(data) || data.type !== 'file') return null;
    const bytes = Buffer.from(data.content, 'base64');
    return IMAGE_EXT.test(path) ? new Uint8Array(bytes) : bytes.toString('utf8');
  }

  async listFiles(prefix = '') {
    const head = await this.api('GET', `/git/commits/${await this.headSha()}`);
    const tree = await this.api('GET', `/git/trees/${head.tree.sha}?recursive=1`);
    return tree.tree.filter((t) => t.type === 'blob' && t.path.startsWith(prefix)).map((t) => t.path).sort();
  }

  async getCommit(sha) {
    const c = await this.api('GET', `/commits/${sha}`);
    if (!c) return null;
    return {
      sha: c.sha,
      parent: c.parents && c.parents[0] ? c.parents[0].sha : null,
      message: c.commit.message.split('\n')[0],
      author: c.author ? c.author.login : c.commit.author.name,
      date: c.commit.committer.date,
      paths: (c.files || []).map((f) => f.filename)
    };
  }

  async fullMessage(sha) {
    const c = await this.api('GET', `/git/commits/${sha}`);
    return c ? c.message : '';
  }

  async log(n = 20) {
    const list = await this.api('GET', `/commits?sha=${this.branch}&per_page=${n}`);
    const out = [];
    for (const c of list || []) out.push(await this.getCommit(c.sha));
    return out;
  }

  // Needs only metadata:read. Rama checks, the owner sets (Rama never has admin).
  async protections() {
    const rules = (await this.api('GET', `/rules/branches/${this.branch}`)) || [];
    const types = new Set(rules.map((r) => r.type));
    return { nonFastForward: types.has('non_fast_forward'), deletion: types.has('deletion'), defaultBranch: this.branch };
  }

  async commit(changes, message) {
    const headSha = await this.headSha();
    const head = await this.api('GET', `/git/commits/${headSha}`);
    const tree = [];
    for (const { path, content } of changes) {
      if (content === null) { tree.push({ path, mode: '100644', type: 'blob', sha: null }); continue; }
      const blob = await this.api('POST', '/git/blobs', {
        content: Buffer.from(content).toString('base64'),
        encoding: 'base64'
      });
      tree.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
    }
    const newTree = await this.api('POST', '/git/trees', { base_tree: head.tree.sha, tree });
    const commit = await this.api('POST', '/git/commits', { message, tree: newTree.sha, parents: [headSha] });
    // force:false means a fast-forward only. If the owner pushed meanwhile, this fails safely.
    await this.api('PATCH', `/git/refs/heads/${this.branch}`, { sha: commit.sha, force: false });
    return { sha: commit.sha };
  }
}
