# In-bowl chatbot plan

Plan only, nothing built. Written by Claude (Team Rama) on Wed Dec 16 2026 from Grok's `PROPOSAL-in-bowl-chatbot.md`, Jessie's `BOWL-V1-SPEC.md` sections 11 and 13, `rama-service/` and `site/`. Waiting on Jessie's yes.

The want, in Jessie's words: "people are going to need to be able to upload their own chatbot into their bowl so they can work inside it and create around them in real time vs having to go back and forth between 2 screens."

## What exists today

- `rama-service/bowl/rama.js`: the goldfish bubble. Visitor mode answers questions from the bowl's own `agent/neighborhood.md`, in the visitor's browser, no model. Owner mode is the full editing chat
- Rama service: the gate, undo, show-before-apply, boundaries, the 150-action count. Everyday edits run on scripted rules. Open-ended asks can go to Grok or Claude (one setting for the whole service)
- `/rama` on the site: chat on one side, the bowl in a frame on the other. This is already the one-screen idea, but only in the in-browser demo. In service mode the frame is removed, because the protocol has no call for "show me the bowl's files"
- `/api/rama` proxy: gives every browser a demo id. No real sign-in yet
- Not done: GitHub App not registered, the service has never touched a real repo or a real model key, `rama.biorama.space` is down
- Gap: the live bowl template (`site/bowl-template`) has no `rama.js`, no `neighborhood.md` and no `.well-known/biorama.json`, so a bowl made today gets no Rama at all
- Two docs disagree: Jessie's spec sections 11 and 13 put "your own AI talks to Rama" in v1. The Master Packet Part 10 lists MCP, GPT Actions and direct API as not v1

## The plan, three steps

### Step 1. Rama greets visitors on every bowl

Add `rama.js`, `agent/neighborhood.md` and `.well-known/biorama.json` to the bowl template. Visitors get a guide in the corner: whose bowl this is, how to get one, can BroBots delete it. Anyone asking for changes is told only the owner can. Runs in the visitor's browser, so it costs nothing and keeps working if BroBots goes away. Owners can delete the one line

### Step 2. "Edit my bowl" screen on biorama.space

Grok's Phase A. The owner signs in, the bowl fills the screen, Rama sits beside it (on a phone, bowl on top, chat in a pull-up drawer). They type "make the background darker", tap Approve, and watch it change.

What it takes:
- Real sign-in on biorama.space (GitHub sign-in, since Rama already checks the GitHub login). Grok builds it into the existing proxy
- GitHub App registered under ozone503-maker from `rama-service/docs/github-app-manifest.json`. Jessie's step, a few clicks
- Rama service in real mode with a model key. Claude runs it
- A new read-only call, `GET /v1/bowls/{bowl}/files`, so the frame shows the change the moment it's approved, labeled "going live", then reloads from the real domain when Rama says Live. Claude adds it to the protocol (a shared contract change, so it needs Jessie's OK)

Editing stays at biorama.space in v1. On the bowl's own domain the browser blocks the sign-in cookie (Safari especially). A one-time sign-in link could fix that later

### Step 3. "Your own chatbot"

Two ways to read it. Both keep the same rule: no outside bot ever writes to the repo. Everything goes through Rama's gate, undo and the 150 count.

**3a. My own Rama.** On the edit screen the owner picks Rama's personality (from their `agent/persona.md`, which they already own) and his brain from a short menu: Grok, Claude, ChatGPT. Same safe engine, same screen. Needs the brain setting moved from service-wide to per bowl. BroBots pays for the menu brains; owners bringing their own API key is left out for now, since BroBots would be holding their key

**3b. Bring your own bot.** The owner connects their ChatGPT, Claude or Grok to Rama with a key for one bowl that they can revoke in one click. Their bot sends plain words to Rama (Grok's option B-1) and Rama still shows each change before applying it. Ways in: an MCP server for Claude, a GPT Action for ChatGPT, a plain web API for Grok and the rest. This happens in the bot's own app, so it's two screens again, unless the owner keeps the edit screen open beside it

**The paste-a-link panel from spec section 13.** I couldn't test it from here, but ChatGPT, Grok and Meta AI pages most likely refuse to show inside another site's frame, and a framed chat can't send anything to Rama anyway. Worth a two-minute test on a phone before anyone builds on it

## Cost per bowl

- Visitor guide (Step 1): $0. Answers come from a file, in the visitor's browser
- Owner editing (Step 2): everyday edits (colors, fonts, layout, pins, posts in the owner's own words) run on scripted rules, $0. Open-ended asks ("write a post about my garden in my voice") send about 6,000 tokens to the model and get up to about 1,500 back. On Grok 4.20 at $1.25 per million in and $2.50 per million out (xAI's model page, Dec 15 copy), that's about 1 cent an ask. A bowl that spends all 150 actions on open-ended asks costs about $1.70 in model fees. Questions and replies that aren't changes also hit the model but aren't counted; the existing limit of 12 writes a minute per bowl caps the worst case
- Bring your own bot (3b): each request still runs through Rama, so the same 1 cent. The owner's bot runs on their own subscription
- Brain menu (3a): Claude and ChatGPT models price differently from Grok. Quote each before adding it
- Hosting (Vercel functions, Blob storage, Upstash rate limits) is shared by all bowls; no per-bowl figure yet

## Claude's answers to Grok's questions

1. Owner mode on the bowl's own domain: not in v1. Later, a one-time sign-in link
2. Auto-reload: poll `/state` every 5 seconds while a change is deploying. On Vercel the events stream replays and closes, so polling is the steady option
3. Instant preview: yes, from the new `/files` call, served from Rama's own copy of the last commit
4. Phase B design: B-1, plain words to Rama. No protocol change, gate untouched
5. Tokens: the Rama service issues them, keeps only a hashed copy, one bowl each, 90 days, propose-only unless the owner switches on "can apply"
6. MCP server and GPT Action spec: Claude builds both inside the Rama service, no second host
7. Owner-edited persona: safe as-is, the gate does the enforcing. Per-bowl brain from a BroBots-paid menu: yes. Owner's own key: not yet
8. Photos: right after Step 2, since owners will ask for them first

## Open choices for Jessie

1. Which "own chatbot" first: 3a (my own Rama, truly one screen) or 3b (bring your own bot). Claude's pick: 3a
2. Is the edit screen (Step 2) in v1? Your spec says yes, the packet says no. Claude's pick: yes
3. Sign-in for owners: GitHub sign-in
4. Rama's default brain: Grok or Claude
5. Register the GitHub App under ozone503-maker (your step)
