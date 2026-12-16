import re, sys, json
BLOCK = set('p div li ol ul h1 h2 h3 h4 h5 h6 section details summary figure figcaption main header footer nav br button label pre table tr td th blockquote iframe input textarea select option video img hr body html dl dt dd article aside form'.split())
BLOCK.discard('img')
ABBR = {'etc','e.g','i.e','vs','mr','mrs','dr','st','inc','co','jr','sr','approx','min'}
TOK = re.compile(r'(<script\b.*?</script\s*>|<style\b.*?</style\s*>|<!--.*?-->|<[^>]+>)', re.S|re.I)
def tagname(t):
    m = re.match(r'</?\s*([a-zA-Z0-9]+)', t); return m.group(1).lower() if m else None
CAND = re.compile(r'(?<!\.)\.(?!\.)(["\'\u201d\u2019)]*)(?=\s|$)')
def keep(text, i):
    # word before the period
    m = re.search(r'([A-Za-z0-9.\-_/$]*)$', text[:i]); w = m.group(1)
    if w == '': return False  # e.g. "." after </a>
    if re.fullmatch(r'\d+', w) and re.search(r'(^|\n)\s*\d+$', text[:i]): return True   # list number "1."
    if w.lower() in ABBR or w.lower().rstrip('.') in ABBR: return True
    return False
def process(html):
    bi = html.lower().find('<body')
    head, body = html[:bi], html[bi:]
    toks = TOK.split(body)
    removed = 0; log = []; removed_br=[]
    def next_content(j):
        """from token j onward: return (kind, info). kind: 'text'(starts_ws, opener_class) / 'block'"""
        last_open = None
        k = j
        while k < len(toks):
            t = toks[k]
            if k % 2 == 1:
                n = tagname(t)
                if t.startswith('<script') or t.startswith('<style'): return ('block', None, k)
                if n in BLOCK: return ('block', None, k)
                if not t.startswith('</'): last_open = t
            else:
                if t.strip(): return ('text', last_open, k)
            k += 1
        return ('block', None, k)
    for i in range(0, len(toks), 2):
        t = toks[i]
        if not t: continue
        out = []; pos = 0
        for m in CAND.finditer(t):
            p = m.start()
            if keep(t, p):
                mm = re.match(r'\.( +)(?=[A-Z])', t[p:])
                if re.search(r'\betc$', t[:p]) and mm:
                    out.append(t[pos:p+1] + '<br>'); pos = p+1+len(mm.group(1)); removed_br.append(1)
                continue
            removed += 1
            quotes = m.group(1)
            end = m.end()
            ws = re.match(r'\s*', t[end:]).group(0)
            rest = t[end+len(ws):]
            out.append(t[pos:p] + quotes)
            if rest.strip():
                out.append('<br>' if ws else ''); pos = end+len(ws)
                log.append(('mid', t[max(0,p-25):p+1]))
            else:
                kind, opener, k = next_content(i+1)
                badge = opener and (re.search(r'class="[^"]*\bexample\b', opener) or (re.search(r'class="[^"]*\bdim\b', opener) and toks[k].lstrip().startswith('(')))
                if kind == 'text' and not badge:
                    if ws:
                        out.append('<br>'); pos = end+len(ws)
                    else:
                        pos = end
                        # replace leading whitespace of next text token with <br>
                        nt = toks[k]
                        if re.match(r'\s', nt): toks[k] = '<br>' + nt.lstrip()
                        else: log.append(('NOBREAK', t[max(0,p-25):p+1]))
                    log.append(('brk', t[max(0,p-25):p+1]))
                else:
                    pos = end
                    log.append(('end', t[max(0,p-25):p+1]))
        out.append(t[pos:])
        toks[i] = ''.join(out)
    return head + ''.join(toks), removed, log
if __name__ == '__main__':
    tot = {}
    for f in sys.argv[1:]:
        s = open(f).read(); n, c, log = process(s)
        open(f, 'w').write(n); tot[f] = c
        for l in log:
            if l[0] in ('NOBREAK',): print(f, l)
    print(json.dumps(tot))
