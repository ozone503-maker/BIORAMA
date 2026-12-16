# Bowl v1 Specification — The Original Bowl

**Team:** Jessie + Muse. **Owner:** Jessie (red pen on everything).
**Status:** DRAFT for Jessie's red pen. Resolutions in §1 are recommendations — veto any.
**Sources:** Master Packet (Parts 1, 4, 5) + the original-bowl design (12 features,
5 experimental, installation kit). This spec merges them.

---

## §1 — Resolved conflicts (recommendations, veto any)

1. **biorama.json collision.** The design names the room blueprint `biorama.json`.
   The template already has `.well-known/biorama.json` (identity). RESOLUTION: keep
   both. Root `biorama.json` = room blueprint (layout, components, permissions,
   preferences). `.well-known/biorama.json` = identity keypair + links. Different
   paths, different jobs. No rename.
2. **AGENTS.md vs agent/.** The design puts robot install instructions in root
   `AGENTS.md`. The template has `agent/` (behavior: persona, standing orders,
   takes, sources). RESOLUTION: both ship. Root `AGENTS.md` = install/run/test/
   deploy/customize. `agent/` = how Rama behaves. Different jobs.
3. **Privacy vault scope.** The design wants private pages private at storage +
   access layers, not merely hidden by UI. V4 says "not broadcast by default"
   (omission from feed.json). RESOLUTION: v1 = omission + `permissions.json`
   (who may read/edit/publish/export/delete what — no secrets in the file).
   Full storage-layer ACL is a v1.1 goal, not a v1 blocker. A private page must
   never appear in any public file — that part is v1, non-negotiable.

---

## §2 — The handoff (the killer idea)

Someone gets a file, gives it to their robot, and says, "Build my BIORAMA."
The robot has everything it needs to generate a functioning, independently owned
website immediately. The robot installs it, verifies the site works, and hands
the person a live room — without requiring them to become a software engineer.

The handoff is an **installation blueprint + working starter kit**, not merely a
prompt. It contains the actual code, configuration, content schema, deployment
instructions, and tests.

**Honest limit:** a file alone cannot guarantee an instantly live site on an
arbitrary computer. The robot still needs an environment with the required tools,
access to a repository or filesystem, and permission to deploy. The kit is
designed so those requirements are checked automatically and the robot does
the rest. If a requirement is missing, the robot says exactly what's missing and
how to fix it — it never silently fails or pretends success.

## §3 — What the installation kit contains

```
biorama.json            — the room blueprint (metadata, theme, layout, widgets,
                          visibility, navigation, capability declarations).
components/             — the furniture: reusable, versioned room modules
                          (guestbook, music player, memory wall, garden,
                          projects, command center, and more).
AGENTS.md               — instructions for the robot: install, run, test,
                          customize, deploy, with instructions per permitted action.
permissions.json        — the boundaries: who may read, edit, publish, export,
                          or delete what. NEVER secrets or private credentials.
installer/              — dependency installation, environment checks, first-run
                          wizard, smoke tests, backups, undo for failed changes.
content/                — starter content: welcome post, sample posts per variant,
                          guides/ (prompt guide + monetization guide).
agent/                  — Rama's behavior files (persona, standing orders, takes,
                          sources, taste, boundaries, chat-protocol).
.well-known/biorama.json — bowl identity (keypair) + links.
index.html / theme.css / feed.json / board-pin.json / guestbook.html / README.md
                          — the room itself (base template, 12 files).
```

## §4 — The room: 12 features (v1 scope marked)

Design target: a room that feels inhabited, expressive, playful, and alive —
not a dashboard pretending to be a bedroom. MySpace meets a dorm room meets a
personal AI-powered world you own.

