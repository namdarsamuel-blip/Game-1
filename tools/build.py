# Turns the raw pull into small fast files for the site
import json,re,collections,datetime,os,unicodedata
H=os.path.dirname(os.path.abspath(__file__)); OUT=H+'/../data/'; d=json.load(open('/tmp/jw.json')); L=json.load(open(H+'/lists.json'))
assert len(d)>4000,'pull too small, keeping yesterday'
SV=[('Netflix',['netflix','netflixbasicwithads']),('Prime Video',['amazonprime','amazonprimevideowithads']),('HBO Max',['max','maxads']),('Hulu',['hulu']),('Disney+',['disneyplus']),('Paramount+',['paramountpluspremium','paramountplusessential','paramountplus']),('Peacock',['peacocktv','peacocktvpremium']),('Apple TV',['appletvplus']),('Starz',['starz']),('MGM+',['epix']),('Shudder',['shudder']),('AMC+',['amcplus']),('Criterion',['criterionchannel']),('Tubi',['tubitv']),('Pluto TV',['plutotv']),('Roku Channel',['rokuchannel']),('YouTube free',['youtubefree']),('Kanopy',['kanopy']),('Hoopla',['hoopla'])]
TS={t:i for i,(n,ts) in enumerate(SV) for t in ts}
norm=lambda s:re.sub(r'[^a-z0-9]','',unicodedata.normalize('NFKD',s.lower().replace('&','and')).encode('ascii','ignore').decode())
N=[n for n in d.values() if n['content'].get('posterUrl') and n['content'].get('runtime') and 'rly' not in [g['shortName'] for g in n['content']['genres']] and n['content']['genres'] and n['content']['shortDescription']]
seen=set();M=[]
for n in sorted(N,key=lambda n:-(n['content']['scoring']['imdbVotes'] or 0)):
  k=n['content']['externalIds']['imdbId'] or n['id']
  if k not in seen: seen.add(k);M.append(n)
by=collections.defaultdict(list);im={}
for i,n in enumerate(M): by[norm(n['content']['title'])].append(i); im[n['content']['externalIds']['imdbId']]=i
LK=['imdb','reddit','lb','friends','horrorfriends','rthorror','rtcomedy','oscar']; lists={};miss={}
yr=lambda i:M[i]['content']['originalReleaseYear']
titles=[(norm(M[i]['content']['title']),i) for i in range(len(M))]
for k in LK:
  r=[];mm=[]
  for e in L[k]:
    t,y=e[0],e[1]; c=None
    if len(e)>2 and e[2] in im: c=im[e[2]]
    elif k=='lb':
      q=norm(t); o=[(len(a),i) for a,i in titles if abs(yr(i)-y)<=1 and len(a)>1 and q.endswith(a) and not(a=='life' and q.endswith('afterlife'))]; c=max(o)[1] if o else None
    else:
      o=[i for i in by.get(norm(t),[]) if not y or abs(yr(i)-y)<=1]; 
      if not o and y: o=[i for a,i in titles if abs(yr(i)-y)<=1 and (a.endswith(norm(t)) or norm(t).endswith(a)) and len(a)>4]
      c=o[0] if o else None
    (r.append(c) if c is not None and c not in r else mm.append(t[-40:]))
  lists[k]=r;miss[k]=mm
P={};PL=[]
def pid(n):
  if n not in P: P[n]=len(PL);PL.append(n)
  return P[n]
GN={'drm':'Drama','trl':'Thriller','cmy':'Comedy','act':'Action','crm':'Crime','rma':'Romance','scf':'Sci-Fi','fnt':'Fantasy','hrr':'Horror','fml':'Family','hst':'History','ani':'Animation','war':'War','msc':'Music','spt':'Sports','doc':'Documentary','wsn':'Western'}; GK=list(GN)
rows=[];det=collections.defaultdict(dict); prank={i:r for r,i in enumerate(sorted(range(len(M)),key=lambda i:-(M[i]['content']['scoring']['tmdbPopularity'] or 0)))}
for i,n in enumerate(M):
  c=n['content'];s=c['scoring'];mask=0;url={};rent=None;buy=None;ru=None
  for o in n['offers']:
    t=o['package']['technicalName'];m=o['monetizationType']
    if m in('FLATRATE','FREE','ADS') and t in TS:
      mask|=1<<TS[t]; url.setdefault(TS[t],o['standardWebURL'])
    if m=='RENT' and o.get('retailPrice'):
      v=float(re.sub(r'[^\d.]','',o['retailPrice']) or 999)
      if rent is None or v<rent: rent=v;ru=[o['package']['clearName'],o['standardWebURL']]
  cast=[(x['name'],x['characterName']) for x in c['credits'] if x['role']=='ACTOR' and 'uncredited' not in (x['characterName'] or '')]; dr=[x['name'] for x in c['credits'] if x['role']=='DIRECTOR'][:2]
  po=c['posterUrl'].split('/')[2]; g=[GK.index(x['shortName']) for x in c['genres'] if x['shortName'] in GN]
  rows.append([int(n['id'][2:]),c['title'],c['originalReleaseYear'],c['runtime'],c['ageCertification'] or '',g,s['imdbScore'],round((s['imdbVotes'] or 0)/1000),s['tomatoMeter'],int(po),mask,rent,[pid(x) for x in dr],[pid(a) for a,_ in cast[:6]],prank[i]])
  b=c['backdrops'][0]['backdropUrl'].split('/')[2] if c['backdrops'] else None
  det[i//100][i]=[c['shortDescription'],url,ru,cast[:10],c['externalIds']['imdbId'],b,c['fullPath']]
os.makedirs(OUT,exist_ok=True)
J=lambda o,f:json.dump(o,open(OUT+f,'w'),ensure_ascii=False,separators=(',',':'))
J({'at':datetime.date.today().isoformat(),'services':[x[0] for x in SV],'genres':list(GN.values()),'people':PL,'m':rows,'lists':lists},'index.json')
for k,v in det.items(): J(v,f'd{k}.json')
print(len(rows),{k:(len(v),len(miss[k])) for k,v in lists.items()}); 
if __name__=='__main__' and os.environ.get('V'): print({k:v[:12] for k,v in miss.items()})
