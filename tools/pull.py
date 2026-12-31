import json,time
from concurrent.futures import ThreadPoolExecutor
from q import ask
# (from, to, min IMDb score, min votes). Split so no slice passes the 1,900 row window
R=[(1920,1949,6,5000),(1950,1959,6,5000),(1960,1969,6,5000),(1970,1974,6,5000),(1975,1979,6,5000)]
R+=[(y,y+1,5,6000) for y in range(1980,1990,2)]+[(y,y+1,5,8000) for y in range(1990,2000,2)]+[(y,y,5,10000) for y in range(2000,2010)]+[(y,y,5,8000) for y in range(2010,2020)]+[(y,y,4.8,5000) for y in range(2020,2025)]+[(2025,2025,4.8,1200),(2026,2026,4.8,1200)]
def one(r):
  a,b,s,v=r;out={};after=None
  while True:
    d=None
    for t in range(5):
      try: d=ask(60,after,releaseYear={'min':a,'max':b},imdbScore={'min':s},imdbVotes={'min':v})
      except Exception as e: d={'e':str(e)}
      if d.get('data'): break
      time.sleep(2+3*t)
    if not d.get('data'): print(r,str(d)[:200],flush=True); break
    p=d['data']['popularTitles']
    for e in p['edges']: out[e['node']['id']]=e['node']
    after=p['pageInfo']['endCursor']
    if not p['pageInfo']['hasNextPage'] or len(out)>=1900: break
    time.sleep(.2)
  print(r,len(out),p['totalCount'],flush=True);return out
if __name__=='__main__':
  A={}
  with ThreadPoolExecutor(3) as x:
    for o in x.map(one,R): A.update(o)
  json.dump(A,open('/tmp/jw.json','w')); print('done',len(A))