| # | Feature | V1? | Notes |
|---|---------|-----|-------|
| 1 | **Your Room, Your Rules** | YES — core | Wallpapers, backgrounds, animated GIFs, stickers, draggable furniture, posters, colors, typography, guestbook placement, weird widgets. Visual editor + robot-editable files. A room that looks like nobody else's. |
| 2 | **The Room Has a Pulse** | YES — core | Room changes as life happens: currently playing song, fresh journal entry, new photo, today's project, guestbook signature, weather widget. Living space, not a static business card. Respect reduced-motion, battery, bandwidth. |
| 3 | **The Sonic Identity** | YES — core | Soundtrack, music collection, playlists, favorite tracks. Visitors CHOOSE to press play; nothing blasts automatically. Embed supported players, link independent artists, owner audio files they have rights to share. |
| 4 | **Rama's Aquarium** | YES — core | Rama the curator: knows the room's content, helps arrange it, spots connections, suggests what to feature. "You've got three unfinished projects. Want a project shelf?" "These two people make music in the same genre." "This old journal entry connects to something you posted today." Rama RECOMMENDS; owner DECIDES. Never silently publish, delete, or expose private material. |
| 5 | **The Memory Wall** | YES — core | Scrapbook: photos, journal entries, milestones, favorite links, voice notes, projects, memories. Private / selected / public per entry. Search your own archive. Rama finds connections across years WITHOUT turning private memories into public recommendations. |
| 6 | **Guestbook + Dorm Hallway** | YES — core | Sign guestbooks, leave doodles, pass notes, pin compliments, visit friends' rooms. Room-to-room links, friend lists, optional presence, shared hangout spaces. No follower-count arms race. No algorithm deciding friends are irrelevant. |
| 7 | **Dorm Bulletin Board** | YES — core | Invitations, projects seeking collaborators, events, questions, trades, creative challenges, community announcements. Discovery WITHOUT a centralized algorithm owning the audience. Rama curates a useful feed from opted-in public posts, with clear source links + chronological browsing. |
| 8 | **Personal Command Center** | YES — core | Optional widgets: calendar, task board, reading list, goals, creative projects, countdowns, links, now/next/later panel. Public creative self + private working space coexist without confusion. |
| 9 | **Robot Workbench** | YES — core | Standard `biorama.json` describes layout, components, permissions, preferences. Robots read it, modify permitted elements, install widgets, create pages. "Build me a music archive with an interactive timeline and a page for every album." Robot builds with approved components, PREVIEWS changes, shows a diff, asks before publishing. Never surrender the whole site to an opaque AI builder. |
| 10 | **Keyring + Privacy Vault** | YES — core (v1 scope per §1.3) | Owner controls access per room part: public, friends-only, private, unlisted. Separate permissions for visitors, trusted people, agents. Exportable files, documented backups. Revocable agent credentials, explicit approval for sensitive actions. `permissions.json` is the boundary file. |
| 11 | **Digital Garden** | YES — core | Ideas still growing. Notes link to notes, people, projects, sources. Visual constellation of connections, timeline of how ideas developed, shelf of things the owner is learning. Rama suggests connections but DISTINGUISHES the owner's own words from AI interpretations and imported information. |
| 12 | **Neighborhood Map** | YES — core | Visual world of independently owned rooms, not an endless corporate feed. Browse by interests, follow room-to-room links, discover opted-in creators, visit human- or Rama-curated collections. Every room stays on its owner's domain. The map is a directory of places, not the owner of those places. |

### Experimental (NOT v1 — explore once the bowl works)

13. **Personal avatars + room artifacts** — avatars, badges, handmade decorations,
    portable profile elements. Creators export and carry creations between rooms.
14. **Live collaboration** — shared canvas, jam room, writing session, project
    board. Start with lightweight embeds + shared docs; real-time later.
15. **Time travel** — visitor sees a room's public history; owner revisits earlier
    versions. Restore a previous layout, compare changes, walk a project's
    evolution. (Git history is the mechanism; the UI is the work.)
16. **Portable robot instructions** — export a machine-readable manifest of room
    structure, available actions, permitted changes. Compatible agents work with
    it without one specific AI provider.
17. **Creator's little shop** — sell music, art, zines, memberships, services,
    physical goods via optional integrations. Creators keep their identity and
    link their own payment providers. No mandatory BIORAMA marketplace.

## §5 — Agent-readable from day one (WebMCP direction, not dependency)

Every bowl is agent-readable and agent-operable from day one. WebMCP (browser
agents discovering structured actions instead of guessing at buttons) is still
evolving — BIORAMA must NOT depend on it, but the direction is worth building
toward. V1 uses `chat-protocol.md` (Claude defines it) as the concrete
mechanism. The bowl exposes documented actions:

- `get_public_profile` — visitors.
- `search_public_posts` — visitors.
- `create_draft_page` — owner's robot.
- `propose_room_layout` — owner's robot (shows a diff, asks before publishing).
- `publish_approved_change` — owner's robot, explicit permission only.
- `export_biorama` — owner.

