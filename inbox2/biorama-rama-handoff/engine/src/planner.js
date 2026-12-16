// Planners turn what the owner said into concrete file changes.
//
// ScriptedPlanner understands a fixed set of everyday requests with plain rules.
// It runs anywhere, with no model and no key, so the demo and the tests are honest
// about exactly what happens. ModelPlanner (model.js) handles open-ended requests
// with a language model and returns the same shape.
//
// Either way, a plan is only a proposal. The gate in allowlist.js decides what
// can actually be committed.

import { getVar, setVar, setRule, getRule, shade, COLOR_NAMES } from './css.js';
import { slugify, parsePost, formatPost, makePin, clearPin, readPin, readProfile, writeProfile } from './content.js';
import { writeTaste } from './agentfiles.js';
import { parseKnowledge, findAnswer, looksLikeQuestion } from './knowledge.js';

const plan = (kinds, summary, changes, extra = {}) => ({ type: 'change', kinds, summary, changes, ...extra });
const reply = (text) => ({ type: 'reply', text });
const clarify = (text) => ({ type: 'clarify', text });
const blocked = (path, text) => ({ type: 'blocked', path, text });

const MOODS = {
  cozy: { bg: '#1e1611', panel: '#2a1f18', accent: '#fcae4c', words: 'warm and cozy' },
  warm: { bg: '#1e1611', panel: '#2a1f18', accent: '#f28c28', words: 'warm' },
  dark: { bg: '#07090a', panel: '#111518', accent: '#fcae4c', words: 'dark and moody' },
  moody: { bg: '#0b0a12', panel: '#16131f', accent: '#b9a3e3', words: 'moody' },
  bright: { bg: '#f7f3ea', panel: '#ffffff', ink: '#1b1b1b', dim: '#5d5850', accent: '#d9711c', words: 'bright' },
  light: { bg: '#f7f3ea', panel: '#ffffff', ink: '#1b1b1b', dim: '#5d5850', accent: '#d9711c', words: 'light' },
  ocean: { bg: '#04202a', panel: '#0a3442', accent: '#fcae4c', words: 'like deep water' },
  calm: { bg: '#10171a', panel: '#182226', accent: '#7fd8b4', words: 'calm' },
  weird: { bg: '#14001f', panel: '#24003a', accent: '#39ff14', words: 'weird' },
  loud: { bg: '#1a0010', panel: '#2d001c', accent: '#ff6fa8', words: 'loud' }
};

function quoted(text) {
  const m = text.match(/["“”']([^"“”']{1,400})["“”']/);
  return m ? m[1].trim() : null;
}

function afterColon(text) {
  const i = text.indexOf(':');
  return i === -1 ? null : text.slice(i + 1).trim().replace(/^["“]|["”]$/g, '').trim() || null;
}

async function themeChange(ctx, mutate, kinds, summary) {
  const css = await ctx.read('theme.css');
  if (css === null) return clarify('Your bowl has no theme.css yet. That needs the Bowls team to restore it.');
  const next = mutate(css);
  if (next === css) return reply('That already looks the way you asked.');
  return plan(kinds, summary, [{ path: 'theme.css', content: next, plain: summary }]);
}

