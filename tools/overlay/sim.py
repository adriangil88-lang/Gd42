import sys; sys.path.insert(0,'/tmp/ov')
import ov, numpy as np, collections
from scipy import ndimage as ndi
rng=np.random.default_rng(1)
H,W=ov.rgb.shape[:2]
def realstack(g):
    S,info=ov.stackfor(g); n,h,w,_=S.shape; L=S.mean(3)
    text=np.stack([ndi.binary_dilation(L[i]<70,iterations=3) for i in range(n)])
    return S,info,n,h,w,text
RS={g:realstack(g) for g in ('day','date')}
# regiones S limpias: x 3300..7000, y 200..5900 aprox (mapa S sin track) -> usar hexes con x<7000, y<5900 y x>3400
Sx=np.array([[v[0],v[1]] for h,v in ov.hx.items() if h[0]=='S'])
def pipeline(Sst,info,text,h,w,TH):
    n=Sst.shape[0]
    grid=np.stack([ov.gridmask(xi,yi,h,w) for xi,yi in info]); bad=text|grid
    B=np.nanmedian(np.where(bad[...,None],np.nan,Sst),0); B=np.where(np.isnan(B),np.nanmean(B),B)
    res=(Sst-B).mean(3); out=[]
    ys,xs=np.mgrid[0:h,0:w]
    for i,(xi,yi) in enumerate(info):
        r=res[i].copy(); r[bad[i]]=0
        sm=ndi.gaussian_filter(r,4)/np.maximum(ndi.gaussian_filter((~bad[i]).astype(float),4),0.3)
        lab,k=ndi.label(sm<-TH); bl=[]
        for j in range(1,k+1):
            if (lab==j).sum()<90: continue
            cy,cx=ndi.center_of_mass(lab==j); bl.append((xi+cx,yi+cy))
        for hn,v in ov.hx.items():
            if hn[0]!='S' or v[2] not in('clear','woods'): continue
            cx,cy=v[0]-xi,v[1]-yi
            if -40<cx<w+40 and -40<cy<h+40:
                va=int((((xs-cx)**2+(ys-cy)**2<=900)&~bad[i]).sum())
                if va>=500: out.append((v[2],va,sum(1 for x,y in bl if (x-v[0])**2+(y-v[1])**2<=34**2)))
    return out
def simulate(g,a,TH,trials,ret_std=False):
    S,info,n,h,w,text=RS[g]; res=[];stds=[]
    for t in range(trials):
        # nuevo conjunto de posiciones: usar las mismas posiciones de caja pero terreno de otro lugar -> sustituimos el contenido del mapa en esas coordenadas por terreno de un desplazamiento aleatorio
        dx=int(rng.integers(-3200,-800)); dy=int(rng.integers(-2800,-700))
        Sst=[]
        for (xi,yi) in info:
            T=ov.rgb[yi+dy:yi+dy+h,xi+dx:xi+dx+w]
            Sst.append(a*Bm[g]+(1-a)*T)
        Sst=np.stack(Sst)
        # las posiciones 'info' usadas para hex lookup deben corresponder al terreno desplazado: usar info desplazada
        info2=[(xi+dx,yi+dy) for xi,yi in info]
        res+=pipeline(Sst,info2,text,h,w,TH)
        if ret_std:
            grid=np.stack([ov.gridmask(x,y,h,w) for x,y in info2]); bad=text|grid
            B=np.nanmedian(np.where(bad[...,None],np.nan,Sst),0);stds.append(np.nanstd(np.where(bad,np.nan,(Sst-np.nan_to_num(B)).mean(3))))
    return res,stds
# Bm: color del overlay estimado desde reales
Bm={}
for g,(S,info,n,h,w,text) in RS.items():
    Bm[g]=np.nanmedian(np.where(text[...,None],np.nan,S),0); Bm[g]=np.where(np.isnan(Bm[g]),np.nanmean(Bm[g]),Bm[g])
if __name__=='__main__':
    g=sys.argv[1]
    for a in (0.6,0.7,0.8):
        r,sd=simulate(g,a,8,1,True); print(g,'a',a,'std res sim',round(float(np.mean(sd)),1))
