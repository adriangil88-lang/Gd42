#!/usr/bin/env python3
"""Ronda 75: clasificación INDEPENDIENTE lado a lado (hexside) «¿hay agua (river/stream)?»: se muestrean 9 puntos a lo largo del 80 % central de cada una de las ~19 000 aristas
entre hexes en allmaps.png a resolución completa y se cuenta cuántos tienen azul/turquesa (ventana 5x5). Escribe tests/oracle/data/edge_water.json (aristas con >=1 punto azul: fracción)."""
import json, math, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
rgb = np.array(Image.open('/tmp/vmfull/images/allmaps.png').convert('RGB')).astype(int); H, W = rgb.shape[:2]; s = W / 8350.0
hx = json.load(open('web/assets/hexes.json'))
d = [math.hypot(hx[q][0] - hx['W3.47'][0], hx[q][1] - hx['W3.47'][1]) for q in hx['W3.47'][5].values()]; AP = sum(d) / len(d) / 2; SIDE = 2 * AP / math.sqrt(3)
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]; blue = (b > r + 25) & (b >= g - 5) & (g > r + 5) & (b > 120)
seen = set(); out = {}; n = 0
for h, v in hx.items():
    for dn, q in v[5].items():
        key = tuple(sorted((h, q)))
        if key in seen or q not in hx: continue
        seen.add(key); n += 1
        cx, cy = (v[0] + hx[q][0]) / 2, (v[1] + hx[q][1]) / 2; dx, dy = hx[q][0] - v[0], hx[q][1] - v[1]; L = math.hypot(dx, dy); px, py = -dy / L, dx / L
        hit = tot = 0
        for t in np.linspace(-0.4, 0.4, 9):
            X, Y = int((cx + px * SIDE * t) * s), int((cy + py * SIDE * t) * s)
            if 2 <= X < W - 2 and 2 <= Y < H - 2: tot += 1; hit += 1 if blue[Y - 2:Y + 3, X - 2:X + 3].any() else 0
        if tot and hit: out['|'.join(key)] = round(hit / tot, 2)
json.dump({'nota': 'fracción de puntos azules (9 muestras por arista); omitidas las aristas con 0; tools/forest/edge_water.py', 'aristas': n, 'azul': out}, open('tests/oracle/data/edge_water.json', 'w'))
print(n, len(out))