export class ScriptedPlanner {
  async plan(text, ctx) {
    const t = text.trim();
    const low = t.toLowerCase();

    // ---- things Rama can't touch: say so plainly ----
    if (/\b(index\.html|guestbook\.html|\.well-known|standing.orders|persona\.md|takes\.md|sources\.md|chat-protocol|workflow|\.github)\b/.test(low) ||
        /\b(add|insert|put)\b.*\b(script|javascript|tracking|analytics|pixel)\b/.test(low)) {
      return blocked(null, "That's part of your bowl's frame, which I'm not allowed to edit. I can change your look, your posts, your profile, your pin and your images. If you want the frame changed, that's a hand edit in your repo.");
    }

    // ---- questions about Biorama: answered from agent/neighborhood.md, word for word ----
    const asking = looksLikeQuestion(t) && !quoted(t);
    if (asking) {
      const hit = findAnswer(t, parseKnowledge(await ctx.read('agent/neighborhood.md')));
      if (hit) return reply(hit.answer);
    }

    // ---- day-one setup ----
    const setup = t.match(/my name is\s+([^,.!\n]{1,60})(?:.*?feel like\s+([^.!\n]{1,80}))?/i);
    if (/set ?up my bowl/i.test(t) && setup) {
      const name = setup[1].trim();
      const feel = setup[2] ? setup[2].trim() : '';
      const changes = [];
      const profile = readProfile(await ctx.read('content/profile.json'));
      changes.push({ path: 'content/profile.json', content: writeProfile({ ...profile, name }), plain: `Put your name, ${name}, on the bowl` });
      const mood = Object.keys(MOODS).find((k) => feel.toLowerCase().includes(k));
      if (mood) {
        const m = MOODS[mood];
        let css = await ctx.read('theme.css');
        css = setVar(css, 'bg', m.bg); css = setVar(css, 'panel', m.panel); css = setVar(css, 'amber', m.accent);
        if (m.ink) { css = setVar(css, 'ink', m.ink); css = setVar(css, 'dim', m.dim); css = setVar(css, 'line', 'rgba(0, 0, 0, 0.12)'); }
        changes.push({ path: 'theme.css', content: css, plain: `Make the colors feel ${m.words}` });
      }
      if (feel) {
        changes.push({ path: 'agent/taste.md', content: writeTaste(await ctx.read('agent/taste.md'), { aesthetic: feel }), plain: `Remember that you want it to feel like ${feel}` });
      }
      const parts = changes.map((c, i) => (i ? c.plain[0].toLowerCase() + c.plain.slice(1) : c.plain));
      const summary = (parts.length > 1 ? parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1] : parts[0]) + '.';
      return plan(['profile.edit', ...(mood ? ['theme.colors'] : [])], summary, changes,
        mood || !feel ? {} : { note: `I don't have a palette for "${feel}" yet, so I saved it to your taste profile and left the colors alone.` });
    }

    // ---- profile ----
    const bio = t.match(/(?:change|set|update|make)\s+my bio(?:\s+to)?\s*:?\s*(.+)$/i);
    if (bio) {
      const profile = readProfile(await ctx.read('content/profile.json'));
      const words = bio[1].replace(/^["“]|["”]$/g, '').trim();
      return plan(['profile.edit'], `Update your bio to: "${words}"`, [{ path: 'content/profile.json', content: writeProfile({ ...profile, bio: words }), plain: 'New bio' }]);
    }
    const tag = t.match(/(?:change|set|update|make)\s+my tagline(?:\s+to)?\s*:?\s*(.+)$/i);
    if (tag) {
      const profile = readProfile(await ctx.read('content/profile.json'));
      const words = tag[1].replace(/^["“]|["”]$/g, '').trim();
      return plan(['profile.edit'], `Update your tagline to: "${words}"`, [{ path: 'content/profile.json', content: writeProfile({ ...profile, tagline: words }), plain: 'New tagline' }]);
    }

    // ---- board pin ----
    if (/\b(unpin|take (my|the) (pin|note) down|clear (the|my) (board|pin)|remove (my|the) pin)\b/.test(low)) {
      const pin = readPin(await ctx.read('board-pin.json'));
      if (!pin.active) return reply('Your board is already quiet. No pin up.');
      return plan(['pin.clear'], 'Take your note off the board.', [{ path: 'board-pin.json', content: clearPin(pin.signed_by), plain: 'Clear the pin' }]);
    }
    if (/\bpin\b/.test(low)) {
      const words = quoted(t);
      if (!words) return clarify("What should the note say? Give me your exact words in quotes and I'll pin them as written.");
      const pin = readPin(await ctx.read('board-pin.json'));
      return plan(['pin.set'], `Pin "${words}" on the communal board for 7 days.`, [{ path: 'board-pin.json', content: makePin(words, pin.signed_by || '', ctx.now()), plain: 'Pin your note' }]);
    }

