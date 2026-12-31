import json,math,pickle,numpy as np,cv2
from ov2 import h,P
bsk=np.load('bsk.npy'); Hh,Ww=bsk.shape
dil=cv2.dilate(bsk.astype(np.uint8),np.ones((3,3),np.uint8))>0
s=54.27
DIR={'N':90,'NE':30,'SE':-30,'S':-90,'SW':-150,'NW':150}
def corner(cx,cy,a): r=math.radians(a); return (cx+s*math.cos(r),cy-s*math.sin(r))
out={}
for k,v in h.items():
    for d,n in v[5].items():
        if k>n: continue
        a=DIR[d]; c1=corner(v[0],v[1],a-30); c2=corner(v[0],v[1],a+30)
        hit=0
        for t in np.linspace(0.12,0.88,40):
            x=int(round(c1[0]+(c2[0]-c1[0])*t)); y=int(round(c1[1]+(c2[1]-c1[1])*t))
            if 0<=x<Ww and 0<=y<Hh and dil[y,x]: hit+=1
        if hit: out[(k,n)]=hit
pickle.dump(out,open('cross2.pkl','wb'))
old={tuple(sorted(k)) for k in P}
new=set(out)
print(len(old),len(new),len(old&new),len(new-old),len(old-new))
