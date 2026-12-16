# Rama's plumbing

How Rama gets into a bowl, what he can touch, and what happens if he goes wrong.

## The shape of it

```
 owner's phone ──► Biorama site (Grok) ──► Rama service ──► GitHub App ──► owner's bowl repo ──► owner's host
                   chat shell              engine/          installed by     main branch,         GitHub Pages /
                                           (this package)   the owner        protected            Vercel / Cloudflare
```

- The bowl repo, the host and the domain are the owner's. Rama is a visitor with a key
  to three drawers, and the owner can take the key back at any time.
- The Rama service keeps two things: the action count per bowl, and whichever proposal
  is waiting for an answer. Everything else (taste, boundaries, history) lives in the
  owner's repo. If the service vanished, every bowl would still be complete.

## Three locks, in order

**Lock 1: GitHub App permissions.** The app asks for `contents: write` and
`metadata: read`. Nothing else: no administration, no workflows, no issues, no
secrets. The owner installs it on **one** repository ("Only select repositories").

What that means on GitHub's side, not ours:
- Rama can't change repo settings, rulesets, collaborators or visibility (no administration).
- Rama can't create, edit or delete anything under `.github/workflows/` (no workflows permission).
  That's where the tripwire lives.
- Rama can't delete the repo.

**Lock 2: the commit gate, in code.** `engine/src/allowlist.js` checks every change
before it's sent to GitHub. Rama's core only holds a wrapped repo whose `commit()`
runs the gate first; there's no other write path. The gate checks:

- **Paths.** Only `feed.json`, `board-pin.json`, `theme.css` and `css/*.css`,
  `content/**` (md, txt, json), images (png, jpg, gif, webp, avif) under
  `content/`, `assets/`, `images/`, and `agent/taste.md` + `agent/boundaries.md`.
  Lowercase only, no `..`, no dot-folders, no SVG (an SVG opened directly can run script).
- **feed.json.** Valid JSON Feed 1.1. Every item `shared: true`. Plain `content_text`, no `content_html`. Unique ids.
  On top of that, Rama never writes the feed himself: the engine rebuilds it from shared posts.
- **board-pin.json.** Exactly the five pin fields, 280 characters max, about 7 days max,
  and `signed_by` can never change.
- **CSS.** No `javascript:`, no `expression(`, no closing style tags, no stylesheets imported from other sites.
- **Images.** Real image bytes, checked by their first bytes.
- **Sizes.** 200 KB per text file, 5 MB per image, 20 files per commit.
- **Deletes.** Only posts and images. Never the feed, pin, theme or settings.

**Lock 3: the tripwire, in the owner's repo.** `.github/workflows/rama-guard.yml`
runs on every push to main. For each commit authored by the Rama app it re-checks the
path list and the feed rules. If a commit broke them, it reverts that commit with a
new commit and opens an issue telling the owner. Rama can't edit this file (lock 1),
so even a fully compromised Rama service can't switch it off.

Set the repo variable `RAMA_BOT_NAME` to the app's bot name if it isn't
`biorama-rama[bot]`.

## Repo protections (checked by Rama, set by the owner)

Rama refuses to edit until the default branch has two rules on: **Restrict deletions**
and **Block force pushes**. That's what makes "Git history is the recovery mechanism"
true: nothing Rama does can erase history, only add to it.

- Rama reads the rules through `GET /repos/{owner}/{repo}/rules/branches/{branch}`,
  which needs only `metadata: read`. Checked at handoff and again every 10 minutes
  before edits.
- Creating a ruleset needs `administration: write`, which Rama will never have. So the
  owner switches it on. Setup page steps for the owner:
  1. Open the bowl repo on GitHub → Settings → Rules → Rulesets → New ruleset → New branch ruleset.
  2. Name it "Bowl safety". Enforcement: Active. Target branches: Include default branch.
  3. Tick **Restrict deletions** and **Block force pushes**. Create.
  As far as I know, that page also has an import option that takes `docs/bowl-ruleset.json`
  directly. Worth checking on Jessie's account before writing the setup page around it.
- **Free GitHub accounts only get rulesets on public repositories.** So in v1 every
  bowl repo is public. "Not broadcast by default" stays accurate; "private" never applies.

## Tokens

