from PIL import Image
import numpy as np, json, re
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS=None
rgb=np.array(Image.open('/tmp/vmfull/images/allmaps.png').convert('RGB')).astype(float)
hx=json.load(open('/home/claude/gd42/web/assets/hexes.json'))
Sx=np.array([[v[0],v[1]] for h,v in hx.items() if h[0]=='S'])
lat=lambda k:7012+70.6*k
groups={'day':[],'night':[],'date':[]}
for k in range(0,18):
    for (y0,y1) in ((6134,6201),(6346,6414)):
        if y0==6134 and k<=5 or (y0==6346 and k<=5): groups['night'].append((lat(k),y0,y1))
        elif k>=8 or (y0==6134 and k>=7): groups['day'].append((lat(k),y0,y1))
for i in range(6): groups['date'].append((7582+100.9*i,6222,6320))
def stackfor(g):
    rects=groups[g]; W=int(70.6-8) if g!='date' else 94; out=[];info=[]
    for (x0,y0,y1) in rects:
        xi=int(round(x0))+5; yi=y0+3; h=y1-y0-6
        out.append(rgb[yi:yi+h,xi:xi+W]); info.append((xi,yi))
    hmin=min(o.shape[0] for o in out); out=[o[:hmin] for o in out]
    return np.stack(out),info
def gridmask(xi,yi,h,w):
    ys,xs=np.mgrid[yi:yi+h,xi:xi+w]
    P=np.stack([xs.ravel(),ys.ravel()],1).astype(float)
    sel=Sx[(Sx[:,0]>xi-120)&(Sx[:,0]<xi+w+120)&(Sx[:,1]>yi-120)&(Sx[:,1]<yi+h+120)]
    d=np.sqrt(((P[:,None,:]-sel[None])**2).sum(2)); d.sort(1)
    # hexes planos: frontera donde |d2-d1| pequeño (aprox bisectriz)
    return ((d[:,1]-d[:,0])<7).reshape(h,w)
