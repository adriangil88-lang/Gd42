#!/usr/bin/env python3
"""Ronda 74: clasificación INDEPENDIENTE hex a hex (6430) «¿hay copa de bosque?» a partir de allmaps.png a resolución completa (criterio de verde de forest_independent.py).
Escribe tests/oracle/data/hex_green.json: nº de celdas verdes por hex (sólo hexes con >=1) y el sha de hexes.json no incluido (el oráculo compara contra el hexes.json actual)."""
import json, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
rgb = np.array(Image.open('/tmp/vmfull/images/allmaps.png').convert('RGB')).astype(int); H, W = rgb.shape[:2]
hx = json.load(open('web/assets/hexes.json')); T = json.load(open('web/assets/trees.json')); CELL, NX, NY = T['cell'], T['nx'], T['ny']
G = (rgb[..., 1] > rgb[..., 0] + 8) & (rgb[..., 1] > rgb[..., 2] + 15) & (rgb[..., 1] < 150)
s = W / 8350.0
# imagen integral para contar rápido: fracción verde por celda
I = np.pad(G.astype(np.int32).cumsum(0).cumsum(1), ((1, 0), (1, 0)))
def frac(px0, py0, px1, py1): return (I[py1, px1] - I[py0, px1] - I[py1, px0] + I[py0, px0]) / float((px1 - px0) * (py1 - py0))
import math
nb=hx['W1.01'][5]; a=hx['W2.54'] if False else None
# apotema: mitad de la distancia entre centros de vecinos
d=[]
for k,q in list(hx['W3.47'][5].items()): d.append(math.hypot(hx[q][0]-hx['W3.47'][0],hx[q][1]-hx['W3.47'][1]))
AP=sum(d)/len(d)/2.0; R_IN=0.9*AP
out = {}
for hid, v in hx.items():
    x0 = v[0] - NX * CELL / 2.0; y0 = v[1] - NY * CELL / 2.0; n = 0
    for j in range(NY):
        for i in range(NX):
            px0 = int((x0 + i * CELL) * s); px1 = max(px0 + 1, int((x0 + (i + 1) * CELL) * s)); py0 = int((y0 + j * CELL) * s); py1 = max(py0 + 1, int((y0 + (j + 1) * CELL) * s))
            if px0 < 0 or py0 < 0 or px1 > W or py1 > H: continue
            cx = x0 + (i + .5) * CELL - v[0]; cy = y0 + (j + .5) * CELL - v[1]
            if math.hypot(cx, cy) > R_IN: continue   # sólo celdas DENTRO del hex (no el solapamiento con los vecinos)
            if frac(px0, py0, px1, py1) > 0.15: n += 1
    out[hid] = n
json.dump(out, open('/tmp/hex_green_all.json', 'w'))
import collections
for cls in ('woods', 'clear', 'village', 'buildings'):
    a = np.array([out[h] for h in hx if hx[h][2] == cls]); print(cls, len(a), 'media', round(a.mean(), 2), 'pcts', np.percentile(a, [1, 5, 25, 50, 75, 95, 99]).round(1).tolist())
