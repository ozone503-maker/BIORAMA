#!/usr/bin/env python3
"""Sample-bowl art generator. Makes every sample-bowl image and featured video
programmatically (PIL + numpy + ffmpeg). No stock photos, no real people.
Output: site/media/samples/<kind>/{hero.jpg,c1.jpg,c2.jpg,c3.jpg,video.mp4,video-poster.jpg}
Run: python3 gen/art.py   (then node gen/build.js; build.js does not touch media/)."""
import math, os, random, subprocess, shutil, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = '/workspace/biorama/site/media/samples'
G = '/usr/share/fonts/truetype/sand-box/google/'
def F(path, size):
    try: return ImageFont.truetype(G + path, size)
    except Exception: return ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', size)

def hx(c): c = c.lstrip('#'); return tuple(int(c[i:i+2], 16) for i in (0, 2, 4))
def mix(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def vgrad(w, h, stops):
    """stops: list of (pos, rgb)"""
    y = np.linspace(0, 1, h)[:, None]
    out = np.zeros((h, w, 3))
    for c in range(3):
        xs = [s[0] for s in stops]; ys = [s[1][c] for s in stops]
        out[:, :, c] = np.interp(y, xs, ys)
    return Image.fromarray(out.astype('uint8'), 'RGB')

def glow(img, fn, blur, alpha=1.0):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    fn(ImageDraw.Draw(layer))
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    if alpha < 1:
        a = layer.split()[3].point(lambda v: int(v * alpha)); layer.putalpha(a)
    img.alpha_composite(layer)

def over(img, fn):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0)); fn(ImageDraw.Draw(layer)); img.alpha_composite(layer)

def grain(img, amt=8, seed=1):
    rng = np.random.default_rng(seed)
    a = np.asarray(img.convert('RGB')).astype('int16')
    a = a + rng.integers(-amt, amt + 1, a.shape[:2])[:, :, None]
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8'), 'RGB')

def wave_poly(w, y0, amp, freq, phase, h=20000, step=6):
    pts = [(x, y0 + amp * math.sin(x / w * freq * 2 * math.pi + phase) + amp * .4 * math.sin(x / w * freq * 5.3 + phase * 2)) for x in range(0, w + step, step)]
    return pts + [(w, h), (0, h)]

def text_c(d, xy, s, font, fill, anchor='mm', **k): d.text(xy, s, font=font, fill=fill, anchor=anchor, **k)