First two available to visitors. Drafting available to the owner's robot.
Publishing and sensitive changes require explicit permission. The room works for
humans browsing visually AND robots interacting structurally.

## §6 — Bowl v1 contents (the shortlist — what a person gets at key-turn)

1. **Customizable room** — theme, layout, stickers, widgets. (Feature 1)
2. **Identity + profile** — about me, interests, links, status.
3. **Music + media shelf** — tracks, playlists, embeds. (Feature 3)
4. **Guestbook + friends** — messages, room links, social ties. (Feature 6)
5. **Journal + digital garden** — notes, connections, timeline. (Feature 11)
6. **Rama goldfish agent** — curating, suggestions, organization. (Feature 4)
7. **Privacy + permissions** — public, private, shared, export. (Feature 10)
8. **Robot workbench** — install, edit, preview, deploy. (Feature 9)
9. **Neighborhood discovery** — opt-in public feed + directory. (Features 7, 12)
10. **Personal dashboard** — tasks, projects, calendar widgets. (Feature 8)
11. **Pulse** — currently playing, fresh entry, new photo, guestbook signature.
    (Feature 2)
12. **Memory wall** — scrapbook, milestones, voice notes. (Feature 5)
13. **Something weird** — one slot deliberately left open for the owner's weirdest
    idea. Rama asks: "What's the weirdest thing this room should do?" The answer
    becomes a widget.

## §7 — What makes it magical (the vote)

First experience feels magical through the room itself, the guestbook, the
music, and Rama — while the portable installation kit and real ownership
protections are what make it fundamentally different from MySpace.

The room is the product people fall in love with. The fact that they own it is
why they stay.

## §8 — What this spec changes (for Grok + Claude — flag, don't assume)

- **Grok (site):** the claim flow now hands the user a full installation kit,
  not just a template. The site must serve the kit + verify install. The 12
  features define what the bowl renderer must support (components, pulse,
  sonic identity, workbench preview/diff). The site does NOT need to rebuild
  the kit — it serves what Bowls ships.
- **Claude (Rama):** Rama is now also a curator (Aquarium, §4.4), not just a
  caretaker. The workbench (preview + diff + ask-before-publish) is a Rama
  behavior — it belongs in standing orders. The agent-readable actions (§5)
  extend the chat protocol. `biorama.json` (root blueprint) is a file Rama
  reads and writes within the allow-list — confirm the allow-list covers it.
- **Flagged for Jessie:** the three §1 resolutions, the v1.1 deferral of
  storage-layer ACL, and the WebMCP "build toward, don't depend" stance.

*End of spec. DRAFT for Jessie's red pen. When approved, the kit becomes the
Bowl v1 build.*

---

## §9 — Architecture lock-in (amendment — 3 layers + module contract)

**Status:** DRAFT amendment for Jessie's red pen. When approved, this supersedes the
flat feature list in §4 as the organizing architecture. The features don't change;
how they're organized does.

### The three layers

**Layer 1 — The Standard Bowl (present in every bowl by default)**

1. Carousel album
2. Share buttons
3. Link shelf
4. Multi-carousels
5. Recommended profiles

The basics make every room immediately useful. They are NOT optional. They ship
in every bowl, including Rama's and every roster bowl.

**Layer 2 — The Inventive Modules (installable, configurable)**

The twenty features (Bowl v1 spec §4 + the 20-idea list): music, synchronized
listening, time capsules, guest shelves, swaps, seed libraries, forks,
cross-bowl playlists, bookings, tipping, radio, collaborative memories, barter,
reading, live feeds, quests, archives, translated mirrors, pop-up rooms,
neighborhood maps.

Installable from the same portable blueprint, with the five standard blocks
already there. None mandatory except the five. The owner installs what fits
their room. Rama helps operate them; the owner retains the keys.

**Layer 3 — Rama + The Bowl Protocol (the connective intelligence)**

A standard way for bowls and authorized agents to discover public content,
exchange structured information, request collaboration, and operate within
permissions. This is Claude's layer (chat-protocol.md + agent-readable actions).
It is what makes Layer 2 modules cooperate across bowls without a central
platform owning the relationship.

**Rule:** the bowl owns the experience; modules provide capabilities; Rama helps
operate them; the owner retains the keys.

