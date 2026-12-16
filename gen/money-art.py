#!/usr/bin/env python3
"""Money-page art via xAI Imagine multi-image edit. Refs are style guides only (never placed on the page).
Usage: python3 gen/money-art.py <key> [<key>...]   keys: 01..10. Writes gen/money-src/money-<key>.jpg"""
import base64, json, os, sys, urllib.request, time
R='/workspace/biorama/style-refs/'
ROBOTS=R+'1d642b0c67fa98b3f3e7dd46fd869a0b4d8236f5627ae5f47589e7740f55125c.jpg'
FISH=R+'4b691f07620abde2d16c1ad2949481af227be4d4f158b82849ba536312d25fde.jpg'
BURST=R+'390c3de50a9ecadfa52ef37e097e0c4d262e2cba2e8ccb49b51f874be5ce9654.jpg'
BOARD=R+'af27ee64bb924f12cb3b3cb8c34e49bba5ae8e9ffa981548530438e1ca30a61a.webp'
OUT='/workspace/biorama/gen/money-src/'
ANCHOR=OUT+'money-01.jpg'
STYLE=("Make a brand new illustration. Art style: the inked neon comic look of the glowing fishbowl reference: bold black ink outlines, "
 "dark night background, a big round glass fishbowl glowing from inside with neon cyan, magenta and gold light, sparkles, dark pebble gravel. "
 "Characters, drawn with exactly the designs from the cartoon references: Rama, the orange goldfish with big round white eyes, brown pupils and a sly friendly smile; "
 "the black goldfish friend with big round eyes; small boxy gray retro robots with square heads, big round googly eyes, one antenna with a ball tip, "
 "a chest control panel with tiny colored buttons, jointed gray limbs and blue suction-cup feet. "
 "The fish swim freely with fins only, fish never have legs. Money theme. ")
TAIL=" Absolutely no text, no words, no letters, no numbers, no logos, no writing anywhere."
S={
'01':"Scene, selling your own products: two robots run a tiny shop counter at the bottom of the bowl with a little cash register and shelves of small goods with blank price tags (mugs, folded t-shirts, little boxes); Rama hands a paper shopping bag to the black goldfish customer, who passes over a shiny gold coin; a few gold coins sparkle in the water.",
'02':"Scene, selling digital products: Rama floats above a glowing tablet lying in the gravel; glowing pictogram icons rise from the screen like bubbles (a blank book, a music note, a photo, a download arrow), each with a tiny blank paper price tag on a string; the black goldfish swims up holding a gold coin; a robot beside the bowl taps a glowing checkout button.",
'03':"Scene, getting paid by fans: Rama sings on a tiny stage between two hanging black speakers; in front stands a big glass tip jar overflowing with glowing gold coins; the black goldfish relaxes on a small green couch cheering; a robot polishes the tip jar; outside the bowl little fish in small glowing bowls toss gold coins and hearts toward the jar along dotted paths.",
'04':"Scene, selling your skills: a tiny service desk in the bowl; Rama wearing small headphones works on a little laptop and sketchpad, one robot holds a wrench and another holds a camera, a small studio for hire with a blank price tag hanging from the desk; the black goldfish client swims up handing over a glowing envelope full of gold coins.",
'05':"Scene, affiliate income: two glowing bowls side by side; in the left bowl Rama points a fin at a favorite pair of sneakers on a little pedestal; a glowing neon chain-link line runs from the sneakers through the glass to the right bowl, where the black goldfish happily holds the same sneakers; along the link a gold coin travels back to Rama and a robot catches it in a little coin cup.",
'06':"Scene, monetizing videos: a robot films with a small video camera on a tripod with a ring light and a red recording light; Rama poses happily in front of the camera waving a fin; the black goldfish swims nearby holding a blank clapperboard; a glowing screen at the back of the bowl shows a big play-button triangle and gold coins pour out of it into a little bucket.",
'07':"Scene, selling tickets and experiences: on the left a tiny striped ticket booth with string lights; a robot inside slides a blank paper ticket across the counter; the black goldfish hovers at the window dropping a gold coin into a little tray; on the right Rama floats above a small stage between two hanging black speakers, singing, while a few small colorful fish swim in line holding blank tickets.",
'08':"Scene, selling advertising directly: two robots climb the outside of the glass on their suction-cup feet like window cleaners, hanging a big glowing blank sponsor banner made only of colorful abstract shapes across the front of the bowl; inside, Rama and the black goldfish shake fins over a tiny table with a stack of gold coins and a small card reader with a blank screen.",
'09':"Scene, licensing your creations: a tiny glowing gallery of framed paintings inside the bowl; Rama holds up a parchment license scroll with a red wax seal and a glowing gold key; a robot hands a framed painting out through the glass to the black goldfish, who passes back a small sack of gold coins.",
'10':"Scene, building a business around your community: Rama's big glowing bowl sits in the center of a shelf, linked by glowing dotted paths to four smaller glowing bowls (cyan, pink, gold, green), each with a different happy fish holding a tiny item (a seed packet with a sprout, a paint brush, a little laptop), the black goldfish in one of them; gold coins and tiny paper planes travel along the paths both ways; robots on suction-cup feet walk along the shelf carrying small parcels between bowls.",
}
def uri(p):
    ext='webp' if p.endswith('webp') else 'jpeg'
    return {'type':'image_url','url':'data:image/%s;base64,%s'%(ext,base64.b64encode(open(p,'rb').read()).decode())}
