#!/usr/bin/env python3
"""BroBot bowl art: resizes each BroBot's REAL dossier portrait (downloaded from brobots.space
by brobots/extract.py) for the web and samples a theme palette from its pixels.
No generated images. Output: site/media/brobots/<slug>.jpg (hero, <=1400px), <slug>-card.jpg (600 sq),
gen/brobots-palette.json. Run before gen/build-brobots.js."""
import json, colorsys, os
from PIL import Image
R = json.load(open('/workspace/biorama/brobots/roster.json'))
OUT = '/workspace/biorama/site/media/brobots/'
# Documented look overrides: only where the dossier text names colors
DOC = {'dallas-wittenbot': {'a': '#c4ccd6', 'c': '#2f6fd6', 'why': 'dossier bio: "fans who bleed silver and blue"'}}
def hx(t): return '#%02x%02x%02x' % tuple(max(0, min(255, int(round(v)))) for v in t)
def hls(rgb): return colorsys.rgb_to_hls(*[v / 255 for v in rgb])
def fromhls(h, l, s): return tuple(v * 255 for v in colorsys.hls_to_rgb(h, l, s))
def lum(rgb):
    def ch(v):
        v /= 255; return v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    r, g, b = rgb; return .2126 * ch(r) + .7152 * ch(g) + .0722 * ch(b)
def hexrgb(c): c = c.lstrip('#'); return tuple(int(c[i:i + 2], 16) for i in (0, 2, 4))
pal = {}
for b in R:
    s = b['slug']; im = Image.open(b['image_local']).convert('RGB')
    w, h = im.size; k = 1400 / max(w, h)
    big = im.resize((round(w * min(1, k)), round(h * min(1, k))), Image.LANCZOS) if k < 1 else im
    big.save(OUT + s + '.jpg', quality=84, optimize=True, progressive=True)
    m = min(w, h); card = im.crop(((w - m) // 2, 0 if h > w else (h - m) // 2, (w - m) // 2 + m, (0 if h > w else (h - m) // 2) + m)).resize((600, 600), Image.LANCZOS)
    card.save(OUT + s + '-card.jpg', quality=82, optimize=True, progressive=True)
    q = im.resize((96, 96)).quantize(10, method=Image.MEDIANCUT)
    cols = [(n, tuple(q.getpalette()[i * 3:i * 3 + 3])) for n, i in q.getcolors()]
    tot = sum(n for n, _ in cols)
    dom = max(cols)[1]
    def score(nc):
        n, c = nc; H, L, S = hls(c); return S * (1 - abs(L - .5) * 1.6) * (n / tot) ** .45
    ranked = sorted(cols, key=score, reverse=True)
    a = ranked[0][1]; ha = hls(a)[0]
    c = next((cc for nn, cc in ranked[1:] if nn / tot > .04 and min(abs(hls(cc)[0] - ha), 1 - abs(hls(cc)[0] - ha)) > .11 and hls(cc)[2] > .2), None)
    if c is None: c = fromhls((ha + .5) % 1, .58, min(.6, max(.4, hls(a)[2])))
    if s in DOC: a, c = hexrgb(DOC[s]['a']), hexrgb(DOC[s]['c'])
    def tune(col, lo, hi):
        H, L, S = hls(col); return fromhls(H, min(hi, max(lo, L)), min(.82, max(S, .35 if S > .08 else S)))
    A = tune(a, .55, .7); C = tune(c, .5, .68)
    Hb, Lb, Sb = hls(A); Bc = fromhls(Hb, .82, min(1, Sb * .9 + .1))
    Hd, Ld, Sd = hls(dom)
    hbg = Hd if Sd > .15 else hls(a)[0]
    bg1 = fromhls(hbg, .055, min(.6, Sd + .2)); bg2 = fromhls(hbg, .15, min(.55, Sd + .2))
    pal[s] = {'a': hx(A), 'b': hx(Bc), 'c': hx(C), 'bg1': hx(bg1), 'bg2': hx(bg2), 'dominant': hx(dom),
              'source': DOC[s]['why'] + ' + portrait pixels' if s in DOC else 'sampled from the dossier portrait',
              'contrast_b_on_bg2': round((lum(Bc) + .05) / (lum(bg2) + .05), 2)}
json.dump(pal, open('/workspace/biorama/gen/brobots-palette.json', 'w'), indent=1)
for s, p in pal.items(): print(s, p['a'], p['b'], p['c'], p['bg1'], p['bg2'], p['contrast_b_on_bg2'])
