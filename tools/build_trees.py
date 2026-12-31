#!/usr/bin/env python3
"""Extrae del mapa (map_half.jpg) las máscaras de símbolos de bosque/edificios de cada hex (TCS 8.1h: «los símbolos bloquean la LOS
solo si la LOS los cruza o toca»). Celdas de 6 px de mapa completo; bit=1 si la celda contiene píxeles de símbolo."""
import json, numpy as np
from PIL import Image
CELL = 6; R = 54.24; NX = 19; NY = 16
im = Image.open('web/assets/map_half.jpg').convert('RGB'); a = np.asarray(im).astype(int); H, W = a.shape[:2]; s = W / 8350.0
mx = a.max(2); mn = a.min(2); sat = (mx - mn) / (mx + 1.0); lum = a.mean(2)
m = (((sat < 0.12) & ((lum < 130) | (lum > 215))) | (lum < 95))
def erode(b):
    p = np.pad(b, 1, constant_values=False); o = b.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1): o &= p[1 + dy:1 + dy + b.shape[0], 1 + dx:1 + dx + b.shape[1]]
    return o
def dilate(b):
    p = np.pad(b, 1, constant_values=False); o = b.copy()
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1): o |= p[1 + dy:1 + dy + b.shape[0], 1 + dx:1 + dx + b.shape[1]]
    return o
m = dilate(erode(m))                       # apertura 3x3: elimina texto, líneas blancas de límites, puntos de carretera
hx = json.load(open('web/assets/hexes.json')); out = {}
def inhex(dx, dy):
    ax, ay = abs(dx), abs(dy); return ay <= R * 0.8660254 and ax * 0.8660254 + ay * 0.5 <= R * 0.8660254
for hid, v in hx.items():
    if v[2] not in ('woods', 'buildings'): continue
    x0 = v[0] - NX * CELL / 2.0; y0 = v[1] - NY * CELL / 2.0; bits = 0
    for j in range(NY):
        for i in range(NX):
            fx0 = x0 + i * CELL; fy0 = y0 + j * CELL; cx = fx0 + CELL / 2.0; cy = fy0 + CELL / 2.0
            if not inhex(cx - v[0], cy - v[1]) and not any(inhex(cx + ox - v[0], cy + oy - v[1]) for ox in (-CELL, CELL) for oy in (-CELL, CELL)): continue
            px0, px1 = int(fx0 * s), max(int(fx0 * s) + 1, int((fx0 + CELL) * s)); py0, py1 = int(fy0 * s), max(int(fy0 * s) + 1, int((fy0 + CELL) * s))
            if px0 < 0 or py0 < 0 or px1 > W or py1 > H: continue
            if m[py0:py1, px0:px1].any(): bits |= 1 << (j * NX + i)
    out[hid] = format(bits, 'x')
json.dump({'cell': CELL, 'nx': NX, 'ny': NY, 'masks': out}, open('web/assets/trees.json', 'w'), separators=(',', ':'))
print(len(out), 'hexes', sum(1 for v in out.values() if v == '0'), 'sin símbolos')