GMODEL=os.environ.get('GMODEL','gemini-3.1-flash-image')
def gen_gemini(k):
    refs=[BURST,ROBOTS,FISH] if k=='01' else [ANCHOR,ROBOTS,FISH]
    if k in('03','05','10'): refs.append(BOARD)
    lead="The images are style and character references only. " if k=='01' else "Match the first image exactly for style, glow, bowl and character designs, but draw a new scene. "
    parts=[{'text':lead+STYLE+S[k]+TAIL+" Wide 16:9 landscape composition."}]
    for p in refs: parts.append({'inline_data':{'mime_type':'image/webp' if p.endswith('webp') else 'image/jpeg','data':base64.b64encode(open(p,'rb').read()).decode()}})
    body={'contents':[{'parts':parts}],'generationConfig':{'responseModalities':['IMAGE'],'imageConfig':{'aspectRatio':'16:9'}}}
    req=urllib.request.Request('https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent'%GMODEL,data=json.dumps(body).encode(),
        headers={'Content-Type':'application/json','x-goog-api-key':os.environ['GEMINI_API_KEY']})
    t=time.time()
    with urllib.request.urlopen(req,timeout=300) as r: d=json.load(r)
    img=[q for c in d.get('candidates',[]) for q in c.get('content',{}).get('parts',[]) if 'inlineData' in q or 'inline_data' in q]
    if not img: print(k,'no image',json.dumps(d)[:400]); return
    q=img[0].get('inlineData') or img[0].get('inline_data')
    open(OUT+'money-%s.jpg'%k,'wb').write(base64.b64decode(q['data']))
    print(k,'ok %.0fs'%(time.time()-t),q.get('mimeType'),'refs',len(refs),'usage',json.dumps(d.get('usageMetadata')),flush=True)
def gen(k):
    refs=[BURST,ROBOTS,FISH] if k=='01' else [ANCHOR,ROBOTS,FISH]
    if k in('03','05','10'): refs.append(BOARD)
    lead="" if k=='01' else "Match the first image exactly for style, glow, bowl and character designs. "
    body={'model':'grok-imagine-image-2.0','prompt':lead+STYLE+S[k]+TAIL,'images':[uri(p) for p in refs],
          'aspect_ratio':'16:9','resolution':'1.5k','response_format':'b64_json','n':1}
    req=urllib.request.Request('https://api.x.ai/v1/images/edits',data=json.dumps(body).encode(),
        headers={'Content-Type':'application/json','Authorization':'Bearer '+os.environ['XAI_API_KEY']})
    t=time.time()
    with urllib.request.urlopen(req,timeout=300) as r: d=json.load(r)
    open(OUT+'money-%s.jpg'%k,'wb').write(base64.b64decode(d['data'][0]['b64_json']))
    u=d.get('usage'); print(k,'ok %.0fs'%(time.time()-t),'refs',len(refs),'usage',json.dumps(u) if u else '-',flush=True)
if __name__=='__main__':
    for k in sys.argv[1:]:
        try: (gen if os.environ.get('BACKEND')=='xai' else gen_gemini)(k)
        except urllib.error.HTTPError as e: print(k,'HTTP',e.code,e.read()[:300])
        except Exception as e: print(k,'ERR',e)