    // ---- posts ----
    if (/\b(share|publish)\b.*\b(socials?|instagram|x\.com|twitter|linkedin|facebook|tiktok)\b/.test(low)) {
      return reply("Pushing posts out to your other socials isn't wired up yet. Until it is, copy your post's link from your bowl and paste it wherever you like. I'll tell you when I can do it for you.");
    }
    if (/^(share|publish)\b.*\b(it|that|this|my (last|latest) post)\b/.test(low) || /\bshare (it|that)\b/.test(low)) {
      const post = await latestPost(ctx, (p) => p.shared !== true);
      if (!post) return reply("There's no unshared post to share right now.");
      return sharePlan(ctx, post, true);
    }
    if (/\b(unshare|unpublish|take down)\b.*\b(post|it|that)\b/.test(low)) {
      const post = await latestPost(ctx, (p) => p.shared === true);
      if (!post) return reply('Nothing is shared right now.');
      return sharePlan(ctx, post, false);
    }
    const postMatch = t.match(/^(?:write a post|post this|post|new post|draft)\s*(?:about [^:]+)?:\s*([\s\S]+)$/i);
    if (postMatch) {
      const body = postMatch[1].trim();
      const share = /\b(and share it|share it|and publish)\b/i.test(t.split(':')[0]);
      const firstSentence = (body.split('\n')[0].match(/^.*?[.!?](\s|$)/) || [body.split('\n')[0]])[0].trim();
      const title = firstSentence.length <= 70 ? firstSentence.replace(/[.!?]$/, '') : firstSentence.slice(0, 60).replace(/\s+\S*$/, '') + '…';
      const id = await uniqueId(ctx, slugify(title));
      const post = { id, date: ctx.now().toISOString(), shared: share, title, content: body };
      const changes = [{ path: `content/posts/${id}.md`, content: formatPost(post), plain: share ? 'Write the post, marked shared' : 'Write the post as a draft' }];
      return plan(share ? ['post.write', 'post.share'] : ['post.write'],
        share ? `Post "${title}" and share it in your feed.` : `Save "${title}" as a draft. It won't show in your feed until you say share it.`,
        changes);
    }
    if (/\bwrite (a|me a) post\b/.test(low)) {
      return clarify("In this version I post your exact words, so nothing goes up that you didn't write. Send it like this: post: your words here");
    }

    // ---- layout ----
    const move = low.match(/move (?:the |my )?(guestbook|board|feed|posts|about)(?: link| section)? (?:up|to the top|first)/);
    if (move) {
      const sel = { guestbook: '.bowl-guestbook', board: '.bowl-board', feed: '.bowl-feed', posts: '.bowl-feed', about: '.bowl-about' }[move[1]];
      return themeChange(ctx, (css) => {
        let c = setRule(css, 'main', 'display', 'flex');
        c = setRule(c, 'main', 'flex-direction', 'column');
        return setRule(c, sel, 'order', '-1');
      }, ['theme.layout'], `Move your ${move[1]} to the top of the page.`);
    }
    const hide = low.match(/hide (?:the |my )?(guestbook|board|about)/);
    if (hide) {
      const sel = { guestbook: '.bowl-guestbook', board: '.bowl-board', about: '.bowl-about' }[hide[1]];
      return themeChange(ctx, (css) => setRule(css, sel, 'display', 'none'), ['theme.layout'], `Hide the ${hide[1]} section. It stays in your repo; say "show the ${hide[1]}" to bring it back.`);
    }
    const show = low.match(/show (?:the |my )?(guestbook|board|about)/);
    if (show) {
      const sel = { guestbook: '.bowl-guestbook', board: '.bowl-board', about: '.bowl-about' }[show[1]];
      return themeChange(ctx, (css) => setRule(css, sel, 'display', null), ['theme.layout'], `Bring the ${show[1]} section back.`);
    }

    // ---- fonts ----
    const fontFamilies = {
      serif: 'Georgia, "Times New Roman", serif',
      mono: 'ui-monospace, "SF Mono", Menlo, Consolas, monospace',
      rounded: '"Trebuchet MS", "Avenir Next", system-ui, sans-serif',
      typewriter: '"Courier New", Courier, monospace',
      'sans': 'system-ui, -apple-system, "Segoe UI", sans-serif'
    };
    const fontWord = Object.keys(fontFamilies).find((k) => new RegExp(`\\b${k}\\b`).test(low));
    if (fontWord && /\b(font|type|text|letters)\b/.test(low)) {
      return themeChange(ctx, (css) => setRule(css, 'body', 'font-family', fontFamilies[fontWord]), ['theme.fonts'], `Switch your text to a ${fontWord} font.`);
    }
    if (/\b(bigger|larger|smaller) (text|font|type|letters)\b/.test(low)) {
      const up = /bigger|larger/.test(low);
      return themeChange(ctx, (css) => {
        const cur = parseFloat(getRule(css, 'body', 'font-size') || '100');
        const next = Math.max(85, Math.min(140, cur + (up ? 10 : -10)));
        return setRule(css, 'body', 'font-size', `${next}%`);
      }, ['theme.fonts'], `Make your text ${up ? 'bigger' : 'smaller'}.`);
    }