- The service holds one secret: the app's private key. With it, it signs a short JWT
  (10 minutes) and exchanges it for an installation token.
- Each installation token is requested for exactly one repository and only
  `contents: write` + `metadata: read`. GitHub expires it after one hour; Rama refreshes
  five minutes early and never writes it anywhere.
- The owner never sees or handles a token. Nothing secret ever goes through the chat.

## Onboarding sequence (claim flow steps 5 to 7)

1. Site sends the owner to `https://github.com/apps/biorama-rama/installations/new`.
   The owner picks their bowl repo and clicks Install. GitHub redirects to the app's
   setup URL with `installation_id`.
2. Site checks the repo has its safety rules. If not, it shows the three steps above.
3. Site calls `POST /v1/bowls/{bowl}/handoff` with `installation_id`, the repo and the
   owner's GitHub login. The service confirms that installation belongs to that login.
4. Rama says hello, checks protections himself, and answers the first prompt with a proposal.

## Deploy status

After each commit Rama fetches the changed file from `https://{bowl_domain}/{path}`
every 5 seconds for up to 3 minutes. When the bytes match what he committed, the change
is live. That works on any host without a host API key, and it's proof from the owner's
own domain rather than a host dashboard's word.

## Revoking Rama

One click for the owner: GitHub → Settings → Applications → Installed GitHub Apps →
Biorama Rama → Uninstall (or Configure → remove the repo). The next token request
fails, Rama stops, and the bowl keeps running untouched.

## If Rama's service were compromised

Being straight about it, since the pitch is "the architecture is the guarantee":

| An attacker with the app key could | Stopped by |
|---|---|
| Push to files outside the allow-list | Lock 2 refuses; if bypassed, lock 3 reverts and tells the owner |
| Edit or disable the tripwire | GitHub: the app has no workflows permission |
| Change settings, rulesets, visibility, collaborators | GitHub: no administration permission |
| Erase history or force-push | The owner's ruleset |
| Delete the repo | GitHub: contents permission can't |
| Write junk into allowed files (theme, posts, pin) | Not stopped up front. Each one is a normal commit, so the owner's "undo that", any Git revert, or the host's previous deploy brings it back. The page renders feed, pin and profile as text, so junk can't run code on visitors |
| Read the repo | Already public in v1 |

The honest claim: Rama's authority is narrow, enforced in three places, and recovery is
always a revert. Not "a compromise can do no harm."

**Acceptance test before launch** (needs a real test repo and the real app): install
the app on a throwaway bowl, then use the app key directly, outside the engine, to
(a) push to `index.html`, (b) push an unshared item into `feed.json`, (c) edit the
tripwire, (d) force-push main, (e) change a ruleset. Expected: (a) and (b) land and are
reverted by the tripwire within a minute with an issue opened; (c), (d) and (e) are
refused by GitHub. Then restore the bowl from history and time it.

## Running the service

```
cd engine
npm test                          # 35 tests, no network, no installs
npm run demo                      # writes docs/demo-transcript.md
RAMA_DEMO=1 npm run serve         # in-memory bowls, for building the shell
```

Real mode needs `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY_PATH`, `RAMA_SITE_KEY`,
`RAMA_SITE_ORIGIN`, and optionally a model (`RAMA_MODEL_PROVIDER` = `anthropic` or
`openai-compatible`, `RAMA_MODEL_KEY`, `RAMA_MODEL`, `RAMA_MODEL_BASE_URL`; xAI's API
is OpenAI-compatible). Node 20 or newer, no dependencies.

Where to run it: any always-on Node host (Fly, Render, Railway, a small VPS). v1 keeps
waiting proposals in memory, so run **one** instance. On serverless functions, poll
`/state` instead of using the events stream, and move proposals and the ledger into a
small key-value store first.

## What the model does and doesn't do

Without a model key, Rama runs on the scripted planner in `engine/src/planner.js`: colors,
moods, fonts, layout moves, profile, posts in the owner's exact words, pins, sharing.
Everything in the demo and tests runs this way.

With a key, open-ended requests ("write a post about my garden in my voice") go to
the model. Its instructions are the bowl's own `agent/` files, read fresh each job,
plus the request and the current file contents. No hidden system prompt. The model only
proposes; the gate decides. The model path was tested against a fake transport only:
there was no API key in the build session.
