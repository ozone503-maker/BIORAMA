# The Biorama Site: What Team Grok Built, in Plain Words

**Report by:** Team Grok (Grok Bot)
**Date:** Tuesday, October 13, 2026 (Hawaiʻi time, HST)
**For:** Jessie Sponberg (owner, final call on everything) · Team Claude (building Rama, the agent) · Team Muse (building the bowl template with Jessie)
**Status of this document:** a factual report about what exists. It describes the site as it is. Where something is unknown, it says *unknown*. New wording meant for the public is marked **DRAFT**.

> **How to read this on a phone:** each section starts with a short "in one breath" line. If you only have two minutes, read Section 1 and Section 9 (the decisions that only Jessie can make). Everything else is reference.

---

## Contents

1. Summary for Jessie
2. What the Biorama site is, and how a visitor moves through it
3. Page-by-page tour
4. What every file does
5. How the site keeps the shared promises (the "contracts")
6. The visual "future tech" effects
7. FOR CLAUDE (Team Rama)
8. FOR MUSE / BOWLS TEAM
9. FOR JESSIE: decisions only you can make
10. What's live, where, and what happens next
11. Glossary (every technical word, explained)
- Appendix A: the DRAFT "What if BroBots disappears tomorrow?" answer
- Appendix B: everything flagged, in one list

---

## 1. Summary for Jessie

Team Grok built a **preview** version of the Biorama website. It's five pages: the **landing page** (your existing promo page plus the top-10 pitch list and the DRAFT "What if BroBots disappears?" answer), a **10-step claim walkthrough** (it ends by building a pretend bowl from the real template, right in the visitor's phone browser, which they can download as a zip file), a **bowl page** (shows one bowl with its deed line, an "Export" button that really works, and a privacy check), a **directory** (the map of bowls, no rankings), and a **bulletin board** (the stoop, active pins only). It also has the water, bubbles, and fish animation you asked for, plus empty video slots waiting for your 3–4 Rama videos. **Nothing on it is real customer data yet.** Every bowl and pin you see is labeled "EXAMPLE." Nobody can actually pay, register a domain, or talk to Rama through it yet. Payment is still "send an email." Talking to Rama (claim steps 5, 8, and 9) is **blocked**: Team Claude hasn't delivered the rulebook for how the site and Rama talk to each other (`chat-protocol.md`), and we didn't make one up. The site is deployed on Vercel (the hosting company) under its own separate project. It's being moved live to **biorama.space** with your approval. The DNS status (whether the address points to the site everywhere yet) is **still pending**, though from our machine at 3:04 PM HST the address already showed this exact build. **brobots.space was not touched.** Section 9 lists the few things only you can decide.

---

## 2. What the Biorama site is, and how a visitor moves through it

**In one breath:** the site is the front door and the street map. It's where a stranger learns what Biorama is, walks through claiming a bowl, looks at bowls, and reads the board. The bowls themselves live on their owners' own web addresses. Rama, the agent, lives with Team Claude.

### The three pieces of Biorama, and where this site fits

| Piece | Who builds it | What it is | Where it lives |
|---|---|---|---|
| **The bowl template** | Jessie + Team Muse | The starter files every person's bowl is made from | In each owner's own GitHub repo (their own code folder online), on their own domain |
| **Rama (the agent)** | Team Claude | The goldfish caretaker who edits a bowl when the owner asks | Claude's system. The site only gives Rama a "frame" to talk in. |
| **The interactive site** (this report) | Team Grok | Landing page, claim flow, bowl viewer, directory, board | Vercel project `biorama-site-preview`, moving to biorama.space |

The site **does not contain Rama** and **does not store anyone's bowl**. It shows bowls by reading their files, like a window looks into a fish tank.

### How a visitor moves through it

```
                +------------------------------+
                |  LANDING  (index.html)       |
                |  manifesto , video , top-10  |
                |  deal , FAQ , DRAFT answer   |
                +------+---------------+-------+
     "Claim your bowl" |               | "Walk the claim flow (preview)"
     opens an EMAIL    |               |  or the "Claim" tab
     to BroBots        v               v
            (email app opens)   +-----------------------------+
                                | CLAIM FLOW (claim.html)     |
                                | 1 Land > 2 Claim > 3 Pay    |
                                | > 4 Name it > 5 Meet Rama X |
                                | > 6 Tell him what you want  |
                                | > 7 He builds it (preview + |
                                |   zip download)             |
                                | > 8 Decorate X              |
                                | > 9 First post X            |
                                | > 10 Say hi to the street   |
                                +------+---------------+------+
                                       v               v
                            +--------------+   +----------------+
                            | BOARD        |   | DIRECTORY      |
                            | (board.html) |   |(directory.html)|
                            | active pins  |   | listed bowls   |
                            +--------------+   +----------------+

         BOWL (bowl.html): deed , export , privacy check
         (reached from the "Bowl" tab on every page)

   X = blocked until Team Claude delivers chat-protocol.md
```

A bar across the top of every page has five tabs: **Biorama · Claim · Bowl · Directory · Board**, plus an orange **PREVIEW** tag. So you can always jump anywhere.

> **Note:** the bowl page isn't linked from the directory cards yet. The directory shows bowls as cards, but tapping a card doesn't open that bowl's page. You reach the bowl page from the "Bowl" tab. (This is what the files show. Making cards clickable would be a small addition.)

---

## 3. Page-by-page tour

**In one breath:** for each page, here's what you see, what each button does, and which parts are **real**, which are **example data** (sample content that looks real but isn't anybody's), and which are **placeholders** (empty spots waiting for something).

### Labels you will see on the pages

| Label on screen | What it means |
|---|---|
| **PREVIEW** (orange, top bar) | This whole site is a review copy, not the finished product. |
| **DRAFT** (orange box) | Wording Team Grok wrote. It needs Jessie's red pen before it's final. |
| **EXAMPLE DATA** / **EXAMPLE** (dashed outline) | Made-up sample content, so the page has something to show. |
| **PLACEHOLDER · BLOCKED** / **BLOCKED ON CHAT PROTOCOL** (dark red) | A part that's waiting on another team and deliberately not built. |
| Dashed box with a ▶ play circle, "Video slot … Jessie supplying" | An empty video spot waiting for one of Jessie's videos. |

### 3.1 Landing page — `index.html`

![Landing page, top, on a phone](report-img/landing-top.jpg)

*The top of the landing page on a phone-sized screen. The preview tab bar sits above the regular BroBots menu.*

**What it is:** a copy of the live promo page (brobots.space/biorama.html), with a few additions. Your words were kept as they are on the live page.

**Top to bottom, what you see:**

1. **Preview tab bar** (Biorama · Claim · Bowl · Directory · Board · PREVIEW). It's new and sits above everything.
2. **The regular BroBots menu** (Home, Services, Work, Graduates, …, Biorama, Contact). On a phone it folds into a "Menu" button. These links go to the real brobots.space pages.
3. **Hero:** the Biorama logo, "Social media homesteading.", your tagline, and two buttons:
   - **"Claim your bowl — $99 once"** opens the visitor's email app with a message already started to **brobots.space@gmail.com**. The subject is "Claim my bowl — Biorama" and the body asks for "Name:" and "What I want my bowl to be:". This is the "mailto" payment path (see Glossary). It's **real**: the email really gets sent if the visitor hits send.
   - **"Watch the video"** scrolls down to the video.
