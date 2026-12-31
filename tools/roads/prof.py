import numpy as np,json,pickle
from scipy import ndimage as ndi
ol=np.load('ol.npy');H,W=ol.shape
h=json.load(open('/home/claude/gd42/web/assets/hexes.json'))
fin=pickle.load(open('final4.pkl','rb'))
def samp(x,y):
    xi=int(round(x));yi=int(round(y))
    return bool(ol[yi,xi]) if 0<=xi<W and 0<=yi<H else False
def clusters(pts):
    pts=sorted(pts);cl=[];
    for p in pts:
        if cl and p-cl[-1][-1]<=12: cl[-1].append(p)
        else: cl.append([p])
    return cl
def analyse(a,b):
    A=np.array(h[a][:2]);B=np.array(h[b][:2]);M=(A+B)/2;ab=(B-A)/np.linalg.norm(B-A);sd=np.array([-ab[1],ab[0]])
    def strip(d):
        pts=[u for u in np.arange(-30,30.5,1) if samp(*(M+d*ab+u*sd))]
        return clusters(pts)
    cp=strip(12);cm=strip(-12)
    if not cp or not cm: return None
    # pair clusters by nearest centers
    best=None
    for c1 in cp:
        for c2 in cm:
            m1=np.mean(c1);m2=np.mean(c2)
            if best is None or abs(m1-m2)<best[0]: best=(abs(m1-m2),m1,m2)
    _,m1,m2=best
    P1=M+12*ab+m1*sd;P2=M-12*ab+m2*sd
    c0=(P1+P2)/2;dr=(P1-P2);dr/=np.linalg.norm(dr);pr=np.array([-dr[1],dr[0]])
    votes=[]
    for s in (-22,-17,-12,12,17,22):
        cen=c0+s*dr
        prof=np.array([samp(*(cen+t*pr)) for t in np.arange(-14,14.5,0.5)],int)
        # runs
        lab,n=ndi.label(prof)
        if n==0: continue
        # keep run nearest center
        idx=[(abs(np.where(lab==i)[0].mean()-28),i) for i in range(1,n+1)];
        sl=[np.where(lab==i)[0] for i in range(1,n+1)]
        # merge runs: determine cluster around nearest run, join runs whose gap <=9 (4.5px)
        ctr=min(range(n),key=lambda i:abs(sl[i].mean()-28))
        grp=[ctr]
        for i in range(n):
            if i!=ctr and min(abs(sl[i].mean()-sl[g].mean()) for g in grp)<=22: grp.append(i)
        grp.sort(key=lambda i:sl[i][0])
        ext=(sl[grp[-1]][-1]-sl[grp[0]][0]+1)/2.0
        gaps=[sl[grp[k+1]][0]-sl[grp[k]][-1]-1 for k in range(len(grp)-1)]
        votes.append((len(grp),ext,max(gaps)/2.0 if gaps else 0))
    return votes
if __name__=='__main__':
    res={}
    for e,t in fin.items():
        try: res[e]=analyse(*e)
        except Exception as ex: res[e]=None
    pickle.dump(res,open('prof.pkl','wb'))
    import collections
    st=collections.defaultdict(list)
    for e,v in res.items():
        if not v: continue
        k=np.median([x[0] for x in v]);g=np.median([x[2] for x in v]);ex=np.median([x[1] for x in v]);st[fin[e]].append((k,g,ex))
    for t,l in st.items():
        l=np.array(l);print(t,len(l),'runs',np.percentile(l[:,0],[10,50,90]),'gap',np.percentile(l[:,1],[10,25,50,75,90]),'ext',np.percentile(l[:,2],[10,50,90]))
    print('none',sum(1 for v in res.values() if not v))
