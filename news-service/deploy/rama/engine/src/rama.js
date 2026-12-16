// Rama's core loop for one bowl.
//
//   owner message -> command or plan -> boundaries -> gate pre-check
//                 -> proposal (show-before-apply) or commit -> report
//
// Durable state lives in the owner's repo (taste, boundaries, history with
// trailers). The only thing the service keeps is the action count and the
// in-flight proposal. If the service vanished, the bowl would be complete.

import { guard, checkChanges, GateError } from './allowlist.js';
import { parseTaste, writeTaste, validateTasteUpdate, parseBoundaries, addBoundary, setBoundaryScope, removeBoundary, boundaryHits, ACTION_KINDS, TASTE_FIELDS } from './agentfiles.js';
import { parsePost, buildFeed } from './content.js';

export const BUCKET_TOTAL = 150;

export class MemoryLedger {
  constructor() { this.used = new Map(); }
  async get(bowlId) { return { used: this.used.get(bowlId) || 0, total: BUCKET_TOTAL }; }
  async add(bowlId, n = 1) { this.used.set(bowlId, (this.used.get(bowlId) || 0) + n); return this.get(bowlId); }
}

const WORD_KINDS = [
  [/\bfonts?\b|\btype(face)?\b|\btext size\b/, ['theme.fonts']],
  [/\bcolou?rs?\b|\bbackground\b|\bpalette\b/, ['theme.colors']],
  [/\blayout\b|\bmove\b|\bhide\b/, ['theme.layout']],
  [/\bsocials?\b|\binstagram\b|\btwitter\b|\bx\b|\bfacebook\b|\btiktok\b|\blinkedin\b/, ['socials.share']],
  [/\bpin\b|\bboard\b/, ['pin.set', 'pin.clear']],
  [/\bshare\b|\bpublish\b|\bfeed\b/, ['post.share']],
  [/\bposts?\b/, ['post.write', 'post.edit', 'post.share', 'post.delete']],
  [/\bbio\b|\bname\b|\btagline\b|\bprofile\b/, ['profile.edit']],
  [/\bimages?\b|\bphotos?\b|\bpictures?\b/, ['image.add']]
];

export function suggestScope(words) {
  const low = words.toLowerCase();
  const kinds = new Set();
  for (const [re, ks] of WORD_KINDS) if (re.test(low)) ks.forEach((k) => kinds.add(k));
  return [...kinds];
}

const ASKS_FIRST = /without (asking|showing|checking)|ask me first|show me first|check with me/i;

let seq = 0;
const mid = () => `m_${Date.now().toString(36)}_${(seq++).toString(36)}`;

export class Rama {
  constructor({ bowlId, repo, planner, ledger = new MemoryLedger(), now = () => new Date(), watchLive = null, onEvent = () => {} }) {
    this.bowlId = bowlId;
    this.raw = repo;
    this.repo = guard(repo); // the ONLY write path Rama holds
    this.planner = planner;
    this.ledger = ledger;
    this.now = now;
    this.watchLive = watchLive;
    this.onEvent = onEvent;
    this.pending = null; // { id, plan, forcedByBoundary }
    this.pendingScope = null; // { boundaryId, kinds }
    this.protectionsOk = null;
    this.protectionsCheckedAt = 0;
  }

  // ---------- public entry points (one per protocol message type) ----------

