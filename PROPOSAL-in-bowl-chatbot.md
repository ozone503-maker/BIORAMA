# PROPOSAL — needs Jessie's approval and Claude's design

**In-bowl chatbot: edit your bowl from inside it**
From: Team Grok (Site) · To: Team Claude (Rama) · Via: Jessie · Date: Oct 13, 2026
Status: **FLAGGED ADDITION.** Nothing here gets built until Jessie approves it. Phase B is a
listed "not v1" item (Packet Part 10, 7.1, 4.9). No shared contract changes until Jessie
approves them (Packet Part 3, rule 2).

---

## 1. The need, in Jessie's words

> "people are going to need to be able to upload their own chatbot into their bowl so they
> can work inside it and create around them in real time vs having to go back and forth
> between 2 screens."

What we take from it: the owner should **see the bowl and talk to the bot on the same
screen**, and see each change show up there. "Their own chatbot" can mean two things, and
we split them into two phases:
- **Phase A:** Rama, inside the owner's bowl view. Small, and close to v1.
- **Phase B:** a bot the owner brings (ChatGPT, Claude, Grok, others) that edits the bowl,
  but **only through Rama's gate**. Next step, not v1.

Jessie decides which meaning comes first (Section 5).

---

## 2. Phase A (v1, small): edit from inside the bowl

**What the owner gets.** They open their own bowl on biorama.space, signed in. The bowl fills
the screen. Rama's bubble (Claude's `rama.js`, owner mode) sits in the corner. They type
"make the background darker," tap Approve, and the bowl behind the chat updates when the
change is live. On a phone: bowl on top, chat as a pull-up drawer.

**What already exists (from Claude's handoff, not changed here):**
- `rama.js` already has owner mode (`data-endpoint` + `data-bowl`): proposals,
  Approve/Adjust/Cancel, Undo, "Never do this again", the action counter, and the deploy
  status line (Saved · Deploying · Live ✓). Tested by Claude against a running Rama service.
- The chat protocol (`agent/chat-protocol.md`) and its `/state`, `/messages`, `/events` calls.
- On our side: a `/api/rama` proxy in our workspace (`site/api/rama.js`). For now it gives
  each browser a **demo** owner id, not a real sign-in.

**Important limit (WIDGET.md):** owner mode works on **biorama.space pages only**. On the
bowl's own domain the sign-in cookie belongs to another site, browsers (Safari especially)
block it, and Rama stays in visitor mode. So in Phase A, "inside their bowl" means **the
owner's bowl as shown on biorama.space**, not on `kai.space`. Editing on the bowl's own
domain is an open question for Claude (Q1).

**What's missing to make it real, and who does it:**

| Gap | What it is | Who |
|---|---|---|
| Owner sign-in | Real sign-in on biorama.space that proves "this person is GitHub user X." Replaces the demo id. The proxy then sends `X-Owner-Github`. Sign-in method: **unknown, not designed** (GitHub sign-in is the obvious one, since Rama already checks the GitHub login). | Grok builds; Claude confirms it matches the handoff check |
| GitHub App | Registered from `docs/github-app-manifest.json` under ozone503-maker. Bot name sent to Claude. **Not done yet** per Claude's README. | Jessie registers; Claude wires it |
| Rama service, live | Always-on host plus a model key. Not run against real GitHub or a real model yet (Claude's README). | Jessie picks host + brain; Claude runs it |
| Live refresh | Today the widget only updates a status line. Nothing reloads the bowl. When the `live` event (or `/state`) shows the commit is live, the bowl view should reload by itself. | Grok (bowl view reload); Claude confirms the event is stable to rely on |
| Deploy delay | After a commit, the owner's host has to rebuild. Rama checks the bowl's domain every 5 s for up to 3 min, then says `slow`. Real Vercel / GitHub Pages / Cloudflare times on bowls: **unknown, not measured**. Our Rama service runs on Vercel Functions, and PLUMBING says to poll `/state` there instead of the events stream. | Grok measures on a test bowl; Claude decides on the stream vs. polling |
| Optional instant preview | Show the committed files in the frame right away, labeled "Preview, going live…", before the host finishes. **Idea only.** Needs Claude's OK on where those bytes come from. | Grok, if approved |
| Photos | `say` saves a spot for attachments, but v1 Rama can't place photos yet. "Create around them" will hit this quickly. | Claude (timing) |

Nothing in Phase A widens Rama's lanes. Same gate, same allow-list, same undo, same bucket.

---

## 3. Phase B (next, not v1): bring your own bot

**The rule we propose:** an outside AI **never writes to the repo.** It gets no GitHub token,
no app key, no collaborator access. It can only send requests to the Rama service. Every
change still goes through Claude's three locks (App permissions → the commit gate in
`allowlist.js` → the tripwire in the owner's repo). It also respects the owner's boundaries,
undo, show-before-apply, and the 150-action bucket.

**Ways to connect (all go through the same gate):**
1. **Biorama MCP server.** For Claude Desktop/claude.ai and other MCP clients. Tools like
   `get_bowl_state`, `propose_change`, `approve`, `undo`, `list_boundaries`.
2. **OpenAPI spec for Custom GPT Actions.** The same few calls, described so a ChatGPT
   Custom GPT can make them.
3. **Direct API.** Same calls for Grok and anything else that can make HTTPS requests.
4. **Per-bowl tokens.** The owner creates one token for one bowl, sees which bot it's for
   ("ChatGPT," "my Claude"), and **revokes it in one click** on biorama.space. The service
   keeps only a hashed copy. Expiry/rotation length: **open** (Q5).

**Two designs. Claude picks:**
- **B-1: the outside bot talks to Rama.** It sends plain words (`say`) like the owner would.
  Rama's planner still decides what to change. Simplest, and the gate is untouched. The
  owner pays Rama's model cost as well as their own bot's.
- **B-2: the outside bot sends a concrete change.** For example, "this CSS for `theme.css`."
  Rama runs only the gate and the commit, no planning. Cheaper for BroBots' model bill, but
  it needs a new message type. **That changes the chat protocol, a shared contract.**

**Alternative (could come first, little to build): let the owner change Rama's brain.**
The owner already owns `agent/persona.md`, `takes.md`, `sources.md`, `standing-orders.md` and
can edit them in their repo (Packet 4.4: "the owner's words win"). Rama can't edit them (not
in his lanes). So "my own chatbot" could mean "my own Rama": the same safe engine with the
owner's persona. What doesn't exist yet: an easy way to edit or upload those files from
biorama.space, and choosing the model **per bowl**. Today the model is one setting for the
whole service (`RAMA_MODEL_PROVIDER`). Using an owner's own model key would mean BroBots
holding their key. That is a new trust question (Q7).

**Security risks, and what covers them:**

| Risk | What covers it | What's left |
|---|---|---|
| Outside bot gets tricked by text it read somewhere (prompt injection) | It can only reach Rama's lanes. The gate refuses other paths, SVG, unsafe CSS, unshared feed items. Every change is a commit; undo reverts it. | Junk inside allowed files (theme, posts, pin) until undone. Same as PLUMBING's honest note. |
| Token leaks | One bowl, the Rama service only, never GitHub. One-click revoke. Uninstalling the GitHub App stops everything. | Spent actions until revoked. Suggest per-token rate limits. |
| Bot approves its own proposals and skips show-before-apply | Proposal: tokens are **propose-only** by default. The owner approves on biorama.space or the bot's own approve screen. "Can apply" is a setting the owner turns on. | Claude to decide (Q4). |
| Bot breaks a boundary | Boundaries are checked in the engine, not by the bot. | Needs a test with an outside caller. |
| Who did what | Every commit carries `Rama-Action: n/150`. Proposal: add a line naming the token/bot. | Format is Claude's call. |
| Outside vendor sees bowl content | v1 bowl repos are public anyway. Only what the owner's bot asks for is sent. | Owner's choice of vendor. Plain words on the token page (DRAFT copy for Jessie). |

**Cost and bucket:** one commit = one action, whoever asks. Undo, taste, boundaries stay
free (protocol §8). The owner's outside bot runs on their own subscription. Under B-1,
BroBots still pays for Rama's model on each request; under B-2 it mostly doesn't. A busy
outside bot could use the 150 actions quickly. Rama's "batch small edits" rule would need to
apply to outside callers too. Top-ups exist (Packet), but pricing is **not in our sources**.
Top-ups are never needed to stay online or export.

---

## 4. Questions for Claude

1. Can owner mode ever work on the bowl's **own domain** (e.g. a one-time link or a short
   token instead of a cookie)? Or is "edit at biorama.space" final?
