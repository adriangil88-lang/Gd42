# BR: caminos del mapa. Detecta los lados de hex cruzados por la línea marrón (184,152,96) y clasifica Trail (grueso) / Jungle Trail (fino) por el grosor.
import json, math, numpy as np, cv2, collections
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
a = np.array(Image.open('/home/claude/games_src/br/images/BR_map.png').convert('RGB')).astype(np.int16)
H = json.load(open('/home/claude/gd42/data_games/br/grid.json'))['hexes']
hx = json.load(open('/home/claude/gd42/web/assets/games/br/hexes.json'))
M = (np.abs(a - np.array((184, 152, 96))).sum(2) < 36).astype(np.uint8)
n, lab, st, cen = cv2.connectedComponentsWithStats(M, connectivity=8)
big = np.zeros(n, bool); big[1:] = st[1:, 4] >= 600       # solo componentes largos (la trama de selva sobre ladera son motas)
keep = big[lab].astype(np.uint8)
dist = cv2.distanceTransform(keep, cv2.DIST_L2, 3)
S = 2.0                                                    # grid.json está a media resolución
cx = {k: (v[0] * S, v[1] * S + 53) for k, v in H.items()}
dx = 81.406 * S; dy = 94.0 * S
side = dy / math.sqrt(3) * 1.0
out = {}
for k in hx:
    for d, nid in hx[k][5].items():
        if nid not in hx or k > nid: continue
        (x1, y1), (x2, y2) = cx[k], cx[nid]
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        vx, vy = x2 - x1, y2 - y1; L = math.hypot(vx, vy); nx, ny = vx / L, vy / L; tx, ty = -ny, nx      # tx,ty a lo largo del lado
        half = L / math.sqrt(3)                             # mitad del lado del hexágono (flat-top: lado = distancia entre centros / √3)
        best = 0; hit = False; thick = 0
        for t in np.linspace(-half, half, 41):
            px, py = mx + tx * t, my + ty * t
            # franja a ambos lados del lado (la línea blanca del hex tapa el centro)
            sa = [(px - nx * o, py - ny * o) for o in (6, 9, 12)]; sb = [(px + nx * o, py + ny * o) for o in (6, 9, 12)]
            fa = any(0 <= int(yy) < keep.shape[0] and 0 <= int(xx) < keep.shape[1] and keep[int(yy), int(xx)] for xx, yy in sa)
            fb = any(0 <= int(yy) < keep.shape[0] and 0 <= int(xx) < keep.shape[1] and keep[int(yy), int(xx)] for xx, yy in sb)
            if fa and fb:
                hit = True
                for xx, yy in sa + sb:
                    if 0 <= int(yy) < keep.shape[0] and 0 <= int(xx) < keep.shape[1]: thick = max(thick, dist[int(yy), int(xx)])
        if hit: out[k + '|' + nid] = round(float(thick), 1)
json.dump(out, open('/home/claude/gd42/data_games/br/trails_raw.json', 'w'), separators=(',', ':'))
old = set(json.load(open('/home/claude/gd42/data_games/br/terrain_roads.json'))['road_edges'])
mine = set(out)
canon = lambda e: '|'.join(sorted(e.split('|')))
old = {canon(e) for e in old}; mine = {canon(e) for e in mine}
print('detectados', len(mine), 'antiguos', len(old), 'comunes', len(old & mine), 'solo nuevos', len(mine - old), 'solo antiguos', len(old - mine))
print(collections.Counter(round(v) for v in out.values()))
