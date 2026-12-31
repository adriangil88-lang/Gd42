# Shingle de Omaha: lados de hex con guijarros blancos (densidad de píxeles de guijarro junto al punto medio del lado).
import json, math, collections, numpy as np, cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
D = '/home/claude/gd42/data_games/omaha/'
im = Image.open('/home/claude/games_src/omaha/images/Map-Omaha.png').convert('RGB')
a = np.array(im.crop((0, 0, 8329, 1700))).astype(int)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
peb = ((r > 238) & (g > 238) & (b > 222) & (b < 250)).astype(np.uint8)   # blanco/gris claro del guijarro (el fondo es 239,236,212)
peb = (((r > 240) & (g > 240) & (b > 226)).astype(np.uint8))
integ = cv2.integral(peb)
def dens(x, y, R=14):
    x0, x1, y0, y1 = int(max(0, x-R)), int(min(8328, x+R)), int(max(0, y-R)), int(min(1699, y+R))
    return (integ[y1, x1]-integ[y0, x1]-integ[y1, x0]+integ[y0, x0])/((x1-x0)*(y1-y0))
T = json.load(open(D+'terrain.json'))
G = json.load(open(D+'grid.json')); H = G['hexes']; dx = G['dx']; dy = G['dy']
pos = [k for k, v in T['edges'].items() if 'shingle' in v]
def mid(k):
    p, q = k.split('|'); return ((H[p][0]+H[q][0])/2, (H[p][1]+H[q][1])/2)
ids = [k for k in H if k[0] in 'AB' and H[k][1] < 1650]
idx = {(round(H[k][0]), round(H[k][1])): k for k in ids}
def find(x, y):
    for ddx in (-1, 0, 1):
        for ddy in (-1, 0, 1):
            k = idx.get((round(x)+ddx, round(y)+ddy))
            if k: return k
edges = {}
for k in ids:
    x, y = H[k]
    for ox, oy in ((0, dy), (dx, dy/2), (dx, -dy/2)):
        n = find(x+ox, y+oy)
        if n: edges['|'.join(sorted((k, n)))] = ((x+x+ox)/2+0, (y+y+oy)/2)
sc = {e: dens(*m) for e, m in edges.items()}
posset = {'|'.join(sorted(p.split('|'))) for p in pos}
ps = [sc[e] for e in posset if e in sc]
print('lados totales', len(sc), 'positivos conocidos', len(ps), 'densidad positivos min/med', min(ps), np.median(ps))
vals = np.array(list(sc.values())); print('percentiles', np.percentile(vals, [50, 90, 95, 97, 99]))
json.dump({'scores': sc, 'positivos': sorted(posset)}, open(D+'shingle_scores.json', 'w'))
