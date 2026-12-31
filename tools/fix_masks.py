#!/usr/bin/env python3
"""Completa las máscaras de símbolos (trees.json) de los hexes de edificios donde map_half.jpg no detecta ningún icono
(iconos color arena/gris claro). Usa allmaps.png del vmod a resolución completa: contraste local frente a la mediana 31x31,
apertura 3x3 (quita líneas finas) y la misma rejilla de celdas de 6 px que build_trees.py."""
import json, sys, numpy as np
from PIL import Image
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS = None
CELL=6; R=54.24; NX=19; NY=16
im = np.asarray(Image.open(sys.argv[1] if len(sys.argv)>1 else '/tmp/vmfull/images/allmaps.png').convert('RGB')).astype(int)
H,W,_ = im.shape
hx = json.load(open('web/assets/hexes.json')); T = json.load(open('web/assets/trees.json')); M = T['masks']
def inhex(dx,dy):
    ax,ay=abs(dx),abs(dy); return ay<=R*0.8660254 and ax*0.8660254+ay*0.5<=R*0.8660254
fixed=[]
for k,v in hx.items():
    if v[2]!='buildings': continue
    old=int(M.get(k,'0'),16)
    x,y=int(round(v[0])),int(round(v[1])); r=80
    if x<r or y<r or x>W-r or y>H-r: continue
    sub=im[y-r:y+r+1,x-r:x+r+1]
    med=np.stack([ndi.median_filter(sub[...,c],size=31) for c in range(3)],-1)
    d=np.abs(sub-med).sum(-1)
    m=d>60
    m=ndi.binary_opening(m,structure=np.ones((7,7)))
    bits=0
    for j in range(NY):
        for i in range(NX):
            fx0=v[0]-NX*CELL/2+i*CELL; fy0=v[1]-NY*CELL/2+j*CELL; cx=fx0+CELL/2; cy=fy0+CELL/2
            if not inhex(cx-v[0],cy-v[1]) and not any(inhex(cx+ox-v[0],cy+oy-v[1]) for ox in(-CELL,CELL) for oy in(-CELL,CELL)): continue
            px0=int(fx0-(x-r)); py0=int(fy0-(y-r))
            if px0<0 or py0<0 or px0+CELL>2*r+1 or py0+CELL>2*r+1: continue
            if m[py0:py0+CELL,px0:px0+CELL].any(): bits|=1<<(j*NX+i)
    bits|=old
    if bits!=old: M[k]=format(bits,'x'); fixed.append(k)
json.dump(T,open('web/assets/trees.json','w'),separators=(',',':'))
print('máscaras completadas:',len(fixed),fixed)
