"""Rebuilds data/*.json|csv from open sources. See docs/DATA-SOURCES.md for licences.
Usage: python tools/build_geo.py <dir with downloaded sources> <out dir>"""
import json,gzip,sys,math,csv,re,statistics as st
from collections import defaultdict
from shapely.geometry import shape,mapping,Point,box,LineString
from shapely.ops import unary_union
from shapely.prepared import prep
S,O=sys.argv[1],sys.argv[2]
def dump(n,o): json.dump(o,open(f'{O}/{n}','w'),separators=(',',':'),ensure_ascii=False)
def rnd(g,k=4):
    f=lambda c:[round(c[0],k),round(c[1],k)] if isinstance(c[0],(int,float)) else [f(x) for x in c]
    return {'type':g['type'],'coordinates':f(g['coordinates'])}
def hav(a,b):
    p=math.radians; dy=p(b[1]-a[1]);dx=p(b[0]-a[0])
    h=math.sin(dy/2)**2+math.cos(p(a[1]))*math.cos(p(b[1]))*math.sin(dx/2)**2
    return 12742*math.asin(math.sqrt(h))
FIVE=['Telangana','Andhra Pradesh','Karnataka','Tamil Nadu','Maharashtra','Kerala','Puducherry'] # every covered state; the name is historical
v=json.load(open(f'{S}/v.json'))
dist=[]; states=[]; polys={}
for s,o in v.items():
    gs=[]
    for f in (o['d']['features'] if isinstance(o['d'],dict) else o['d']):
        g=shape(f['geometry']).buffer(0); gs.append(g)
        if s in FIVE:
            dist.append({'type':'Feature','properties':{'name':f['properties']['name'],'state':s},'geometry':rnd(mapping(g.simplify(.002 if s=='Telangana' else .008)),4 if s=='Telangana' else 3)})
    u=unary_union(gs); polys[s]=u
    states.append({'type':'Feature','properties':{'name':s},'geometry':rnd(mapping(u.simplify(.012)),3)})
dump('districts.json',{'type':'FeatureCollection','features':dist})
dump('states.json',{'type':'FeatureCollection','features':states})
# ---- roads (way centres from Overpass, 26 Dec 2026, joined in order)
R=json.load(open(f'{O}/../tools/osm_road_points.json'))
feat=[]
orr=R['ORR']; ring=orr+[orr[0]]
print('ORR trace km',round(sum(hav(a,b) for a,b in zip(ring,ring[1:])),1),len(orr))
feat.append({'type':'Feature','properties':{'ref':'ORR','kind':'orr'},'geometry':{'type':'LineString','coordinates':ring}})
for ref,pts in R['NH'].items():
    P=[]
    for p in pts:
        if all(hav(p,q)>1.2 for q in P): P.append(p)
    # start at the point farthest from the centroid, then nearest neighbour
    c=[st.mean(x[0] for x in P),st.mean(x[1] for x in P)]
    cur=max(P,key=lambda p:hav(p,c)); line=[cur]; P.remove(cur)
    segs=[]
    while P:
        n=min(P,key=lambda p:hav(p,cur)); 
        if hav(n,cur)>22: segs.append(line); line=[]
        line.append(n); P.remove(n); cur=n
    segs.append(line)
    for l in segs:
        if len(l)>1: feat.append({'type':'Feature','properties':{'ref':ref,'kind':'nh'},'geometry':{'type':'LineString','coordinates':l}})
    print(ref,[len(l) for l in segs])
# other states: Natural Earth 1:10m main roads, outside the detailed Hyderabad window
five=unary_union([polys[s] for s in FIVE]); clip=five.buffer(.02).difference(box(77.35,16.75,79.25,18.15))
cnt=0
for f in json.load(open(f'{S}/roads.json'))['features']:
    if not f['geometry']: continue
    g=shape(f['geometry'])
    if not g.intersects(clip): continue
    g=g.intersection(clip).simplify(.004)
    for l in (getattr(g,'geoms',None) or [g]):
        if l.geom_type=='LineString' and l.length>.01: feat.append({'type':'Feature','properties':{'ref':'Major road','kind':'maj'},'geometry':rnd(mapping(l),3)}); cnt+=1
