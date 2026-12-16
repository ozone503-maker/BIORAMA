#!/usr/bin/env python3
"""Link check for site/bowls/** (html + json) and site/directory.html.
Internal = relative, root-absolute, or https://biorama.space/... ; must resolve to a local file."""
import os, re, json, sys, urllib.parse, subprocess
from html.parser import HTMLParser
ROOT = '/workspace/biorama/site'
class P(HTMLParser):
    def __init__(s): super().__init__(); s.links = []
    def handle_starttag(s, tag, attrs):
        for k, v in attrs:
            if k in ('href', 'src', 'poster') and v: s.links.append(v)
            if k == 'srcset' and v: s.links += [x.strip().split(' ')[0] for x in v.split(',')]
def resolve(base_file, u):
    u = u.split('#')[0].split('?')[0]
    if u.startswith('https://biorama.space'): u = u[len('https://biorama.space'):] or '/'
    if u.startswith('/'): p = ROOT + urllib.parse.unquote(u)
    else: p = os.path.normpath(os.path.join(os.path.dirname(base_file), urllib.parse.unquote(u)))
    if u.endswith('/') or os.path.isdir(p): p = os.path.join(p, 'index.html')
    return p
files = [os.path.join(ROOT, 'directory.html')]
for dp, dn, fn in os.walk(os.path.join(ROOT, 'bowls')):
    files += [os.path.join(dp, f) for f in fn if f.endswith(('.html', '.json'))]
bad, ext, n = [], {}, 0
for f in files:
    txt = open(f, encoding='utf8').read()
    if f.endswith('.html'):
        p = P(); p.feed(txt); links = p.links
    else:
        links = re.findall(r'https?://[^"\s\\]+', txt)
    for u in links:
        if u.startswith(('mailto:', 'tel:', 'data:', 'javascript:', '#')) or '${' in u: continue
        if re.match(r'https?://', u) and not u.startswith('https://biorama.space'):
            if 'jsonfeed.org/version' in u or 'openapi.vercel.sh' in u: continue
            ext.setdefault(u, set()).add(os.path.relpath(f, ROOT)); continue
        n += 1
        if not os.path.exists(resolve(f, u)): bad.append((os.path.relpath(f, ROOT), u))
print(f'files checked: {len(files)}  internal links: {n}  broken internal: {len(bad)}')
for b in bad: print('  BROKEN', *b)
print(f'external links: {len(ext)}')
for u, fs in sorted(ext.items()):
    try: code = subprocess.run(['curl', '-s', '-o', '/dev/null', '-L', '-m', '12', '-w', '%{http_code}', u], capture_output=True, text=True).stdout
    except Exception: code = 'ERR'
    print(f'  {code} {u}  ({len(fs)} files)')
sys.exit(1 if bad else 0)
