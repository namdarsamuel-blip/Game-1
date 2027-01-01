import json,time
from concurrent.futures import ThreadPoolExecutor
from q import ask
# (from, to, min IMDb score, min votes). Split so no slice passes the 1,900 row window
R=[(1920,1949,6,5000),(1950,1959,6,5000),(1960,1969,6,5000),(1970,1974,6,5000),(1975,1979,6,5000)]
R+=[(y,y+1,5,6000) for y in range(1980,1990,2)]+[(y,y+1,5,8000) for y in range(1990,2000,2)]+[(y,y,5,10000) for y in range(2000,2010)]+[(y,y,5,8000) for y in range(2010,2020)]+[(y,y,4.8,5000) for y in range(2020,2025)]+[(y,y,4.8,1200) for y in range(2025,time.gmtime().tm_year+1)]
def one(r):
  a,b,s,v=r;out={};after=None
  while True:
    d=None
    for t in range(9):
      try: d=ask(60,after,releaseYear={'min':a,'max':b},imdbScore={'min':s},imdbVotes={'min':v})
      except Exception as e: d={'e':str(e)}
      if d.get('data'): break
      time.sleep(60+30*t if d.get('err')==429 else 3+7*t) # told to slow down, so really wait
    # a missing slice would drop movies from the site, so stop and keep yesterday's data instead
    if not d.get('data'): raise SystemExit(f'{r} {str(d)[:300]}')
    p=d['data']['popularTitles']
    for e in p['edges']: out[e['node']['id']]=e['node']
    after=p['pageInfo']['endCursor']
    if not p['pageInfo']['hasNextPage'] or len(out)>=1900: break
    time.sleep(1.2)
  print(r,len(out),p['totalCount'],flush=True);return out
def soon():
  # not out yet, or out in the last 60 days and too new for a score, with the US theater date when there is one
  import q,datetime
  q.Q=q.Q.replace('originalReleaseYear ','originalReleaseYear originalReleaseDate upcomingReleases{releaseDate label releaseType package{clearName}} ')
  U=[];y=datetime.date.today().year
  for f in ({'min':y,'max':y},{'min':y+1}):
    a=None;n=0
    while n<1900:
      d=None
      for t in range(6):
        try: d=q.ask(60,a,releaseYear=f)
        except Exception as e: d={'e':str(e)}
        if d.get('data'): break
        time.sleep(60+30*t if d.get('err')==429 else 3+5*t)
      if not d.get('data'): print('soon',str(d)[:200]); break
      p=d['data']['popularTitles'];U+=[e['node'] for e in p['edges']];n+=len(p['edges']);a=p['pageInfo']['endCursor']
      if not p['pageInfo']['hasNextPage']: break
      time.sleep(1.2)
  return U
if __name__=='__main__':
  A={}
  with ThreadPoolExecutor(1) as x:
    for o in x.map(one,R): A.update(o)
  json.dump(A,open('/tmp/jw.json','w')); print('done',len(A)); U=soon(); json.dump(U,open('/tmp/jwup.json','w')); print('soon',len(U))