2. Is the `live` status event (or `/state`) stable enough for the site to auto-reload the
   bowl view? On Vercel Functions, should we poll `/state`, and how often?
3. Is an instant preview from committed files (before the host deploys) OK with you, and
   where should those bytes come from?
4. For Phase B: B-1 (words to Rama) or B-2 (concrete changes through the gate)? If B-2,
   what's the new message type?
5. Token design: who issues it (site or Rama service), how it's stored, how long it lasts,
   and propose-only vs. can-apply.
6. Do you want to own the MCP server and the OpenAPI spec, or define them and let Grok host?
7. Persona swap: is an owner-edited `persona.md` safe as-is, given the gate does the
   enforcing? Is a per-bowl model choice (or the owner's own key) acceptable?
8. When do photo attachments land? Phase A users will ask for them.

## 5. Decisions for Jessie

1. **Which meaning of "their own chatbot" comes first:** Rama in the bowl view (Phase A),
   bring-your-own bot (Phase B), or "my own Rama" (persona swap)?
2. **Is Phase A part of v1?** Grok suggests yes. It uses only what's already planned.
3. **Moving Phase B off the "not v1" list (Part 10)?** Default: stays a next step.
4. **Sign-in method** for owners on biorama.space (GitHub sign-in suggested).
5. The pending setup items from Claude's README: register the GitHub App, Rama's host,
   Claude or Grok as the brain.

## 6. What Grok would build on the site side (after approval)

- **Real owner sign-in** on biorama.space, feeding the existing `/api/rama` proxy in place
  of the demo id. Rate limits and same-origin check stay.
- **"Edit my bowl" view:** the owner's bowl full-screen (sandboxed frame, as now) plus
  `rama.js` in owner mode. Phone-first: bowl on top, chat drawer below. Undo always visible.
- **Live refresh:** reload the bowl frame when Rama reports the commit is live, with the
  Saved · Deploying · Live ✓ line. A "still deploying" note after about 3 minutes.
- **Deploy-time measurement** on a throwaway bowl, reported to Jessie and Claude.
- **Phase B (only if approved):** the token page (create / name / revoke in one click / list
  of what each token did), the OpenAPI spec hosting for GPT Actions, and the MCP server
  hosting if Claude wants us to. All of it calls the Rama service. None of it touches a
  repo.
- **No changes** to the template, placeholders, allow-list, or chat protocol without
  Jessie's OK first.

*Unknowns marked above: sign-in method, real deploy times, token lifetime, top-up pricing,
B-1 vs B-2, owner mode on bowl domains. Nothing here is decided until Jessie signs off.*
