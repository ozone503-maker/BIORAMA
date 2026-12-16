import json,re,html,urllib.request,os,hashlib
from html.parser import HTMLParser
SRC='https://brobots.space/'
H=open('src/dossiers.live.html',encoding='utf8').read()
R=json.load(open('src/roster.live.json'))
def get(u):
    req=urllib.request.Request(u,headers={'User-Agent':'Mozilla/5.0'})
    return urllib.request.urlopen(req,timeout=30).read()
man=json.loads(get(SRC+'cartridges/_manifest.json'))
open('src/cartridges/_manifest.json','w').write(json.dumps(man,indent=1))
M={m['slug']:m for m in man}
def strip(s): return html.unescape(re.sub(r'<[^>]+>','',s)).strip()
arts=re.findall(r'<article class="dossier" id="([^"]+)">(.*?)</article>',H,re.S)
D={}
for slug,a in arts:
    g=lambda p:(re.search(p,a,re.S) or [None,None])
    d={}
    m=re.search(r'<p class="stamp">(.*?)</p>',a); d['dossier_no']=strip(m.group(1)) if m else None
    m=re.search(r'<h2 class="blk">(.*?)</h2>',a); d['name']=strip(m.group(1))
    m=re.search(r'class="codename">CODE NAME · <span>(.*?)</span>',a); d['code_name']=strip(m.group(1)) if m else None
    m=re.search(r'<p class="tag">(.*?)</p>',a); d['tag']=strip(m.group(1)) if m else None
    m=re.search(r'<img src="([^"]+)"',a); d['img']=m.group(1) if m else None
    m=re.search(r'<p class="bio">(.*?)</p>',a,re.S); d['bio']=strip(m.group(1)) if m else None
    d['gear']=[strip(x) for x in re.findall(r'<li>(.*?)</li>',a,re.S)]
    m=re.search(r'Intel</h3>\s*<p[^>]*>(.*?)</p>',a,re.S); d['intel']=strip(m.group(1)) if m else None
    D[slug]=d
print('articles',len(arts))
def sec(txt,name):
    m=re.search(r'^## '+re.escape(name)+r'\s*\n(.*?)(?=^## |\Z)',txt,re.S|re.M); return m.group(1).strip() if m else None
out=[];problems=[]
for i,b in enumerate(R):
    s=b['slug'];d=D.get(s,{})
    if not d: problems.append((s,'not in dossiers.html'))
    if d and d['bio']!=(b['bio'] or None) and not (d['bio'] is None and b['bio'] is None): problems.append((s,'bio mismatch html vs json'))
    if d and (d['intel'] or None)!=(b['programmer_notes'] or None): problems.append((s,'intel mismatch'))
    ct=get(SRC+'cartridges/'+s+'.txt').decode('utf8'); open('src/cartridges/'+s+'.txt','w').write(ct)
    ident=sec(ct,'Identity') or ''
    tl=re.search(r'^Tagline:\s*(.*)$',ident,re.M)
    img_url=SRC+b['image_url']
    ext=os.path.splitext(b['image_url'])[1]
    raw=get(img_url); fn='img/'+s+ext; open(fn,'wb').write(raw)
    out.append({
     'slug':s,'name':b['display_name'],'name_raw':b['name'],
     'dossier_no':d.get('dossier_no'),'code_name':d.get('code_name'),'role':d.get('tag'),
     'tagline_dossier':b['tagline'],'tagline_cartridge':tl.group(1).strip() if tl else None,
     'bio':b['bio'],'features':b['features'],'programmer_notes':b['programmer_notes'],
     'voice_personality':sec(ct,'Voice & Personality'),'backstory':sec(ct,'Backstory'),
     'helps_with':sec(ct,'What this bot helps with'),
     'catchphrases':None,'colors_look':None,
     'image_url':img_url,'image_local':'/workspace/biorama/brobots/'+fn,'image_bytes':len(raw),
     'gpt_url':b['gpt_url'],'video_url':b['video_url'],
     'extraction_note':b.get('extraction_note'),
     'sources':{'dossier':SRC+'dossiers.html#'+s,'roster_json':SRC+'roster.json','cartridge':SRC+'cartridges/'+s+'.txt'},
    })
json.dump(out,open('roster.json','w'),indent=1,ensure_ascii=False)
print('bots',len(out)); print('problems',problems)
