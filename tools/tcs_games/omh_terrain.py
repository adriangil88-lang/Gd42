# Omaha O2: terreno por hex y por lado de hex leído del mapa (Map-Omaha.png). Salida: data_games/omaha/terrain.json
import json, numpy as np, cv2, collections
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SRC = '/home/claude/games_src/omaha/images/Map-Omaha.png'
G = json.load(open('data_games/omaha/grid.json')); H = G['hexes']; DX = G['dx']; DY = G['dy']; R = DX / 1.5
im = np.array(Image.open(SRC).convert('RGB')).astype(np.int16)
r, g, b = im[..., 0], im[..., 1], im[..., 2]
def dil(m, k): return cv2.dilate(m.astype(np.uint8), np.ones((k, k), np.uint8)).astype(bool)
M = {}
M['hedge'] = dil((r < 145) & (g > 130) & (b < 85) & (g - r > 25), 5)
M['slope'] = dil((r > 160) & (g > 90) & (g < 175) & (b < 95) & (r - g > 35), 5)
M['cliff'] = dil((r > 90) & (r < 200) & (g < 75) & (b < 45) & (r - g > 60), 3)
M['shingle'] = dil((r > 250) & (g > 250) & (b > 250), 3)
M['stip'] = ((r < 110) & (g > 120) & (b < 90) & (g - r > 40))                # moteado del bosque
M['black'] = (r < 40) & (g < 40) & (b < 40)
M['redb'] = (r > 150) & (g < 40) & (b < 40)
M['rgrey'] = (abs(r - g) < 4) & (abs(g - b) < 6) & (r > 176) & (r < 206)
M['rbrown'] = (r > 165) & (r < 205) & (g > 100) & (g < 135) & (b > 40) & (b < 80)
tintimg = im
# vecinos: lado -> (dx,dy) de centro a centro
DIRS = {'N': (0, -DY), 'NE': (DX, -DY / 2), 'SE': (DX, DY / 2), 'S': (0, DY), 'SW': (-DX, DY / 2), 'NW': (-DX, -DY / 2)}
idx = {(round(x / 4), round(y / 4)): k for k, (x, y) in H.items()}
def near(x, y):
    for a in (-1, 0, 1):
        for c in (-1, 0, 1):
            k = idx.get((round(x / 4) + a, round(y / 4) + c))
            if k and abs(H[k][0] - x) < 3 and abs(H[k][1] - y) < 3: return k
def edgefrac(m, x, y, d):
    dxn, dyn = DIRS[d]; ang = np.arctan2(dyn, dxn)
    # extremos del lado: a distancia R de los vértices; el lado es perpendicular al vecino
    mx, my = x + dxn / 2, y + dyn / 2; px, py = -np.sin(ang), np.cos(ang); half = R / 2
    ts = np.linspace(-0.8, 0.8, 17); hit = 0
    for t in ts:
        X = int(round(mx + px * half * t)); Y = int(round(my + py * half * t))
        if 0 <= Y < m.shape[0] and 0 <= X < m.shape[1] and m[Y, X]: hit += 1
    return hit / len(ts)
def mode_tint(x, y):
    a = im[int(y) + 8:int(y) + 22, int(x) - 14:int(x) + 15].reshape(-1, 3) // 2 * 2
    v, c = np.unique(a, axis=0, return_counts=True); return tuple(int(t) for t in v[c.argmax()])
def comps(m, x, y, rad=40):
    X0, Y0 = int(x) - rad, int(y) - rad; sub = m[Y0:Y0 + 2 * rad, X0:X0 + 2 * rad].astype(np.uint8)
    yy, xx = np.mgrid[0:2 * rad, 0:2 * rad]; sub = sub * ((xx - rad) ** 2 + (yy - rad) ** 2 < 38 ** 2) * (yy > rad - 14)   # sin la banda de la etiqueta
    n, lab, st, _ = cv2.connectedComponentsWithStats(sub.astype(np.uint8)); return st[1:]
OUT = {}; TINTS = collections.OrderedDict()
for k, (x, y) in H.items():
    t = mode_tint(x, y); TINTS.setdefault(t, len(TINTS)); h = {'tint': t}
    X0, Y0 = int(x) - 38, int(y) - 38; yy, xx = np.mgrid[0:76, 0:76]; disk = ((xx - 38) ** 2 + (yy - 38) ** 2 < 36 ** 2) & (yy > 24)
    h['stip'] = round(float((M['stip'][Y0:Y0 + 76, X0:X0 + 76] & disk).sum()) / disk.sum(), 3)
    st = comps(M['black'], x, y); h['bld'] = int(sum(1 for s in st if 60 <= s[4] <= 2500 and max(s[2], s[3]) / max(1, min(s[2], s[3])) < 5 and s[4] / max(1, s[2] * s[3]) > .6))
    st = comps(M['redb'], x, y); h['redb'] = int(sum(1 for s in st if 40 <= s[4] <= 2500))
    sub = lambda m: float((m[Y0:Y0 + 76, X0:X0 + 76] & disk).sum()) / disk.sum()
    h['rgrey'] = round(sub(M['rgrey']), 3); h['rbrown'] = round(sub(M['rbrown']), 3); h['blk'] = round(sub(M['black']), 3)
    OUT[k] = h
EDGES = {}
for k, (x, y) in H.items():
    for d in ('N', 'NE', 'SE'):
        n = near(x + DIRS[d][0], y + DIRS[d][1])
        if not n: continue
        f = {m: edgefrac(M[m], x, y, d) for m in ('hedge', 'slope', 'cliff', 'shingle')}
        if max(f.values()) >= .3: EDGES[k + '|' + n] = {m: round(v, 2) for m, v in f.items() if v >= .3}
json.dump({'tints': {str(v): list(kk) for kk, v in TINTS.items()}, 'hexes': {k: dict(h, tint=TINTS[h['tint']]) for k, h in OUT.items()}, 'edges': EDGES}, open('data_games/omaha/terrain.json', 'w'))
print(len(OUT), 'hexes', len(EDGES), 'lados con rasgos', dict(TINTS))
