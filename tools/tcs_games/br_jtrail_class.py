# BR: clasifica los 77 lados de camino en Trail (grueso, con contorno oscuro) y Jungle Trail (línea fina de color tostado sin contorno)
# según TEC de BR (Trail 1/2/ot; Jungle Trail 2/P/ot). Métrica: proporción de píxeles oscuros pegados a la línea tostada en una ventana de 37×37 px del cruce.
import json, numpy as np, cv2, collections
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
a = np.array(Image.open('/home/claude/games_src/br/images/BR_map.png').convert('RGB')).astype(np.int16)
H = json.load(open('/home/claude/gd42/data_games/br/grid.json'))['hexes']
R = json.load(open('/home/claude/gd42/data_games/br/terrain_roads.json'))
old = R['road_edges']
M = (np.abs(a - np.array((184, 152, 96))).sum(2) < 36).astype(np.uint8)
dark = ((a.sum(2) < 260) & (a[..., 0] >= a[..., 2]) & (a[..., 0] - a[..., 2] < 70)).astype(np.uint8)
dk = cv2.dilate(M, np.ones((9, 9), np.uint8))
met = {}
for e in old:
    p, q = e.split('|'); (x1, y1), (x2, y2) = H[p], H[q]; X = int((x1 + x2) / 2 * 2); Y = int(((y1 + y2) / 2) * 2 + 53)
    win = (slice(Y - 18, Y + 19), slice(X - 18, X + 19)); tan = int(M[win].sum()); near = int((dark[win] & dk[win]).sum())
    met[e] = near / tan if tan >= 100 else None
cls = {e: (None if m is None else ('thin' if m < 0.5 else 'thick')) for e, m in met.items()}
byhex = collections.defaultdict(list)
for e in old:
    for h in e.split('|'): byhex[h].append(e)
for _ in range(6):                                  # propagar a los lados sin medida desde los vecinos de la misma cadena
    for e in old:
        if cls[e] is None:
            c = collections.Counter(cls[x] for h in e.split('|') for x in byhex[h] if x != e and cls[x])
            if c: cls[e] = 'thin' if c['thin'] > c['thick'] else 'thick'
for e in old:
    if cls[e] is None: cls[e] = 'thick'
    # la red fina (Jungle Trail) está al sur del claro (filas ≤ 21); los lados de la red norte con métrica baja son del Trail grueso (inspección visual del mapa)
    if cls[e] == 'thin' and max(int(h.split('.')[1]) for h in e.split('|')) > 21: cls[e] = 'thick'
R['jtrail_edges'] = sorted(e for e in old if cls[e] == 'thin')
R['trail_metric'] = {e: (None if m is None else round(m, 2)) for e, m in met.items()}
json.dump(R, open('/home/claude/gd42/data_games/br/terrain_roads.json', 'w'), separators=(',', ':'))
print(len(R['jtrail_edges']), 'jungle trail de', len(old)); print(R['jtrail_edges'])
