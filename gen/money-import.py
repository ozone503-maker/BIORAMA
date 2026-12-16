#!/usr/bin/env python3
"""Convert the 10 generated money-page images to optimized WebP for the site.
Input:  /workspace/biorama/gen/money-src/money-01..10.(jpg|png|webp)  (any 16:9-ish size)
Output: /workspace/biorama/site/media/money/money-01..10.webp at exactly 1024x576 (matches width/height in money.html)"""
import glob, os, sys
from PIL import Image
SRC='/workspace/biorama/gen/money-src/'; OUT='/workspace/biorama/site/media/money/'
os.makedirs(OUT, exist_ok=True); missing=[]
for i in range(1,11):
    k='%02d'%i; fs=[f for f in glob.glob(SRC+'money-'+k+'.*') if not f.endswith('.txt')]
    if not fs: missing.append(k); continue
    im=Image.open(fs[0]).convert('RGB'); W,H=im.size; t=16/9
    if W/H>t: nw=int(H*t); im=im.crop(((W-nw)//2,0,(W-nw)//2+nw,H))
    elif W/H<t: nh=int(W/t); im=im.crop((0,(H-nh)//2,W,(H-nh)//2+nh))
    im=im.resize((1024,576),Image.LANCZOS); o=OUT+'money-'+k+'.webp'
    im.save(o,'WEBP',quality=80,method=6); print(o, os.path.getsize(o)//1024,'KB')
if missing: print('MISSING', ' '.join(missing)); sys.exit(1)
