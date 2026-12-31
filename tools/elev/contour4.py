import json,numpy as np,collections
from scipy import ndimage as ndi
c=np.load('/tmp/cmask.npy');H,W=c.shape
hx=json.load(open('web/assets/hexes.json'));el=json.load(open('web/assets/elev.json'))
d=ndi.binary_dilation(c,iterations=3)
def crossings(a,b):
    x0,y0=hx[a][:2];x1,y1=hx[b][:2];n=int(max(abs(x1-x0),abs(y1-y0)))
    prev=False;cnt=0
    for i in range(8,n-7):
        t=i/n;x=int(x0+(x1-x0)*t);y=int(y0+(y1-y0)*t)
        v=bool(0<=x<W and 0<=y<H and d[y,x])
        if v and not prev: cnt+=1
        prev=v
    return cnt
bad=[];st=collections.Counter()
for k,v in hx.items():
    for dr,nb in v[5].items():
        if nb in hx and k<nb and k in el and nb in el:
            n=crossings(k,nb);D=abs(el[k][0]-el[nb][0])
            lo=10*(n-1);hi=10*(n+1)
            ok=(D<=hi)
            st[(min(n,3),D>10*n+10)]+=1
            if D>hi: bad.append((k,nb,n,D))
print(st,len(bad))
json.dump(bad,open('/tmp/elbad4.json','w'))
cnt=collections.Counter()
for k,nb,n,D in bad: cnt[k]+=1;cnt[nb]+=1
print(cnt.most_common(30))
