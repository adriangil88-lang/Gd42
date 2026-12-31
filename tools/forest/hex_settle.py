#!/usr/bin/env python3
"""Ronda 74: clasificación INDEPENDIENTE hex a hex «¿hay edificios?» (village/buildings frente a clear) por fracción de píxeles gris/blanco (poco saturados, claros) en el 80 % interior del hex de allmaps.png.
Escribe tests/oracle/data/hex_settle.json (fracción por hex, 4 decimales; omitidos los < 0.005)."""
import json, math, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
rgb = np.array(Image.open('/tmp/vmfull/images/allmaps.png').convert('RGB')).astype(int); H, W = rgb.shape[:2]; s = W / 8350.0
hx = json.load(open('web/assets/hexes.json'))
d = [math.hypot(hx[q][0] - hx['W3.47'][0], hx[q][1] - hx['W3.47'][1]) for q in hx['W3.47'][5].values()]; AP = sum(d) / len(d) / 2
mx = rgb.max(2); mn = rgb.min(2); grey = ((mx - mn) < 28) & (mx > 110) & (mx < 235)
I = np.pad(grey.astype(np.int32).cumsum(0).cumsum(1), ((1, 0), (1, 0))); out = {}
for h in hx:
    x, y = hx[h][0] * s, hx[h][1] * s; r = int(0.8 * AP * s); x0, x1, y0, y1 = int(x - r), int(x + r), int(y - r), int(y + r)
    if x0 < 0 or y0 < 0 or x1 >= W or y1 >= H: continue
    v = (I[y1, x1] - I[y0, x1] - I[y1, x0] + I[y0, x0]) / float((x1 - x0) * (y1 - y0))
    if v >= 0.005: out[h] = round(float(v), 4)
json.dump({'nota': 'fracción de píxeles gris/blanco en el 80 % interior de cada hex (allmaps.png); tools/forest/hex_settle.py', 'fraccion': out}, open('tests/oracle/data/hex_settle.json', 'w'))
for T in (0.035, 0.04, 0.045, 0.05):
    D = [h for h in hx if hx[h][2] != 'woods' and h in out or (hx[h][2] in ('village', 'buildings'))]
    D = [h for h in hx if hx[h][2] != 'woods' and ((hx[h][2] in ('village', 'buildings')) != (out.get(h, 0) >= T))]
    print(T, len(D), sum(1 for h in D if hx[h][2] == 'clear'), sum(1 for h in D if hx[h][2] != 'clear'))
