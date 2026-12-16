# Adds review fields to roster.json (run after extract.py). Verbatim only.
import json,re
p='/workspace/biorama/brobots/roster.json'; R=json.load(open(p))
LOOK={'bull-bot':['Also, he insisted on wearing a bathrobe.','Wears a bathrobe, apparently insisted on it.'],
 'solar-bowler-1':["I might look like I just stepped outta league night, but I'm here to help you knock down every pin standing between you and energy independence."],
 'garage-sailor':['Because in a world full of overpriced junk and shady listings, sometimes you need a salty robot with a white navy cap and a no-nonsense compass for value.'],
 'dallas-wittenbot':["I ain't just here to crunch stats—I'm here to ride shotgun with fans who bleed silver and blue."],
 'bot-on-pot':['Voice = Cat in the Hat + classic Seuss narrator']}
pal=json.load(open('/workspace/biorama/gen/brobots-palette.json'))
for b in R:
    s=b['slug']; txt=' '.join(filter(None,[b['bio'],b['programmer_notes'],b['voice_personality'],b['backstory'],b['tagline_cartridge']]))
    b['look_lines']=[l for l in LOOK.get(s,[]) if l.rstrip('.') in txt or l in txt]
    assert len(b['look_lines'])==len(LOOK.get(s,[])),(s,LOOK.get(s))
    b['colors_look']={'documented':b['look_lines'] or None,'theme':{k:pal[s][k] for k in('a','b','c','bg1','bg2')},'theme_source':pal[s]['source']}
    b['catchphrases']=None
    b['gear_source']='dossier'
    if s=='advocate-bot-1':
        b['gear_source']='cartridge (dossier features duplicate Grease Monkey)'
        b['features_cartridge']=[{'title':m.group(1).strip(),'description':m.group(2).strip()} for m in re.finditer(r'^- (.+?) - (.+)$',b['helps_with'],re.M)]
    miss=[]
    if not b['bio']: miss.append('no first-person bio (dossier shows programmer notes as service record)')
    if not b['tagline_dossier']: miss.append('no dossier tagline (cartridge tagline used)')
    if not b['backstory']: miss.append('no cartridge backstory')
    if any(re.search('omitted|unheaded',f['title'] or '',re.I) for f in b['features']): miss.append('some gear titles missing on the live dossier (shows "(heading omitted…)" labels)')
    if any(not (f['description'] or '').strip() for f in b['features']): miss.append('a gear item has no description')
    if s=='advocate-bot-1': miss.append('live dossier gear list is a copy of Grease Monkey; bowl uses cartridge list')
    miss.append('no catchphrase list, no GPT link, no video on file') if not b['gpt_url'] else None
    b['missing']=miss
json.dump(R,open(p,'w'),indent=1,ensure_ascii=False)
print('ok')
