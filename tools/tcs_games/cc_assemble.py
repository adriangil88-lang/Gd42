# Ensambla web/assets/games/cc/{hexes,elev}.json desde data_games/cc (ver PLAN.md 2d). Ejecutar desde la raíz del proyecto.
import json,math,collections
D='data_games/cc/'
g=json.load(open(D+'grid.json'))['hexes']
B=json.load(open(D+'terrain_buildings.json')); Tr=json.load(open(D+'terrain_trees.json'))
Ed=json.load(open(D+'terrain_edges.json')); Rd=json.load(open(D+'terrain_roads.json')); El=json.load(open(D+'terrain_elev.json'))
DIRS=['SE','S','SW','NW','N','NE']   # i=0..5 → ángulo 30+60i (y hacia abajo)
OPP={'N':'S','S':'N','NE':'SW','SW':'NE','SE':'NW','NW':'SE'}
R=81.32/1.5; d=R*math.sqrt(3)/2
cells=collections.defaultdict(list)
for k,(x,y) in g.items(): cells[(int(x//100),int(y//100))].append(k)
adj={}
for k,(x,y) in g.items():
    a={}
    for i,dn in enumerate(DIRS):
        am=math.radians(60*i+30); tx,ty=x+2*d*math.cos(am),y+2*d*math.sin(am)
        for n in cells[(int(tx//100),int(ty//100))]+cells[(int(tx//100)+1,int(ty//100))]+cells[(int(tx//100)-1,int(ty//100))]+cells[(int(tx//100),int(ty//100)+1)]+cells[(int(tx//100),int(ty//100)-1)]:
            if math.hypot(g[n][0]-tx,g[n][1]-ty)<6: a[dn]=n
    adj[k]=a
comp={}
for c in B['components']:
    for h in c['hexes']: comp[h]=c['class']
def edgekey(a,b): return '|'.join(sorted([a,b]))
hedge=set(Ed['hedge']); contour=set(Ed['contour_filled']); river=set(Ed['river_edge'])
prim=set(Rd['primary_edges']); brown=set(Rd['brown_edges']); rail=set(Rd['rail_hexes'])
hexes={};elev={}
for k,(x,y) in g.items():
    t='buildings' if comp.get(k)=='buildings' else 'village' if comp.get(k)=='village' else 'orchard' if k in Tr['orchard_hexes'] else 'clear'
    row=int(k.split('.')[1])
    sides={};roads=[];feats=[]
    csides=[]
    for dn,n in adj[k].items():
        ek=edgekey(k,n); f=[]
        if ek in hedge: f.append('hedge')
        if ek in river: f.append('river' if row<=17 else 'stream')
        if ek in prim: f.append('primary_road'); roads.append(dn)
        if ek in brown: f.append('secondary_road'); roads.append(dn)
        if f: sides[dn]=f
        if ek in contour: csides.append(dn)
    if k in rail: feats.append('railway')
    if t!='clear': feats.append(t)
    hexes[k]=[54.4,round(y,1) if False else round(x,1),t,sides,sorted(set(roads)),adj[k],feats]
    elev[k]=[5.0*El['elev'].get(k,0),csides,[], 'l']
# GD'42 usa [x,y,...] (hexes[id][0]=x, [1]=y) con el primer valor = x; corregimos el orden
for k,(x,y) in g.items(): hexes[k][0]=round(x,1); hexes[k][1]=round(y,1)
json.dump(hexes,open('web/assets/games/cc/hexes.json','w'),separators=(',',':'))
json.dump(elev,open('web/assets/games/cc/elev.json','w'),separators=(',',':'))
print(len(hexes),collections.Counter(v[2] for v in hexes.values()),sum(1 for v in hexes.values() if v[3]))
