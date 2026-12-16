import json,os,urllib.request,datetime,sys,time
fd=(datetime.datetime.utcnow()-datetime.timedelta(days=2)).strftime('%Y-%m-%d')
item={"type":"object","additionalProperties":False,"required":["headline","summary","handle","urls"],"properties":{"headline":{"type":"string"},"summary":{"type":"string"},"handle":{"type":"string"},"urls":{"type":"array","items":{"type":"string"}}}}
arr={"type":"array","items":item}
keys=["top","ancient_history","world","hawaii","ai_tech","robots","science_space"]
schema={"type":"object","additionalProperties":False,"required":keys,"properties":{k:arr for k in keys}}
prompt=open('prompt.txt').read()
body={"model":sys.argv[1] if len(sys.argv)>1 else "grok-4.7","input":[{"role":"user","content":prompt}],
 "tools":[{"type":"x_search","from_date":fd}],
 "text":{"format":{"type":"json_schema","name":"news_batch","schema":schema,"strict":True}},"max_turns":int(os.environ.get('MT','6'))}
r=urllib.request.Request("https://api.x.ai/v1/responses",data=json.dumps(body).encode(),headers={"Content-Type":"application/json","Authorization":"Bearer "+os.environ["XAI_API_KEY"]})
t=time.time()
try:
  resp=urllib.request.urlopen(r,timeout=600).read()
except urllib.error.HTTPError as e:
  print(e.code,e.read()[:2000]);sys.exit(1)
print("secs",time.time()-t)
open('out.json','wb').write(resp)
d=json.loads(resp);print(json.dumps(d.get('usage'),indent=1))
print([o.get('type') for o in d['output']])
print(list(d.keys()))
