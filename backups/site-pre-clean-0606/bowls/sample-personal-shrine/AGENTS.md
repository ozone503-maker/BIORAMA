# AGENTS.md — this bowl's robot instructions

How a robot installs, runs, tests, customizes, and deploys this bowl.
The owner can change anything here. Rama reads this file.

## Install

1. Clone the bowl repo.
2. Substitute the six placeholders (`The Glass Bees Archive`, `A shrine to the best band that never made it.`,
   `The Glass Bees played 200 shows and broke up in 2019. This bowl keeps the setlists, the flyers, and the arguments about the best show.`, `biorama.space/bowls/sample-personal-shrine`, `EXAMPLE-KEY-DO-NOT-USE`, `2026-10-16`)
   — same names, same casing, everywhere they appear.
3. Serve the directory with any static host (the owner's Vercel account is the
   default). No build step. No server.

## Run

Open `index.html`. The page renders the profile from `content/profile.json`,
the public feed from `feed.json` (shared items only), and the board pin from
`board-pin.json`. `rama.js` loads the caretaker widget.

## Test

- All JSON files parse (`feed.json`, `board-pin.json`, `content/profile.json`,
  `biorama.json`, `permissions.json`, `.well-known/biorama.json`).
- `feed.json` contains zero items with `shared: false` and zero `content_html`.
- `index.html` uses no `innerHTML` for post content — text is rendered as text.
- Placeholders: all six substituted, none left behind.
- Board pin: inactive or unexpired.
- Links: no dead links to `rama.biorama.space` or `console.html` until those ship.

## Customize

Tell Rama in plain words ("make the background darker", "change my tagline").
Rama edits only the allow-list: `feed.json`, `board-pin.json`, theme/CSS files,
images, `content/` directories, `agent/taste.md`, `agent/boundaries.md`.
Every edit is a commit. Every commit is reversible. "Undo that" works.

## Deploy

Push to the repo's main branch. The owner's Vercel account deploys from it.
The owner's domain (moved into their Vercel by Jessie at claim time via
Vercel's internal domain Move — not a registrar transfer, so no 60-day lock)
points at the deployment. No residual landlord period.

## Recover

Git history is the recovery mechanism. `git log` shows every change Rama made.
Revert any commit to undo it. Revoke Rama's access any time, one click, from
the GitHub App settings — the bowl keeps working without him.

## Never

- Never store secrets, keys, or credentials in this repo.
- Never force-push or rewrite history (repo rulesets block it anyway).
- Never promise a feature that isn't built — label ideas as ideas.
