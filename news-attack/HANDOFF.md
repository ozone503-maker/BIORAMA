# Shark attack handoff for BIORAMA GROK

Built in `/workspace/biorama/news-attack`, a copy of `/workspace/biorama/site` taken Sat Oct 17 2026, 6:58 PM HST.
`/workspace/biorama/site` was not touched. Nothing went to production.

Preview only, built from this copy with `NEWS_ATTACK_MOCK=1` set for that deployment only:
https://biorama-site-preview-leskh2arf-ozone503-6682.vercel.app/news.html (project biorama-site-preview, target preview)

## Files to merge

New files (copy as they are):
- `api/news-attack.js`: POST /api/news-attack, does the cache check, daily cap, per-IP limit, one xAI call and the resting state
- `api/_attack-lib.js`: prompt, strict JSON schema, request body, response parser and URL filter, mock
- `attack.js`: front end. Adds the Attack button, runs the animation and draws the panel
- `attack.css`: button, fin, chomp, bite mark, panel, prefers-reduced-motion rules

Changed files (small edits, apply them on top of whatever is in site now):
- `news.html`: 4 edits
  1. in head, after `fx.css`, add `<link rel="stylesheet" href="attack.css?v=20261017a">`
  2. after `<script src="fx.js"></script>`, add `<script src="attack.js?v=20261017a"></script>`
  3. in render(), replace `li.appendChild(src);ul.appendChild(li);` with `li.appendChild(src);if(window.AAattack)window.AAattack(li,it);ul.appendChild(li);`
  4. footer note: add the sentence after "Updated once a day.": "The Attack button runs an AI media-literacy read of one story from the story and a live X search. Each story is attacked once and saved, with a small daily limit."
- `vercel.json`: add `"api/news-attack.js": { "maxDuration": 60 }` under `functions`

These are unchanged: `api/_news-lib.js` (only imported, for `normPost` and `collectCited`), `api/news.js` (only imported, for `PATH`), `api/news-refresh.js`, `package.json`.
Base md5 values in site when the copy was taken: news.html 237d9f0233f2ab1edbbfbe8defd7ab84, vercel.json 6df59708fe338bf35d2d00f1e68d21aa.

## Env vars (all optional)

Production already has `XAI_API_KEY` and `BLOB_READ_WRITE_TOKEN`. Preview has no `XAI_API_KEY`, so with no mock flag the preview shows "The shark is resting".
- `NEWS_ATTACK_DAILY_CAP` (default 20): new attacks per day across the whole site, counted by HST date
- `NEWS_ATTACK_PER_IP` (default 4): new attacks per IP per day. Separate from that, each instance throttles any IP to 12 requests a minute
- `NEWS_ATTACK_DAILY_USD` (default 0, which means off): optional dollar limit per day, checked against the real `cost_in_usd_ticks` that xAI reports. I recommend setting it to 1
- `NEWS_ATTACK_MODEL` (default grok-4.20-0309-non-reasoning), `NEWS_ATTACK_MAX_TOKENS` (default 1200), `NEWS_ATTACK_MAX_TURNS` (default 1)
- `NEWS_ATTACK_REST_HOURS` (default 6): how long to rest after a 401, 402 or 403, or any credit or billing error
- `NEWS_ATTACK_MOCK=1`: returns a clearly labeled sample with no xAI call and no blob writes. It is ignored on production

## How it works

- The client only sends the story's first X post URL. The server looks that story up in `news/latest.json`, so the endpoint can't be used for free prompts
- Cache: `news/attack/cache/<sha256(url)>.json`. A story is attacked once, and every later click is served from the cache with no xAI call
- Day counter: `news/attack/days/<YYYY-MM-DD>.json` holds `{n, usd, ips}`. IPs are stored only as salted 12-character hashes. A slot is reserved before the call and given back if the call fails
- Resting: `news/attack/resting.json`. After a credit or billing error, no calls go out until the rest period ends
- Preview and dev write under `news/attack-preview/`, so they never touch the production cache
- One xAI Responses call per attack: `x_search` only, `max_turns: 1` (one search round), at most 2 searches of 6 posts each (one for the core claim, one for `from:<handle>` to get the author track record), 30-day lookback, `max_output_tokens: 1200`, strict JSON schema, no retries, 55 second timeout
- Honesty guards: every URL must be one the search actually returned. Author posts must come from the story's handle, and the story's own posts don't count. Post dates are decoded from the X post id, never taken from the model. Em dashes are stripped. If no author posts come back, the panel says the track record could not be checked
- Panel sections: Spin and framing, Loaded words, Who benefits, Missing context, Claimed vs verified (Verified / Unverified / Disputed / Contradicted), Psy-op and astroturf signals, Author track record, What I couldn't verify, Bite score 0 to 10 (Clean water, Nibble, Bite, Chomp, Shred, Feeding frenzy)
- States: full (cap reached), resting (credits or no key), slow (rate limit), gone (story no longer in the feed), error
- No analytics and no trackers

## Cost per attack (xAI list prices, Oct 2026)

grok-4.20-0309-non-reasoning costs $1.25 per 1M input tokens and $2.50 per 1M output tokens. X Search costs $5 per 1,000 posts fetched, which counts parent and quoted posts.
- Tokens: about 6 to 8k input over two passes plus at most 1,200 output, so about $0.01 to $0.013
- Posts: 12 to 20 fetched, so about $0.06 to $0.10. Posts are most of the cost. The daily refresh fetched 32 posts for about $0.18
- Typical attack: about $0.07 to $0.11. Bad case, if the model pulls about 40 posts: about $0.21
- Cached clicks cost $0
- Most per month at the default cap of 20 a day (600 attacks): about $45 to $65 typical, about $130 in the bad case
- Cheaper settings: `NEWS_ATTACK_DAILY_USD=1` keeps it near $30 a month at most, and `NEWS_ATTACK_DAILY_CAP=5` comes to about $12 to $16 a month

## Tested

- `/workspace/biorama/news-attack-dev/test.mjs`: unit and handler tests with in-memory blob and a mocked xAI. They cover the cache hit with no second call, the cap, per-IP limits, the slot being given back on failure, a 403 for credits putting the shark to rest with no further calls, URL filtering, and dates taken from post ids. All pass
- `/workspace/biorama/news-attack-dev/dev.mjs` + `shot.cjs`: local server running the real handler with a mocked xAI and a made-up fixture story. Screenshots are in `/workspace/biorama/shots/news/attack-*.png`
- No live xAI call was made. The preview has no key, and the production key was not touched

## Known limits

- The daily counter does read then write on Blob, so two new attacks at the same moment can go over the cap by one
- Track record covers X posts only, since X Search can't see articles off X
