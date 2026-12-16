// Rama's commit gate.
//
// Every change Rama makes passes through checkChanges() before it reaches a repo.
// This is code, not a prompt: a path that isn't on the list never gets committed,
// no matter what the planner (or a confused model) asks for.
//
// The same list is copied into the bowl's tripwire workflow (rama-guard.yml),
// which lives in the owner's repo where Rama cannot write.

export const ALLOWED = [
  { name: 'feed', test: (p) => p === 'feed.json' },
  { name: 'board pin', test: (p) => p === 'board-pin.json' },
  { name: 'theme', test: (p) => p === 'theme.css' || /^css\/[a-z0-9._/-]+\.css$/.test(p) },
  { name: 'taste profile', test: (p) => p === 'agent/taste.md' },
  { name: 'boundaries', test: (p) => p === 'agent/boundaries.md' },
  { name: 'content', test: (p) => /^content\/[a-z0-9._/-]+\.(md|txt|json)$/.test(p) },
  { name: 'images', test: (p) => /^(content|assets|images)\/[a-z0-9._/-]+\.(png|jpe?g|gif|webp|avif)$/.test(p) }
];

export const LIMITS = {
  maxFilesPerCommit: 20,
  maxTextBytes: 200 * 1024,
  maxImageBytes: 5 * 1024 * 1024,
  maxPinChars: 280,
  pinDays: 7
};

export class GateError extends Error {
  constructor(code, message, path) {
    super(message);
    this.code = code;
    this.path = path || null;
  }
}

// Plain path hygiene. Lowercase only: GitHub paths are case-sensitive, and a
// strict pattern is easier to trust than a clever one.
export function normalizePath(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  if (/[\0\\]/.test(raw) || raw !== raw.trim()) return null;
  if (raw.startsWith('/')) return null;
  const parts = raw.split('/');
  if (parts.some((s) => s === '' || s === '.' || s === '..' || s.startsWith('.git'))) return null;
  return raw;
}

export function isAllowedPath(raw) {
  const p = normalizePath(raw);
  if (!p) return false;
  return ALLOWED.some((rule) => rule.test(p));
}

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|avif)$/;
const enc = new TextEncoder();

function byteLength(content) {
  if (content == null) return 0;
  if (typeof content === 'string') return enc.encode(content).length;
  return content.length || content.byteLength || 0;
}

// Content checks for the files where a bad write could hurt the owner or a visitor.
export function checkContent(path, content, current) {
  if (content === null) {
    // Deletions: only content and images. Never the feed, pin, theme or agent files.
    if (!/^(content|assets|images)\//.test(path)) {
      throw new GateError('blocked_delete', `I can't delete ${path}.`, path);
    }
    return;
  }
  const size = byteLength(content);
  const isImage = IMAGE_EXT.test(path);
  if (isImage && size > LIMITS.maxImageBytes) throw new GateError('too_big', `${path} is over 5 MB.`, path);
  if (!isImage && size > LIMITS.maxTextBytes) throw new GateError('too_big', `${path} is over 200 KB.`, path);
  if (isImage) {
    if (typeof content === 'string') throw new GateError('bad_image', `${path} must be image bytes.`, path);
    if (!looksLikeImage(content)) throw new GateError('bad_image', `${path} isn't a real image file.`, path);
    return;
  }
  if (typeof content !== 'string') throw new GateError('bad_text', `${path} must be text.`, path);

  if (path === 'feed.json') return checkFeed(content);
  if (path === 'board-pin.json') return checkPin(content, current);
  if (path.endsWith('.css')) return checkCss(path, content);
  if (path.endsWith('.json')) {
    try { JSON.parse(content); } catch { throw new GateError('bad_json', `${path} isn't valid JSON.`, path); }
  }
}

// The privacy guarantee, enforced on the bytes: every item shared, no HTML.
export function checkFeed(text) {
  let feed;
  try { feed = JSON.parse(text); } catch { throw new GateError('bad_feed', 'feed.json is not valid JSON.', 'feed.json'); }
  if (feed.version !== 'https://jsonfeed.org/version/1.1') throw new GateError('bad_feed', 'feed.json must be JSON Feed 1.1.', 'feed.json');
  if (!Array.isArray(feed.items)) throw new GateError('bad_feed', 'feed.json needs an items list.', 'feed.json');
  const ids = new Set();
  for (const item of feed.items) {
    if (!item || item.shared !== true) {
      throw new GateError('unshared_in_feed', 'An item without shared: true tried to enter feed.json. Unshared posts never go there.', 'feed.json');
    }
    if ('content_html' in item) {
      throw new GateError('html_in_feed', 'feed.json items use content_text, never content_html.', 'feed.json');
    }
    if (typeof item.id !== 'string' || !item.id || ids.has(item.id)) {
      throw new GateError('bad_feed', 'Every feed item needs its own id.', 'feed.json');
    }
    ids.add(item.id);
    if (typeof item.content_text !== 'string') throw new GateError('bad_feed', `Feed item ${item.id} needs content_text.`, 'feed.json');
  }
}