  async handoff({ owner_name, bowl_domain, variant, first_prompt }) {
    this.bowlDomain = bowl_domain;
    const out = [];
    out.push(this.say(`Hi ${owner_name || 'there'}, I'm Rama. The bowl is yours, the deed's in your name. I keep the water clean.${variant ? ` You picked the ${variant} room, so it's already furnished.` : ''} Tell me what you want this room to be for, and I'll show you every change before I make it until you tell me to just do it.`));
    const prot = await this.checkProtections(true);
    if (prot) { out.push(prot); return this.result(out); }
    if (first_prompt) {
      const r = await this.message({ type: 'say', text: first_prompt });
      out.push(...r.messages);
    }
    return this.result(out);
  }

  async message(msg) {
    try {
      switch (msg.type) {
        case 'say':
          if (Array.isArray(msg.attachments) && msg.attachments.length) {
            return this.result([this.say("I can't place photos in your bowl yet. That's coming next. For now, tell me in words what you'd like.")]);
          }
          return this.result(await this.say_(msg.text || ''));
        case 'approve': return this.result(await this.approve(msg.proposal_id));
        case 'adjust': return this.result(await this.adjust(msg.proposal_id, msg.text || ''));
        case 'cancel': return this.result(await this.cancel(msg.proposal_id));
        case 'undo': return this.result(await this.undo(!!msg.force));
        case 'taste.get': return this.result([await this.tasteMessage()]);
        case 'taste.set': return this.result(await this.tasteSet(msg.fields));
        case 'boundaries.get': return this.result([await this.boundariesMessage()]);
        case 'boundary.add': return this.result(await this.boundaryAdd(msg.words));
        case 'boundary.scope': return this.result(await this.boundaryScope(msg.boundary_id, msg.scope));
        case 'boundary.forget': return this.result(await this.boundaryForget(msg.boundary_id));
        case 'bucket.get': return this.result([await this.bucketMessage()]);
        default: return this.result([this.error('unknown_message', `I don't know the message type "${msg.type}".`)]);
      }
    } catch (e) {
      if (e instanceof GateError) return this.result([this.error(e.code, e.message, null, e.path)]);
      return this.result([this.error('backend_failure', "Something went wrong on my side and nothing was changed. Try again in a minute.", null, null, String(e && e.message || e))]);
    }
  }

  // ---------- the conversation ----------

