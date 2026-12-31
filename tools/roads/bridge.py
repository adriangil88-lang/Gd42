import numpy as np,cv2,math,pickle
from scipy.spatial import cKDTree
from scipy import ndimage as ndi
sk=np.load('sk2.npy'); Hh,Ww=sk.shape
k=np.ones((3,3),np.uint8); k[1,1]=0
nb=cv2.filter2D(sk.astype(np.uint8),-1,k,borderType=cv2.BORDER_CONSTANT)
ys,xs=np.where(sk&(nb==1)); ends=list(zip(xs,ys))
pys,pxs=np.where(sk); pts=np.stack([pxs,pys],1); tree=cKDTree(pts)
lab,n=ndi.label(sk,structure=np.ones((3,3)))
print('endpoints',len(ends),'components',n)
added=[]
bsk=sk.copy().astype(np.uint8)
for (ex,ey) in ends:
    idx=tree.query_ball_point([ex,ey],12)
    loc=pts[idx]
    # sólo píxeles de la misma componente conectados localmente
    same=[p for p in loc if lab[p[1],p[0]]==lab[ey,ex]]
    if len(same)<6: continue
    same=np.array(same,float); c=same.mean(0); d=np.array([ex,ey])-c; nrm=np.hypot(*d)
    if nrm<2: continue
    d/=nrm
    cand=tree.query_ball_point([ex,ey],70)
    best=None
    for ci in cand:
        px,py=pts[ci]
        v=np.array([px-ex,py-ey],float); dist=np.hypot(*v)
        if dist<8: continue
        if lab[py,px]==lab[ey,ex] and dist<60: continue   # misma carretera: ignorar
        cosang=(v@d)/dist
        if cosang<0.80: continue
        lat=abs(v[0]*d[1]-v[1]*d[0])
        if lat>14: continue
        sc=dist*(2-cosang)
        if best is None or sc<best[0]: best=(sc,px,py,dist)
    if best:
        cv2.line(bsk,(int(ex),int(ey)),(int(best[1]),int(best[2])),1,1); added.append(((int(ex),int(ey)),(int(best[1]),int(best[2])),best[3]))
print('puentes',len(added))
np.save('bsk.npy',bsk>0); pickle.dump(added,open('bridges_added.pkl','wb'))