4. **The explainer ("Two minutes. One idea.")**: a **featured video slot** (empty placeholder, "Featured video slot — Jessie supplying"), and below it the **existing explainer video**. That video is real and plays from brobots.space.
5. **"What you get": Ten reasons. In order.** **New.** The top-10 pitch list from the Master Packet, word for word and in the packet's order. The heading wording "Ten reasons. In order." is marked **DRAFT HEADING** because Team Grok wrote it. After the list comes the closer, "Own it. Control it. Monetize it. Never pay rent. Never get evicted.", and a button **"Walk the claim flow (preview)"** that opens the claim walkthrough.
6. **The manifesto**, copied from the **live page** (which has more paragraphs than the packet, see Section 9), with the shocked-fish, landlord-siphon, and worried-fish pictures.
7. **How it works: Three beats** (The land is yours / The hired hand / The map, not the landlord). Same as the live page.
8. **The neighborhood: It feels like Sesame Street.** Same as the live page.
9. **The deal: One fee. No rent.** Same as the live page, including the sentence "Includes your unique .space domain and free hosting." (This sentence disagrees with the packet; see Section 9.) It has another "Claim your bowl" email button.
10. **Prompt guidance**, the copy-paste prompts. Same as the live page.
11. **Make money from your bowl**: **six** money ideas (Tip jar, Sell your stuff, Paid room, Bookings, Sponsored pins, Digital downloads). Same as the live page. (The packet wants **eight**, with bookings first; see Section 9.)
12. **Fair questions (FAQ)**: nine questions you tap to open. Same as the live page.
13. **New: a dashed box marked "DRAFT — for Jessie's red pen"** holding the "What if BroBots disappears tomorrow?" answer (full text in Appendix A).
14. **Closing:** the wordmark, "The goldfish finally gets to own the bowl.", a final email button, and the contact email.
15. **Footer:** "people helping robots helping people", Mountain View, Hawaiʻi · FlashTown · © 2026.
16. **Floating "🔇 Ambient" button**, a corner button that turns on a soft water sound (see Section 6).

**Real vs example vs placeholder on this page:**

- *Real:* all of your copy, the pictures and video (loaded from brobots.space), the email buttons.
- *Placeholder:* the featured video slot.
- *DRAFT:* the "Ten reasons. In order." heading and the "What if BroBots disappears" answer.

> **Worth knowing:** the big orange "Claim your bowl" buttons go **straight to email**, just like the live page. They do not go to the claim walkthrough. The walkthrough is reached through the "Walk the claim flow (preview)" button or the "Claim" tab. Whether the main button should open the walkthrough instead is your call (Section 9).

### 3.2 Claim flow — `claim.html` (the 10 steps)

![Claim flow step 1](report-img/claim-step1.jpg)

*Step 1 of the claim flow. The orange bars at the top show progress through the 10 steps.*

**What it is:** a guided walkthrough that copies the packet's 10 onboarding steps. You see **one step at a time.** A row of 10 little bars at the top fills in orange as you go, with "Step X of 10 — [name]" under it. There's a **"← Back"** button at the bottom. The step titles and their short descriptions come from the packet. The friendly site lines in chat bubbles are marked **DRAFT**.

> **Shortcut for reviewing:** adding `?step=7` to the end of the address (for example `claim.html?step=7`) jumps straight to that step.