print('main road pieces',cnt)
dump('roads.json',{'type':'FeatureCollection','features':feat})
# ---- rail lines (Natural Earth) + stations (datameet)
bb=five.buffer(.05); rl=[]
for f in json.load(open(f'{S}/rail.json'))['features']:
    g=shape(f['geometry'])
    if g.intersects(bb):
        g=g.intersection(bb).simplify(.004)
        for l in (getattr(g,'geoms',None) or [g]):
            if l.geom_type=='LineString' and l.length>.01: rl.append({'type':'Feature','properties':{},'geometry':rnd(mapping(l),3)})
dump('rail.json',{'type':'FeatureCollection','features':rl})
pt=prep(five)
stn=[]
for f in json.load(open(f'{S}/st.json'))['features']:
    g=f['geometry']
    if g and pt.contains(Point(g['coordinates'])): stn.append([f['properties']['name'].title(),f['properties']['code'],round(g['coordinates'][1],5),round(g['coordinates'][0],5)])
seen=set(); stn=[x for x in stn if not (x[1] in seen or seen.add(x[1]))]
dump('stations.json',stn)
air=[[a['name'].replace(' International Airport','').replace(' Airport','').strip(),a['iata_code'],round(float(a['latitude_deg']),4),round(float(a['longitude_deg']),4)] for a in csv.DictReader(open(f'{S}/oa.csv')) if a['iso_country']=='IN' and a['scheduled_service']=='yes' and a['iata_code'] and pt.contains(Point(float(a['longitude_deg']),float(a['latitude_deg'])))]
NAMES={'COK':'Kochi','TRV':'Thiruvananthapuram','CCJ':'Kozhikode','CNN':'Kannur','PNY':'Puducherry','BOM':'Mumbai','NAG':'Nagpur','HYD':'Hyderabad','BLR':'Bengaluru','MYQ':'Mysuru','VTZ':'Visakhapatnam, Bhogapuram','TCR':'Thoothukudi','IXU':'Chhatrapati Sambhajinagar','RJA':'Rajamahendravaram','LTU':'Latur'}
air=[[NAMES.get(a[1],a[0]),*a[1:]] for a in air]; dump('airports.json',air); print('airports',len(air)); print('stations',len(stn))
# ---- localities (India Post offices), outliers removed
codes={'TELANGANA':('TG','Telangana'),'ANDHRA PRADESH':('AP','Andhra Pradesh'),'KARNATAKA':('KA','Karnataka'),'TAMIL NADU':('TN','Tamil Nadu'),'KERALA':('KL','Kerala'),'PUDUCHERRY':('PY','Puducherry'),'MAHARASHTRA':('MH','Maharashtra')}
rows=[x for x in json.load(gzip.open(f'{S}/npm/xp/package/data/pincodes.json.gz')) if x['s'] in codes and x['a']]
pp={k:prep(polys[v[1]].buffer(.03)) for k,v in codes.items()}
bypin=defaultdict(list)
for x in rows: bypin[x['p']].append((x['n'],x['a']))
med={p:(st.median(a[0] for a in l),st.median(a[1] for a in l),len(l)) for p,l in bypin.items()}
nk=lambda t:re.sub(r'[^a-z]','',t.lower().replace('kumuram','kumuram'))
dp={(f['properties']['state'],nk(f['properties']['name'])):shape(f['geometry']) for f in dist}
out=[];drop=0
for x in rows:
    m=med[x['p']]
    if not pp[x['s']].contains(Point(x['n'],x['a'])) or (m[2]>=3 and hav((x['n'],x['a']),m)>20): drop+=1; continue
    q=dp.get((codes[x['s']][1],nk(x['i'])))
    if q is not None and q.distance(Point(x['n'],x['a']))>.1: drop+=1; continue
    n=re.sub(r'\s+(B\.?O|S\.?O|H\.?O|G\.?P\.?O|BO|SO|HO)\.?$','',x['o'].strip())
    out.append((n,x['i'].title(),codes[x['s']][0],x['p'],round(x['a'],4),round(x['n'],4)))
out=sorted(set(out),key=lambda r:(r[2]!='TG',r[2],r[0]))
with open(f'{O}/localities.csv','w',newline='') as f:
    w=csv.writer(f); w.writerow('name,district,state,pin,lat,lng'.split(',')); w.writerows(out)
print('localities',len(out),'dropped as misplaced',drop)
