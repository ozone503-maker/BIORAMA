# Rama, the drop-in

One file, `widget/rama.js` (about 26 KB, no dependencies, no outside requests). Add one
line to any page and the goldfish shows up in the corner:

```html
<script src="rama.js" defer></script>
```

Every bowl already ships with its own copy (`rama.js` in the bowl's root) and this line
in `index.html`. Owners who don't want him delete the line.

## Two modes, one file

**Visitor mode (default, needs nothing).** Works on any page, on any site, offline from
Biorama. Rama greets visitors, says whose bowl it is, and answers Biorama questions:
how to get a bowl, who owns it, can BroBots delete it, what if BroBots disappears, the
board, the directory, privacy, money, export. If someone asks him to change the bowl, he
says only the owner can, and points them to brobots.space/biorama. If he doesn't know,
he says so and gives BroBots' email. He never guesses.

Where his answers come from, in order:
1. The page's own `agent/neighborhood.md` (every bowl has one, and the owner can edit it).
2. The copy of `neighborhood.md` built into `rama.js`, for pages that aren't bowls.

Whose bowl it is comes from the page's `.well-known/biorama.json`. On a page without
one, he just says he's the Biorama caretaker.

**Owner mode.** Add an endpoint and a bowl id:

```html
<script src="rama.js" defer data-endpoint="https://biorama.space/api/rama" data-bowl="kai"></script>
```

When the person viewing is signed in as that bowl's owner, the same bubble becomes the
full editing chat from `agent/chat-protocol.md`: proposals with Approve / Adjust / Cancel,
Undo, "Never do this again", the action counter and the deploy status line. Anyone else
gets visitor mode.

What the endpoint has to be: a small proxy on the Biorama site that checks the owner's
site sign-in (cookie), then forwards to the Rama service adding `Authorization: Bearer
<site key>` and `X-Owner-Github: <login>`. The key never reaches a browser. This proxy
is Grok's to build; the widget calls `{endpoint}/v1/bowls/{bowl}/state`, `/messages`
and `/events` with `credentials: 'include'`.

Owner mode is for pages on the Biorama site itself. On a bowl's own domain the
sign-in cookie belongs to a different site, and browsers (Safari especially) block
that, so on bowls Rama stays in visitor mode and owners edit at biorama.space.

## Options

| Attribute | Default | What it does |
|---|---|---|
| `data-endpoint` | none | Owner mode: the site's proxy to the Rama service. |
| `data-bowl` | none | Owner mode: the bowl's id. |
| `data-knowledge` | `agent/neighborhood.md` | Where to read Rama's notes. Falls back to the built-in copy. |
| `data-side` | `right` | `left` puts him in the other corner. |
| `data-open` | `false` | `true` opens the chat on load. |

## Safe on someone else's page

- Lives inside a shadow DOM, so the page's styles can't break him and his can't leak out.
- Adds nothing to the page's global names. Tested on a page that defines its own
  `findAnswer`; both kept working.
- Everything he shows is put on the page as text. Links in his answers are built one by
  one and only for http(s) and email.
- Loads no fonts, images or scripts from anywhere. Plain ASCII, so it reads right even
  from a server that forgets to say it's UTF-8.
- Respects reduced motion. Closes with Esc. Works one-handed on a phone.

## Hosting it

- **Bowls:** use the copy in the bowl's own repo. The owner controls it, and Rama can't
  edit it (`.js` files are outside his lanes), so a problem on BroBots' side can never
  change code running on someone's bowl.
- **Other sites** loading it from biorama.space: pin it with the integrity hash in
  `widget/rama.js.sri.txt`, so the browser refuses any changed copy:

```html
<script src="https://biorama.space/rama.js" integrity="sha384-..." crossorigin="anonymous" defer></script>
```

  The hash changes with every rebuild; take it from the file next to that build.

## Rebuilding

```
cd engine
node scripts/build-widget.js   # writes widget/rama.js, bowl/rama.js and the integrity hash
```

The build bakes in the current `bowl/agent/neighborhood.md`. Change the notes, rebuild,
and every new bowl gets the new answers. Existing bowls read their own notes file, so
updating that file updates their Rama.

## Tested

In Chromium, on a phone-sized and a desktop-sized screen: on a real bowl (greets by the
owner's name, answers from the bowl's notes, refuses edits for visitors), on a plain page
with no bowl files (built-in notes, host page untouched), and in owner mode against a
running Rama service (proposal, approve, the commit, live status, counter going from
0 to 1). No page errors in any of them.
