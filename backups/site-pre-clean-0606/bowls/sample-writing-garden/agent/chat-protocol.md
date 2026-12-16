# Rama Chat Protocol, v1

How the Biorama site's chat shell and Rama talk to each other.
Grok builds the shell against this. Rama's engine (`engine/src/server.js`) answers it.
Every shape below is real: `docs/demo-transcript.md` shows each one from an actual run.

The deal in one line: **the shell shows, Rama decides.** The shell renders what
Rama sends and sends what the owner taps or types. It never edits the bowl
itself and never rewrites Rama's words.

---

## 1. Transport

Plain HTTPS + JSON. One base URL for the Rama service (example: `https://rama.brobots.space`).

| Call | What it's for |
|---|---|
| `POST /v1/bowls/{bowl}/handoff` | Claim flow step 5. Opens Rama's session for this bowl. |
| `POST /v1/bowls/{bowl}/messages` | Everything the owner says or taps. |
| `GET /v1/bowls/{bowl}/events` | Server-sent events: deploy status after each change. |
| `GET /v1/bowls/{bowl}/state` | The status bar values, any time. |

`{bowl}` is the bowl's short id: lowercase letters, numbers and dashes, up to 63
characters (use the domain's first label, `kai` for `kai.space`).

**Headers**
- `Authorization: Bearer <site key>` on every call. The site holds this key, never the browser. The shell calls Rama through the site's own backend.
- `X-Owner-Github: <login>` on every call: who is signed in. Rama checks it matches the account that installed his GitHub App on this bowl.
- `EventSource` can't send headers, so the events stream also accepts `?key=<site key>`, from the site backend only.

Every `messages` and `handoff` response has the same envelope:

```json
{
  "messages": [ /* one or more Rama messages, in order */ ],
  "state": {
    "bucket": { "used": 4, "total": 150, "text": "4 of 150 actions used" },
    "show_before_apply": true,
    "pending_proposal_id": "p_mv7chmhz2",
    "protections": "ok"
  }
}
```

Show `messages` in order. Use `state` to refresh the status bar on every response.
`protections` is `ok`, `missing` or `unchecked`.

---

## 2. Handoff (claim flow, step 5: Meet Rama)

```json
POST /v1/bowls/kai/handoff
{
  "owner_name": "Kai",
  "owner_github": "kai-sponberg",
  "bowl_domain": "kai.space",
  "variant": "Writing garden",
  "repo": { "owner": "kai-sponberg", "name": "kai-bowl" },
  "installation_id": 51234567,
  "first_prompt": "Set up my bowl. My name is Kai, and I want it to feel like cozy rainforest mornings."
}
```

- `owner_name`, `bowl_domain`, `variant`: the same values the claim flow used for the
  six template placeholders. Same names, same casing.
- `repo` and `installation_id`: from GitHub's redirect after the owner installs the
  Rama app on their bowl repo.
- `first_prompt` is optional. If present, Rama answers it right after his hello,
  so the owner sees a proposal for a real first version within seconds.

Rama replies with a hello (`say`), then either a protection error (section 6) or
his answer to `first_prompt`.

---

## 3. What the owner sends

Everything goes to `POST /v1/bowls/{bowl}/messages`.

| `type` | Fields | When the shell sends it |
|---|---|---|
| `say` | `text` | The owner types anything. Commands work as plain words too (below). |
| `approve` | `proposal_id` | Approve button on a proposal. |
| `adjust` | `proposal_id`, `text` | Adjust button, then the owner types what to do instead. |
| `cancel` | `proposal_id` | Cancel button. |
| `undo` | `force` (optional, default false) | The undo button. `force: true` only after Rama asks "Undo anyway?" |
| `taste.get` | | Opening the taste settings panel. |
| `taste.set` | `fields` | Saving the taste panel. Send only changed fields. |
| `boundaries.get` | | Opening the boundaries list. |
| `boundary.add` | `words` | The "Never do this again" button sends `"words": "Never do this again"`. A typed rule sends the owner's exact words. |
| `boundary.scope` | `boundary_id`, `scope` (optional) | The owner confirms what a boundary covers. Omit `scope` to accept Rama's suggestion (works any time, not only right after). |
| `boundary.forget` | `boundary_id` | Delete on a boundary. |
| `bucket.get` | | Tapping the action counter. |

`say` also accepts `attachments` (a list). v1 Rama answers that he can't place
photos yet; the field is reserved so the shell doesn't need to change later.

**Plain-word commands** (typed into `say`, all work without buttons):
`undo that` · `undo anyway` · `just do it` · `show me first` · `yes` / `no` (when a
proposal is waiting) · `never ...` (any sentence starting with "never" is recorded
as a boundary, word for word) · `forget that boundary` · `my boundaries` ·
`what's my taste` · `how many actions`.

---

## 4. What Rama sends back

Every message has an `id`, a `type` and a `text` the shell shows as Rama's chat bubble.
Show `text` exactly as sent.

### `say`
Just talk. `{ "type": "say", "text": "..." }`

### `proposal`: show-before-apply

```json
{
  "type": "proposal",
  "proposal_id": "p_mv7chmhz2",
  "summary": "Move your guestbook to the top of the page.",
  "changes": [ { "path": "theme.css", "plain": "Move your guestbook to the top of the page." } ],
  "kinds": ["theme.layout"],
  "cost": { "actions": 1 },
  "buttons": ["approve", "adjust", "cancel"],
  "note": null,
  "text": "Here's what I'll do: Move your guestbook to the top of the page. Approve, adjust, or cancel?"
}
```

- Render `text`, then one button per entry in `buttons`. Under it, a small "1 action" tag from `cost`.
- `changes[].plain` is the plain-language list, for a "Details" fold-out. `path` is for the curious.
- `note`, when present, shows above the buttons. It's how Rama says "You told me: '...' So I'm checking with you first."
- Only one proposal waits at a time. A newer proposal replaces the older one; grey out old buttons when `state.pending_proposal_id` no longer matches.
- If the file changed between proposal and approval, Rama says so and sends a fresh proposal instead of applying the old one.

### `applied`: a change went in

```json
{
  "type": "applied",
  "commit": "494b4ac25325",
  "summary": "Make the background a little darker.",
  "changes": [ { "path": "theme.css", "plain": "Make the background a little darker." } ],
  "bucket": { "used": 1, "total": 150, "text": "1 of 150 actions used" },
  "status": "saved",
  "text": "Done: make the background a little darker. Say \"undo that\" any time."
}
```

Show the undo button prominently on the latest `applied` message. Then follow the
deploy status events for that `commit` (section 5).

### `reverted`: undo worked

```json
{ "type": "reverted", "commit": "a1b2c3", "reverted_commit": "494b4ac25325",
  "text": "Reverted. The bowl is back to how it was before my change: make the background a little darker." }
```

Undo is always free. It never changes the bucket.

### `taste`

```json
{
  "type": "taste",
  "fields": { "aesthetic": "cozy rainforest mornings", "tone": "", "maximalism": null,
              "colors": "", "typography": "", "show_before_apply": true, "asked": ["aesthetic"] },
  "schema": { "aesthetic": { "type": "text", "hint": "..." }, "maximalism": { "type": "scale", "hint": "..." } },
  "text": "This is how I read your taste. Change any of it."
}
```

Build the settings panel from `schema`: `text` is a short text box (200 characters max),
`scale` is a 1 to 5 slider with "not set", `bool` is a switch, `list` is read-only
(Rama's own bookkeeping). The full field list is in `agent/taste.md`.

### `boundaries` and `boundary`

`boundaries` lists them: `{ "type": "boundaries", "boundaries": [ { "id", "words", "scope", "about", "added" } ], "text": "..." }`.

`boundary` reports one change:

```json
{
  "type": "boundary",
  "state": "recorded",
  "boundary": { "id": "b1x9k2", "words": "Never change my fonts without asking.", "scope": [], "about": "", "added": "2026-10-13" },
  "suggested_scope": ["theme.fonts"],
  "buttons": ["confirm_scope", "skip_scope"],
  "text": "Written down, in your words: \"Never change my fonts without asking.\" I think that covers: your fonts. Is that right? Once you confirm, I'll block those changes automatically."
}
```

- `state`: `recorded`, `exists` (already had it), `scoped`, `forgotten`.
- `confirm_scope` sends `boundary.scope` with the `boundary_id`. `skip_scope` sends nothing; the words are still saved and still respected.
- Always show `words` in quotes, exactly as stored. They're the owner's.

### `bucket`
`{ "type": "bucket", "used": 4, "total": 150, "text": "4 of 150 actions used. Undo, taste changes and boundaries are always free." }`

### `error`: Rama stopped

```json
{ "type": "error", "code": "unclear", "text": "What should the note say? Give me your exact words in quotes and I'll pin them as written.",
  "question": "What should the note say? ...", "path": null }
```

- Show `text` as a normal Rama bubble, not a red alert. Stopping is Rama doing his job.
- If `question` is set, put the cursor in the input box. One question, the owner answers in words.
- The codes are for the shell's logic; the owner never needs to see them.

---

## 5. Deploy status (server-sent events)

`GET /v1/bowls/{bowl}/events` streams events named `status`:

```
event: status
data: {"type":"status","commit":"494b4ac25325","state":"saved"}

event: status
data: {"type":"status","commit":"494b4ac25325","state":"deploying"}

event: status
data: {"type":"status","commit":"494b4ac25325","state":"live","url":"https://kai.space/"}
```

`saved` → committed to the repo. `deploying` → waiting for the host. `live` → Rama
fetched the changed file from the bowl's own domain and it matches. `slow` → not live
after about three minutes; the change is saved and will show when the host catches
up. Show it as a small line under the matching `applied` message: Saved · Deploying · Live ✓.

---

## 6. Error codes

| Code | Meaning | What the shell does |
|---|---|---|
| `unprotected_repo` | The repo's safety rules aren't on. Rama won't edit. | Show the text and a "Show me how" link to the setup steps page. |
| `bucket_empty` | All 150 actions used. Bowl stays online; undo and export still work. | Show the top-up link. Never hide undo or export. |
| `unclear` | Rama needs one answer. | Focus the input. |
| `blocked_path` | The request needs a file outside Rama's allow-list. | Nothing extra. |
| `boundary_hit` | A confirmed boundary forbids this. Includes `boundary`. | Offer the boundaries list. |
| `undo_conflict` | The file changed after Rama's edit. | Show "Undo anyway" → `{ "type": "undo", "force": true }`. |
| `nothing_to_undo` | Nothing of Rama's left to undo. | Nothing extra. |
| `no_proposal` | That proposal isn't waiting anymore. | Grey out its buttons. |
| `bad_taste`, `bad_boundary` | A settings value didn't fit. | Show beside the field. |
| `unknown_message` | The shell sent a type Rama doesn't know. | A bug in the shell. |
| `backend_failure` | Something broke on Rama's side. Nothing changed. Has `detail` for logs. | Offer to retry. |
| Gate codes: `blocked_delete`, `too_big`, `bad_image`, `bad_text`, `bad_json`, `bad_feed`, `unshared_in_feed`, `html_in_feed`, `bad_pin`, `pin_too_long`, `pin_too_long_lived`, `identity_change`, `unsafe_css`, `too_many`, `duplicate`, `empty` | The engine's commit gate refused a change before it reached the repo. | Show the text. These should be rare; log them. |

HTTP-level errors (401 wrong site key, 403 wrong owner, 404 no session yet, 413 too
large) come back as `{ "error": "..." }` with that status.

---

## 7. Kinds of change

`kinds` on proposals and `scope` on boundaries use this list:

`theme.colors` · `theme.fonts` · `theme.layout` · `theme.other` · `profile.edit` ·
`post.write` · `post.edit` · `post.share` · `post.unshare` · `post.delete` ·
`pin.set` · `pin.clear` · `image.add` · `socials.share`

`socials.share` is listed so a boundary can name it. Pushing to other socials isn't
wired up in v1, and Rama says so.

---

## 8. What counts as an action

One action = one change Rama commits to the bowl because the owner asked.
Free, always: undo, taste settings, boundaries, questions, cancelled and adjusted
proposals. Every counted commit carries `Rama-Action: n/150` in its message, so the
owner can audit the count in their own repo history.

---

## 9. Shell checklist

- [ ] Undo button visible on the newest `applied` message, and in the input bar.
- [ ] "Never do this again" button on the newest `applied` message.
- [ ] Approve / Adjust / Cancel from `buttons`, never hardcoded.
- [ ] Status bar from `state.bucket.text` and `state.show_before_apply` ("Showing changes first" / "Just doing it").
- [ ] Taste panel built from `schema`.
- [ ] Boundaries list with the owner's words in quotes and a delete on each.
- [ ] Deploy line per commit from the events stream.
- [ ] Rama's `text` shown as sent. Errors as normal bubbles.
- [ ] Works one-handed on a phone. That's where Jessie reviews it.
