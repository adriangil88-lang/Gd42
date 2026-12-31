#!/usr/bin/env python3
"""Oráculo independiente de la posición del símbolo de bosque (TCS 8.1h). NO reutiliza build_trees.py: usa allmaps.png a resolución COMPLETA
(el motor usa map_half.jpg) y un criterio distinto (verde de copa, no oscuro/blanco). Para cada hex 'woods' compara, celda a celda (6 px del mapa
completo, la rejilla de trees.json), el mapa independiente con la máscara guardada. Escribe tests/oracle/data/forest_ledger.json."""
import json, sys, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
rgb = np.array(Image.open('/tmp/vmfull/images/allmaps.png').convert('RGB')).astype(int); H, W = rgb.shape[:2]
hx = json.load(open('web/assets/hexes.json')); T = json.load(open('web/assets/trees.json')); CELL, NX, NY = T['cell'], T['nx'], T['ny']
G = (rgb[..., 1] > rgb[..., 0] + 8) & (rgb[..., 1] > rgb[..., 2] + 15) & (rgb[..., 1] < 150)
s = W / 8350.0
def cells(hid):
    v = hx[hid]; x0 = v[0] - NX * CELL / 2.0; y0 = v[1] - NY * CELL / 2.0; out = 0
    for j in range(NY):
        for i in range(NX):
            px0 = int((x0 + i * CELL) * s); px1 = max(px0 + 1, int((x0 + (i + 1) * CELL) * s)); py0 = int((y0 + j * CELL) * s); py1 = max(py0 + 1, int((y0 + (j + 1) * CELL) * s))
            if px0 < 0 or py0 < 0 or px1 > W or py1 > H: continue
            if G[py0:py1, px0:px1].mean() > 0.15: out |= 1 << (j * NX + i)
    return out
def dil(b):
    o = b
    for d in (1, NX, -1, -NX, NX + 1, NX - 1, -NX + 1, -NX - 1): o |= (b << d) if d > 0 else (b >> -d)
    return o & ((1 << (NX * NY)) - 1)
import hashlib, random
def dilk(b, k):
    for _ in range(k): b = dil(b)
    return b
def shift(b, dx, dy):
    o = 0
    for j in range(NY):
        for i in range(NX):
            if (b >> (j * NX + i)) & 1:
                ii, jj = i + dx, j + dy
                if 0 <= ii < NX and 0 <= jj < NY: o |= 1 << (jj * NX + ii)
    return o
items = [(h, int(m, 16)) for h, m in T['masks'].items() if hx[h][2] == 'woods' and int(m, 16) != 0]
A = {h: cells(h) for h, _ in items}
tot = sum(bin(A[h]).count('1') for h, _ in items)
rec = {k: sum(bin(A[h] & dilk(b, k)).count('1') for h, b in items) / tot for k in (0, 1, 2, 3)}
random.seed(1); sub = items[:400]; st = sum(bin(A[h]).count('1') for h, _ in sub)
grid = {}
for dx in (-2, -1, 0, 1, 2):
    for dy in (-2, -1, 0, 1, 2): grid[f'{dx},{dy}'] = round(sum(bin(A[h] & shift(b, dx, dy)).count('1') for h, b in sub) / st, 4)
clear = random.sample([h for h, v in hx.items() if v[2] == 'clear'], 300)
out = {'trees_sha': hashlib.sha1(open('web/assets/trees.json', 'rb').read()).hexdigest(), 'woods_hexes': len(items), 'recall_by_dilation_cells': {str(k): round(v, 4) for k, v in rec.items()},
       'alignment_grid_recall': grid, 'mean_green_cells_woods': round(sum(bin(A[h]).count('1') for h, _ in items) / len(items), 2), 'mean_green_cells_clear': round(sum(bin(cells(h)).count('1') for h in clear) / 300, 2)}
json.dump(out, open('tests/oracle/data/forest_ledger.json', 'w'), indent=1); print(json.dumps(out)[:600])
