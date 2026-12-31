import json, math, numpy as np, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
rgb=np.array(Image.open('/tmp/vmfull/images/allmaps.png').convert('RGB')).astype(np.int32); H,W=rgb.shape[:2]; s=W/8350.0
hx=json.load(open('web/assets/hexes.json'))
yl=rgb[:,:,0]+rgb[:,:,1]-2*rgb[:,:,2]
seen=set(); out={}
for h,v in hx.items():
    for dn,q in v[5].items():
        k='|'.join(sorted((h,q)))
        if k in seen or q not in hx: continue
        seen.add(k)
        x0,y0,x1,y1=v[0],v[1],hx[q][0],hx[q][1]; cx,cy=(x0+x1)/2,(y0+y1)/2; dx,dy=x1-x0,y1-y0; L=math.hypot(dx,dy); ux,uy=dx/L,dy/L
        px,py=-uy,ux  # a lo largo del lado
        vals=[]
        for t in np.linspace(-14,14,15):          # recorre el lado (px)
            for o in (-6,6):                        # a ambos lados de la línea del hex, sin pisarla
                X=int((cx+px*t+ux*o)*s); Y=int((cy+py*t+uy*o)*s)
                if 0<=X<W and 0<=Y<H: vals.append(yl[Y,X])
        if not vals: continue
        # fondo local: mediana de anillo a 30px
        bg=[]
        for a in range(8):
            X=int((cx+30*math.cos(a*.785))*s); Y=int((cy+30*math.sin(a*.785))*s)
            if 0<=X<W and 0<=Y<H: bg.append(yl[Y,X])
        out[k]=round(float(np.percentile(vals,90)-(np.median(bg) if bg else 0)),1)
json.dump({'aristas':len(out),'score':out},open('tests/oracle/data/edge_road.json','w'),separators=(',',':'))
print(len(out))
