# Finds trailers for movies that don't have one yet, a few at a time. The base list is the MovieLens trailer set (M3L 2026 refresh)
import re,json,sys,time,datetime,os,urllib.request
F=os.path.dirname(os.path.abspath(__file__))+'/trailers.json';T=json.load(open(F));H,N=T['h'],T['no'];lim=int(sys.argv[1]) if len(sys.argv)>1 else 120
# YouTube's own player page says when a video is blocked outside YouTube
def plays(y):
  try: h=urllib.request.urlopen(urllib.request.Request(f'https://www.youtube.com/embed/{y}',headers={'referer':'https://sam-movie-stream.vercel.app/','user-agent':'Mozilla/5.0'}),timeout=20).read().decode('utf8','ignore').replace('\\"','"')
  except Exception: return True
  m=re.search(r'layabilityStatus":\{"status":"(\w+)"',h); return not m or m[1]=='OK'
day=datetime.date.today();old=(day-datetime.timedelta(21)).isoformat()
U=json.load(open('/tmp/jwup.json'));D=list(json.load(open('/tmp/jw.json')).values());D.sort(key=lambda n:-(n['content']['scoring']['imdbVotes'] or 0));U.sort(key=lambda n:-(n['content']['scoring']['tmdbPopularity'] or 0))
Q=[n for n in U if n['content'].get('posterUrl') and n['content']['shortDescription']][:500]+[n for n in D if n['content']['originalReleaseYear']>=2012];hit=c=0
for n in Q:
  e=n['content']['externalIds'];k=e['imdbId'] or n['id'];t=e.get('tmdbId')
  if k in H or not t or N.get(k,'')>old: continue
  if c>=lim: break
  c+=1
  try: j=json.load(urllib.request.urlopen(urllib.request.Request(f'https://api.kinocheck.com/movies?tmdb_id={t}&language=en',headers={'user-agent':'movie-stream-personal/1.0'}),timeout=20))
  except urllib.error.HTTPError as x:
    if x.code==404: N[k]=day.isoformat(); continue
    print('stopped',x.code); break
  except Exception as x: print(x); continue
  y=(j.get('trailer') or {}).get('youtube_video_id')
  if y and not plays(y): y=None
  if y: H[k]=y;hit+=1;N.pop(k,0)
  else: N[k]=day.isoformat()
  time.sleep(.25)
  if c%50==0: json.dump(T,open(F,'w'),separators=(',',':'))
json.dump(T,open(F,'w'),separators=(',',':'));print('asked',c,'found',hit,'total',len(H))
