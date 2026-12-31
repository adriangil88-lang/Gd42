import json,numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
im=np.asarray(Image.open('/tmp/vmfull/images/allmaps.png').convert('RGB')).astype(float)
H,W,_=im.shape
hx=json.load(open('web/assets/hexes.json'));el=json.load(open('web/assets/elev.json'))
yy,xx=np.mgrid[-14:15,-14:15];m=xx**2+yy**2<=14**2
rows=[]
for k,v in hx.items():
    if k not in el: continue
    x,y=int(round(v[0])),int(round(v[1]))
    if x<20 or y<20 or x>W-20 or y>H-20: continue
    p=im[y-14:y+15,x-14:x+15][m]
    # descartar blancos/oscuros (texto, líneas, símbolos)
    s=p.sum(1);ok=(s>300)&(s<700)&((p.max(1)-p.min(1))>20)
    if ok.sum()<80: continue
    q=np.median(p[ok],0)
    rows.append((k,el[k][0],*q))
a=np.array([r[1:] for r in rows]);ks=[r[0] for r in rows]
np.save('/tmp/tint.npy',a);json.dump(ks,open('/tmp/tintk.json','w'))
E=a[:,0]
for i,nm in enumerate('RGB'):
    print(nm,np.corrcoef(E,a[:,i+1])[0,1].round(3))
print('r-b',np.corrcoef(E,a[:,1]-a[:,3])[0,1].round(3),'g-r',np.corrcoef(E,a[:,2]-a[:,1])[0,1].round(3), len(a))
