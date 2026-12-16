// Readers and writers for the owner-editable agent files:
//   agent/taste.md       how the owner likes things
//   agent/boundaries.md  "never do this again", in the owner's own words
// Both are plain text the owner can open and edit. Rama rewrites only the lines
// he needs and leaves every comment and hand edit alone.

export const ACTION_KINDS = [
  'theme.colors', 'theme.fonts', 'theme.layout', 'theme.other',
  'profile.edit',
  'post.write', 'post.edit', 'post.share', 'post.unshare', 'post.delete',
  'pin.set', 'pin.clear',
  'image.add',
  'socials.share'
];

export const TASTE_FIELDS = {
  aesthetic: { type: 'text', hint: 'quiet, warm, lots of whitespace / dense, maximalist, weird' },
  tone: { type: 'text', hint: 'plain and friendly / playful / formal' },
  maximalism: { type: 'scale', hint: '1 = minimalist, 5 = maximalist shrine' },
  colors: { type: 'text', hint: 'keep the teal and amber / earth tones only' },
  typography: { type: 'text', hint: 'big readable type / keep it simple' },
  show_before_apply: { type: 'bool', hint: 'true = Rama shows changes first. false once you say "just do it"' },
  asked: { type: 'list', hint: 'fields Rama already asked about once. He never re-asks these' }
};

const LINE = /^([a-z_]+):(.*?)(\s+#.*)?$/;

function parseValue(field, raw) {
  const v = raw.trim().replace(/^"(.*)"$/, '$1');
  const spec = TASTE_FIELDS[field];
  if (!spec) return v;
  if (spec.type === 'bool') return v === '' ? null : v === 'true';
  if (spec.type === 'scale') {
    const n = parseInt(v, 10);
    return n >= 1 && n <= 5 ? n : null;
  }
  if (spec.type === 'list') return v ? v.split(',').map((s) => s.trim()).filter(Boolean) : [];
  return v;
}

function formatValue(field, value) {
  const spec = TASTE_FIELDS[field];
  if (value === null || value === undefined) return '';
  if (spec.type === 'list') return value.join(', ');
  if (spec.type === 'text') return `"${String(value).replace(/"/g, "'")}"`;
  return String(value);
}

export function parseTaste(text) {
  const taste = { aesthetic: '', tone: '', maximalism: null, colors: '', typography: '', show_before_apply: true, asked: [] };
  for (const line of (text || '').split('\n')) {
    if (line.trim().startsWith('#')) continue;
    const m = line.match(LINE);
    if (m && m[1] in TASTE_FIELDS) {
      const val = parseValue(m[1], m[2]);
      if (val !== null) taste[m[1]] = val;
    }
  }
  return taste;
}

export function validateTasteUpdate(fields) {
  const clean = {};
  for (const [k, v] of Object.entries(fields || {})) {
    const spec = TASTE_FIELDS[k];
    if (!spec) throw new Error(`"${k}" isn't a taste setting.`);
    if (spec.type === 'bool' && typeof v !== 'boolean') throw new Error(`${k} is true or false.`);
    if (spec.type === 'scale' && v !== null && !(Number.isInteger(v) && v >= 1 && v <= 5)) throw new Error(`${k} is 1 to 5.`);
    if (spec.type === 'text' && (typeof v !== 'string' || v.length > 200)) throw new Error(`${k} is a short piece of text.`);
    if (spec.type === 'list' && !Array.isArray(v)) throw new Error(`${k} is a list.`);
    clean[k] = v;
  }
  return clean;
}

// Rewrites only the lines for fields that changed. Missing fields are appended.
export function writeTaste(text, updates) {
  const lines = (text || '').split('\n');
  const done = new Set();
  const out = lines.map((line) => {
    if (line.trim().startsWith('#')) return line;
    const m = line.match(LINE);
    if (m && m[1] in updates) {
      done.add(m[1]);
      return `${m[1]}: ${formatValue(m[1], updates[m[1]])}${m[3] || ''}`;
    }
    return line;
  });
  for (const [k, v] of Object.entries(updates)) {
    if (!done.has(k)) out.push(`${k}: ${formatValue(k, v)}`);
  }
  return out.join('\n').replace(/\n*$/, '\n');
}

// ---------- boundaries ----------

function boundaryId(words) {
  let h = 5381;
  for (let i = 0; i < words.length; i++) h = ((h << 5) + h + words.charCodeAt(i)) >>> 0;
  return 'b' + h.toString(36);
}

export function parseBoundaries(text) {
  const list = [];
  let cur = null;
  for (const line of (text || '').split('\n')) {
    const item = line.match(/^- "(.*)"\s*$/);
    if (item) {
      cur = { id: boundaryId(item[1]), words: item[1].replace(/\\"/g, '"'), scope: [], about: '', added: '' };
      list.push(cur);
      continue;
    }
    const meta = line.match(/^\s+(scope|about|added):\s*(.*)$/);
    if (meta && cur) {
      if (meta[1] === 'scope') cur.scope = meta[2].split(',').map((s) => s.trim()).filter((s) => ACTION_KINDS.includes(s));
      else cur[meta[1]] = meta[2].trim();
      continue;
    }
    if (!line.startsWith(' ')) cur = null;
  }
  return list;
}

function formatBoundary(b) {
  const lines = [`- "${b.words.replace(/"/g, '\\"')}"`];
  if (b.scope && b.scope.length) lines.push(`  scope: ${b.scope.join(', ')}`);
  if (b.about) lines.push(`  about: ${b.about}`);
  if (b.added) lines.push(`  added: ${b.added}`);
  return lines.join('\n');
}

// Append-only for Rama: he adds the owner's verbatim words, or sets a scope the owner confirmed.
export function addBoundary(text, { words, about = '', scope = [], added }) {
  if (!words || !words.trim()) throw new Error('A boundary needs the owner\'s words.');
  const existing = parseBoundaries(text);
  const id = boundaryId(words);
  if (existing.some((b) => b.id === id)) return { text, id, duplicate: true };
  const block = formatBoundary({ words: words.trim(), about, scope, added });
  const base = (text || '').replace(/\n*$/, '\n');
  return { text: `${base}\n${block}\n`, id, duplicate: false };
}

export function setBoundaryScope(text, id, scope) {
  const list = parseBoundaries(text);
  const b = list.find((x) => x.id === id);
  if (!b) throw new Error('No boundary with that id.');
  b.scope = scope.filter((s) => ACTION_KINDS.includes(s));
  return rebuildBoundaries(text, list);
}

// Only on the owner's "forget that boundary".
export function removeBoundary(text, id) {
  const list = parseBoundaries(text);
  if (!list.some((b) => b.id === id)) throw new Error('No boundary with that id.');
  return rebuildBoundaries(text, list.filter((b) => b.id !== id));
}

function rebuildBoundaries(text, list) {
  const header = [];
  for (const line of (text || '').split('\n')) {
    if (line.startsWith('- "')) break;
    header.push(line);
  }
  const head = header.join('\n').replace(/\n*$/, '\n');
  return list.length ? `${head}\n${list.map(formatBoundary).join('\n\n')}\n` : head;
}

// Which boundaries would this plan cross? Scoped ones are checked here, in code.
// Unscoped ones are handed to the planner, who must respect the words.
export function boundaryHits(boundaries, actionKinds) {
  return boundaries.filter((b) => b.scope.length && b.scope.some((s) => actionKinds.includes(s)));
}