export function checkPin(text, currentText) {
  let pin;
  try { pin = JSON.parse(text); } catch { throw new GateError('bad_pin', 'board-pin.json is not valid JSON.', 'board-pin.json'); }
  const keys = ['active', 'text', 'pinned_at', 'expires', 'signed_by'];
  if (Object.keys(pin).some((k) => !keys.includes(k))) throw new GateError('bad_pin', 'board-pin.json has fields it shouldn\'t.', 'board-pin.json');
  if (typeof pin.active !== 'boolean' || typeof pin.text !== 'string') throw new GateError('bad_pin', 'A pin needs active and text.', 'board-pin.json');
  if (pin.text.length > LIMITS.maxPinChars) throw new GateError('pin_too_long', `A pin is ${LIMITS.maxPinChars} characters max.`, 'board-pin.json');
  if (pin.active) {
    const at = Date.parse(pin.pinned_at);
    const exp = Date.parse(pin.expires);
    if (isNaN(at) || isNaN(exp) || exp <= at) throw new GateError('bad_pin', 'A pin needs pinned_at and a later expires.', 'board-pin.json');
    if (exp - at > (LIMITS.pinDays * 24 + 1) * 3600 * 1000) throw new GateError('pin_too_long_lived', 'Pins last about 7 days.', 'board-pin.json');
  }
  // Identity is the owner's. Rama never changes who a pin is signed by.
  if (currentText) {
    try {
      const cur = JSON.parse(currentText);
      if (cur.signed_by !== pin.signed_by) throw new GateError('identity_change', 'I never change who a pin belongs to.', 'board-pin.json');
    } catch (e) { if (e instanceof GateError) throw e; }
  }
}

export function checkCss(path, css) {
  const lower = css.toLowerCase();
  const bad = [
    ['</style', 'a closing style tag'],
    ['javascript:', 'a javascript: link'],
    ['expression(', 'a CSS expression'],
    ['-moz-binding', 'a binding'],
    ['behavior:', 'a behavior rule']
  ];
  for (const [needle, what] of bad) {
    if (lower.includes(needle)) throw new GateError('unsafe_css', `${path} contains ${what}. I won't write that.`, path);
  }
  // Remote stylesheets could change the room behind the owner's back.
  if (/@import\s+(url\()?\s*['"]?\s*(https?:)?\/\//.test(lower)) {
    throw new GateError('unsafe_css', `${path} imports a stylesheet from another site. I keep the look inside your repo.`, path);
  }
}

function looksLikeImage(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const starts = (...sig) => sig.every((v, i) => b[i] === v);
  return starts(0x89, 0x50, 0x4e, 0x47) // png
    || starts(0xff, 0xd8, 0xff) // jpeg
    || starts(0x47, 0x49, 0x46, 0x38) // gif
    || (starts(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45) // webp
    || (b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70); // avif / isobmff
}

// The one entry point. Throws GateError on the first problem.
export async function checkChanges(changes, readCurrent) {
  if (!Array.isArray(changes) || !changes.length) throw new GateError('empty', 'Nothing to change.');
  if (changes.length > LIMITS.maxFilesPerCommit) throw new GateError('too_many', `That's more than ${LIMITS.maxFilesPerCommit} files in one go.`);
  const seen = new Set();
  for (const c of changes) {
    const p = normalizePath(c.path);
    if (!p || !isAllowedPath(p)) {
      throw new GateError('blocked_path', `${c.path} is outside what I'm allowed to touch.`, c.path);
    }
    if (seen.has(p)) throw new GateError('duplicate', `${p} appears twice in one change.`, p);
    seen.add(p);
    const current = readCurrent ? await readCurrent(p) : null;
    checkContent(p, c.content, current);
  }
}

// Wraps a backend so the only way to commit is through the gate.
export function guard(backend) {
  return {
    readFile: (p, ref) => backend.readFile(p, ref),
    listFiles: (prefix) => backend.listFiles(prefix),
    headSha: () => backend.headSha(),
    getCommit: (sha) => backend.getCommit(sha),
    log: (n) => backend.log(n),
    protections: () => backend.protections(),
    async commit(changes, message) {
      await checkChanges(changes, (p) => backend.readFile(p));
      return backend.commit(changes.map((c) => ({ path: normalizePath(c.path), content: c.content })), message);
    }
  };
}