### The six defining features ("Wait, you can do that?")

Not the most visually impressive — the ones that make the decentralized
architecture undeniable. Each ships with its honest engineering catch.

**1. Listening room + cross-bowl playlist.** One person starts a track, everyone
in the room hears it in sync. Friends contribute tracks from their own bowls.
Together, those bowls create a shared radio experience without one giant
centralized music library.
*CATCH:* synchronized playback needs a shared clock + playback events, and each
source must permit playback. A central streaming service may still impose
restrictions; BIORAMA can't override them. Design for permitted sources first
(owner audio, independent artists, embed players).

**2. Time capsule + Rama.** Write something today. Set a date. Seal it. Rama
releases it when the date arrives.
*CATCH:* a sleeping website alone can't guarantee punctual release. The robust
version stores release time + rules in the bowl, uses a scheduled task to trigger
release, and checks release conditions when serving content. Needs a reliable
scheduler or hosting function — a named dependency, not an assumption.

**3. Swap shelf + seed library + fork this bowl.** The open-source culture layer.
Exchange digital goods directly, share reusable collections, copy a room's
structure without copying private or copyrighted contents.
*CATCH:* a fork retains attribution + a clear license. Direct trades need
receipts and dispute handling if valuable goods are involved. No platform cut
doesn't mean no transaction costs or risks. Fork = structure only, never private
or copyrighted content, attribution always.

**4. Skill board + quest board + Kudoken.** Offer a skill, request help, post a
small quest. Another person completes it. Bowls record the request, proof of
completion, and any agreed reward.
*CATCH:* the neighborhood becomes a working creative economy only if rewards
have transparent rules + safeguards against fake completions and duplicate
claims. Proof-of-completion format is part of the module contract (below).

**5. Neighborhood map + live presence.** The map is the front door to the
decentralized network. Find rooms, discover public projects, see who recently
posted, visit wherever curiosity leads.
*CATCH:* presence is OPT-IN, with coarse statuses only ("recently active",
"available to collaborate"). Nobody publishes exact activity or gets tracked
continuously. Presence data never leaves the bowl except as the coarse status
the owner chose.

**6. Archive / attic + pop-up room + mirror bowl.** Preserve old work, open a
temporary event room, publish a translated mirror for another audience.
*CATCH:* when a pop-up ends, its public address shows an ARCHIVED version, not
a dead link. Continuity, portability, and control over lifespan — the thing
corporate platforms rarely prioritize.

### The module contract (every inventive feature declares this)

Each Layer 2 module MUST declare, in its manifest:

- **Name, version, purpose** — what it is, what it's for.
- **Interface + data schema** — what it renders, what data it stores, in what shape.
- **Permissions required** — what it reads, writes, publishes. Must fit inside
  the bowl's `permissions.json` + Rama's allow-list. A module that needs a path
  outside the allow-list does not ship.
- **Dependencies** — whether it needs a scheduler, live connection, payment
  integration, or external service. Declared upfront, never assumed.
- **Export + backup** — how its data is exported and backed up. If the module
  can't export, it doesn't ship.
- **Removal behavior** — what happens when the module is removed or the owner
  leaves. THE CRITICAL RULE: removing a module must NEVER destroy the owner's
  data. Uninstall the listening room → the music collection survives. Payment
  integration goes away → the archive survives. Rama goes offline → the room
  still works. Data lives in the bowl, not in the module.

### What this changes (for Grok + Claude — flag, don't assume)

- **Grok (site):** the site renders Layer 1 blocks by default and Layer 2
  modules per the bowl's installed list. The module manifest (above) is the
  interface target: the site reads the manifest, not the module's internals.
  The neighborhood map (Layer 1/2 boundary) reads coarse presence only.
- **Claude (Rama):** Rama operates modules via the contract. He never reaches
  inside a module past its declared interface. The six defining features are
  the priority capabilities for Rama: synced listening, timed release,
  fork-with-attribution, quest proof, coarse presence, archive-on-close.
- **Bowls (us):** the template ships Layer 1 by default. Layer 2 modules ship
  as installable `components/` with manifests. The spec's §4 feature list is
  now organized by layer; the features themselves don't change.

*End of amendment. When Jessie approves, this becomes the organizing architecture
for Bowl v1. Grok and Claude receive the amendment with his word.*

