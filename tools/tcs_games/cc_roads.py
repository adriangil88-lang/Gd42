import json,math,numpy as np,cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
g=json.load(open('/home/claude/gd42/data_games/cc/grid.json'))['hexes']
a=np.array(Image.open('../cc/images/CC-map.jpg').convert('RGB')); H,W=a.shape[:2]
h=cv2.cvtColor(a,cv2.COLOR_RGB2HSV)
v=h[...,2].astype(np.float32); m=cv2.blur(v,(9,9)); sd=np.sqrt(np.maximum(cv2.blur(v*v,(9,9))-m*m,0))
gray=(h[...,1]<45)&(h[...,2]>110)&(h[...,2]<200)
rail=((h[...,1]<60)&(sd>14)&(h[...,2]>90)).astype(np.uint8)
rail=cv2.morphologyEx(rail,cv2.MORPH_CLOSE,np.ones((3,9),np.uint8))
rail=cv2.morphologyEx(rail,cv2.MORPH_OPEN,np.ones((5,61),np.uint8)).astype(bool)  # tira horizontal larga
prim=gray&~rail&~cv2.dilate(rail.astype(np.uint8),np.ones((9,9),np.uint8)).astype(bool)
prim=cv2.morphologyEx(prim.astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8)).astype(bool)
brown=(h[...,0]>=8)&(h[...,0]<=22)&(h[...,1]>70)&(h[...,2]>80)&(h[...,2]<175)
brown=cv2.morphologyEx(brown.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8)).astype(bool)
R=81.32/1.5; d=R*math.sqrt(3)/2
out={'edges':{},'center':{}}
cent={}
for k,(x,y) in g.items(): cent[(round(x/10),round(y/10))]=k
def nb(x,y):
    for dx in (-1,0,1):
        for dy in (-1,0,1):
            k=cent.get((round(x/10)+dx,round(y/10)+dy))
            if k and math.hypot(g[k][0]-x,g[k][1]-y)<5: return k
yy,xx=np.mgrid[-14:15,-14:15]; disc=(xx**2+yy**2)<=14**2
seen=set()
for k,(x,y) in g.items():
    X,Y=int(round(x)),int(round(y))
    if 20<X<W-20 and 20<Y<H-20:
        sl=(slice(Y-14,Y+15),slice(X-14,X+15))
        out['center'][k]={n:round(float(mk[sl][disc].mean()),3) for n,mk in (('prim',prim),('brown',brown),('rail',rail))}
    for i in range(6):
        am=math.radians(60*i+30); ex,ey=math.cos(am),math.sin(am); mx,my=x+d*ex,y+d*ey
        n=nb(x+2*d*ex,y+2*d*ey)
        if not n: continue
        key='|'.join(sorted([k,n]))
        if key in seen: continue
        seen.add(key)
        if not(20<mx<W-20 and 20<my<H-20): continue
        tx,ty=-ey,ex; r={}
        for nm,mk in (('prim',prim),('brown',brown)):
            hit=0
            for t in range(-20,21,4):
                ok=True
                for off in (-7,7):
                    px=int(round(mx+tx*t+ex*off));py=int(round(my+ty*t+ey*off))
                    ok&=bool(mk[py,px])
                hit+=ok
            r[nm]=int(hit>=1)
        out['edges'][key]=r
json.dump(out,open('cc_roads.json','w'))
print(sum(e['prim'] for e in out['edges'].values()),sum(e['brown'] for e in out['edges'].values()),sum(c['rail']>0.3 for c in out['center'].values()),sum(c['prim']>0.2 for c in out['center'].values()))
