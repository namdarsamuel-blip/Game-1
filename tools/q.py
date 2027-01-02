import json,urllib.request
Q='''query P($first:Int!,$after:String,$filter:TitleFilter){popularTitles(country:US,first:$first,after:$after,filter:$filter,sortBy:POPULAR){totalCount pageInfo{endCursor hasNextPage} edges{node{id objectId objectType content(country:US,language:"en"){title originalReleaseYear shortDescription runtime ageCertification posterUrl backdrops{backdropUrl} fullPath genres{shortName} externalIds{imdbId tmdbId} credits{role name characterName portraitUrl} scoring{imdbScore imdbVotes tomatoMeter certifiedFresh tmdbScore tmdbPopularity} clips{provider externalId name}} offers(country:US,platform:WEB){monetizationType presentationType standardWebURL retailPrice(language:"en") package{clearName technicalName}}}}}}'''
def ask(first,after=None,**f):
  f['objectTypes']=['MOVIE'];b=json.dumps({'query':Q,'variables':{'first':first,'after':after,'filter':f}}).encode()
  r=urllib.request.Request('https://apis.justwatch.com/graphql',b,{'content-type':'application/json','user-agent':'movie-night-personal/1.0'})
  try: return json.load(urllib.request.urlopen(r,timeout=40))
  except urllib.error.HTTPError as e: return {'err':e.code,'t':e.read()[:900].decode()}
if __name__=='__main__': print(json.dumps(ask(1))[:4500])
