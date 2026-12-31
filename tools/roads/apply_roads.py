#!/usr/bin/env python3
"""Aplica roads_final.json (carreteras re-extraídas de allmaps.png del vmod) a web/assets/hexes.json."""
import json,sys
p='web/assets/hexes.json'
h=json.load(open(p));r=json.load(open('tools/roads/roads_final.json'))
OLD={'trail','secondary_road','primary_road','ford_or_bridge_candidate'}
for k,v in h.items():
    for d in list(v[3]):
        v[3][d]=[f for f in v[3][d] if f not in OLD]
        if not v[3][d]: del v[3][d]
    v[4]=[]
T={'primary':'primary_road','secondary':'secondary_road','trail':'trail'}
miss=0
for key,t in r.items():
    a,b=key.split('|')
    if a not in h or b not in h: miss+=1;continue
    for x,y in((a,b),(b,a)):
        d=[dd for dd,n in h[x][5].items() if n==y]
        if not d: miss+=1;continue
        d=d[0]
        h[x][3].setdefault(d,[]).append(T[t])
        if d not in h[x][4]: h[x][4].append(d)
json.dump(h,open(p,'w'),separators=(',',':'))
print('aplicado',len(r),'sin adyacencia',miss)
