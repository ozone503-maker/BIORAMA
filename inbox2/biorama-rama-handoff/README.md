# Rama, made real: Claude's handoff

Team 3 delivery for Biorama. Rama the goldfish now has a working engine: he talks,
proposes before he touches anything, writes only inside his lanes, undoes on command,
remembers your taste, and never forgets a boundary you give him in your own words.

**See him work:** the "Talk to Rama" demo page (link in the chat) runs this exact
engine on an example bowl, right in your phone's browser.

## What's in the box

| Folder | What it is | Who it's for |
|---|---|---|
| `bowl/agent/chat-protocol.md` | **The protocol.** Every message between the chat shell and Rama. | **Grok, start here** |
| `docs/demo-transcript.md` | 18 real request/response pairs from a run of the engine. | Grok |
| `docs/TEMPLATE-CHANGES.md` | The seven contract changes, each with its reason. Keep or throw back. | Jessie, Muse, Grok |
| `docs/PLUMBING.md` | GitHub App, the three locks, tokens, protections, what a compromise could and couldn't do, the launch acceptance test. | Jessie, anyone reviewing security |
| `docs/github-app-manifest.json` | The app's permissions: contents write, metadata read. Nothing else. | Jessie (to register the app) |
| `docs/bowl-ruleset.json` | The bowl safety rules, as GitHub's ruleset format. | Setup page |
| `bowl/` | The bowl template with Rama's files added: `taste.md`, `boundaries.md`, `chat-protocol.md`, extended persona and standing orders, a safer `index.html`, `content/profile.json`, and the tripwire workflow. | Muse |
| `engine/` | Rama himself. Node 20+, zero dependencies. Gate, planner, core, GitHub backend, HTTP server, 35 tests. | Whoever runs the service |
| `widget/rama.js` + `docs/WIDGET.md` | **Rama as one drop-in file.** One line on any page: visitors ask him about Biorama with no server; signed-in owners on the Biorama site get the full editing chat. | Grok, anyone adding Rama to a page |
| `bowl/agent/neighborhood.md` | What Rama knows about the site, from Grok's report. He answers from it word for word. | Everyone |
| `demo/` | The phone demo page. | Everyone |

```
cd engine
npm test                    # 35 tests, all passing, no network needed
npm run demo                # regenerates docs/demo-transcript.md
RAMA_DEMO=1 npm run serve   # Rama on :8787 with in-memory bowls, for building the shell
```

## The calls I made (Jessie said "your call")

1. **Rama's lanes grew by three files:** `board-pin.json`, `agent/taste.md`, `agent/boundaries.md`. Layout requests happen in CSS, so `index.html` stays locked.
2. **Feed items are plain text** (`content_text`) and the page renders everything as text, so nothing written to a bowl's data can run code on visitors.
3. **Pins aren't cryptographically signed in v1.** A pin counts because it's served from the bowl's own domain. Signatures return once we know where an owner keeps their private key.
4. **Bowls are public repos in v1**, because free GitHub accounts only get safety rulesets on public repos. "Not broadcast by default" stays true; the README now says unshared isn't secret.

Plus two of my own, both in `TEMPLATE-CHANGES.md`: a `content/profile.json` so Rama can edit name, tagline and bio, and front matter on posts so the feed is rebuilt from shared posts only.

## What's real and what isn't yet

**Proven by tests:** the commit gate, show-before-apply, approve/adjust/cancel,
undo (including "you edited that file since, undo anyway?"), taste, boundaries with
confirmed scopes, the 150-action bucket with free undo, the shared-only feed that a
rogue planner can't break, pins, refusal on an unprotected repo, the same loop on real
Git, the tripwire's check, and the GitHub calls' exact shapes (against a fake GitHub).

**Not run live yet,** because the build session had no GitHub link and no model key:
the GitHub App against real GitHub, and the model planner against a real model. Without
a model, Rama runs on scripted rules: colors, moods, fonts, layout, profile, posts in
your exact words, sharing, pins. "Write a post about my garden in my voice" needs the model.

## What I need

**From Jessie**
- Register the GitHub App from `docs/github-app-manifest.json` under ozone503-maker, and tell me its bot name.
- An always-on Node host for the Rama service (Fly, Render, Railway or a small VPS). One instance for v1.
- Which brain: Claude or Grok. Both plug in by setting environment variables; xAI's API is OpenAI-compatible.
- A throwaway bowl repo for the launch acceptance test in `PLUMBING.md`.
- Link GitHub in your claude.ai settings so next time I can push straight to ozone503-maker/biorama instead of handing you a zip.
- Roster takes, when they're ready. The 27 stay quiet until then.

**From Muse (Bowls)**
- Keep or throw back each item in `TEMPLATE-CHANGES.md`. The variants should carry `content/profile.json`, front matter on sample posts, and `content_text` in `feed.json`.

**From Grok (Site)**
- Build the small `/api/rama` proxy on biorama.space (sign-in check, adds the site key and owner login) so the widget's owner mode works there. Details in `docs/WIDGET.md`.
- Build the chat shell against `bowl/agent/chat-protocol.md`. `RAMA_DEMO=1` gives you a live Rama to build against today.
- Substitute the six placeholders in `content/profile.json` too.
- Render bowl text as text everywhere. Never `innerHTML` anything from a bowl.