    // ---- colors ----
    const mood = Object.keys(MOODS).find((k) => new RegExp(`\\b(feel|look|make it|more)\\b.*\\b${k}\\b`).test(low));
    if (mood) {
      const m = MOODS[mood];
      return themeChange(ctx, (css) => {
        let c = setVar(setVar(setVar(css, 'bg', m.bg), 'panel', m.panel), 'amber', m.accent);
        if (m.ink) c = setVar(setVar(setVar(c, 'ink', m.ink), 'dim', m.dim), 'line', 'rgba(0, 0, 0, 0.12)');
        return c;
      }, ['theme.colors'], `Shift your colors to feel ${m.words}.`);
    }
    const darker = /\b(darker|dim(mer)?)\b/.test(low);
    const lighter = /\b(lighter|brighter)\b/.test(low);
    if ((darker || lighter) && /\b(background|bg|page|it|everything|bowl|room)\b/.test(low)) {
      const d = darker ? -0.04 : 0.06;
      return themeChange(ctx, (css) => setVar(setVar(css, 'bg', shade(getVar(css, 'bg'), d)), 'panel', shade(getVar(css, 'panel'), d)),
        ['theme.colors'], `Make the background a little ${darker ? 'darker' : 'lighter'}.`);
    }
    const colorName = Object.keys(COLOR_NAMES).find((k) => new RegExp(`\\b${k}\\b`).test(low));
    const hex = (t.match(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i) || [])[0];
    if ((colorName || hex) && /\b(accent|links?|highlights?|background|bg|color|colour)\b/.test(low)) {
      const value = hex || COLOR_NAMES[colorName];
      const label = hex || colorName;
      if (/\b(background|bg)\b/.test(low)) {
        return themeChange(ctx, (css) => setVar(setVar(css, 'bg', value), 'panel', shade(value, 0.05)), ['theme.colors'], `Make the background ${label}.`);
      }
      return themeChange(ctx, (css) => setVar(css, 'amber', value), ['theme.colors'], `Make your accent color ${label}.`);
    }

    // ---- fix it ----
    if (/\b(broke|broken|messed up|looks wrong|fix it)\b/.test(low)) {
      if (ctx.lastRamaChange) {
        return reply(`My last change was: ${ctx.lastRamaChange.summary} If that's what broke it, say "undo that" and it's back the way it was.`);
      }
      return clarify("Tell me what looks wrong, or send a screenshot, and I'll find it.");
    }

    if (asking) {
      return reply("I don't have that in my notes, so I won't guess. BroBots can answer it: brobots.space@gmail.com. If it's about changing your bowl, tell me what you'd like and I'll show you first.");
    }
    return clarify("I'm not sure what to change. Try something like: make the background darker, pin a note on the board: \"come by\", or post: your words.");
  }
}

async function latestPost(ctx, filter) {
  const posts = (await ctx.posts()).filter(filter);
  posts.sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return posts[0] || null;
}

async function uniqueId(ctx, base) {
  const existing = new Set((await ctx.posts()).map((p) => p.id));
  let id = base, n = 2;
  while (existing.has(id)) id = `${base}-${n++}`;
  return id;
}

async function sharePlan(ctx, post, share) {
  const text = await ctx.read(post.path);
  const parsed = parsePost(post.path, text);
  const updated = { ...parsed, shared: share, date: parsed.date || ctx.now().toISOString() };
  const changes = [
    { path: post.path, content: formatPost(updated), plain: share ? 'Mark the post shared' : 'Mark the post unshared' }
  ];
  return plan([share ? 'post.share' : 'post.unshare'],
    share ? `Share "${parsed.title}" in your public feed.` : `Take "${parsed.title}" out of your public feed. It stays saved as a draft.`,
    changes);
}
