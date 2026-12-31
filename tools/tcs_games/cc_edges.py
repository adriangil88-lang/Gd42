import json,math,numpy as np,cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
g=json.load(open('/home/claude/gd42/data_games/cc/grid.json'))['hexes']
a=np.array(Image.open('../cc/images/CC-map.jpg').convert('RGB')); hsv=cv2.cvtColor(a,cv2.COLOR_RGB2HSV); H,W=a.shape[:2]
h_,s_,v_=hsv[...,0],hsv[...,1],hsv[...,2]
M={'hedge':(h_>=25)&(h_<=75)&(v_<110)&(s_>60),
   'river':(h_>=90)&(h_<=125)&(s_>70)&(v_>80),
   'orange':((h_<=20)|(h_>=170))&(s_>150)&(v_>170),
   'white':(v_>235)&(s_<25)}
M['hedge']=cv2.morphologyEx(M['hedge'].astype(np.uint8),cv2.MORPH_OPEN,np.ones((3,3),np.uint8)).astype(bool)
R=81.32/1.5; d=R*math.sqrt(3)/2
cent={}
for k,(x,y) in g.items(): cent[(round(x/10),round(y/10))]=k
def nb(x,y):
    for dx in (-1,0,1):
        for dy in (-1,0,1):
            k=cent.get((round(x/10)+dx,round(y/10)+dy))
            if k and math.hypot(g[k][0]-x,g[k][1]-y)<5: return k
E=[]
done=set(); out={}
for k,(x,y) in g.items():
    for i in range(6):
        am=math.radians(60*i+30); mx,my=x+d*math.cos(am),y+d*math.sin(am)
        n=nb(x+2*d*math.cos(am),y+2*d*math.sin(am))
        key=tuple(sorted([k,n]))if n else (k,'out%d'%i)
        if key in done: continue
        done.add(key)
        a0=math.radians(60*i); a1=math.radians(60*i+60)
        P0=(x+R*math.cos(a0),y+R*math.sin(a0));P1=(x+R*math.cos(a1),y+R*math.sin(a1))
        if not(8<min(P0[0],P1[0]) and max(P0[0],P1[0])<W-8 and 8<min(P0[1],P1[1]) and max(P0[1],P1[1])<H-8): continue
        ts=np.linspace(.15,.85,24); px=np.array([P0[0]+(P1[0]-P0[0])*t for t in ts]);py=np.array([P0[1]+(P1[1]-P0[1])*t for t in ts])
        ex,ey=math.cos(am),math.sin(am); r={}
        for nm,m in M.items():
            c=0
            for ox in np.arange(-5,6,2):
                xx=np.clip((px+ox*ex).round().astype(int),0,W-1);yy=np.clip((py+ox*ey).round().astype(int),0,H-1)
                c+=m[yy,xx].mean()
            r[nm]=round(c/6,3)
        ts2=np.linspace(.05,.95,60); qx=np.array([P0[0]+(P1[0]-P0[0])*t for t in ts2]);qy=np.array([P0[1]+(P1[1]-P0[1])*t for t in ts2])
        best=0
        for ox in (-2,-1,0,1,2):
            xx=np.clip((qx+ox*ex).round().astype(int),0,W-1);yy=np.clip((qy+ox*ey).round().astype(int),0,H-1)
            m=M['orange'][yy,xx].astype(int); runs=int(((m[1:]==1)&(m[:-1]==0)).sum()+m[0]); best=max(best,runs)
        r['oruns']=best
        cov=np.zeros(60,bool)
        for ox in (-3,-2,-1,0,1,2,3):
            xx=np.clip((qx+ox*ex).round().astype(int),0,W-1);yy=np.clip((qy+ox*ey).round().astype(int),0,H-1)
            cov|=M['hedge'][yy,xx]
        r['hcov']=round(float(cov.mean()),3)
        out['|'.join(map(str,key))]=r
json.dump(out,open('cc_edges.json','w'))
print(len(out))
import numpy as np
for nm in M:
    v=np.array([e[nm] for e in out.values()]); print(nm,np.percentile(v,[50,90,95,98,99]).round(2))
