# Your Bowl — Biorama Template

This is your bowl. You own it: your repo, your domain, your hosting, your bytes.
BroBots keeps the map and the agent layer. Never your bytes.

## What's in here

- `index.html` — your bowl's homepage (the room)
- `theme.css` — your bowl's look. Tell Rama to change anything.
- `feed.json` — the PUBLIC feed. It contains ONLY posts marked `shared: true`.
  Unshared posts never appear in this file. That is the privacy guarantee.
- `content/posts/` — your posts. Write here, or ask Rama to write them.
  Unshared means not broadcast, not secret: your repo is public, so anyone who
  goes looking can read it. Keep truly private things out of it.
- `content/profile.json`: your name, tagline and bio as the page shows them.
- `board-pin.json` — your one active bulletin-board pin. `active: false` = quiet glass.
- `guestbook.html` — your guestbook wall. Notes arrive via Webmention; you approve them.
- `.well-known/biorama.json` — your bowl's identity (keypair) and links.
- `agent/` — Rama's instructions. Read them. Change them. They're yours.
  `taste.md` is how you like things. `boundaries.md` is what Rama must never do, in your words.
- `.github/workflows/rama-guard.yml`: a tripwire Rama can't touch. If Rama ever
  commits outside his lane, it reverts the change and tells you.

## How to talk to Rama

Talk like a person. Plain language, no code.

- "Set up my bowl. My name is ___, and I want it to feel like ___."
- "Make the background darker."
- "Turn my bowl into a living mood board for my current obsession: ___."
- "Pin a note on the communal board: 'come by.'"
- "Share my latest post to my socials."
- "The layout broke. Fix it."
- "Undo that." — every edit is a commit. Everything is reversible.
- "Never do this again." Rama writes down your exact words and sticks to them.
- "Just do it." Rama stops showing you each change first. "Show me first" turns it back on.

## The rules that protect you

- Rama commits only to the allow-list: `feed.json`, `board-pin.json`, theme/CSS files,
  images, `content/` directories, and your `agent/taste.md` and `agent/boundaries.md`.
- The repo has rulesets blocking force-pushes and history rewrites.
- The agent app never has admin scope.
- Revoke Rama's access any time, one click. Git history is the recovery mechanism.
- Top-ups are never required to keep the room online or to export.

## The deal

$99 one-time. Includes first-year domain (~$2 value) + setup + a fair-use bucket of 150 agent actions.
Top-up packs available for heavy use. No rent on the room. No ads. No attention tax.

The goldfish finally gets to own the bowl.

## Changelog

- v3.1 (Team Grok): domain plan corrected in rama.js, sources.md, packet Economics; neighborhood money note; spec wording.