  async say_(text) {
    const t = text.trim();
    const low = t.toLowerCase();

    if (this.pending && /^(yes|yep|yeah|do it|go( for it)?|approve|looks good|ship it|ok(ay)?)[.!]*$/.test(low)) return this.approve(this.pending.id);
    if (this.pending && /^(no|nope|cancel|never ?mind|stop)[.!]*$/.test(low)) return this.cancel(this.pending.id);
    if (/^undo( that| it| the last( change)?)?[.!]*$/.test(low)) return this.undo(false);
    if (/^(yes,? )?undo anyway[.!]*$/.test(low)) return this.undo(true);
    if (/^just do it[.!]*$/.test(low)) return this.justDoIt();
    if (/^(show me (changes )?first|ask me first|show me before you change things)[.!]*$/.test(low)) return this.tasteSet({ show_before_apply: true });
    if (/\b(how many|actions? (left|used)|bucket|credits?)\b/.test(low) && t.length < 60) return [await this.bucketMessage()];
    if (/^(what are )?my boundaries\??$/.test(low)) return [await this.boundariesMessage()];
    if (/^forget (that|the last) boundary[.!]*$/.test(low)) {
      const list = await this.boundaries();
      if (!list.length) return [this.say("You don't have any boundaries set.")];
      return this.boundaryForget(list[list.length - 1].id);
    }
    if (/^never\b/i.test(t)) return this.boundaryAdd(t);
    if (/^(what'?s|show) my taste( profile)?\??$/.test(low)) return [await this.tasteMessage()];

    return this.change(t);
  }

  async change(text) {
    const prot = await this.checkProtections();
    if (prot) return [prot];
    const bucket = await this.ledger.get(this.bowlId);
    if (bucket.used >= bucket.total) {
      return [this.error('bucket_empty', `You've used all ${bucket.total} actions in your bucket. Your bowl stays online either way, and undo and export are always free. A top-up pack gets me working again.`)];
    }

    const ctx = await this.context();
    const plan = await this.planner.plan(text, ctx);
    if (plan.type === 'reply') return [this.say(plan.text)];
    if (plan.type === 'clarify') return [this.error('unclear', plan.text, plan.text)];
    if (plan.type === 'blocked') return [this.error('blocked_path', plan.text, null, plan.path)];

    const changes = await this.withFeed(plan.changes);
    const kinds = (plan.kinds || []).filter((k) => ACTION_KINDS.includes(k));

    // Boundaries: the owner's words, checked before anything else happens.
    const boundaries = await this.boundaries();
    const scopedHits = boundaryHits(boundaries, kinds);
    let forced = null;
    for (const b of scopedHits) {
      if (ASKS_FIRST.test(b.words)) { forced = b; continue; }
      return [this.error('boundary_hit', `You told me: "${b.words}" So I won't do that. If you've changed your mind, say "forget that boundary" first.`, null, null, null, { boundary: b })];
    }

    await checkChanges(changes, (p) => this.raw.readFile(p)); // never propose what can't be applied
    const finalPlan = { ...plan, kinds, changes };
    const taste = parseTaste(await this.raw.readFile('agent/taste.md'));
    const extra = changes.some((c) => c.path === 'agent/taste.md') ? [] : await this.askOnceAboutTaste(taste, kinds);

    if (taste.show_before_apply || forced) {
      const base = {};
      for (const c of changes) base[c.path] = await this.raw.readFile(c.path);
      this.pending = { id: `p_${Date.now().toString(36)}${(seq++).toString(36)}`, plan: finalPlan, forced, text, base };
      return [this.proposal(this.pending, forced), ...extra];
    }
    return [...(await this.apply(finalPlan)), ...extra];
  }

  async approve(id) {
    if (!this.pending || this.pending.id !== id) return [this.error('no_proposal', "That proposal isn't waiting anymore. Tell me again what you'd like and I'll set it up.")];
    const { plan, base, text } = this.pending;
    this.pending = null;
    // If a file moved on since I showed you the change, applying it would undo the newer edit.
    for (const [path, was] of Object.entries(base || {})) {
      const now = await this.raw.readFile(path);
      if (now !== was && path !== 'agent/taste.md') {
        const fresh = await this.change(text);
        return [this.say(`${path} changed since I showed you that, so here's a fresh version.`), ...fresh];
      }
    }
    return this.apply(plan);
  }

  async adjust(id, text) {
    if (!this.pending || this.pending.id !== id) return [this.error('no_proposal', "That proposal isn't waiting anymore. Tell me what you'd like instead.")];
    this.pending = null;
    return this.change(text);
  }

  async cancel(id) {
    if (!this.pending || (id && this.pending.id !== id)) return [this.say('Nothing was waiting, so nothing changed.')];
    this.pending = null;
    return [this.say("Okay, I won't make that change. Nothing was touched.")];
  }

  async apply(plan) {
    const before = await this.ledger.get(this.bowlId);
    const n = before.used + 1;
    const message = `Rama: ${plan.summary}\n\nRama-Action: ${n}/${before.total}\nRama-Kinds: ${plan.kinds.join(', ') || 'none'}\nRequested-By: owner`;
    const { sha } = await this.repo.commit(plan.changes.map(({ path, content }) => ({ path, content })), message);
    const after = await this.ledger.add(this.bowlId, 1);
    const msgs = [{
      id: mid(), type: 'applied', commit: sha, summary: plan.summary,
      changes: plan.changes.map((c) => ({ path: c.path, plain: c.plain })),
      bucket: this.bucketShape(after), status: 'saved',
      text: `Done: ${lowerFirst(plan.summary)} Say "undo that" any time.${plan.note ? ' ' + plan.note : ''}`
    }];
    this.trackLive(sha, plan.changes);
    return msgs;
  }

  // ---------- undo ----------

  async undo(force) {
    const target = await this.lastUndoable();
    if (!target) return [this.error('nothing_to_undo', "There's nothing of mine to undo. If you changed something by hand, that lives in your repo history.")];
    const restore = [];
    const conflicts = [];
    for (const path of target.paths) {
      if (path === 'feed.json') continue; // rebuilt from posts below
      const atTarget = await this.raw.readFile(path, target.sha);
      const now = await this.raw.readFile(path);
      if (!sameContent(atTarget, now)) conflicts.push(path);
      restore.push({ path, content: target.parent ? await this.raw.readFile(path, target.parent) : null });
    }
    if (conflicts.length && !force) {
      return [this.error('undo_conflict', `Something changed in ${conflicts.join(', ')} after my edit, so undoing would also wipe that newer change. Say "undo anyway" if that's fine.`, 'Undo anyway?')];
    }
    const changes = await this.withFeed(restore.filter((c) => !(c.content === null && !(/^(content|assets|images)\//.test(c.path)))));
    if (!changes.length) return [this.error('nothing_to_undo', 'That change has nothing left to undo.')];
    const summary = target.message.replace(/^Rama:\s*/, '');
    const { sha } = await this.repo.commit(changes, `Rama: Undo "${summary}"\n\nRama-Undoes: ${target.sha}\nRequested-By: owner`);
    this.trackLive(sha, changes);
    return [{ id: mid(), type: 'reverted', commit: sha, reverted_commit: target.sha, text: `Reverted. The bowl is back to how it was before my change: ${lowerFirst(summary.replace(/\.$/, ''))}.` }];
  }

  async lastUndoable() {
    const log = await this.raw.log(60);
    const undone = new Set();
    for (const c of log) {
      const full = await this.fullMessage(c.sha);
      const m = full.match(/Rama-Undoes: (\w+)/);
      if (m) undone.add(m[1]);
    }
    for (const c of log) {
      const subject = String(c.message || '').split('\n')[0];
      if (!/^Rama: /.test(subject) || /^Rama: Undo /.test(subject)) continue;
      const full = await this.fullMessage(c.sha);
      if (!/Rama-Action:/.test(full)) continue; // settings commits (taste, boundaries) aren't "that"
      if ([...undone].some((u) => c.sha.startsWith(u) || u.startsWith(c.sha))) continue;
      return { ...c, message: subject };
    }
    return null;
  }

  async fullMessage(sha) {
    const c = await this.raw.getCommit(sha);
    if (!c) return '';
    if (this.raw.commits) return (this.raw.commits.find((x) => x.sha === c.sha) || {}).message || c.message;
    if (this.raw.git) return this.raw.git('show', '-s', '--format=%B', sha);
    if (this.raw.fullMessage) return this.raw.fullMessage(sha);
    return c.message;
  }

  // ---------- taste ----------

  async tasteMessage(text) {
    const taste = parseTaste(await this.raw.readFile('agent/taste.md'));
    return { id: mid(), type: 'taste', fields: taste, schema: TASTE_FIELDS, text: text || 'This is how I read your taste. Change any of it.' };
  }

  async tasteSet(fields) {
    let clean;
    try { clean = validateTasteUpdate(fields); } catch (e) { return [this.error('bad_taste', e.message)]; }
    const cur = await this.raw.readFile('agent/taste.md');
    const next = writeTaste(cur || '', clean);
    if (next !== cur) await this.repo.commit([{ path: 'agent/taste.md', content: next }], `Rama: Update taste profile (${Object.keys(clean).join(', ')})\n\nRama-Setting: taste\nRequested-By: owner`);
    const note = 'show_before_apply' in clean
      ? (clean.show_before_apply ? "Got it. I'll show you every change before I make it." : "Got it. From now on I'll just do it, and you can always say \"undo that.\"")
      : 'Saved to your taste profile.';
    return [await this.tasteMessage(note)];
  }

  async justDoIt() {
    const out = await this.tasteSet({ show_before_apply: false });
    if (this.pending) out.push(...(await this.approve(this.pending.id)));
    return out;
  }

  async askOnceAboutTaste(taste, kinds) {
    if (!kinds.some((k) => k.startsWith('theme.'))) return [];
    if (taste.aesthetic || taste.asked.includes('aesthetic')) return [];
    const cur = await this.raw.readFile('agent/taste.md');
    await this.repo.commit([{ path: 'agent/taste.md', content: writeTaste(cur || '', { asked: [...taste.asked, 'aesthetic'] }) }], 'Rama: Note that I asked about your aesthetic\n\nRama-Setting: taste');
    return [this.say("One question, once, so I get your taste right: how should the bowl feel? Quiet and roomy, cozy, loud and weird, anything. Until you say, I'll keep changes close to what you ask for.")];
  }

  // ---------- boundaries ----------

  async boundaries() { return parseBoundaries(await this.raw.readFile('agent/boundaries.md')); }

  async boundariesMessage() {
    const list = await this.boundaries();
    return { id: mid(), type: 'boundaries', boundaries: list, text: list.length ? 'These are the things you told me never to do.' : "You haven't set any boundaries." };
  }

  async boundaryAdd(words) {
    const w = String(words || '').trim();
    if (!w) return [this.error('bad_boundary', 'Tell me in your own words what I should never do.')];
    const last = await this.lastUndoable();
    const vague = /^never (do|did) (this|that|it) again[.!]*$/i.test(w);
    if (vague && !last) return [this.error('unclear', "I'm not sure what \"this\" is. Tell me what I should never do, in a sentence.", 'What should I never do?')];
    const about = vague ? `my change "${last.message.replace(/^Rama:\s*/, '')}" (my words, describing what you pointed at)` : '';
    const cur = await this.raw.readFile('agent/boundaries.md');
    const added = this.now().toISOString().slice(0, 10);
    const { text, id, duplicate } = addBoundary(cur || '', { words: w, about, added });
    if (!duplicate) await this.repo.commit([{ path: 'agent/boundaries.md', content: text }], `Rama: Record a boundary in your words\n\nRama-Setting: boundary\nRequested-By: owner`);
    let suggested = suggestScope(w);
    if (vague && last) {
      const full = await this.fullMessage(last.sha);
      const k = (full.match(/Rama-Kinds: (.*)/) || [])[1];
      suggested = k ? k.split(',').map((s) => s.trim()).filter((s) => ACTION_KINDS.includes(s)) : [];
    }
    const boundary = (await this.boundaries()).find((b) => b.id === id);
    if (suggested.length) this.pendingScope = { boundaryId: id, kinds: suggested };
    return [{
      id: mid(), type: 'boundary', state: duplicate ? 'exists' : 'recorded', boundary, suggested_scope: suggested,
      buttons: suggested.length ? ['confirm_scope', 'skip_scope'] : [],
      text: (duplicate ? 'You already told me that one. ' : `Written down, in your words: "${w}" `) +
        (suggested.length ? `I think that covers: ${suggested.map(plainKind).join(', ')}. Is that right? Once you confirm, I'll block those changes automatically.` : "I'll check every change against it.")
    }];
  }

  async boundaryScope(id, scope) {
    let fallback = this.pendingScope && this.pendingScope.boundaryId === id ? this.pendingScope.kinds : null;
    if (!fallback) {
      const b = (await this.boundaries()).find((x) => x.id === id);
      fallback = b ? suggestScope(b.words) : [];
    }
    const kinds = (Array.isArray(scope) ? scope : fallback).filter((k) => ACTION_KINDS.includes(k));
    if (!kinds.length) return [this.error('bad_boundary', 'That scope has nothing I recognize.')];
    const cur = await this.raw.readFile('agent/boundaries.md');
    const next = setBoundaryScope(cur || '', id, kinds);
    await this.repo.commit([{ path: 'agent/boundaries.md', content: next }], `Rama: Confirm what a boundary covers\n\nRama-Setting: boundary\nRequested-By: owner`);
    this.pendingScope = null;
    const boundary = (await this.boundaries()).find((b) => b.id === id);
    return [{ id: mid(), type: 'boundary', state: 'scoped', boundary, text: `Locked in. I'll stop before any change that touches ${kinds.map(plainKind).join(', ')}.` }];
  }

  async boundaryForget(id) {
    const cur = await this.raw.readFile('agent/boundaries.md');
    const b = parseBoundaries(cur).find((x) => x.id === id);
    if (!b) return [this.error('bad_boundary', "I couldn't find that boundary.")];
    await this.repo.commit([{ path: 'agent/boundaries.md', content: removeBoundary(cur, id) }], `Rama: Forget a boundary, as asked\n\nRama-Setting: boundary\nRequested-By: owner`);
    return [{ id: mid(), type: 'boundary', state: 'forgotten', boundary: b, text: `Forgotten: "${b.words}"` }];
  }

  // ---------- bucket ----------

  bucketShape(b) { return { used: b.used, total: b.total, text: `${b.used} of ${b.total} actions used` }; }

  async bucketMessage() {
    const b = await this.ledger.get(this.bowlId);
    return { id: mid(), type: 'bucket', ...this.bucketShape(b), text: `${b.used} of ${b.total} actions used. Undo, taste changes and boundaries are always free.` };
  }

  // ---------- helpers ----------

  async checkProtections(force = false) {
    const fresh = Date.now() - this.protectionsCheckedAt < 10 * 60 * 1000;
    if (!force && fresh && this.protectionsOk) return null;
    const p = await this.raw.protections();
    this.protectionsCheckedAt = Date.now();
    this.protectionsOk = !!(p.nonFastForward && p.deletion);
    if (this.protectionsOk) return null;
    const missing = [!p.nonFastForward && 'block force pushes', !p.deletion && 'block deleting the main branch'].filter(Boolean);
    return this.error('unprotected_repo', `Before I touch anything, your repo needs its safety rules switched on (${missing.join(' and ')}). That way nothing I do can erase your history. It's a one-time setting, and the setup page walks you through it.`, 'Want me to show you the steps?');
  }

  async context() {
    const lastLog = await this.lastUndoable();
    return {
      read: (p) => this.raw.readFile(p),
      posts: () => this.posts(),
      now: this.now,
      lastRamaChange: lastLog ? { summary: lastLog.message.replace(/^Rama:\s*/, ''), sha: lastLog.sha } : null
    };
  }

  async posts() {
    const paths = (await this.raw.listFiles('content/posts/')).filter((p) => p.endsWith('.md'));
    const out = [];
    for (const p of paths) out.push(parsePost(p, await this.raw.readFile(p)));
    return out;
  }

  // feed.json is never written by a planner. When posts change, Rama rebuilds it
  // from the shared posts, so unshared posts have no way in.
  async withFeed(changes) {
    const own = changes.filter((c) => c.path !== 'feed.json');
    if (!own.some((c) => c.path.startsWith('content/posts/'))) return own;
    const byPath = new Map();
    for (const p of await this.posts()) byPath.set(p.path, p);
    for (const c of own.filter((x) => x.path.startsWith('content/posts/') && x.path.endsWith('.md'))) {
      if (c.content === null) byPath.delete(c.path);
      else byPath.set(c.path, parsePost(c.path, c.content));
    }
    const cur = await this.raw.readFile('feed.json');
    const next = buildFeed(cur, [...byPath.values()]);
    return next === cur ? own : [...own, { path: 'feed.json', content: next, plain: 'Refresh your public feed (shared posts only)' }];
  }

  trackLive(sha, changes) {
    this.onEvent({ id: mid(), type: 'status', commit: sha, state: 'saved' });
    if (!this.watchLive || !this.bowlDomain) return;
    const probe = changes.find((c) => c.content !== null && typeof c.content === 'string');
    if (!probe) return;
    this.onEvent({ id: mid(), type: 'status', commit: sha, state: 'deploying' });
    this.watchLive(this.bowlDomain, probe.path, probe.content)
      .then((ok) => this.onEvent({ id: mid(), type: 'status', commit: sha, state: ok ? 'live' : 'slow', url: `https://${this.bowlDomain}/` }))
      .catch(() => this.onEvent({ id: mid(), type: 'status', commit: sha, state: 'slow' }));
  }

  proposal(p, forced) {
    return {
      id: mid(), type: 'proposal', proposal_id: p.id, summary: p.plan.summary,
      changes: p.plan.changes.map((c) => ({ path: c.path, plain: c.plain })),
      kinds: p.plan.kinds, cost: { actions: 1 }, buttons: ['approve', 'adjust', 'cancel'],
      note: forced ? `You told me: "${forced.words}" So I'm checking with you first.` : (p.plan.note || null),
      text: `Here's what I'll do: ${p.plan.summary} Approve, adjust, or cancel?`
    };
  }

  say(text) { return { id: mid(), type: 'say', text }; }

  error(code, text, question = null, path = null, detail = null, extra = {}) {
    return { id: mid(), type: 'error', code, text, question, path, ...(detail ? { detail } : {}), ...extra };
  }

  async result(messages) {
    const b = await this.ledger.get(this.bowlId);
    const taste = parseTaste(await this.raw.readFile('agent/taste.md'));
    return {
      messages,
      state: {
        bucket: this.bucketShape(b),
        show_before_apply: taste.show_before_apply,
        pending_proposal_id: this.pending ? this.pending.id : null,
        protections: this.protectionsOk === null ? 'unchecked' : this.protectionsOk ? 'ok' : 'missing'
      }
    };
  }
}

function sameContent(a, b) {
  if (a === b) return true;
  if (a == null || b == null) return false;
  if (typeof a === 'string' && typeof b === 'string') return a === b;
  const x = a instanceof Uint8Array ? a : new Uint8Array(a);
  const y = b instanceof Uint8Array ? b : new Uint8Array(b);
  return x.length === y.length && x.every((v, i) => v === y[i]);
}

function lowerFirst(s) { return s ? s[0].toLowerCase() + s.slice(1) : s; }

export function plainKind(k) {
  return {
    'theme.colors': 'your colors', 'theme.fonts': 'your fonts', 'theme.layout': 'your layout', 'theme.other': 'your theme',
    'profile.edit': 'your name, tagline and bio', 'post.write': 'writing posts', 'post.edit': 'editing posts',
    'post.share': 'sharing posts to your feed', 'post.unshare': 'unsharing posts', 'post.delete': 'deleting posts',
    'pin.set': 'pinning notes', 'pin.clear': 'taking pins down', 'image.add': 'adding images', 'socials.share': 'posting to your socials'
  }[k] || k;
}