# ---------------------------------------------------------------- scenes
def portfolio(w, h, t, v):
    pal = [hx('#04131f'), hx('#0b2e45'), hx('#ff7a59'), hx('#ffd166'), hx('#0fb5c9')]
    sky = [(0, pal[0]), (.35, pal[1]), (.62, mix(pal[2], pal[3], .3)), (.7, pal[3])] if v != 2 else [(0, hx('#0b2e45')), (.5, hx('#3a6f8f')), (.68, hx('#ffd9a0'))]
    img = vgrad(w, h, sky).convert('RGBA')
    hz = h * (.66 if v != 1 else .5)
    sx = w * (.62 if v == 0 else .3); sr = h * .11
    glow(img, lambda d: d.ellipse([sx - sr * 3, hz - sr * 3, sx + sr * 3, hz + sr * 3], fill=pal[3] + (150,)), h * .08)
    over(img, lambda d: d.ellipse([sx - sr, hz - sr, sx + sr, hz + sr], fill=(255, 236, 190, 255)))
    for i in range(5):
        col = mix(pal[1], pal[4], i / 5)
        over(img, lambda d, i=i, col=col: d.polygon(wave_poly(w, hz + i * h * .07, h * (.012 + i * .006), 2 + i, t * 2 * math.pi * (1 + i * .3) + i), fill=col + (235,)))
    # sun streak on water
    for k in range(14):
        yy = hz + 8 + k * h * .022; ww = (w * .12) * (1 - k / 16) * (1 + .3 * math.sin(t * 6.28 + k))
        over(img, lambda d, yy=yy, ww=ww: d.rectangle([sx - ww, yy, sx + ww, yy + 3], fill=(255, 226, 170, 120)))
    if v == 1:  # curling wave
        over(img, lambda d: d.chord([w * .05, h * .2, w * .95, h * 1.3], 180, 330, fill=hx('#0fb5c9') + (220,)))
        over(img, lambda d: d.chord([w * .2, h * .38, w * .8, h * 1.2], 180, 320, fill=hx('#04131f') + (200,)))
        over(img, lambda d: d.arc([w * .05, h * .2, w * .95, h * 1.3], 190, 330, fill=(255, 255, 255, 220), width=max(3, h // 70)))
    if v in (0, 1):  # tiny abstract surfer silhouette
        bx, by = (w * .4, hz + h * .1) if v == 0 else (w * .55, h * .62)
        s = h / 400 * (1 + .03 * math.sin(t * 6.28))
        over(img, lambda d: (d.ellipse([bx - 34 * s, by - 4 * s, bx + 34 * s, by + 4 * s], fill=(10, 20, 30, 255)),
                             d.line([bx, by - 4 * s, bx - 3 * s, by - 26 * s], fill=(10, 20, 30, 255), width=int(5 * s)),
                             d.ellipse([bx - 8 * s, by - 36 * s, bx + 2 * s, by - 26 * s], fill=(10, 20, 30, 255)),
                             d.line([bx - 3 * s, by - 20 * s, bx + 14 * s, by - 24 * s], fill=(10, 20, 30, 255), width=int(4 * s)),
                             d.line([bx - 3 * s, by - 20 * s, bx - 18 * s, by - 14 * s], fill=(10, 20, 30, 255), width=int(4 * s))))
    if v == 2:  # sand + footprints
        over(img, lambda d: d.polygon(wave_poly(w, h * .8, h * .02, 1.3, 1, h), fill=hx('#e9c99a') + (255,)))
        for k in range(9):
            x = w * .15 + k * w * .08; y = h * .95 - k * h * .018
            over(img, lambda d, x=x, y=y, k=k: d.ellipse([x, y + (k % 2) * 14, x + 14, y + 24 + (k % 2) * 14], fill=hx('#c9a271') + (255,)))
    if v == 3:  # film strip frames
        over(img, lambda d: d.rectangle([0, h * .08, w, h * .2], fill=(8, 8, 10, 230)))
        for k in range(12):
            over(img, lambda d, k=k: d.rectangle([k * w / 12 + 8, h * .1, k * w / 12 + 28, h * .18], fill=(255, 220, 180, 200)))
    return img

def writing_garden(w, h, t, v):
    img = vgrad(w, h, [(0, hx('#07140f')), (1, hx('#123327'))]).convert('RGBA')
    rnd = random.Random(7 + v)
    if v in (0, 3):  # greenhouse arches
        for k in range(7):
            x = w * (k / 6)
            over(img, lambda d, x=x: d.line([x, h * .25, x, h], fill=(190, 240, 210, 50), width=3))
        over(img, lambda d: d.arc([-w * .1, h * .05, w * 1.1, h * .9], 180, 360, fill=(190, 240, 210, 90), width=4))
        over(img, lambda d: d.line([0, h * .48, w, h * .48], fill=(190, 240, 210, 50), width=3))
    def leaf(d, cx, cy, L, ang, col):
        pts = []
        for i in range(21):
            u = i / 20; r = math.sin(u * math.pi) * L * .28
            pts.append((u * L, r))
        pts += [(u * L, -math.sin(u * math.pi) * L * .28) for u in [i / 20 for i in range(20, -1, -1)]]
        ca, sa = math.cos(ang), math.sin(ang)
        d.polygon([(cx + x * ca - y * sa, cy + x * sa + y * ca) for x, y in pts], fill=col)
        d.line([cx, cy, cx + L * ca, cy + L * sa], fill=(20, 60, 40, 200), width=2)
    greens = [hx('#9be3a8'), hx('#5fb3a1'), hx('#3f8f5f'), hx('#e8f5c8')]
    if v != 1:
        for k in range(26 if v == 0 else 18):
            cx = rnd.uniform(0, w); cy = rnd.uniform(h * .45, h * 1.05); L = rnd.uniform(h * .12, h * .3)
            ang = -math.pi / 2 + rnd.uniform(-1.1, 1.1) + .05 * math.sin(t * 6.28 + k)
            col = rnd.choice(greens) + (rnd.randint(150, 235),)
            over(img, lambda d, a=(cx, cy, L, ang, col): leaf(d, *a))
    if v == 1:  # open notebook
        over(img, lambda d: d.polygon([(w * .12, h * .2), (w * .5, h * .26), (w * .5, h * .88), (w * .12, h * .82)], fill=(232, 245, 200, 255)))
        over(img, lambda d: d.polygon([(w * .5, h * .26), (w * .88, h * .2), (w * .88, h * .82), (w * .5, h * .88)], fill=(222, 238, 190, 255)))
        f = F('Kalam/Kalam-Regular.ttf', int(h * .045))
        lines = ['Against the', 'infinite scroll', '', 'the feed is not', 'a window...']
        for i, s in enumerate(lines):
            over(img, lambda d, i=i, s=s: d.text((w * .16, h * .3 + i * h * .085), s, font=f, fill=(30, 70, 50, 255)))
        for i in range(6):
            over(img, lambda d, i=i: d.line([w * .54, h * .36 + i * h * .08, w * .84, h * .34 + i * h * .08], fill=(90, 140, 110, 160), width=2))
        over(img, lambda d: leaf(d, w * .78, h * .8, h * .3, -2.2, greens[0] + (230,)))
    if v == 2:  # pots / seedlings
        for k in range(3):
            x = w * (.22 + k * .28)
            over(img, lambda d, x=x: d.polygon([(x - 60, h * .7), (x + 60, h * .7), (x + 44, h * .95), (x - 44, h * .95)], fill=hx('#b8734f') + (255,)))
            for j in range(3):
                over(img, lambda d, x=x, j=j, k=k: leaf(d, x, h * .7, h * (.12 + .06 * k), -math.pi / 2 + (j - 1) * .7, greens[j] + (240,)))
    for k in range(30):  # floating pollen
        x = (rnd.uniform(0, w) + t * w * .05) % w; y = rnd.uniform(0, h * .6)
        over(img, lambda d, x=x, y=y: d.ellipse([x, y, x + 4, y + 4], fill=(232, 245, 200, 140)))
    return img

def client_facing(w, h, t, v):
    img = vgrad(w, h, [(0, hx('#060a1c')), (1, hx('#141c45'))]).convert('RGBA')
    for x in range(0, w, 32): over(img, lambda d, x=x: d.line([x, 0, x, h], fill=(124, 156, 255, 22)))
    for y in range(0, h, 32): over(img, lambda d, y=y: d.line([0, y, w, y], fill=(124, 156, 255, 22)))
    f = F('Nunito Sans/NunitoSans-VariableFont_YTLC,opsz,wdth,wght.ttf', int(h * .04))
    fb = F('Nunito/Nunito-VariableFont_wght.ttf', int(h * .055))
    A, B, C = hx('#7c9cff'), hx('#c3d0ff'), hx('#38e1ff')
    if v == 0:  # flowchart
        boxes = [('Intake', .15, .3), ('Map the week', .42, .3), ('Find the leak', .7, .3), ('Fix', .28, .68), ('Hand off', .58, .68)]
        pts = [(b[1] * w, b[2] * h) for b in boxes]
        for a, b in [(0, 1), (1, 2), (2, 4), (4, 3)]:
            over(img, lambda d, a=a, b=b: d.line([pts[a], pts[b]], fill=C + (200,), width=4))
        pulse = int(t * 4) % 5
        for i, (s, x, y) in enumerate(boxes):
            col = C if i == pulse else A
            glow(img, lambda d, x=x, y=y, col=col: d.rounded_rectangle([x * w - w * .11, y * h - h * .07, x * w + w * .11, y * h + h * .07], 18, fill=col + (110,)), 14)
            over(img, lambda d, x=x, y=y, s=s, col=col: (d.rounded_rectangle([x * w - w * .11, y * h - h * .07, x * w + w * .11, y * h + h * .07], 18, fill=(14, 22, 60, 240), outline=col + (255,), width=3),
                                                         d.text((x * w, y * h), s, font=fb, fill=B + (255,), anchor='mm')))
    if v == 1:  # kanban
        cols = ['Backlog', 'This week', 'Done']
        for i, c in enumerate(cols):
            x0 = w * (.06 + i * .31)
            over(img, lambda d, x0=x0, c=c: (d.rounded_rectangle([x0, h * .12, x0 + w * .27, h * .9], 18, fill=(255, 255, 255, 18), outline=(195, 208, 255, 60)),
                                              d.text((x0 + 20, h * .16), c, font=fb, fill=B + (255,))))
            for j in range(4 - i):
                y0 = h * (.28 + j * .15)
                over(img, lambda d, x0=x0, y0=y0, i=i: (d.rounded_rectangle([x0 + 14, y0, x0 + w * .27 - 14, y0 + h * .11], 10, fill=(A if i < 2 else C) + (200,)),
                                                        d.line([x0 + 30, y0 + h * .04, x0 + w * .2, y0 + h * .04], fill=(6, 10, 28, 180), width=5),
                                                        d.line([x0 + 30, y0 + h * .075, x0 + w * .14, y0 + h * .075], fill=(6, 10, 28, 120), width=5)))
    if v == 2:  # bar chart, hours saved
        vals = [38, 31, 24, 17, 12]
        labels = ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4', 'Wk 5']
        over(img, lambda d: d.text((w * .08, h * .1), 'Hours lost to admin, per week', font=fb, fill=B + (255,)))
        for i, (val, lab) in enumerate(zip(vals, labels)):
            x0 = w * (.1 + i * .17); top = h * .85 - val / 40 * h * .6
            over(img, lambda d, x0=x0, top=top, i=i: d.rounded_rectangle([x0, top, x0 + w * .11, h * .85], 10, fill=mix(A, C, i / 4) + (230,)))
            over(img, lambda d, x0=x0, lab=lab: d.text((x0 + w * .055, h * .9), lab, font=f, fill=(195, 208, 255, 200), anchor='mm'))
    if v == 3:  # calendar
        over(img, lambda d: d.text((w * .08, h * .1), 'Booking calendar', font=fb, fill=B + (255,)))
        for r in range(4):
            for c in range(5):
                x0 = w * (.08 + c * .17); y0 = h * (.24 + r * .17)
                booked = (r * 5 + c) % 3 == 0
                over(img, lambda d, x0=x0, y0=y0, b=booked: d.rounded_rectangle([x0, y0, x0 + w * .15, y0 + h * .14], 10, fill=(A + (200,)) if b else (255, 255, 255, 22), outline=(195, 208, 255, 70)))
    return img

def shrine(w, h, t, v):
    img = vgrad(w, h, [(0, hx('#12001a')), (1, hx('#3a0a4a'))]).convert('RGBA')
    P, Y, Gr = hx('#ff3df2'), hx('#ffe14d'), hx('#7cff6b')
    r = h * .06
    for row in range(int(h / (r * 1.5)) + 2):  # honeycomb
        for col in range(int(w / (r * 1.73)) + 2):
            cx = col * r * 1.73 + (row % 2) * r * .87; cy = row * r * 1.5
            hexp = [(cx + r * math.cos(math.pi / 3 * k + math.pi / 6), cy + r * math.sin(math.pi / 3 * k + math.pi / 6)) for k in range(6)]
            lit = (row * 7 + col * 3 + int(t * 12)) % 11 == 0
            over(img, lambda d, hp=hexp, lit=lit: d.polygon(hp, outline=(Y + (200,)) if lit else (255, 61, 242, 50), fill=(255, 225, 77, 40) if lit else None))
    def neon(s, y, font, col):
        glow(img, lambda d: d.text((w / 2, y), s, font=font, fill=col + (255,), anchor='mm', stroke_width=int(h * .012), stroke_fill=col + (255,)), h * .03)
        glow(img, lambda d: d.text((w / 2, y), s, font=font, fill=col + (255,), anchor='mm', stroke_width=int(h * .005), stroke_fill=col + (255,)), h * .008)
        over(img, lambda d: d.text((w / 2, y), s, font=font, fill=(255, 245, 255, 255), anchor='mm'))
    if v == 0:
        flick = 1 if (int(t * 20) % 9) else .4
        neon('THE GLASS BEES', h * .42, F('Monoton/Monoton-Regular.ttf', int(h * .11)), mix((40, 0, 40), P, flick))
        neon('200 shows · 4 EPs · 2011–2019', h * .62, F('Space Mono/SpaceMono-Bold.ttf', int(h * .045)), Gr)
    if v == 1:  # gig flyer
        over(img, lambda d: d.rectangle([w * .22, h * .08, w * .78, h * .92], fill=Y + (255,)))
        over(img, lambda d: d.polygon([(w * .22, h * .55), (w * .78, h * .4), (w * .78, h * .92), (w * .22, h * .92)], fill=P + (255,)))
        f1 = F('Bungee/Bungee-Regular.ttf', int(h * .08)); f2 = F('Special Elite/SpecialElite-Regular.ttf', int(h * .045))
        over(img, lambda d: (d.text((w / 2, h * .2), 'GLASS', font=f1, fill=(20, 0, 30), anchor='mm'), d.text((w / 2, h * .3), 'BEES', font=f1, fill=(20, 0, 30), anchor='mm'),
                             d.text((w / 2, h * .66), 'LIVE @ THE WAREHOUSE', font=f2, fill=(255, 255, 255), anchor='mm'),
                             d.text((w / 2, h * .74), 'SAT · AUG 12 · 2017', font=f2, fill=(255, 255, 255), anchor='mm'),
                             d.text((w / 2, h * .84), 'all ages · free', font=f2, fill=(255, 225, 77), anchor='mm')))
    if v == 2:  # setlist
        over(img, lambda d: d.polygon([(w * .25, h * .06), (w * .76, h * .1), (w * .74, h * .95), (w * .23, h * .92)], fill=(250, 246, 235, 255)))
        f = F('Permanent Marker/PermanentMarker-Regular.ttf', int(h * .05))
        songs = ['SETLIST — LAST SHOW', '1. Honeycomb Static', '2. Night Bus to Kona', '3. Wax Wings', '4. Glasshouse Riot', '5. Swarm (encore)']
        for i, s in enumerate(songs):
            over(img, lambda d, i=i, s=s: d.text((w * .29, h * (.14 + i * .12)), s, font=f, fill=(30, 10, 40) if i else (200, 0, 160)))
    if v == 3:  # cassette
        over(img, lambda d: d.rounded_rectangle([w * .15, h * .22, w * .85, h * .8], 26, fill=(30, 30, 36, 255), outline=P + (255,), width=5))
        over(img, lambda d: d.rectangle([w * .22, h * .28, w * .78, h * .5], fill=Y + (255,)))
        over(img, lambda d: d.text((w / 2, h * .39), 'GLASS BEES · DEMOS 2012', font=F('Permanent Marker/PermanentMarker-Regular.ttf', int(h * .05)), fill=(30, 0, 40), anchor='mm'))
        for cx in (w * .36, w * .64):
            a = t * 360
            over(img, lambda d, cx=cx, a=a: (d.ellipse([cx - h * .08, h * .54, cx + h * .08, h * .7], fill=(240, 240, 240, 255)),
                                             d.pieslice([cx - h * .05, h * .57, cx + h * .05, h * .67], a, a + 40, fill=(30, 30, 36, 255))))
    return img

def project_lab(w, h, t, v):
    img = vgrad(w, h, [(0, hx('#120c02')), (1, hx('#33210a'))]).convert('RGBA')
    A, B, C = hx('#ffb020'), hx('#ffe7a3'), hx('#ff5e3a')
    for x in range(0, w, 28): over(img, lambda d, x=x: d.line([x, 0, x, h], fill=(255, 176, 32, 25)))
    for y in range(0, h, 28): over(img, lambda d, y=y: d.line([0, y, w, y], fill=(255, 176, 32, 25)))
    fm = F('IBM Plex Mono/IBMPlexMono-Medium.ttf', int(h * .038))
    if v == 0:  # dehydrator blueprint
        L = (w * .3, h * .25, w * .7, h * .82)
        over(img, lambda d: d.polygon([(L[0], L[3]), (L[2], L[3]), (L[2], L[1] + h * .1), (L[0], L[1])], outline=B + (255,), width=4))
        over(img, lambda d: d.line([L[0], L[1], L[2], L[1] + h * .1], fill=A + (255,), width=8))  # glazing
        for k in range(4):
            yy = L[1] + h * .18 + k * h * .1
            over(img, lambda d, yy=yy: d.line([L[0] + 14, yy, L[2] - 14, yy], fill=B + (170,), width=2))
        sunx = w * .15 + w * .05 * math.sin(t * 6.28)
        glow(img, lambda d: d.ellipse([sunx - h * .08, h * .06, sunx + h * .08, h * .22], fill=A + (255,)), 18)
        for k in range(3):
            over(img, lambda d, k=k: d.line([sunx + 30, h * .2 + k * 12, L[0] + 20 + k * 30, L[1] + 20 + k * 10], fill=(255, 176, 32, 140), width=2))
        over(img, lambda d: (d.line([L[0], L[3] + 24, L[2], L[3] + 24], fill=B + (200,), width=2), d.text(((L[0] + L[2]) / 2, L[3] + 46), '610 mm', font=fm, fill=B, anchor='mm'),
                             d.text((L[2] + 14, (L[1] + L[3]) / 2), 'vent\n12V fan\n(PETG v3)', font=fm, fill=A)))
    if v == 1:  # temperature chart
        over(img, lambda d: d.text((w * .06, h * .07), 'Internal temp, Failure #12', font=fm, fill=B))
        xs = np.linspace(w * .08, w * .92, 60)
        ys = [h * .8 - (min(1, i / 40) ** 1.5) * h * .5 - (h * .12 if 38 < i < 46 else 0) for i in range(60)]
        over(img, lambda d: d.line(list(zip(xs, ys)), fill=C + (255,), width=5))
        over(img, lambda d: (d.line([w * .08, h * .32, w * .92, h * .32], fill=(255, 231, 163, 120), width=2), d.text((w * .7, h * .27), 'PLA softens', font=fm, fill=B),
                             d.text((xs[42] - 40, ys[42] - 50), 'FAN MELT', font=F('Space Mono/SpaceMono-Bold.ttf', int(h * .05)), fill=C)))
    if v == 2:  # mango on racks
        for r in range(3):
            y0 = h * (.22 + r * .24)
            over(img, lambda d, y0=y0: d.line([w * .08, y0 + h * .13, w * .92, y0 + h * .13], fill=B + (180,), width=3))
            for c in range(6):
                x0 = w * (.1 + c * .14)
                over(img, lambda d, x0=x0, y0=y0, c=c: d.rounded_rectangle([x0, y0, x0 + w * .11, y0 + h * .1], 30, fill=mix(hx('#ff9a1f'), hx('#ffcf4a'), (c % 3) / 3) + (255,)))
        over(img, lambda d: d.text((w * .5, h * .1), 'BATCH #7 · MANGO · 8 h', font=fm, fill=B, anchor='mm'))
    if v == 3:  # failure log card
        over(img, lambda d: d.rounded_rectangle([w * .1, h * .1, w * .9, h * .9], 20, fill=(20, 14, 4, 230), outline=A + (255,), width=3))
        rows = ['#09 door warps in rain', '#10 mesh sags, mango slides', '#11 vent too small, 58°C', '#12 fan housing melts', '#13 ...pending']
        for i, s in enumerate(rows):
            over(img, lambda d, i=i, s=s: d.text((w * .15, h * (.2 + i * .13)), s, font=fm, fill=C if i == 3 else B))
    return img

def bakery(w, h, t, v):
    img = vgrad(w, h, [(0, hx('#1d0a10')), (1, hx('#4a1d28'))]).convert('RGBA')
    Pk, Cr, Go = hx('#ff8fb1'), hx('#ffe0a8'), hx('#ffc04d')
    glow(img, lambda d: d.ellipse([w * .5, -h * .3, w * 1.1, h * .5], fill=Go + (120,)), 60)
    rnd = random.Random(3 + v)
    def malasada(d, cx, cy, r, filling=None):
        d.ellipse([cx - r, cy - r * .85, cx + r, cy + r * .85], fill=(214, 150, 74, 255))
        d.ellipse([cx - r * .85, cy - r * .75, cx + r * .7, cy + r * .45], fill=(236, 186, 110, 255))
        for _ in range(int(r * 1.2)):
            a = rnd.uniform(0, 6.28); rr = rnd.uniform(0, r * .9)
            x, y = cx + rr * math.cos(a), cy + rr * math.sin(a) * .8
            d.rectangle([x, y, x + 2, y + 2], fill=(255, 250, 240, 230))
        if filling: d.ellipse([cx + r * .55, cy - r * .2, cx + r * 1.05, cy + r * .25], fill=filling + (255,))
    if v == 0:  # box of malasadas
        over(img, lambda d: d.rounded_rectangle([w * .1, h * .3, w * .9, h * .95], 24, fill=(250, 238, 220, 255)))
        over(img, lambda d: d.rectangle([w * .1, h * .3, w * .9, h * .38], fill=Pk + (255,)))
        fills = [hx('#ffd23f'), hx('#ff6b8b'), hx('#5a2e1a'), hx('#ffd23f'), hx('#ff6b8b'), hx('#5a2e1a')]
        for i in range(6):
            cx = w * (.22 + (i % 3) * .28); cy = h * (.55 + (i // 3) * .22) + 3 * math.sin(t * 6.28 + i)
            over(img, lambda d, cx=cx, cy=cy, i=i: malasada(d, cx, cy, h * .1, fills[i]))
        for k in range(5):  # steam
            x = w * (.25 + k * .13); y = h * .25 - (t * h * .15 + k * 20) % (h * .2)
            glow(img, lambda d, x=x, y=y: d.ellipse([x - 20, y - 30, x + 20, y + 30], fill=(255, 255, 255, 80)), 14)
    if v == 1:  # lilikoi halves
        for i, (cx, cy) in enumerate([(w * .33, h * .5), (w * .67, h * .55)]):
            r = h * .28
            over(img, lambda d, cx=cx, cy=cy, r=r: (d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(108, 40, 92, 255)),
                                                    d.ellipse([cx - r * .85, cy - r * .85, cx + r * .85, cy + r * .85], fill=(250, 240, 210, 255)),
                                                    d.ellipse([cx - r * .72, cy - r * .72, cx + r * .72, cy + r * .72], fill=(255, 196, 40, 255))))
            for _ in range(40):
                a = rnd.uniform(0, 6.28); rr = rnd.uniform(0, r * .62)
                x, y = cx + rr * math.cos(a), cy + rr * math.sin(a)
                over(img, lambda d, x=x, y=y: d.ellipse([x - 5, y - 5, x + 5, y + 5], fill=(40, 25, 20, 255)))
    if v == 2:  # storefront
        over(img, lambda d: d.rectangle([w * .08, h * .18, w * .92, h * .95], fill=(250, 238, 220, 255)))
        for k in range(10):
            over(img, lambda d, k=k: d.rectangle([w * .08 + k * w * .084, h * .18, w * .08 + (k + 1) * w * .084, h * .32], fill=(Pk if k % 2 else (255, 255, 255)) + (255,)))
        over(img, lambda d: d.rectangle([w * .14, h * .42, w * .86, h * .9], fill=(60, 28, 34, 255)))
        glow(img, lambda d: d.rectangle([w * .16, h * .44, w * .84, h * .88], fill=Go + (200,)), 30)
        over(img, lambda d: d.text((w / 2, h * .1), 'Hilo Bake Shop', font=F('Pacifico/Pacifico-Regular.ttf', int(h * .08)), fill=Cr, anchor='mm'))
        over(img, lambda d: d.text((w / 2, h * .6), 'OPEN 6am', font=F('Fredoka/Fredoka-VariableFont_wdth,wght.ttf', int(h * .09)), fill=(60, 20, 30), anchor='mm'))
        for i in range(3):
            over(img, lambda d, i=i: malasada(d, w * (.3 + i * .2), h * .78, h * .07))
    if v == 3:  # menu board
        over(img, lambda d: d.rounded_rectangle([w * .1, h * .08, w * .9, h * .92], 16, fill=(28, 34, 30, 255), outline=(170, 120, 70, 255), width=12))
        fk = F('Caveat/Caveat-VariableFont_wght.ttf', int(h * .075))
        items = ["TODAY'S MENU", 'Malasadas: lilikoi · guava · choc', 'Taro rolls', 'Butter mochi', 'Coconut bread (gone by 8)']
        for i, s in enumerate(items):
            over(img, lambda d, i=i, s=s: d.text((w / 2, h * (.2 + i * .15)), s, font=fk, fill=(Pk if i == 0 else (245, 240, 230)), anchor='mm'))
    return img

def musician(w, h, t, v):
    img = vgrad(w, h, [(0, hx('#0d0410')), (1, hx('#2a0b2f'))]).convert('RGBA')
    A, B, C = hx('#ff4f6d'), hx('#ffb36b'), hx('#6b5bff')
    if v in (0, 3):  # lava lamp blobs
        for k in range(6):
            cx = w * (.15 + .14 * k) + w * .04 * math.sin(t * 6.28 + k)
            cy = h * (.5 + .3 * math.sin(t * 6.28 + k * 1.7))
            r = h * (.09 + .03 * (k % 3))
            col = [A, B, C][k % 3]
            glow(img, lambda d, cx=cx, cy=cy, r=r, col=col: d.ellipse([cx - r, cy - r * 1.2, cx + r, cy + r * 1.2], fill=col + (230,)), 18)
    if v == 0:  # volcano silhouette
        glow(img, lambda d: d.polygon([(w * .42, h * .58), (w * .58, h * .58), (w * .5, h * .2)], fill=A + (180,)), 40)
        over(img, lambda d: d.polygon([(0, h), (w * .38, h * .6), (w * .45, h * .56), (w * .55, h * .56), (w * .62, h * .6), (w, h)], fill=(12, 2, 14, 255)))
    if v == 1:  # guitar abstract
        over(img, lambda d: (d.ellipse([w * .25, h * .4, w * .55, h * .92], fill=B + (255,)), d.ellipse([w * .32, h * .2, w * .52, h * .58], fill=B + (255,)),
                             d.ellipse([w * .36, h * .5, w * .45, h * .64], fill=(20, 5, 20, 255)),
                             d.polygon([(w * .42, h * .5), (w * .95, h * .1), (w * .97, h * .14), (w * .45, h * .56)], fill=(80, 40, 30, 255))))
        for k in range(6):
            over(img, lambda d, k=k: d.line([w * .38 + k * 4, h * .76, w * .95, h * .1 + k * 3], fill=(255, 240, 220, 150), width=1))
    if v == 2:  # rain waveform
        rnd = random.Random(5)
        for k in range(120):
            x = rnd.uniform(0, w); y = (rnd.uniform(0, h) + t * h) % h
            over(img, lambda d, x=x, y=y: d.line([x, y, x - 4, y + 18], fill=(180, 170, 255, 120), width=2))
        pts = [(x, h * .55 + h * .2 * math.sin(x * .03) * math.exp(-((x - w / 2) / (w * .3)) ** 2) * math.sin(x * .21)) for x in range(0, w, 3)]
        glow(img, lambda d: d.line(pts, fill=A + (255,), width=6), 8)
        over(img, lambda d: d.line(pts, fill=(255, 230, 235, 255), width=2))
    if v == 3:  # EP cover
        over(img, lambda d: d.rectangle([w * .25, h * .1, w * .75, h * .9], outline=(255, 240, 230, 255), width=4))
        over(img, lambda d: (d.text((w / 2, h * .3), 'RAIN', font=F('Righteous/Righteous-Regular.ttf', int(h * .14)), fill=(255, 240, 230), anchor='mm'),
                             d.text((w / 2, h * .46), 'SONGS', font=F('Righteous/Righteous-Regular.ttf', int(h * .14)), fill=(255, 240, 230), anchor='mm'),
                             d.text((w / 2, h * .8), 'KAI RIVERS · EP', font=F('Space Mono/SpaceMono-Bold.ttf', int(h * .045)), fill=B, anchor='mm')))
    return img

def educator(w, h, t, v):
    A, B, Y = hx('#2fe0c8'), hx('#b6fff4'), hx('#ffd36b')
    img = vgrad(w, h, [(0, hx('#04465a')), (.45, hx('#2a9fb0')), (.55, hx('#ffe6a8'))]).convert('RGBA')
    hz = h * .5
    glow(img, lambda d: d.ellipse([w * .7, h * .08, w * .86, h * .3], fill=Y + (255,)), 30)
    for i in range(5):
        col = mix(hx('#04465a'), A, i / 5)
        over(img, lambda d, i=i, col=col: d.polygon(wave_poly(w, hz + i * h * .05, h * (.01 + .005 * i), 3 + i, t * 6.28 * (1 + i * .25) + i * 1.3), fill=col + (240,)))
    if v in (0, 2):
        over(img, lambda d: d.polygon(wave_poly(w, h * .8, h * .015, 1.5, 2, h), fill=hx('#f3d9a4') + (255,)))
        n = 6 if v == 2 else 4
        boards = [hx('#ff6b6b'), Y, A, hx('#a78bfa'), hx('#ffffff'), hx('#ff9f43')]
        for k in range(n):
            cx = w * (.12 + k * (.76 / max(1, n - 1)))
            over(img, lambda d, cx=cx, k=k: (d.ellipse([cx - w * .025, h * .44, cx + w * .025, h * .92], fill=boards[k % 6] + (255,)), d.line([cx, h * .5, cx, h * .9], fill=(40, 40, 40, 160), width=2)))
    if v == 1:  # etiquette diagram
        f = F('Nunito/Nunito-VariableFont_wght.ttf', int(h * .05))
        over(img, lambda d: d.arc([w * .15, h * .3, w * .85, h * 1.1], 200, 340, fill=(255, 255, 255, 230), width=8))
        over(img, lambda d: (d.ellipse([w * .47, h * .26, w * .53, h * .34], fill=Y + (255,)), d.text((w * .5, h * .2), 'PEAK', font=f, fill=(255, 255, 255), anchor='mm'),
                             d.text((w * .5, h * .85), 'Closest to the peak has the wave.', font=f, fill=(4, 50, 60), anchor='mm')))
        for x, lab in [(w * .3, 'you: wait'), (w * .52, 'their wave')]:
            over(img, lambda d, x=x, lab=lab: (d.ellipse([x - 26, h * .58, x + 26, h * .64], fill=(255, 255, 255, 255)), d.text((x, h * .7), lab, font=f, fill=(255, 255, 255), anchor='mm')))
    if v == 3:  # lesson schedule card
        f = F('Nunito/Nunito-VariableFont_wght.ttf', int(h * .055))
        over(img, lambda d: d.rounded_rectangle([w * .12, h * .12, w * .88, h * .88], 24, fill=(255, 255, 255, 225)))
        rows = ['Saturday clinic · 8am', '6 spots · all levels', 'Boards provided', 'First wave guaranteed']
        for i, s in enumerate(rows):
            over(img, lambda d, i=i, s=s: d.text((w / 2, h * (.27 + i * .15)), s, font=f, fill=(4, 70, 90), anchor='mm'))
    return img

SCENES = {'portfolio': portfolio, 'writing-garden': writing_garden, 'client-facing': client_facing, 'personal-shrine': shrine,
          'project-lab': project_lab, 'small-business': bakery, 'musician': musician, 'educator': educator}

def render(fn, w, h, t, v, ss=2, seed=1):
    im = fn(w * ss, h * ss, t, v).convert('RGB').resize((w, h), Image.LANCZOS)
    return grain(im, 5, seed)

def main(only=None):
    for k, fn in SCENES.items():
        if only and k not in only: continue
        d = os.path.join(OUT, k); os.makedirs(d, exist_ok=True)
        render(fn, 1200, 640, 0, 0).save(f'{d}/hero.jpg', quality=84, optimize=True, progressive=True)
        for i, v in enumerate((1, 2, 3), 1):
            render(fn, 800, 600, .2 * i, v, seed=i).save(f'{d}/c{i}.jpg', quality=82, optimize=True, progressive=True)
        # featured video: 4 s seamless loop of the hero scene, 640x360, no audio track
        tmp = tempfile.mkdtemp()
        N = 72
        for f in range(N):
            render(fn, 640, 360, f / N, 0, ss=1, seed=f).save(f'{tmp}/f{f:03d}.png')
        render(fn, 640, 360, 0, 0).save(f'{d}/video-poster.jpg', quality=82)
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '18', '-i', f'{tmp}/f%03d.png', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
                        '-crf', '30', '-preset', 'slow', '-movflags', '+faststart', '-an', f'{d}/video.mp4'], check=True)
        shutil.rmtree(tmp)
        print('ok', k)

if __name__ == '__main__':
    import sys; main(sys.argv[1:] or None)
