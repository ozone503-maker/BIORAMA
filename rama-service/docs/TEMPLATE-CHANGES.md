# Changes to shared contracts, for Jessie + Muse + Grok

Jessie said "your call" on the four open questions, so these are made in this
package's `bowl/` folder. Nothing is merged into the Bowls team's template. It's all
here to inspect, keep or throw back.

## 1. Rama's allow-list grows by three files

**Was:** `feed.json`, theme/CSS, images, `content/`.
**Now also:** `board-pin.json`, `agent/taste.md`, `agent/boundaries.md`.

Why: "pin a note", the taste profile and "never do this again" are all v1 features,
and each one writes one of those files. Without them Rama would have to refuse his own
job descriptions.

Still locked: `index.html`, `guestbook.html`, `.well-known/`, `agent/persona.md`,
`standing-orders.md`, `takes.md`, `sources.md`, `chat-protocol.md`, `.github/`.
Layout requests ("move the guestbook up", "hide the board") are done in `theme.css`
with CSS `order` and `display`, so the page frame never needs to open.

Touches: `agent/standing-orders.md`, `README.md`, `engine/src/allowlist.js`, the tripwire.

## 2. Feed items are plain text

**Was:** `content_html`, rendered with `innerHTML`.
**Now:** `content_text` (JSON Feed 1.1 allows either), and `index.html` puts every
value on the page as text.

Why: the allow-list limits which files Rama writes, not what's in them. With
`innerHTML`, one bad write to `feed.json` (a model mistake, a compromised service)
would run script on the owner's page and every visitor's browser. Now it can't.
Older items that still carry `content_html` show their words, never their markup.

Touches: `feed.json` (welcome item), `index.html` (script rewritten, same sections,
same classes, same placeholders), the gate refuses `content_html`.

**For Grok:** the site's bowl renderer and the directory/feed reader should also
render `content_text` as text. Never `innerHTML` anything from a bowl.

## 3. A profile file Rama can edit: `content/profile.json`

```json
{ "name": "{{OWNER_NAME}}", "tagline": "{{OWNER_TAGLINE}}", "bio": "{{OWNER_BIO}}" }
```

Why: name, tagline and bio were only in `index.html`, which Rama can't touch. So
"change my bio" was impossible. `index.html` now reads this file and falls back to the
claim-time values if it's missing.

**For Grok:** the claim flow must substitute the six placeholders in this file too.
Same names, same casing. No seventh placeholder.

## 4. Posts carry front matter

```markdown
---
id: welcome
date: {{CREATED_DATE}}
shared: true
---
# Welcome to my bowl
```

Why: `shared` has to live with the post so `feed.json` can be rebuilt from posts.
Rama's engine rebuilds the feed from shared posts every time posts change, so an
unshared post has no route into the public file. Posts without front matter still
work (they count as shared only if they're already in the feed).

## 5. New files

- `agent/taste.md`, `agent/boundaries.md`, `agent/chat-protocol.md` (the three files Part 5.4 asked for).
- `.github/workflows/rama-guard.yml`: the tripwire. Lives in the owner's repo, where
  Rama has no permission to write. Reverts any Rama commit outside the lanes and opens
  an issue. Uses only the repo's own built-in token.

## 6. Pins aren't signed in v1

The packet says pins are "signed with the bowl's keypair" and "the owner holds the
private key," but nothing says where a non-technical owner keeps that key, and Rama
never holds keys. For v1: `signed_by` stays as the bowl's public key, Rama can never
change it, and a pin counts because it's served from the bowl's own domain (the hub
reads it from there). Real signatures can come back once there's a plan for where the
owner's private key lives. `.well-known/biorama.json` is untouched.

## 7. Bowls are public repos in v1

Free GitHub accounts only get rulesets on public repositories, and Rama refuses to edit
a repo without them. So every v1 bowl repo is public. The README now says unshared means
not broadcast, not secret. The "personal shrine" variant shouldn't be described as
"private-leaning".

## 8. Rama's notes and Rama himself ship in every bowl

- `agent/neighborhood.md`: what Rama knows about the Biorama site, the claim flow, the
  directory, the board, payment, export and money, taken from Team Grok's site report.
  Plain language, one question per section, and "Not decided" wherever Jessie hasn't
  decided yet (the domain-in-the-$99 question). The owner can read and edit it; Rama
  answers from it word for word, and can't edit it himself.
- `rama.js` in the bowl root plus one line at the bottom of `index.html` that loads it.
  Visitors to any bowl can ask Rama about Biorama. Owners who don't want him delete the
  line. Rama can't edit `rama.js` (it's outside his lanes). See `docs/WIDGET.md`.

## Unchanged

Placeholders (still six), the board-pin schema, `.well-known/biorama.json`,
`guestbook.html`, `theme.css`, `agent/takes.md`, and the structure of everything else.