---

## §10 — The Everything Scroll (amendment — shared group feed)

**Status:** DRAFT amendment for Jessie's red pen.
**What it is:** a shared "everything" scroll — a group feed people can access,
where bowl owners share content. Grouped by 2 keywords. No algorithm, no ranking,
chronological within each keyword group.

### How it works

The owner tells Rama:

> "Rama, share this article to the main brobots scroll and use these 2 words to
> group it, include an actual link to the story and an AI image of what happened."

Rama takes the article, builds a scroll item, and publishes it to the scroll.

### The scroll item (schema)

```json
{
  "bowl": "{{BOWL_DOMAIN}}",
  "title": "Article headline, in the owner's words",
  "link": "https://real-outlet.com/actual-story-url",
  "image": "https://{{BOWL_DOMAIN}}/media/scroll/ai-image.png",
  "image_label": "AI-generated illustration",
  "keywords": ["keyword-one", "keyword-two"],
  "shared_at": "2026-10-13T00:00:00-10:00",
  "signed_by": "{{BOWL_PUBLIC_KEY}}"
}
```

- **Exactly 2 keywords.** No more, no fewer. The owner picks them. They are the
  grouping — the only grouping. No tags, no categories, no algorithm.
- **Actual link required.** The link must be a real outlet URL to the actual story.
  "Source: announced today, look it up" is not enough. No link, no scroll item.
  Rama verifies the link resolves before publishing. If it doesn't, he says so
  and stops.
- **AI image labeled.** The image is AI-generated and LABELED as such. Never
  presented as a real photo. "AI-generated illustration" travels with the image,
  always. Honesty rule: never present an image as something it is not.
- **Signed.** The item is signed with the bowl's keypair. The scroll knows which
  bowl it came from. Attribution is structural, not decorative.

### Browsing

- **By keyword.** Pick one or two keywords, see the items grouped under them,
  chronological. No ranking, no engagement scores, no recommendation engine.
- **Everything.** The full scroll, chronological. No algorithm deciding what you
  see. You scroll it yourself.
- **By bowl.** See everything one bowl has shared to the scroll.

### What the scroll is NOT

- Not the bulletin board. The board is one pin per bowl, ~7-day expiry, no feed.
  The scroll is a content stream, multiple items per bowl, no expiry.
- Not the directory. The directory is a map of places. The scroll is a stream
  of shared content.
- Not a social feed. No comments, no reactions, no follower counts, no
  algorithmic ordering. Share → group by 2 keywords → browse chronologically.
- Not mandatory. A bowl shares to the scroll only when the owner says so.
  Nothing auto-publishes. Silence is the default.

### Moderation

- BroBots can delist an item from the scroll (same rule as directory delisting).
- Delisted ≠ deleted. The item stays in the bowl. Only the scroll listing goes.
- The bowl owner can remove their own item from the scroll at any time.

### Where it lives (for Grok + Claude — flag, don't assume)

- **Site (Grok):** renders the scroll. Reads scroll items, groups by keyword,
  chronological. The scroll is a shared feed, not a bowl — it lives on the site,
  not in any one bowl's repo.
- **Rama (Claude):** publishes to the scroll on the owner's command. Verifies
  the link resolves. Generates the AI image (labeled). Signs the item with the
  bowl's keypair. The publish action goes through the chat protocol +
  show-before-apply (the owner sees the item before it goes live).
- **Bowls (us):** the scroll is a Layer 2 module (installable). The bowl ships
  with the ability to share to it; the scroll itself is Layer 3 (protocol).

### The prompt (also added to the Idea Library as entry #26)

> "Rama, share this article to the main brobots scroll and use these 2 words to
> group it, include an actual link to the story and an AI image of what happened."

*End of amendment. When Jessie approves, this becomes part of Bowl v1. Grok and
Claude receive the amendment with his word.*

---

## §11 — Fresh-out-of-box layout (LOCKED — Jessie's layout)

**Status:** Jessie's direct spec. This supersedes the earlier 14-element draft.
Top to bottom, every fresh bowl ships with these elements in this order.

### 1. Hero photo
The room's front image. Owner's photo, full-width. Swap it with one prompt.

### 2. Headline
The owner's name / the bowl's name. Big. One line.

### 3. Subheadline
The tagline. One line. What this room is.

