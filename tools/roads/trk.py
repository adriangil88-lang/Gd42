import numpy as np,json,sys
from scipy import ndimage as ndi
ol=np.load('ol.npy');H,W=ol.shape
h=json.load(open('/home/claude/gd42/web/assets/hexes.json'))
J=json.load(open('/home/claude/gd42/tools/roads/roads_final.json'))
def samp(x,y):
    xi=int(round(x));yi=int(round(y));return bool(ol[yi,xi]) if 0<=xi<W and 0<=yi<H else False
def prof(c,pr,half=14):
    return np.array([samp(*(c+t*pr)) for t in np.arange(-half,half+.5,.5)],int)
def grp_at(p,half=14):
    lab,n=ndi.label(p)
    if n==0:return None
    sl=[np.where(lab==i)[0] for i in range(1,n+1)];mid=len(p)//2
    ctr=min(range(n),key=lambda i:abs(sl[i].mean()-mid))
    if abs(sl[ctr].mean()-mid)>12:return None   # >6px lejos
    grp=[ctr]
    for i in range(n):
        if i!=ctr and min(abs(sl[i].mean()-sl[g].mean()) for g in grp)<=22:grp.append(i)
    grp.sort(key=lambda i:sl[i][0])
    lo=sl[grp[0]][0];hi=sl[grp[-1]][-1]
    gaps=[sl[grp[k+1]][0]-sl[grp[k]][-1]-1 for k in range(len(grp)-1)]
    return (lo+hi)/2.0-mid,len(grp),(max(gaps)/2.0 if gaps else 0.0),(hi-lo+1)/2.0
def trace(a,b,steps=26,st=3.0):
    A=np.array(h[a][:2],float);B=np.array(h[b][:2],float);M=(A+B)/2;ab=(B-A)/np.linalg.norm(B-A);sd=np.array([-ab[1],ab[0]])
    # punto de cruce: máximo de máscara en la hexside
    best=None
    for u in np.arange(-27,27.5,1):
        p=M+u*sd
        for d in (-4,0,4):
            q=p+d*ab
            if samp(*q):
                s=sum(samp(*(q+t*ab)) for t in range(-6,7))
                if best is None or s>best[0] or (s==best[0] and abs(u)<abs(best[1])):best=(s,u,q)
    if best is None:return None
    q0=best[2];out={}
    for sign in (1,-1):
        c=q0.copy();d=sign*ab.copy();rec=[]
        for i in range(steps):
            pr=np.array([-d[1],d[0]])
            g=grp_at(prof(c+d*st,pr))
            if g is None:break
            off,n,gap,ext=g;cn=c+d*st+pr*off
            nd=cn-c;nd/=np.linalg.norm(nd);d=0.6*d+0.4*nd;d/=np.linalg.norm(d)
            c=cn;rec.append((n,gap,ext))
        out[sign]=rec
    return out
def summ(o):
    if o is None:return None
    r=[]
    for s in (1,-1):
        rec=o[s]
        if len(rec)<4:r.append((len(rec),None,None));continue
        dbl=np.mean([x[1]>=1.5 and x[0]>=2 for x in rec]);ext=np.median([x[2] for x in rec])
        r.append((len(rec),round(float(dbl),2),float(ext)))
    return r
if __name__=='__main__':
    import random;random.seed(1)
    for T in ('secondary','trail'):
        ks=[k for k,t in J.items() if t==T];random.shuffle(ks);vals=[]
        for k in ks[:150]:
            a,b=k.split('|');s=summ(trace(a,b))
            if s:vals+= [x[1] for x in s if x[1] is not None]
        print(T,len(vals),np.percentile(vals,[10,25,50,75,90]))
