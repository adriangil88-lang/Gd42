import json,math,pickle,collections,numpy as np,cv2
from PIL import Image
from skimage.morphology import skeletonize
Image.MAX_IMAGE_PIXELS=None
img=np.array(Image.open('/tmp/vmfull/images/allmaps.png').convert('RGB')).astype(np.int16)
R,G,B=img[...,0],img[...,1],img[...,2]
mk=np.load('mk2.npy'); Hh,Ww=mk.shape
h=json.load(open('/home/claude/gd42/web/assets/hexes.json'))
DIR={'N':90,'NE':30,'SE':-30,'S':-90,'SW':-150,'NW':150}
def vec(a): r=math.radians(a); return (math.cos(r),-math.sin(r))
# cierre + esqueleto + DT
mks=np.load('mk.npy'); ol=np.load('ol.npy'); dd=cv2.dilate(mks.astype(np.uint8),np.ones((9,9),np.uint8)); roadlab=(ol&(dd>0))
cl=cv2.morphologyEx(roadlab.astype(np.uint8),cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(9,9)))
dt=cv2.distanceTransform(cl,cv2.DIST_L2,3); sk=skeletonize(cl>0)
skd=cv2.dilate(sk.astype(np.uint8),np.ones((9,9),np.uint8))>0
grayish=(R<=185)&(R-B<=62)&(R-B>=18)&(((R+G)//2-B)<65)&(G>=R-30)&(G<=R+4)&(R>=100)
def groups(mx,my,dx,dy,px,py,off):
    runs=[];cur=None
    for i in range(-26,27):
        x=int(round(mx+px*i+dx*off)); y=int(round(my+py*i+dy*off))
        if 0<=x<Ww and 0<=y<Hh and mk[y,x]:
            if cur and i==cur[1]+1: cur[1]=i
            else: cur=[i,i]; runs.append(cur)
    gs=[]
    for rr in runs:
        if gs and rr[0]-gs[-1][-1][1]<=26: gs[-1].append(rr)
        else: gs.append([rr])
    return [((g[0][0]+g[-1][1])/2,g[-1][1]-g[0][0]+1) for g in gs]
out={}
for k,v in h.items():
    for d,n in v[5].items():
        if k>n: continue
        dx,dy=vec(DIR[d]); px,py=-dy,dx
        mx,my=v[0]+dx*47.0,v[1]+dy*47.0
        gi=groups(mx,my,dx,dy,px,py,-12); go=groups(mx,my,dx,dy,px,py,12)
        best=None
        for c1,w1 in gi:
            for c2,w2 in go:
                if abs(c1-c2)<=34:
                    sc=abs(c1-c2)
                    if best is None or sc<best[0]: best=(sc,c1,c2)
        if not best: continue
        c=(best[1]+best[2])/2; x0,y0=mx+px*c,my+py*c
        vals=[];tot=g=0
        for y in range(int(y0)-24,int(y0)+25):
            for x in range(int(x0)-24,int(x0)+25):
                if 0<=x<Ww and 0<=y<Hh and math.hypot(x-x0,y-y0)<=24:
                    ds=abs((x-mx)*dx+(y-my)*dy)
                    if 5<=ds<=18:
                        if sk[y,x]: vals.append(dt[y,x])
                        if skd[y,x]: tot+=1; g+=grayish[y,x]
        out[(k,n)]=dict(c=c,dt=float(np.median(vals)) if vals else None,nsk=len(vals),gf=g/tot if tot else 0,tot=tot)
pickle.dump(out,open('pipe2.pkl','wb'))
print(len(out))
print(sorted(collections.Counter(int(v['dt']*2)/2 for v in out.values() if v['dt'] is not None).items()))