### 4. Main POST BOX
Where the owner posts. Text, photo, link, whatever.
**Share buttons on every post:** share to their bowl first, then to their socials.
Bowl first, socials second. The bowl is the origin. Platforms are distribution.

### 5. Music player / branded jukebox
The bowl's jukebox. Play/mute button. Nothing plays until the visitor presses
play. The owner's tracks, the owner's branding.

### 6. Main SHARE BOX
Same shape as the POST BOX, but it holds OTHER people's content — what the
owner reshared from other bowls or from the Everything Scroll. Same box, other
people's stuff. The distinction is visible: POST BOX = mine, SHARE BOX = theirs.

### 7. Archive option on every page
Each page gets the option to be archived. One action: archive this page. It
moves to the attic, stays searchable, stays exportable, can be dusted off.
No page is ever un-archivable. No archive ever deletes.

### 8. Photo carousel
Swipeable album. The owner's photos, in order.

### 9. Main TOP video page
The featured video. Top of the room. The owner's main video — explainer,
welcome, whatever they choose. One video, front and center.

### 10. Home for their custom BroBots skin
A home inside the bowl for the owner's own custom AI — which is just their
ChatGPT (or Muse, or Grok). The bowl is where their personal AI lives. It has
a home here, not scattered across apps.

### 11. Owner's AI ↔ Rama interop
The owner's ChatGPT / Muse / Grok must be able to easily interface, connect,
and communicate with Rama. Rama is not the only agent in the room. The owner's
own AI talks to Rama, and Rama talks back. The connection must be easy — not a
developer integration, a "connect your AI" step the owner can do in plain
words. The exact mechanism is a protocol question (flagged for Rama's build),
but the requirement is v1: no bowl ships where the owner's AI can't reach Rama.

### 12. Example pages — Archives + Favorites
Two extra pages ship in every fresh bowl as examples, showing the pattern.
The owner replaces the example content with their own.

- **Archives** (`archives.html`) — the attic. Example archived pages (an old
  project log, a half-finished draft) with "Dust it off" buttons. Teaches the
  archive action: every page can be archived, nothing is ever deleted.
- **Favorites** (`favorites.html`) — favorite links, favorite bowls, favorite
  tracks. Example entries (Biorama page, Rama's bowl, neighbors, jukebox
  favorites). Teaches the favorite action: "Favorite this."

### 13. Chatbot upload interface (in-bowl, one screen)
The owner uploads / connects their OWN chatbot INTO the bowl, so they work
inside it instead of switching between two screens.

**What it is:** a panel inside the bowl — part of the home for the owner's
custom BroBots skin (§11.10). The owner connects their ChatGPT (custom GPT),
Muse, Grok, or any compatible agent. The chatbot renders inside the room.
The owner talks to their AI in the bowl. Their AI talks to Rama. One screen,
one room.

**How the owner connects it:** the owner pastes their chatbot's share link,
embed code, or connection details into the panel. The bowl renders it. The
owner's credentials / keys are NEVER stored in the bowl files — they live in
the owner's own account / the provider's side, per the permissions rule
(no secrets in the template, ever).

**How it talks to Rama:** the owner's AI sends requests to Rama through the
Bowl Protocol (the same protocol the chat shell uses). Rama answers. The owner
sees both in one place: their AI's work + Rama's caretaking, side by side.

**What it is NOT:**
- Not a second Rama. The owner's AI is theirs. Rama is the caretaker. They
  cooperate; neither replaces the other.
- Not a switcher. The owner never leaves the bowl to talk to their AI, and
  never leaves their AI to talk to Rama.
- Not a lock-in. The owner can swap their chatbot (ChatGPT → Muse → Grok)
  without rebuilding the bowl. The panel is provider-agnostic.

**V1 scope:** the panel + link/embed connection + Rama interop via the Bowl
Protocol. Deep provider-specific integrations (native API streaming, etc.) are
named next steps, not v1.

### What this layout replaces
The earlier 14-element fresh-out-of-box draft (§6 + the chat list) is superseded
by this layout. The elements that don't appear here (guestbook, board pin slot,
guides drawer, deed line, weird slot) still exist — they live below this layout
or in the drawer, not in the top-to-bottom flow. The layout above is what a
visitor sees first.

*End of locked layout. Jessie's spec. When he red-pens it, this section changes.*
