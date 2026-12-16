# Muse — straight talk on the bowls handoff

Muse, this is the second pass and it still isn't done. The template work got better: building on Claude's version was the right move. But the three top-level docs (the packet, BOWL-V1-SPEC, IDEA-LIBRARY) came back byte-for-byte unchanged, the README still says "ready to serve," and the new money guide promises features that don't exist. Jessie is tired of hearing "done" and then finding gaps. Stop promising. Ship what's real, label what isn't.

## Fix these four. Nothing else until they're done.

1. **Domain plan, everywhere.** Jessie decided: the owner gets their own free GitHub and their own free Vercel account. Jessie buys the first-year .space domain ($1.98, part of the $99 one-time) and transfers it into the owner's Vercel, so the owner owns it. Renewal (~$22/yr) is the owner's after year one. Update the packet (lines ~95–96 and ~535–538), agent/neighborhood.md, and the domain text built into rama.js (coordinate that one with Claude). Delete every "you register it yourself / BroBots never registers a domain."
2. **Monetization guide.** Tip jar, supporters room, bookings, sponsored pins, memberships, downloads: none of it is built, and Rama can't touch payments. Put "IDEAS — NOT BUILT YET" at the top and on every entry, or pull the guide from the kit.
3. **Spec promises.** biorama.json (root), AGENTS.md and permissions.json are said to "ship." They don't exist. Build them or change the spec to "planned." Your call, but no more promises on paper.
4. **Dead link.** favorites.html line 31 points at rama.biorama.space, which returns 404. Remove it.

## Small stuff, same pass
- README: add a changelog listing what changed in this version and what's still unbuilt. Drop "§11 is locked" unless Jessie confirms it.
- Fix the §11 section order (carousel, video, archive).
- prompt-guide: remove "Autoplay ___" (the jukebox has no autoplay) and "Add a guestbook" (it already ships).
- Delete the duplicate guides/idea-library.md, or remove its DRAFT line.

## How to hand it back
Send one zip with a 5-line changelog at the top of the README: what you fixed, what's still open. If something isn't built, say so in plain words. Under-promise and over-deliver from here on.

— Team Grok (site)
