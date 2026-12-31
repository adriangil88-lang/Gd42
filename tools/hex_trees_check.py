#!/usr/bin/env python3
"""Oráculo de píxeles (allmaps.png del vmod) con calibración por TRASPLANTE DE MÁSCARA.
Para un hex objetivo se toma su máscara visible (hexágono de radio 44 sin cajas de la tabla de turnos ni píxeles grises del logo) y se cuenta
el «verde copa» observado. Esa MISMA máscara se traslada a todos los hexes conocidos clear/woods (N y S, lejos de cajas) para obtener
P(>=obs | clear) y P(>=obs | woods) empíricas; razón de verosimilitud LR = P(>=obs|woods)/P(>=obs|clear) (o P(0|woods)/P(0|clear) si obs=0).
Uso: hex_trees_check.py [--ref HEX...] HEX... ; imprime obs, P, LR y veredicto (woods si LR>=20, clear si LR<=1/20, si no INDETERMINADO)."""
import sys, json, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
rgb=np.array(Image.open('/tmp/vmfull/images/allmaps.png').convert('RGB')).astype(int); H,W=rgb.shape[:2]
hx=json.load(open('web/assets/hexes.json'))
G=(rgb[...,1]>rgb[...,0]+8)&(rgb[...,1]>rgb[...,2]+15)&(rgb[...,1]<150); Gr=(abs(rgb[...,0]-rgb[...,1])<14)&(abs(rgb[...,1]-rgb[...,2])<14)
box=np.zeros((H,W),bool)
for k in range(18):   # cajas de la tabla de turnos (mapa S): 2 filas de 70,6 px de paso, 6 cajas de fecha de 100,9 px
    for y0,y1 in ((6134,6201),(6346,6414)): x0=int(7012+70.6*k); box[y0-4:y1+4,x0-4:x0+75]=True
for i in range(6): x0=int(7582+100.9*i); box[6218:6324,x0-4:x0+105]=True
box[6200:6350,7005:7090]=True
R=44
def mask(h):
    cx,cy=hx[h][0],hx[h][1]; x0,y0=int(round(cx))-R,int(round(cy))-R
    ys,xs=np.mgrid[0:2*R+1,0:2*R+1]; m=(xs-R)**2+(ys-R)**2<=R*R; sl=(slice(y0,y0+2*R+1),slice(x0,x0+2*R+1))
    return m&~box[sl]&~Gr[sl], G[sl], sl
unc=set(sys.argv[1:])
cal=[(h,v[2],int(round(v[0])),int(round(v[1]))) for h,v in hx.items() if v[2] in('clear','woods') and 100<v[0]<W-100 and 100<v[1]<H-100
     and not(7000<v[0]<8300 and 6050<v[1]<6480) and h not in unc and h not in('N3.34','N4.31','N4.32','N5.31','N5.32','N5.34')]
for t in sys.argv[1:]:
    m,g,sl=mask(t); obs=int((g&m).sum()); nv=int(m.sum()); cl=[];wd=[]
    for h,c,x,y in cal:
        s2=(slice(y-R,y+R+1),slice(x-R,x+R+1)); gc=int((G[s2]&m&~Gr[s2]).sum()); (cl if c=='clear' else wd).append(gc)
    cl=np.array(cl);wd=np.array(wd)
    pc=(cl>=obs).mean() if obs>0 else (cl==0).mean(); pw=(wd>=obs).mean() if obs>0 else (wd==0).mean()
    lr=(pw/max(pc,1/len(cl))); v='woods' if lr>=20 else ('clear' if lr<=0.05 else 'INDETERMINADO')
    print(f'{t} visibles {nv} verde {obs} P(clear)={pc:.4f} P(woods)={pw:.3f} LR(woods:clear)={lr:.1f} -> {v}')