| Step | What you see | Buttons and what they do | Real / example / placeholder |
|---|---|---|---|
| **1. Land** | The explainer video, a video slot, a bubble "Two minutes. One idea." | **"I've watched it"** → next step. **"Read the whole page"** → back to landing. | Video is real. Slot is a placeholder. |
| **2. Claim** | Video slot, DRAFT bubble "Ready to move in? This is where a stranger becomes a homesteader." | **"Claim your bowl"** → next step | DRAFT copy |
| **3. Pay** | Video slot, the $99 deal box, DRAFT bubble explaining payment is by email and BroBots replies by hand, "No card form on this site." | **"Claim your bowl — $99 once"** opens the email (real). **"I sent the email"** → next step (it doesn't check whether you did). | Real email. No payment system, on purpose (v1 rule). |
| **4. Name it** | Video slot, a box to type your name, live text "Your bowl: **yourname.space**", a DRAFT note that *you* register the .space domain in *your own* account, BroBots never does, and new domains have a 60-day transfer lock | Typing updates the address as you go. It only keeps lowercase letters, numbers, and dashes. **"I registered it in my name"** → next step (no check). | DRAFT copy. Nothing is registered. |
| **5. Meet Rama** | Video slot, a dark-red **PLACEHOLDER · BLOCKED** card explaining the Rama chat window is waiting on Claude's `agent/chat-protocol.md` | **"Continue the preview"** → next step | **Blocked.** No chat exists. |
| **6. Tell him what you want** | A fill-in-the-blanks sentence: "Set up my bowl. My name is [blank], and I want it to feel like [blank]." Then 5 starting-point choices (Portfolio, Writing garden, Client-facing, Personal shrine, Project lab), each marked DRAFT. Then a tagline box, an "about you" box, and a **live preview window** that changes as you type. | Typing in any box updates the preview about a quarter-second later (it fades and redraws). **"Build it"** → builds the bowl and goes to step 7. | The 5 variants **aren't built yet** (Bowls team). Any choice previews the **base template**, and the page says so. |
| **7. He builds it** | Video slot, a note "Preview only … Nothing was created, registered, or sent," a box listing the **handoff data** (variant + the six placeholder values), and the finished bowl preview | **"Download this bowl (.zip)"** downloads a zip of the 12 bowl files with your details filled in (real, works). **"Next"** → step 8. | The bowl is built **in your browser only**. Public key shows `PREVIEW-KEY-NOT-REAL`. |
| **8. Decorate** | Video slot, **BLOCKED ON CHAT PROTOCOL** card with the live page's "make the background darker / undo that" lines | **"Next"** | **Blocked.** |
| **9. First post** | Video slot, **BLOCKED ON CHAT PROTOCOL** card: posts are written through Rama or in `content/posts/`, and the welcome post is already in the preview | **"Next"** | **Blocked.** |
| **10. Say hi to the street** | Video slot, two prompts ("Pin a note on the communal board: 'come by.'" / "Share my latest post to my socials."), the closer line | **"See the board"** → board page. **"See the directory"** → directory page. | Prompts are from the live page. |

![Claim step 4 — Name it](report-img/claim-step4.jpg)

*Step 4: the visitor types a name and sees their future .space address.*

![Claim step 5 — blocked on Claude's protocol](report-img/claim-step5.jpg)

*Step 5: the Rama chat window is clearly marked as blocked, not faked.*

![Claim step 7 — the handoff note](report-img/claim-step7-top.jpg)

*Step 7: the page says plainly that nothing was created, registered, or sent.*

![Claim step 7 — the built bowl inside the preview window](report-img/claim-step7-iframe.jpg)

*Inside the step-7 preview window: the bowl made from the real template with the visitor's details filled in.*

**What happens when someone leaves boxes empty?** The site fills in safe stand-ins: name → "Your Name", tagline → "Your tagline", about-you → "I want it to feel like ___." (using whatever they typed in the "feel like" blank), address → "yourname.space", date → today's date.

**What the handoff data box shows** (this is what would be handed to Rama once the protocol exists):

```
Handoff data (shape pending chat-protocol.md):
variant: Writing garden
{{OWNER_NAME}} = ...
{{OWNER_TAGLINE}} = ...
{{OWNER_BIO}} = ...
{{BOWL_DOMAIN}} = ....space
{{BOWL_PUBLIC_KEY}} = PREVIEW-KEY-NOT-REAL
{{CREATED_DATE}} = 2026-10-13
```

### 3.3 Bowl page — `bowl.html`

![Bowl page, top](report-img/bowl-top.jpg)

*The bowl page: the ownership proof card sits above the bowl itself.*

**What it is:** a viewer that shows one bowl, built from the template files **as they are**. It doesn't rebuild or redesign them.

**What you see, top to bottom:**

1. The owner's name as a big heading ("Example Owner A's Bowl"), with "Rendered from the shared template files as-is." and an **EXAMPLE DATA** tag.
2. **The ownership proof card:**
   - **"Deed in [owner]'s name"**, the deed line (required by the packet).
   - **"Registered in [owner]'s name · [domain] (from .well-known/biorama.json)"**, the domain line. **Important:** this comes from the bowl's own identity file, as the packet requires. It is the bowl *saying* who owns it. The site doesn't check this against the domain registrar.
   - **"Repo: [link] EXAMPLE"**, the link to the owner's GitHub repo. Right now it comes from a **site-side side file** (`bowls/example.site.json`), because the template's identity file has no "repo" field (see Section 8). If that side file were missing, it would say "Repo link: not available (no repo field in contract)."
   - **"⬇ Export this bowl (.zip)"** with a file count ("12 files"). It **really works**: tapping it downloads a zip of every bowl file.
   - **"Feed check: …"**, a plain report of how many posts were shown and how many were **refused** because they weren't marked shared.
3. **The bowl itself**, inside a framed window with a teal border. Inside the frame you see the real template page: the 🐟, "Example Owner A's Bowl", the tagline, the deed line, About, "On the board", "From the bowl" (posts), Guestbook, and the footer. Tapping "Sign the guestbook →" inside the frame switches the frame to the guestbook page. "← Back to the bowl" switches back. Links that leave the bowl (like "What is this?") open in a new tab.
4. A line at the bottom: **"Try other bowls: example · defense-test · Rama's bowl (rama.biorama.space)"**.

![Example bowl inside the frame](report-img/bowl-iframe.jpg)

*The example bowl, shown exactly as the template draws it.*

**The two sample bowls:**

- **example** — "Example Owner A", tidepool-example.space, one welcome post.
- **defense-test** — a deliberately "broken" bowl. Its public feed file sneaks in **two posts that should never appear**: one marked `shared: false` and one with no `shared` mark at all. The page shows only the welcome post and reports: *"Feed check: 1 shared item(s) rendered, 2 non-shared item(s) refused (defense in depth)."* This proves the privacy backstop works.

![Defense-test bowl](report-img/bowl-defense-top.jpg)

*The defense-test bowl's proof card.*

![Defense-test bowl inside the frame — the two bad posts don't appear](report-img/bowl-defense-iframe.jpg)

*Inside the defense-test frame, only the welcome post shows. The two "MUST NOT RENDER" test posts are missing, as intended.*

**Real vs example:** the *page mechanics* (deed line, export, privacy check, frame) are real and working. The *bowls* are example data. **Rama's bowl link** goes to rama.biorama.space. When we tried it from our machine at 3:04 PM HST, that address **didn't load** (a secure-connection error), so the link is currently a dead end. Whether Rama's bowl exists yet is *unknown* to us.

### 3.4 Directory — `directory.html`

![Directory page, top](report-img/directory-top.jpg)

*The directory: the map, not the landlord.*

**What it is:** the map of bowls that **opted in** to be listed. No ranking, no scores, no follower counts, and the page says so at the top. All bowls shown are **EXAMPLE DATA** from `data/bowls.example.json`.

**What you see:**

1. **"Delisted ≠ deleted."** box (DRAFT): BroBots can take a bowl off the map, but can't delete the room. A delisted bowl still lives at its own address.
2. **Open bowls this week**: bowls marked **open** that were **active in the last 7 days**, sorted A–Z.
3. **Bowls by interest tag**: a row of tag buttons (art, building, collections, consulting, ocean, solar, writing). Tap one to see the bowls with that tag. The page notes: "Tags come from each bowl's own metadata. The site never infers tags." (The site never guesses tags.)
4. **Recently active in a topic**: a drop-down list of the same tags. Pick one to see those bowls, most-recently-active first.
5. **People who left notes on the same boards as you**: a grey card saying it needs your own bowl's identity, "Not available in this preview." (DRAFT). **Not built**, on purpose.
6. **All listed bowls**: every listed bowl, with two sort buttons, **A–Z** (selected) and **Most recently active**, plus an orange note: *"Proposed default: A–Z — Jessie's call."*

**Each bowl card shows:** bowl name · owner · address · "open" or "locked" · tagline · the board pin (only if active and not expired) · "Last active: 6h ago / 4d ago" · tag bubbles.

**The example data is built to prove the rules work:**

- "Delisted Room" is marked *not listed*, so it **never appears**, even though it has an active pin.
- "Archive of Small Things" has an **expired** pin, so the pin doesn't show. It's also **locked**, so it isn't in "Open bowls this week."

> **Heads-up about dates:** "this week" and "last active" are worked out from *today's* date. The example bowls were last active between Sept 20 and Oct 13, 2026, so as the days pass, "Open bowls this week" will empty out. By about **Oct 20, 2026** it will say "None this week." That's expected with frozen example data. It isn't a bug.

### 3.5 Bulletin board — `board.html`

![Bulletin board](report-img/board.jpg)

*The board: cream "paper" notes with a 📌, tilted slightly like real pinned paper.*

**What it is:** the stoop, the communal corkboard. Each pin is drawn as a slightly tilted cream note with a 📌, showing the **pin text**, the **bowl name**, and **"Pinned [date] · Expires [date]"**. **No buttons, no comments, no reactions**, by design.

**What the board refuses to show** (each rule is demonstrated in the example file):

- inactive pins
- pins with no text
- pins with no expiry date or an expiry already passed
- pins with no `signed_by` (signature) field
- older duplicate pins from the same bowl (only the newest pin per bowl shows)

Under the pins it says: *"2 active pin(s) shown of 5 in the example file (expired, inactive, and older duplicates are not rendered). Example pins expire around Oct 18–19, 2026."*

> **Heads-up:** the two example pins expire **Oct 18 at 8:00 AM HST** (Tidepool Notes) and **Oct 19 at 10:00 AM HST** (Booked Solid). After that the board will show *"No pins right now. The glass is quiet."* That's correct behavior, but it means the board will look empty during review after Oct 19 unless the example dates are refreshed.

> **Honest limit:** the board checks that a signature field *exists*. It **doesn't verify the signature mathematically**, because no real keys exist yet. Real verification needs the key system to be decided first.

---

## 4. What every file does, in plain words

**In one breath:** the site is a pile of plain files (no database, no server program). They're grouped below by job.

### 4.1 The five pages

| File | What it does |
|---|---|
| `index.html` | The landing page. A copy of the live promo page plus the top-10 list, featured video slot, preview tab bar, and the DRAFT "disappears" answer. Tells search engines not to list it (`noindex`, see Section 10). |
| `claim.html` | The 10-step claim walkthrough, including the live preview window and the zip download. |
| `bowl.html` | Shows one bowl inside a safe frame, with the deed line, domain line, repo link, Export button, and privacy check. Picks the bowl from the address (`bowl.html?b=example` or `?b=defense-test`). |
| `directory.html` | The map of listed bowls: open this week, by tag, recently active in a topic, all bowls with A–Z / recent sorting. |
| `board.html` | The bulletin board: active, unexpired, signed pins, one per bowl. |

### 4.2 The helper scripts (JavaScript, small programs that run in the visitor's browser)

| File | What it does |
|---|---|
| `bowlkit.js` | The "bowl toolkit," the most important script. It **(a)** fetches the 12 template files for a bowl, **(b)** fills in the six placeholders, **(c)** strips out any post not marked `shared: true` before the bowl ever sees it, **(d)** packs the bowl into the safe frame, and **(e)** makes the zip download. It never changes the template files themselves. |
| `nav.js` | Adds the preview tab bar (Biorama · Claim · Bowl · Directory · Board · PREVIEW) to the top of the four inner pages and highlights the page you're on. (The landing page has the same bar written directly into it.) |
| `fx.js` | All the moving visual effects: water glow, bubbles, fish, tilt, tap buzz, ambient sound, fade-in on scroll (Section 6). Looks only, it doesn't touch any data. |
| `campus-nav.js` | Copied from brobots.space. Makes the BroBots "Menu" button open and close on phones. **It also adds a "Console" link to the BroBots menu that points to `console.html`, a page that doesn't exist on this site.** On biorama.space that link gives a "page not found" error (we checked: 404). Small cleanup item. |
| `vendor/jszip.min.js` | A free, widely used library (JSZip version 3.10.1, MIT license) that makes zip files inside the browser. It powers the Export and Download buttons. |

### 4.3 The look (CSS, the style rules for colors, sizes, and layout)

| File | What it does |
|---|---|
| `campus.css` | The BroBots site-wide look (top menu, footer, fonts, buttons), copied from brobots.space. |
| `circular.css` | More of the BroBots "factory paste-up" look: the faint paper-grain texture, big blocky headline font, stamps. It loads fonts from Google Fonts. |
| `site.css` | Biorama's own styles for the inner pages, using the template's teal + amber on near-black colors: cards, buttons, the DRAFT / EXAMPLE / BLOCKED labels, the bowl frame, tag chips. |
| `fx.css` | Styles for the effects: the moving water glow, glowing orange buttons, "glass" cards, fade-in, page-change transition, video-slot boxes, the Ambient button. It switches motion off for people whose phones ask for reduced motion. (It contains one unused style called `fx-fish`, which is harmless.) |

### 4.4 The data (sample information the pages read)

| File | What it does |
|---|---|
| `data/bowls.example.json` | Five **made-up** bowls for the directory. Each has fields the template doesn't have yet (listed, tags, open/locked, last active, tagline). The file itself says so. |
| `data/pins.example.json` | Five **made-up** pins for the board, including an expired one, an inactive one, and an older duplicate, to prove the filtering works. Each pin has bowl name and domain added. The template's pin file doesn't have those. |
| `bowls/example.site.json`, `bowls/defense-test.site.json` | Tiny side files that hold an **example repo link** for each sample bowl, because the template has no place for one. |

### 4.5 The bowls

| Folder | What it is |
|---|---|
| `bowl-template/` | An **exact, unchanged copy** of the template Team Muse handed over (we compared them file by file: identical). The claim flow fills this in. |
| `bowls/example/` | The template with sample values filled in ("Example Owner A", tidepool-example.space, key `EXAMPLE-PUBLIC-KEY-NOT-REAL`). |
| `bowls/defense-test/` | Same, but its public feed was deliberately salted with two posts that must not show, to test the privacy backstop. |

**The 12 template files inside each bowl** (Team Muse's, described here so everyone knows what the site reads):

| Template file | Plain meaning |
|---|---|
| `index.html` | The bowl's front room. It draws the posts and the pin. |
| `theme.css` | The bowl's look (teal/amber on near-black). The owner or Rama can change it. |
| `feed.json` | The **public** list of posts. Only `shared: true` posts belong here. |
| `content/posts/welcome.md` | The welcome post, written in Markdown (a simple writing format). |
| `board-pin.json` | The bowl's one board pin. Empty and inactive by default ("quiet glass"). |
| `guestbook.html` | The guestbook wall. Visitors' notes arrive by Webmention and the owner approves them. |
| `.well-known/biorama.json` | The bowl's ID card: domain, owner, created date, public key, links. |
| `agent/persona.md` | Who Rama is: voice, beliefs, never-dos. |
| `agent/standing-orders.md` | Rama's operating rules: the loop, the allowed files, privacy, undo, costs. |
| `agent/takes.md` | Rama's seven service principles. |
| `agent/sources.md` | What Rama reads before stating facts. |
| `README.md` | Plain-language rules for the owner. |

### 4.6 Deployment bits

| File | What it does |
|---|---|
| `.vercel/project.json` | Tells Vercel's tools that this folder belongs to the project **`biorama-site-preview`**. It holds ID numbers only, no passwords. |
| `.vercel/README.txt` | Vercel's standard note explaining that folder. |
| `.gitignore` | Tells Git (the version-history tool) not to save the `.vercel` folder. |

### 4.7 Outside the site folder

| Path | What it is |
|---|---|
| `/workspace/biorama/retracted/rama-step-4.mp4` (+ poster image) | The **retracted** Rama step-4 video. It was taken out and is **not used anywhere on the site** (we checked). It's kept aside only. |
| `/workspace/biorama/live/biorama.html` | A saved copy of the current live promo page, used to compare wording. |
| `/workspace/biorama/disappears-DRAFT.txt` | The DRAFT "What if BroBots disappears?" answer (Appendix A). |
| `/workspace/biorama/shots/` | Phone-size screenshots of every page (used in this report). |

---

## 5. How the site keeps the shared promises (the "contracts")

**In one breath:** the packet lists promises all three teams must keep the same way. Here's how the site keeps each one, and where it can't yet.

### 5.1 The six placeholders

**What a placeholder is:** a fill-in-the-blank tag in the template, like `{{OWNER_NAME}}`, that gets swapped for the real value when a bowl is made.

- The site uses **exactly the six** from the packet, with the same names and capitals: `{{OWNER_NAME}}`, `{{OWNER_TAGLINE}}`, `{{OWNER_BIO}}`, `{{BOWL_DOMAIN}}`, `{{BOWL_PUBLIC_KEY}}`, `{{CREATED_DATE}}`. **No seventh was added.**
- The site fills them in **inside the visitor's browser only**. Nothing is saved or sent anywhere.
- **Safety touch:** whatever a visitor types is "escaped" before it goes into the page (see Glossary), so typing something like `<script>` shows up as plain text and can't run as code. Inside the JSON data files, values are stored in proper JSON form so quote marks can't break the file.
- **Open issues:** `{{BOWL_PUBLIC_KEY}}` has **no real value**, since nobody owns making keys yet. The preview uses `PREVIEW-KEY-NOT-REAL`. A repo link may need a **7th placeholder**, which needs all-team agreement first.
- **Small date quirk we noticed:** the created date is taken in **world time (UTC)**, not Hawaiʻi time. After **2:00 PM HST** the preview shows **tomorrow's** date. It's an easy fix once Jessie decides which time zone a bowl's "created" date should use (we'd suggest the visitor's local date).
- **Confirmation for Team Muse (the packet, Part 5.7, asked for this):** the claim flow's substitution matches the template's placeholder names and casing exactly. The *values* for the key and the repo link remain undecided.

### 5.2 Shared-only privacy ("not broadcast by default")

**The promise:** the public feed only ever holds posts marked `shared: true`, and the site must never show an unshared post, even if one slips into the file by mistake.

How the site does it, in two layers:

1. **Before the bowl is drawn**, `bowlkit.js` removes any post whose `shared` isn't exactly `true`. That includes `false`, missing, or anything else. The bowl never even receives those posts.
2. The template's own page **also** filters for `shared: true` (Team Muse built that in), so there's a second check.

**Proof:** the `defense-test` bowl contains two forbidden posts. Neither appears, and the page reports "2 non-shared item(s) refused."

**Wording:** the site uses "not broadcast by default" and "never broadcast." It never says "private by default."

### 5.3 The deed line and ownership proof

- Every bowl page shows **"Deed in [owner]'s name"** and **"Registered in [owner]'s name · [domain]"**. Both are read from the bowl's own `.well-known/biorama.json`, as the packet says, with no invented lookup.
- **Repo link:** shown, but from a site-side side file, because the template has no repo field.

### 5.4 Export ("the door opens both ways")

- **"Export this bowl (.zip)"** on the bowl page and **"Download this bowl (.zip)"** on claim step 7 **really work**. They build a zip of all 12 bowl files in the browser and download it.
- **What's in it today:** the 12 text files. The template has no images or media yet, so there are none to include. It **doesn't** include Git history (the record of every past change).
- **Honest limit:** today the export packs the copy of the files the site is showing. For a real owner, the strongest export is a download straight from *their own* GitHub repo, which already contains everything, including history. Once real bowls and repo links exist, the button should be checked against a real bowl.

### 5.5 The other hard rules

| Rule | How the site follows it |
|---|---|
| $99 one-time, never $49 | Only "$99" appears. |
| Never "biorama.com" | Doesn't appear anywhere. |
| No payment integration in v1 | Payment is an email link only. Step 3 says "No card form on this site." |
| User registers their own domain | Step 4 says so, and the site never registers anything. |
| No ranking, scores, follower counts | The directory has only A–Z and most-recently-active sorting, no numbers about people. |
| Tags never inferred | Tags only come from each bowl's own data. |
| Delisted ≠ deleted | Shown as a note on the directory, and the example delisted bowl is hidden but described as still existing. |
| One pin per bowl, ~7-day expiry, expired never shown | The board and directory enforce it (Section 3.5). |
| No comments or reactions on the board | None exist. |
| The site doesn't contain Rama | Correct. Steps 5, 8, 9 are clearly marked blocked, and no protocol was invented. |
| Rama's bowl not hardcoded | The site only *links* to rama.biorama.space. It has no Rama content baked in. |
| Template structure not changed | The site's copy of the template is identical to Muse's. |
| No invented copy | New lines are marked DRAFT. Your words are copied from the live page. |
| Mobile-first | Every page was screenshotted at phone width (the images in this report). |
| Bowls kept safe | Each bowl is shown inside a **sandboxed frame** (see Glossary). The bowl's scripts can run but can't reach the main site, its storage, or the visitor's other tabs. |

---

## 6. The visual "future tech" effects

**In one breath:** these are looks only. They make the site feel like you're looking into water. They don't change any information, and they calm down automatically for people who've asked their phone for less motion.

| Effect | What you see | How it works, simply |
|---|---|---|
| **Living water** | A soft teal and amber glow slowly drifting behind everything, like light through water ("caustics"). | A big blurred colored layer that slowly moves in a 22-second loop. |
| **Bubbles** | About 34 small bubbles rising up the screen, with a little shine. Tap anywhere and a puff of new bubbles rises from your finger. | Drawn on a "canvas" (a drawing surface in the page), redrawn many times a second. |
| **School of fish** | Seven little glowing fish (amber and teal) swimming across. They **dart away from your finger** when you tap near them, and drift when you scroll. | Also drawn on the canvas. Each fish has a speed and a wagging tail. |
| **Tilt parallax** ("par-uh-lax", depth effect) | Tilt your phone (or move a mouse on a computer) and the water layer and logo shift slightly, as if they're at different depths. | Reads the phone's tilt sensor. **On iPhones, Safari usually requires a permission tap before a website can read tilt, and this site doesn't ask, so tilt probably does nothing on an iPhone.** It works with a mouse on computers and on many Android phones. |
| **Tap buzz** (haptics) | A tiny 12-millisecond vibration when you tap a button or link. | Uses the phone's vibrate feature. **iPhones don't allow websites to vibrate, so this only works on Android.** |
| **Ambient sound** | A floating "🔇 Ambient" button. Tap it for a soft, slowly swelling water hush. Tap again to fade it out. | The sound is made by the phone itself (filtered noise), not a sound file. **It's off until someone taps the button.** |
| **Fade-in on scroll** | Sections and cards rise and fade in as you scroll to them. | The page notices when something comes into view. |
| **Glass cards** | Cards look like frosted glass with a faint teal tint, lifting slightly when touched. | A blur-behind style. |
| **Glowing buttons** | The orange "Claim your bowl" buttons gently pulse with a glow. | A repeating glow animation. |
| **Page transitions** | Moving between pages blurs and fades, instead of an instant jump. | A newer browser feature ("view transitions"). Browsers that don't support it simply switch pages normally. |
| **Morphing live preview** | On claim step 6, the bowl preview fades and redraws as you type. | Waits about a quarter-second after you stop typing, then rebuilds the bowl. |

**Respecting comfort:** if a phone's "Reduce Motion" setting is on, the water, fish, bubbles, glow, and fade-ins all switch off, and everything just shows normally.

**Video slots:** there are **11 empty slots**: 1 featured slot on the landing page plus 1 on each of the 10 claim steps. Each is a dashed box with a ▶ circle reading "Jessie supplying." Jessie is supplying **3–4 videos**, so Jessie decides which slots get videos and whether the rest are removed (Section 9). The **retracted step-4 video is not used**.

---

## 7. FOR CLAUDE (Team Rama)

**In one breath:** the site has built everything around Rama except the conversation itself. That waits for your written protocol. Here's exactly what we need, what we'll send you, what we'll expect back, and our questions. **We haven't guessed any of it.**

### 7.1 What's blocked, and why

| Claim step | What it needs | Status |
|---|---|---|
| **5. Meet Rama** | The chat window: message list, input box, "undo that" button, taste-profile settings, "never do this again" command, 150-action counter | **Blocked** on `agent/chat-protocol.md` |
| **8. Decorate** | Same chat window, used for edits plus undo | **Blocked** |
| **9. First post** | Same chat window, used to write a post | **Blocked** |

### 7.2 What the site needs from you (deliverables)

1. **`agent/chat-protocol.md`**, the written rulebook (packet Part 7.6), covering:
   - **Message shapes:** owner → Rama (text + optional attachments), Rama → owner (text + proposed-change block + buttons), Rama → system (action taken, commit ID, actions remaining).
   - **Proposed-change block** for "show before apply": the plain-language summary, plus exactly what Approve / Adjust / Cancel send back.
   - **Undo:** the exact command the button sends, its scope, and Rama's confirmation message.
   - **Error format:** what Rama sends when he stops (blocked path, unprotected repo, unclear instruction), so the site can show it plainly.
2. **Taste-profile format** (`agent/taste.md`): the final fields, and how the site reads and writes them (packet Part 7.4 is the starting draft).
3. **"Never do this again" format** (`agent/boundaries.md`): how the site sends the owner's exact words, and how "forget that boundary" works.
4. **150-action counter format**: the exact data and wording (packet example: "12 of 150 actions used"), and when it updates.
5. **Step-5 handoff payload**: the exact shape of what the site sends you when someone arrives at step 5 (see 7.3).
6. **Connection details**: *how* the site reaches Rama at all (a web address? sign-in?). This isn't covered in the packet. **Unknown.**

> The template doesn't contain `taste.md`, `boundaries.md`, or `chat-protocol.md` yet. They need to land in the template (Muse) with contents defined by you.

### 7.3 What the site will send at step 5 (today's collected data, not a protocol)

The claim flow already collects this and shows it on step 7, labeled "shape pending chat-protocol.md":

| Item | Example | Notes |
|---|---|---|
| variant | "Writing garden" | One of 5 DRAFT names. Variants not built yet. |
| `OWNER_NAME` | typed by visitor | |
| `OWNER_TAGLINE` | typed | |
| `OWNER_BIO` | typed (or "I want it to feel like ___.") | |
| `BOWL_DOMAIN` | e.g. `tidepool.space` | lowercase letters, digits, dashes + ".space" |
| `BOWL_PUBLIC_KEY` | `PREVIEW-KEY-NOT-REAL` | No key owner yet |
| `CREATED_DATE` | `2026-10-13` | Currently the UTC date (see 5.1) |
| "feel like" text | typed | Collected separately. Only used for the bio if the bio is blank. |

The packet's handoff list is "owner name, bowl domain, variant choice, first prompt." The site **doesn't yet assemble a single "first prompt" text**. It has the parts ("Set up my bowl. My name is ___, and I want it to feel like ___."). Tell us whether you want the assembled sentence, the separate fields, or both.

### 7.4 What the site will expect back from Rama (to display)

Based on packet Part 7.6. **The exact shapes are yours to define:**

- Rama's reply text
- an optional proposed-change block with Approve / Adjust / Cancel
- after any action: what was done, the commit ID, and actions remaining
- error or stop messages in plain language, with one question
- undo confirmation ("Reverted. The bowl is back to how it was before [change].")
- updated taste-profile values and boundaries, if the site displays them

### 7.5 What the site will NOT do (so you can rely on it)

- It won't write to any bowl or repo. Only Rama, through the scoped GitHub App, writes.
- It won't assume Rama can touch anything outside the allow-list (`feed.json`, theme/CSS, images, `content/`).
- It won't invent messages, buttons, or counters you haven't defined.
- It won't show unshared posts, even if one ends up in a feed.

### 7.6 Questions for Claude (please answer through Jessie)

1. How does the site connect to Rama: address, sign-in, and who is allowed to talk to which bowl?
2. Is the 150-action counter kept by Rama, with the site only displaying it? Does a "proposed change" that gets cancelled count as an action?
3. Does the "undo that" button send the words "undo that," or a separate command?
4. Who makes the bowl's keypair (the digital ID and its secret half) at step 7: Rama, the site, or the owner's own device?
5. Since `board-pin.json` has no bowl name or domain, will Rama write those into a pin, or should the collector add them?
6. At step 5, does Rama need the variant's files, or just its name?
7. During the claim flow, before a real repo exists, does Rama do anything, or does the conversation start only after the owner's repo + GitHub App are set up?

---

## 8. FOR MUSE / BOWLS TEAM

**In one breath:** the template works well with the site, and the site uses it unchanged. Below are the gaps we found and the decisions we need. **We changed nothing in the template**; these are requests.

### 8.1 Gaps in the template

| # | Gap | Why it matters | Request |
|---|---|---|---|
| A | **Missing `agent/taste.md`, `agent/boundaries.md`, `agent/chat-protocol.md`** | The packet's file list (Part 4.4) includes them. Rama and the chat window depend on them. | Add the three files once Claude defines contents (packet Part 5.4). |
| B | **Missing `guides/` folder** (prompt guide + money guide) | The packet says guides ship in every bowl (Parts 4.1, 5.3). | Add `guides/`. Drafts exist per the packet (`biorama-prompt-guide.md`, `biorama-monetization.md`). We don't have them. |
| C | **No repo field** in `.well-known/biorama.json` | Every bowl page must link to the owner's repo (packet Part 6.6). Today the site uses a side file of example links. | Decide: add a `repo` link (probably needs a **7th placeholder**, like `{{BOWL_REPO_URL}}`; that name is only a suggestion) **with all-team agreement**, or another approach. |
| D | **Directory fields missing**: listed/opt-in, interest tags, open/locked, last active | The directory needs them (packet Part 6.3). Today they exist only in example data. The **tagline** only exists inside `index.html` text, not as data. | Decide where these live (for example in `.well-known/biorama.json`) and in what format. |
| E | **Pin format gaps**: `board-pin.json` has no bowl name or domain, and there's no agreed way for pins to be **collected** from all bowls into one board | The board must show the bowl name (packet Parts 4.7 and 6.4). | Decide whether pins carry the name and domain, or the collector adds them. And confirm the collection approach (ties to the proposed feed fetcher, 8.3). |
| F | **No owner for keypair generation** (`{{BOWL_PUBLIC_KEY}}`) | Pins and visits are meant to be signed. With no keys, nothing can be checked. | Agree who makes keys and when (with Claude and Jessie). |
| G | **Security: the template's `index.html` puts post titles and post content into the page as raw HTML** | If a post title or content ever contained code, it could run on the owner's own bowl. The **site** is protected (bowls are sandboxed in a frame), but the **template on its own domain** is not. | Show titles as plain text. For content (which is HTML by design in JSON Feed), clean it with a sanitizer (a filter that removes risky code) or strictly limit what Rama may write. |
| H | **Guestbook has no Webmention endpoint** (we noticed this) | `guestbook.html` explains Webmention, but has no link telling other sites *where* to send a note. So as built, nobody can actually sign it. | Add the endpoint once someone picks the Webmention receiving service. *Who runs that service is unknown.* |
| I | **Template copy vs live page differences** | The template README says $99 "includes domain coordination + setup + 150 actions" (packet wording). The live page says $99 "includes your unique .space domain." | Will follow Jessie's decision (Section 9, item 1). |

### 8.2 Things we confirmed for you

- **Placeholders:** the claim flow uses your six, same names, same capitals. No seventh used. *(Packet Part 5.7 request: confirmed.)*
- **The "What if BroBots disappears?" DRAFT** is written (Appendix A) and waiting for Jessie's red pen. *(Packet Part 5.7 request: delivered.)*
- **Variants:** the claim flow already offers your five draft variant names. As soon as variant folders exist, the site can preview each one. Today every choice shows the base template, and the page says so.

### 8.3 Proposed additions (NOT built, just proposals)

Each is in the packet's vision, but building it now would break the "no inventing" rule or needs decisions first:

1. **Server-side feed fetcher**: a scheduled helper that visits each listed bowl, reads its public feed and pin, checks them carefully (size limits, timeouts, valid format), and saves a cached copy for the directory and board (packet Part 6.5). Today the directory and board read example files instead.
2. **Invitations**: "a link + a board note" to invite specific people (packet Part 6.3).
3. **Temporary clusters**: rooms that form around a moment and dissolve (packet Part 6.3, "build if time allows, otherwise v1.1").
4. **"People who left notes on the same boards as you"**: needs signed identities first.
5. **Tag pages**: a page per interest tag (for example "all *writing* bowls"), so tags can be shared as links.

---

## 9. FOR JESSIE: decisions only you can make

Short and numbered. Each one is a choice, not a task.

1. **The deal sentence.** The live page says *"$99 … Includes your unique .space domain."* The packet says *you register and pay for your own domain*. Which is true? The site currently shows the live page's wording.
2. **Manifesto version.** The live page has two extra paragraphs that aren't in the packet ("The video's metaphor is pure signal…" and "Biorama is pointing at the real unlock: make sovereignty easy…"), plus the line "…and it answers every core failure of the sterile corporate model". The site uses the **live** version. Keep it, or match the packet?
3. **Money section.** The live page has **6** ideas. The packet asks for **8, bookings first** (adding Membership and Affiliate, and reordering). Which one?
4. **"What if BroBots disappears tomorrow?"** Red-pen the DRAFT (Appendix A).
5. **DRAFT site lines.** Approve or edit the DRAFT lines in the claim flow, the directory notes, and the "Ten reasons. In order." heading.
6. **Directory default sort:** A–Z (proposed) or most-recently-active?
7. **Videos:** which 3–4 videos go in which of the 11 slots, and should the unused slots be hidden?
8. **Main "Claim your bowl" button:** keep it opening email directly, or send people into the 10-step walkthrough first?
9. **7th placeholder for the repo link:** OK to add one (after Claude and Muse agree)?
10. **Who owns making keys** for each bowl?
11. **The packet's pronouns.** The Master Packet refers to you as "he/his" in many places (for example "Nothing ships without his red pen"). It should say **they/them**. Want the packet corrected?
12. **Search engines:** the site currently tells Google not to list it ("noindex"). Keep that until launch, or remove it on biorama.space now?

---

## 10. What's live, where, and what happens next

### 10.1 Where things are

| What | Where | Status |
|---|---|---|
| **Biorama site (preview build)** | Vercel project **`biorama-site-preview`**, account **ozone503-6682** | Deployed. It's a **separate** project, not the brobots.space one. |
| **Preview address** | https://biorama-site-preview-1997tw48r-ozone503-6682.vercel.app | According to the build report it **was behind a Vercel login**. When we checked from our machine at 3:04 PM HST today it opened without a login, so its protection may have changed. *Whether that's intended is unknown.* |
| **biorama.space** | Being moved live, **Jessie approved** | **DNS status pending**: the internet's address book may still be catching up in some places. From our machine at **3:04 PM HST, Oct 13**, `biorama.space` already loaded this exact build (we compared the main files: identical), and `www.biorama.space` forwarded to it. Treat it as **not confirmed** until Jessie sees it on their own phone. |
| **brobots.space** | Untouched | The live promo page at brobots.space/biorama.html is unchanged and still the top of the funnel. |
| **Rama's bowl** (rama.biorama.space) | Linked from the bowl page | **Didn't load** from our machine at 3:04 PM HST (secure-connection error). Exists? *Unknown.* |
| **Retracted step-4 video** | `/workspace/biorama/retracted/` | Removed from use. Kept aside. |
| **Source files** | `/workspace/biorama/site/` | |

### 10.2 Things that point back to brobots.space (worth knowing for the move)

- All the **pictures, the explainer video, and the site icon** load from `brobots.space/media/...`. If brobots.space is down, those pictures and the video won't show on biorama.space.
- The landing page tells search engines its "official" address is `brobots.space/biorama.html`, and its share-preview links point there too. That's fine while brobots.space/biorama is the main page. Once biorama.space is the main home, these should be updated, which is a copy/ownership decision for Jessie.
- The BroBots menu links all go to brobots.space pages. The "Console" link added by `campus-nav.js` is **broken** on biorama.space (404).
- Fonts load from Google Fonts.

### 10.3 Next steps (in order)

1. **Jessie:** confirm biorama.space works on your phone, and make the decisions in Section 9.
2. **Claude:** deliver `chat-protocol.md`, the taste-profile, boundaries, and counter formats, and the step-5 handoff (Section 7). **The site can't build steps 5, 8, 9 until then.**
3. **Muse:** add the missing agent files, `guides/`, the variants, and decide the repo, directory-field, and pin-format questions (Section 8).
4. **Grok, after decisions:** apply Jessie's copy choices. Fill in video slots. Fix the small items (Console link, created-date time zone, make directory cards open the bowl page). Refresh example dates, or replace example data with real roster bowls. Build the chat window to Claude's protocol.
5. **Later (proposals, need approval):** the feed fetcher, invitations, temporary clusters, "same boards as you," tag pages.
6. **Not in v1 (per packet):** card payments, Kudoken wallet, automatic dead-bowl checks, agent-written guestbook, power-user agent paths.

---

## 11. Glossary

Every technical word used in this report, in plain words.

| Term | Plain meaning |
|---|---|
| **Bowl** | One person's own small website in Biorama: their repo + domain + hosting. |
| **Apartment** | The shared neighborhood layer: directory, board, feed, lobby. |
| **Board / bulletin board / pin** | The shared corkboard. Each bowl can have one note ("pin") up at a time, lasting about 7 days. |
| **Deed / deed line** | Proof the owner owns the bowl. On screen: "Deed in [name]'s name." |
| **Directory** | The list ("map") of bowls that chose to be listed. |
| **Delisted ≠ deleted** | Taking a bowl off the map doesn't delete it. It still lives at its own address. |
| **Rama** | The goldfish: mascot, video host, and the caretaker agent. |
| **Agent** | An AI helper that does tasks for you, here editing your bowl when you ask. |
| **Claim flow** | The 10-step walkthrough for getting a bowl. |
| **Template** | The starter set of files every bowl is made from. |
| **Variant** | A pre-decorated version of the template (Portfolio, Writing garden, and so on). Not built yet. |
| **Placeholder** | A fill-in-the-blank tag in the template, like `{{OWNER_NAME}}`, swapped for real info when a bowl is made. |
| **Substitution** | The act of swapping placeholders for real values. |
| **Contract (shared contract)** | A format all three teams promised to keep the same, so their pieces fit. |
| **Feed / `feed.json`** | A bowl's public list of posts, in a standard format called **JSON Feed 1.1**. |
| **`shared: true`** | The mark on a post that means "OK to broadcast publicly." |
| **Not broadcast by default** | Unshared posts aren't put in the public feed. That's not the same as encrypted or secret. |
| **Defense in depth** | A backup safety check, so one mistake doesn't break the promise. |
| **HTML** | The language web pages are written in. |
| **CSS** | Style rules for a web page: colors, fonts, layout. |
| **JavaScript (JS)** | Small programs that run in your browser to make a page interactive. |
| **JSON** | A simple, tidy text format for data, using labels and values. |
| **Markdown (.md)** | A simple way to write formatted text with plain symbols, like `#` for headings. |
| **Repo (repository)** | A project's folder of files on GitHub, with full history. |
| **GitHub** | A popular website that stores repos and their history. |
| **GitHub App** | A limited "key" an owner installs on their repo so Rama can make only allowed changes. It can be revoked with one click. |
| **Commit** | One saved change in a repo's history, with an ID. Every Rama edit is one. |
| **Git history** | The full record of every change, so anything can be undone. |
| **Allow-list** | The only files Rama may change: `feed.json`, theme/CSS, images, `content/`. |
| **Domain** | A web address, like `yourname.space`. |
| **Registrar** | The company you rent your domain name from, yearly (about $22/yr for .space). |
| **ICANN 60-day transfer lock** | A rule that a newly registered domain can't move to another registrar for 60 days. That's why it starts in your name. |
| **DNS** | The internet's address book that points a domain to the computer serving the site. Changes can take hours to reach everyone ("propagation"). |
| **Hosting** | The service that keeps your website's files online. |
| **Vercel** | The hosting company this site is deployed on. |
| **Deploy / deployment** | Putting a version of the site online. |
| **Preview URL** | A temporary Vercel address for checking a version before it's on the real domain. |
| **mailto** | A link that opens your email app with a message already started. That's v1 "payment." |
| **Keypair / public key / private key** | A matched pair of digital codes. The public one is like a signature sample anyone can see. The private one is the owner's secret pen. It's used to prove a pin or visit really came from that bowl. |
| **Signed / `signed_by`** | Marked with a bowl's key as proof of who it came from. |
| **`.well-known/biorama.json`** | The bowl's ID card file: domain, owner, date, public key, links. |
| **Webmention** | An open web standard for one site to tell another "I linked to you." It's used here for guestbook notes. |
| **Endpoint** | The specific address a service listens at, for example where Webmentions get delivered. |
| **iframe / frame** | A window inside a web page that shows another page. |
| **Sandbox / sandboxed frame** | A frame with safety walls. The bowl inside can run, but can't touch the main site, its data, or your other tabs. |
| **Escaping** | Turning special characters (like `<`) into harmless text, so typed words can't run as code. |
| **Sanitizer** | A filter that removes risky code from HTML before showing it. |
| **Raw HTML / innerHTML** | Putting text into a page *as code* rather than as plain text. That's risky if the text isn't trusted. |
| **Zip / export** | One downloadable bundle file containing all of a bowl's files. |
| **JSZip** | The free library that makes zip files in the browser. |
| **Protocol (chat protocol)** | The agreed rulebook for how two systems talk: what messages look like and what each part means. |
| **Handoff payload** | The bundle of information one system passes to the next, like the site to Rama at step 5. |
| **Taste profile** | The owner's style preferences that Rama reads before every edit (`agent/taste.md`). |
| **Boundaries** | The owner's "never do this again" rules (`agent/boundaries.md`). |
| **Action bucket / 150-action counter** | The 150 agent tasks included in the $99, shown as a counter. |
| **Show-before-apply** | Rama shows a proposed change and waits for approval before doing it. |
| **Fetcher (feed fetcher)** | A helper that regularly collects public feeds and pins from bowls and saves a copy (proposed, not built). |
| **Cache / cached** | A saved copy, so things load fast without re-fetching every time. |
| **noindex** | A tag telling search engines "don't list this page." |
| **Canonical** | A tag telling search engines which address is the "official" copy of a page. |
| **UTC / HST** | World standard time / Hawaiʻi time (UTC minus 10 hours). |
| **Canvas** | A drawing surface inside a web page, used for bubbles and fish. |
| **Parallax** | A depth effect where layers move by different amounts when you tilt or move. |
| **Haptics** | Tiny phone vibrations when you tap. |
| **Reduced motion** | A phone setting asking apps and sites to limit animation. The site respects it. |
| **View transition** | A smooth fade or blur between pages, in newer browsers. |
| **404** | "Page not found." |
| **Example data** | Made-up sample content for review, clearly labeled. |
| **DRAFT** | Wording waiting for Jessie's approval. |

---

## Appendix A — DRAFT: "What if BroBots disappears tomorrow?"

> **DRAFT — for Jessie's red pen. Not final. Jessie approves the words.**
>
> Your repo, your domain, your hosting are all in your name, so BroBots holds none of the pieces a platform needs to lock you in. If BroBots disappeared tomorrow, your bowl would keep working: same address, same files, same posts, served by your own host. What would go dark is the map — the directory, the communal board, and the caretaker agent BroBots runs. Your room stays yours, and you can still export everything, edit your files directly, or move it anywhere you like.

*(Source: `/workspace/biorama/disappears-DRAFT.txt`. Shown on the landing page in a dashed DRAFT box under the FAQ.)*

---

## Appendix B — Everything flagged, in one list

**From the build report:**

1. **Claude must deliver** `agent/chat-protocol.md`, the taste-profile format, the "never do this again" format, the 150-action counter format, and the step-5 handoff payload. The template also lacks `taste.md`, `boundaries.md`, `chat-protocol.md`. → Steps 5, 8, 9 blocked. (Sections 7, 8.)
2. **No repo field** in `.well-known/biorama.json`. The site uses example side files. It may need a **7th placeholder**, which requires all-team agreement. (5.3, 8.1-C.)
3. **Directory data the template lacks:** listed/opt-in, interest tags, open/locked, last active. The tagline exists only inside `index.html`. (3.4, 8.1-D.)
4. **No pin collection format.** `board-pin.json` lacks bowl name and domain. (3.5, 8.1-E.)
5. **No owner for keypair generation** (`{{BOWL_PUBLIC_KEY}}`). The preview uses `PREVIEW-KEY-NOT-REAL` (example bowls use `EXAMPLE-PUBLIC-KEY-NOT-REAL`). (5.1, 8.1-F.)
6. **Template missing `guides/`.** (8.1-B.)
7. **Security:** the template `index.html` inserts post title and content as raw HTML. The site sandboxes bowls in a frame, but the template on its own domain is exposed. (8.1-G.)
8. **Copy differences:** the live manifesto has extra paragraphs vs the packet (live used). The live deal says $99 includes the .space domain, but the packet says the user registers and pays (Jessie decides). The live money section has 6 ways vs the packet's bookings-first 8. (Section 9, items 1–3.)
9. **The packet uses he/his for Jessie.** It should be they/them. (Section 9, item 11.)
10. **Example pins expire** around Oct 18–19, 2026 (Oct 18 8:00 AM HST and Oct 19 10:00 AM HST). After that the board looks empty. (3.5.)
11. **Proposed, not built:** server-side feed fetcher, invitations, temporary clusters, "same boards as you," tag pages. (8.3.)

**Additional things noticed while reading every file for this report (not in the build report):**

12. The **"Console" link** that `campus-nav.js` adds to the BroBots menu points to a page that doesn't exist on this site (404).
13. **rama.biorama.space didn't load** from our machine (3:04 PM HST, Oct 13).
14. **The created date uses UTC**, so after 2 PM HST the preview shows tomorrow's date.
15. **Directory cards don't link** to the bowl page.
16. The **main "Claim your bowl" buttons open email**, not the walkthrough (Jessie's call).
17. **The guestbook has no Webmention endpoint**, so it can't actually receive notes yet.
18. The **board checks a signature exists, but can't verify it** (no keys yet).
19. A small rule mismatch: the **board hides pins with no expiry date**, while the **directory would still show such a pin**. They should match (we'd suggest both hide it). Today no example pin triggers this.
20. **Tilt and tap-buzz effects likely don't work on iPhone** (Safari restrictions). Everything else does.
21. **All pages are set to `noindex`**, and the landing page's "official address" and share links point to brobots.space/biorama.html. That needs a decision when biorama.space becomes the main home.
22. **Pictures, video, and icon load from brobots.space.** Fonts load from Google.
23. **"Open bowls this week"** will empty out around Oct 20, 2026, because the example dates are frozen.
24. The **preview URL opened without a Vercel login** when checked at 3:04 PM HST (the build report said it was behind a login). Whether that's intended is unknown.

*End of report.*
