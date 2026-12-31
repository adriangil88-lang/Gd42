import json,math,numpy as np,cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
g=json.load(open('/home/claude/gd42/data_games/cc/grid.json')); R=g['dx']/1.5
a=np.array(Image.open('../cc/images/CC-map.jpg').convert('RGB')); H,W=a.shape[:2]
hsv=cv2.cvtColor(a,cv2.COLOR_RGB2HSV)
white=(a.min(2)>232)
res={}
yy,xx=np.mgrid[-60:61,-60:61]
def hexmask(r):
    # máscara hexagonal plana de radio r
    m=np.ones_like(xx,bool)
    for k in range(6):
        ang=math.radians(60*k+30); m&=(xx*math.cos(ang)+yy*math.sin(ang))<=r*math.sqrt(3)/2
    return m
inner=hexmask(R*0.9)
ring=hexmask(R*1.0)&~hexmask(R*0.9)
# máscara con radio completo (R≈54) requiere ventana 2R+1: usamos 61 de semiancho
for h,(x,y) in g['hexes'].items():
    x=int(round(x));y=int(round(y))
    if x<61 or y<61 or x+61>W or y+61>H: continue
    sl=(slice(y-60,y+61),slice(x-60,x+61))
    wh=white[sl];A=a[sl];HV=hsv[sl]
    ringw=wh[ring].mean()
    ins=inner
    Ai=A[ins].astype(int)
    r,gc,b=Ai[:,0],Ai[:,1],Ai[:,2]
    dkgreen=((gc>r+6)&(gc<110)&(gc>b+12)).mean()
    gray=((abs(r-gc)<14)&(abs(gc-b)<18)&(r<170)&(r>40)).mean()
    dark=(Ai.max(1)<70).mean()
    yellowish=((r>150)&(gc>140)&(b<90)).mean()
    res[h]=dict(ringw=round(float(ringw),3),dkgreen=round(float(dkgreen),3),gray=round(float(gray),3),dark=round(float(dark),3),yel=round(float(yellowish),3))
json.dump(res,open('cc_feat.json','w')); print(len(res))
import collections
v=np.array([r['ringw'] for r in res.values()]); print(np.percentile(v,[50,80,90,95,98]))
