import sys; sys.path.insert(0,'/tmp/ov')
import sim, ov, numpy as np
from scipy import ndimage as ndi
TS=(4,6,8,10)
RTH=15
def feat_pipeline(Sst,info,text,h,w,keys):
    grid=np.stack([ov.gridmask(xi,yi,h,w) for xi,yi in info]); bad=text|grid
    B=np.nanmedian(np.where(bad[...,None],np.nan,Sst),0); B=np.where(np.isnan(B),np.nanmean(B),B)
    res3=Sst-B; res=res3.mean(3); out=[]; ys,xs=np.mgrid[0:h,0:w]
    br=ndi.gaussian_filter((res3[...,2]-res3[...,0]),(0,2,2))
    river=ndi.binary_dilation(br>RTH,iterations=5,border_value=0) if False else np.stack([ndi.binary_dilation(br[i]>RTH,iterations=5) for i in range(len(br))])
    bad=bad|river
    for i,(xi,yi) in enumerate(info):
        r=res[i].copy(); r[bad[i]]=0
        sm=ndi.gaussian_filter(r,4)/np.maximum(ndi.gaussian_filter((~bad[i]).astype(float),4),0.3)
        for hn,v in ov.hx.items():
            if hn[0]!='S': continue
            if keys is None and v[2] not in('clear','woods'): continue
            if keys is not None and hn not in keys: continue
            cx,cy=v[0]-xi,v[1]-yi
            if -40<cx<w+40 and -40<cy<h+40:
                m=((xs-cx)**2+(ys-cy)**2<=900)&~bad[i]; va=int(m.sum())
                if va>=500: out.append((hn,v[2],va,[float((sm[m]<-T).mean()) for T in TS]))
    return out
def simulate(g,a,trials):
    S,info,n,h,w,text=sim.RS[g]; res=[]
    for t in range(trials):
        dx=int(sim.rng.integers(-3200,-800)); dy=int(sim.rng.integers(-2800,-700))
        Sst=np.stack([a*sim.Bm[g]+(1-a)*ov.rgb[yi+dy:yi+dy+h,xi+dx:xi+dx+w] for xi,yi in info]); info2=[(xi+dx,yi+dy) for xi,yi in info]
        res+=feat_pipeline(Sst,info2,text,h,w,None)
    return res
if __name__=='__main__':
    a=float(sys.argv[1])
    unc=['S54.01','S55.02','S55.03','S56.01','S56.02','S57.02','S58.01']
    for g in ('day','date'):
        S,info,n,h,w,text=sim.RS[g]; real=[x for x in feat_pipeline(S,info,text,h,w,unc)]
        s=simulate(g,a,50)
        for hn,cls,va,f in real:
            sel=[x for x in s if 0.85*va<=x[2]<=1.15*va]; cl=[x for x in sel if x[1]=='clear']; wd=[x for x in sel if x[1]=='woods']
            outs=[]
            for k,T in enumerate(TS):
                pc=np.mean([x[3][k]>=f[k] for x in cl]); pw=np.mean([x[3][k]>=f[k] for x in wd])
                outs.append('T%d f=%.3f Pc=%.3f Pw=%.3f'%(T,f[k],pc,pw))
            print(hn,g,va,'n',len(cl),len(wd),' | '.join(outs))
