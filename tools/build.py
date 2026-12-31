# Turns the raw pull into small fast files for the site
import json,re,collections,datetime,os,unicodedata
H=os.path.dirname(os.path.abspath(__file__)); OUT=H+'/../data/'; d=json.load(open('/tmp/jw.json')); L=json.load(open(H+'/lists.json'))
RT=json.load(open(H+'/ratings.json')); assert len(d)>13000,'pull too small, keeping yesterday'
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
  X_=RT.get(c['externalIds']['imdbId'],[None]*6)
  rows.append([int(n['id'][2:]),c['title'],c['originalReleaseYear'],c['runtime'],c['ageCertification'] or '',g,s['imdbScore'],round((s['imdbVotes'] or 0)/1000),s['tomatoMeter'] if s['tomatoMeter'] is not None else X_[5],int(po),mask,rent,[pid(x) for x in dr],[pid(a) for a,_ in cast[:6]],prank[i],round((s.get('tmdbScore') or 0)*10) or None,X_[0],X_[2],X_[4],1 if s.get('certifiedFresh') else 0])
  b=c['backdrops'][0]['backdropUrl'].split('/')[2] if c['backdrops'] else None
  k_=int(n['id'][2:]); det[k_%160][k_]=[c['shortDescription'],url,ru,cast[:10],c['externalIds']['imdbId'],b,c['fullPath'],[s['imdbVotes'],X_[1],X_[3]]]
# taste space: learned from MovieLens 32M ratings. Movies it doesn't know get a position predicted from their people, genres and era
import numpy as np
z=np.load(H+'/taste.npz'); T={k:i for i,k in enumerate(z['imdb'])}; ZX=z['X'].astype(np.float32)/127; D=ZX.shape[1]
X=np.zeros((len(rows),D),np.float32); has=np.zeros(len(rows),bool)
for i,n in enumerate(M):
  k=T.get(n['content']['externalIds']['imdbId'])
  if k is not None: X[i]=ZX[k];has[i]=True
ps=np.zeros((len(PL),D),np.float32);pc=np.zeros(len(PL),np.float32); gm=X[has].mean(0)
ppl=[[(p,2.) for p in r[12]]+[(p,1.) for p in r[13][:5]] for r in rows]
for i in np.where(has)[0]:
  for p,w in ppl[i]: ps[p]+=w*(X[i]-gm);pc[p]+=w
def feat(i,own):
  a=np.zeros(D,np.float32);t=1.5
  for p,w in ppl[i]:
    s_,c_=ps[p],pc[p]
    if own and has[i]: s_=s_-w*(X[i]-gm);c_=c_-w
    if c_>0: a+=w*s_/(c_+1);t+=w
  g=np.zeros(17);g[rows[i][5]]=1; e=np.zeros(9);e[min(8,max(0,(rows[i][2]-1940)//10))]=1
  return np.concatenate([a/t,g,e,[(rows[i][6] or 6.5)-6.5,np.log1p(rows[i][7])/5,1]])
Fm=np.array([feat(i,True) for i in range(len(rows))]); h=np.where(has)[0]; tr=h[h%5>0]; te=h[h%5==0]
fit=lambda q:np.linalg.solve(Fm[q].T@Fm[q]+3*np.eye(Fm.shape[1]),Fm[q].T@X[q])
cs=lambda a,b:float(np.mean((a*b).sum(1)/np.linalg.norm(a,axis=1)/np.linalg.norm(b,axis=1).clip(1e-6)))
print('known',int(has.sum()),'of',len(rows),'predicted fit',round(cs(X[te],Fm[te]@fit(tr)),3),'vs plain average',round(cs(X[te],np.tile(gm,(len(te),1))),3))
W=fit(h); X[~has]=(Fm[~has]@W)
os.makedirs(OUT,exist_ok=True); X.clip(-1,1).__mul__(127).round().astype(np.int8).tofile(OUT+'taste.bin')
J=lambda o,f:json.dump(o,open(OUT+f,'w'),ensure_ascii=False,separators=(',',':'))
CORE=5000; pcore=1+max(max(r[12]+r[13]+[0]) for r in rows[:CORE])
J({'at':datetime.date.today().isoformat(),'total':len(rows),'dim':D,'services':[x[0] for x in SV],'genres':list(GN.values()),'people':PL[:pcore],'m':rows[:CORE],'lists':lists},'index.json')
J({'people':PL[pcore:],'m':rows[CORE:]},'more.json')
for f in os.listdir(OUT):
  if re.match(r'd\d+\.json',f): os.remove(OUT+f)
for k,v in det.items(): J(v,f'd{k}.json')
print(len(rows),{k:(len(v),len(miss[k])) for k,v in lists.items()})
