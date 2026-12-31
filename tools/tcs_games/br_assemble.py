# Ensambla web/assets/games/br/{hexes,elev}.json desde data_games/br (PLAN 3z–3z4). Ejecutar desde la raíz del proyecto.
import json,math,collections
D='data_games/br/';O='web/assets/games/br/'
g=json.load(open(D+'grid.json'))['hexes'];F=json.load(open(D+'terrain_feat.json'))
Rv=json.load(open(D+'terrain_rivers.json'));Rd=json.load(open(D+'terrain_roads.json'));El=json.load(open(D+'terrain_elev.json'))
dx,dy=81.406,94.0
# hexes fuera de juego: logo/leyenda arriba-dcha
out={k for k,(x,y) in g.items() if x>1960 and y<700}
keys=[k for k in g if k not in out]
by={(round(g[k][0]),round(g[k][1])):k for k in keys}
def near(x,y):
    for dxx in (-1,0,1):
        for dyy in (-1,0,1):
            k=by.get((round(x)+dxx,round(y)+dyy))
            if k: return k
DIRS={'N':(0,-dy),'S':(0,dy),'NE':(dx,-dy/2),'SE':(dx,dy/2),'SW':(-dx,dy/2),'NW':(-dx,-dy/2)}
def ek(a,b): return '|'.join(sorted([a,b]))
river=set(Rv['river_edge']);stream=set(Rv['stream_edge']);road=set(Rd['road_edges']);jt=set(Rd.get('jtrail_edges',[]))
def cls(k):
    v=F[k]
    if v['tan']>0.4: return 'ridge'
    if v['std']<14 and v['mean']>185: return 'clear'
    return 'jungle'
_AF=json.load(open('/home/claude/gd42/data_games/br/terrain_airfield.json'));AF=set(_AF['airfield']);HG=set(_AF['hangars'])
hexes={};elev={}
for k in keys:
    x,y=g[k];t=cls(k)
    ttype='woods' if t=='jungle' else 'clear'
    if k in AF: ttype='airfield'
    elif k in HG: ttype='hangars'
    adj={};sides={};roads=[];cs=[]
    for d,(a,b) in DIRS.items():
        n=near(x+a,y+b)
        if not n: continue
        adj[d]=n;e=ek(k,n);f=[]
        if e in river: f.append('river')
        if e in stream: f.append('stream')
        if e in road: f.append('jtrail' if e in jt else 'trail');roads.append(d)
        if f: sides[d]=f
        if El.get(n,0)!=El.get(k,0): cs.append(d)
    feats=[]
    if t=='jungle': feats.append('jungle')
    if t=='ridge': feats.append('ridge')
    hexes[k]=[round(x,1),round(y,1),ttype,sides,sorted(roads),adj,feats]
    elev[k]=[10.0*El.get(k,0),cs,[],'l']
# Puentes (BR 1.1a): el Log Bridge anula el río en el lado 16.09 NE / 17.10 SW (se vuelve camino)
hexes['16.09'][3]['NE']=['jtrail'];hexes['17.10'][3]['SW']=['jtrail']
json.dump(hexes,open(O+'hexes.json','w'),separators=(',',':'))
json.dump(elev,open(O+'elev.json','w'),separators=(',',':'))
print(len(hexes),collections.Counter(v[2] for v in hexes.values()),sum(1 for v in hexes.values() if v[3]),sum(1 for v in elev.values() if v[1]))
