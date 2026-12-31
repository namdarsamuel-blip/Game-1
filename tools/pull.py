import json,time,sys
from q import ask
out={};
rng=[(1920,1969),(1970,1979),(1980,1985),(1986,1989),(1990,1993),(1994,1996),(1997,1998),(1999,2000),(2001,2002),(2003,2004),(2005,2006),(2007,2008),(2009,2010),(2011,2012),(2013,2014),(2015,2016),(2017,2018),(2019,2020),(2021,2022),(2023,2024),(2025,2025),(2026,2026)]
for a,b in rng:
  after=None;n=0
  while n<700:
    d=ask(50,after,releaseYear={'min':a,'max':b},imdbScore={'min':5.4},imdbVotes={'min':8000 if a>=2025 else 40000})
    if not d.get('data') : print(a,b,str(d)[:400],flush=True); break
    p=d['data']['popularTitles']
    for e in p['edges']: out[e['node']['id']]=e['node']; n+=1
    if n<=50: print(a,b,p['totalCount'],flush=True)
    after=p['pageInfo']['endCursor']
    if not p['pageInfo']['hasNextPage']: break
    time.sleep(.25)
  json.dump(out,open('/tmp/jw.json','w'))
print('done',len(out))
