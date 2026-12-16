// Posts, the public feed, the board pin and the profile.
//
// Posts live in content/posts/*.md, shared or not. feed.json is rebuilt from the
// posts marked shared, so an unshared post has no route into it: the privacy
// guarantee is by omission. Feed items carry content_text, never HTML.

import { LIMITS } from './allowlist.js';

export function slugify(text) {
  const s = String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return s || 'post';
}

export function parsePost(path, text) {
  let meta = {};
  let body = text || '';
  const fm = body.match(/^---\n([\s\S]*?)\n---\n?/);
  if (fm) {
    for (const line of fm[1].split('\n')) {
      const m = line.match(/^([a-z_]+):\s*(.*)$/);
      if (m) meta[m[1]] = m[2].trim();
    }
    body = body.slice(fm[0].length);
  }
  const titleMatch = body.match(/^#\s+(.+)\n?/);
  const title = titleMatch ? titleMatch[1].trim() : '';
  const content = (titleMatch ? body.slice(titleMatch[0].length) : body).trim();
  const id = meta.id || path.replace(/^content\/posts\//, '').replace(/\.md$/, '');
  return {
    path,
    id,
    title,
    content,
    date: meta.date || null,
    shared: meta.shared === undefined ? null : meta.shared === 'true',
    hasMeta: !!fm
  };
}

export function formatPost({ id, date, shared, title, content }) {
  return `---\nid: ${id}\ndate: ${date}\nshared: ${shared ? 'true' : 'false'}\n---\n# ${title}\n\n${content.trim()}\n`;
}

// Markdown to readable plain text for content_text. Good enough for feeds and cards.
export function toPlainText(md) {
  return String(md || '')
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/```\w*/g, '').trim())
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/(\*\*|__|\*|_|`)/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Rebuild feed.json from the posts. Shared posts only. Feed metadata is kept.
export function buildFeed(currentFeedText, posts) {
  let base = {};
  try { base = JSON.parse(currentFeedText || '{}'); } catch { base = {}; }
  const legacyShared = new Set((base.items || []).filter((i) => i && i.shared === true).map((i) => i.id));
  const items = posts
    .filter((p) => (p.shared === null ? legacyShared.has(p.id) : p.shared === true))
    .map((p) => ({
      id: p.id,
      title: p.title,
      content_text: toPlainText(p.content),
      date_published: p.date || (base.items || []).find((i) => i.id === p.id)?.date_published || null,
      shared: true
    }))
    .sort((a, b) => String(b.date_published).localeCompare(String(a.date_published)));
  const feed = {
    version: 'https://jsonfeed.org/version/1.1',
    title: base.title || 'My Bowl',
    home_page_url: base.home_page_url,
    feed_url: base.feed_url,
    description: base.description,
    items
  };
  for (const k of Object.keys(feed)) if (feed[k] === undefined) delete feed[k];
  return JSON.stringify(feed, null, 2) + '\n';
}

export function makePin(text, signedBy, now = new Date()) {
  const pinned = new Date(now);
  const expires = new Date(pinned.getTime() + LIMITS.pinDays * 24 * 3600 * 1000);
  return JSON.stringify({ active: true, text, pinned_at: pinned.toISOString(), expires: expires.toISOString(), signed_by: signedBy }, null, 2) + '\n';
}

export function clearPin(signedBy) {
  return JSON.stringify({ active: false, text: '', pinned_at: null, expires: null, signed_by: signedBy }, null, 2) + '\n';
}

export function readPin(text) {
  try { return JSON.parse(text || '{}'); } catch { return {}; }
}

export function readProfile(text) {
  try {
    const p = JSON.parse(text || '{}');
    return { name: p.name || '', tagline: p.tagline || '', bio: p.bio || '' };
  } catch { return { name: '', tagline: '', bio: '' }; }
}

export function writeProfile(profile) {
  return JSON.stringify({ name: profile.name || '', tagline: profile.tagline || '', bio: profile.bio || '' }, null, 2) + '\n';
}
