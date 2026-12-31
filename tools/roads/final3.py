import pickle,json,math,collections,numpy as np,cv2
from ov2 import h,P
def K(a,b): return (a,b) if a<b else (b,a)
out=pickle.load(open('cross2.pkl','rb'))
old={K(*k) for k in P}
dt=np.load('dt.npy'); sk=np.load('sk.npy'); bsk=np.load('bsk.npy'); Hh,Ww=bsk.shape
s=54.27
DIR={'N':90,'NE':30,'SE':-30,'S':-90,'SW':-150,'NW':150}
dirof={}
for k,v in h.items():
    for d,n in v[5].items(): dirof[(k,n)]=d
def corner(cx,cy,a): r=math.radians(a); return (cx+s*math.cos(r),cy-s*math.sin(r))
def crosspt(k):
    a,b=k; d=dirof[(a,b)]; c1=corner(h[a][0],h[a][1],DIR[d]-30); c2=corner(h[a][0],h[a][1],DIR[d]+30)
    pts=[]
    for t in np.linspace(0.12,0.88,40):
        x=int(round(c1[0]+(c2[0]-c1[0])*t)); y=int(round(c1[1]+(c2[1]-c1[1])*t))
        if 0<=x<Ww and 0<=y<Hh and bsk[max(0,y-1):y+2,max(0,x-1):x+2].any(): pts.append((x,y))
    return pts[len(pts)//2] if pts else None
T0=pickle.load(open('final2.pkl','rb'))
T=dict(T0)
cl=pickle.load(open('/tmp/rx/pipe2.pkl','rb'))
rank={'trail':0,'secondary':1}
added=0
for k in out:
    if k in T: continue
    if out[k]<2 or out[k]>8: continue
    p=crosspt(k)
    if not p: continue
    vals=[]
    for y in range(p[1]-22,p[1]+23):
        for x in range(p[0]-22,p[0]+23):
            if 0<=x<Ww and 0<=y<Hh and sk[y,x] and math.hypot(x-p[0],y-p[1])<=22: vals.append(dt[y,x])
    t='unk' if len(vals)<4 else ('secondary' if np.median(vals)>=5.0 else 'trail')
    T[k]=t; added+=1
print('añadidos',added)
def inbox(x,y):
    return (0<=x<=780 and y>=6150) or (3300<=x<=4000 and y<=520) or (7600<=x and y>=5780)
for k in [k for k in T if inbox(*h[k[0]][:2]) or inbox(*h[k[1]][:2])]: del T[k]
def hc():
    m=collections.defaultdict(list)
    for k in T: m[k[0]].append(k); m[k[1]].append(k)
    return m
for it in range(30):
    m=hc(); ch=0
    for hx,ks in m.items():
        if len(ks)!=2: continue
        ts=[T[k] for k in ks]
        if 'primary' in ts: continue
        known=[t for t in ts if t!='unk']
        if not known: continue
        best=max(known,key=lambda t:rank[t])
        for k in ks:
            if T[k]!=best: T[k]=best; ch+=1
    if not ch: break
print(collections.Counter(T.values()))
pickle.dump(T,open('final3.pkl','wb'))
