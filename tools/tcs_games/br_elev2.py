# BR: elevación por región entre curvas de nivel (negras) con tinte de la región (10/20/30/40 m impresos en el mapa). Independiente del ensamblado original.
import json, numpy as np, cv2, collections, sys
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
a = np.array(Image.open('/home/claude/games_src/br/images/BR_map.png').convert('RGB'))
H = json.load(open('/home/claude/gd42/data_games/br/grid.json'))['hexes']
f = a.astype(np.int16)
T = {0: (208, 224, 184), 1: (228, 188, 132), 2: (216, 168, 112), 3: (188, 128, 68), 4: (168, 112, 48)}
# tinte plano de cada nivel (tolerancia pequeña: los pixeles con hatch/selva no coinciden)
tint = np.full(a.shape[:2], -1, np.int8)
for k, c in T.items():
    d = np.abs(f - np.array(c)).sum(2); tint[d < 14] = k
line = (f.sum(2) < 150).astype(np.uint8)          # trazos negros (curvas, texto, ríos oscuros)
line = cv2.dilate(line, np.ones((7, 7), np.uint8))
free = (line == 0).astype(np.uint8)
n, lab, st, cen = cv2.connectedComponentsWithStats(free, connectivity=4)
# nivel de cada región = modo del tinte plano (si ≥ 30 % de sus píxeles planos son de un nivel y hay ≥ 400)
lv = np.full(n, -1, np.int16); pur = np.zeros(n)
flat = tint.reshape(-1); lb = lab.reshape(-1)
mask = flat >= 0
cnt = np.zeros((n, 5), np.int64)
np.add.at(cnt, (lb[mask], flat[mask].astype(np.int64)), 1)
tot = cnt.sum(1)
ok = tot >= 400
lv[ok] = cnt[ok].argmax(1); pur[ok] = cnt[ok].max(1) / tot[ok]
res = {}; src = {}
for k, (x, y) in H.items():
    X = int(round(x * 2)); Y = int(round(y * 2 + 53))
    if not (6 < X < a.shape[1] - 6 and 6 < Y < a.shape[0] - 6): res[k] = None; src[k] = 'fuera'; continue
    r0 = lab[Y - 3:Y + 4, X - 3:X + 4].reshape(-1); r0 = r0[r0 > 0]
    reg = int(collections.Counter(r0.tolist()).most_common(1)[0][0]) if len(r0) else 0
    done = False
    for R in (22, 32, 45, 70, 100, 125):
        y0, y1, x0, x1 = max(0, Y - R), min(a.shape[0], Y + R + 1), max(0, X - R), min(a.shape[1], X + R + 1)
        L = lab[y0:y1, x0:x1]; Tn = tint[y0:y1, x0:x1]
        yy, xx = np.ogrid[y0 - Y:y1 - Y, x0 - X:x1 - X]; disc = (xx * xx + yy * yy) <= R * R
        t = Tn[(L == reg) & disc & (Tn >= 0)] if reg else Tn[:0]
        if len(t) >= (120 if R < 45 else 400):
            c = collections.Counter(t.tolist()); lvl, nn = c.most_common(1)[0]
            if nn / len(t) >= (0.9 if R < 45 else 0.75): res[k] = int(lvl); src[k] = 'region_local_R%d' % R; done = True; break
    if not done:
        # dot sobre curva/camino/hatch: tinte plano MÁS CERCANO al punto (≤ 30 px), solo píxeles de tinte plano
        y0, y1, x0, x1 = max(0, Y - 30), min(a.shape[0], Y + 31), max(0, X - 30), min(a.shape[1], X + 31)
        Tn = tint[y0:y1, x0:x1]; ys, xs = np.nonzero(Tn >= 0)
        if len(ys) >= 30:
            d2 = (ys + y0 - Y) ** 2 + (xs + x0 - X) ** 2; idx = np.argsort(d2)[:40]
            c = collections.Counter(Tn[ys[idx], xs[idx]].tolist()); lvl, nn = c.most_common(1)[0]
            res[k] = int(lvl); src[k] = 'cercano_%d' % (nn * 100 // 40)
        else: res[k] = None; src[k] = 'ambiguo'
json.dump({'nivel': res, 'fuente': src}, open('/home/claude/gd42/data_games/br/elev2.json', 'w'), separators=(',', ':'))
print(collections.Counter(src.values()), collections.Counter(res.values()))

# Postproceso fijado: el compás «North/South/East/West» sobre 24.30 y 23.31..25.30 (decoración naranja) y el aeródromo (pista = tinte marrón) NO son relieve.
import os
DEC = ['24.30']; AIR = lambda k: int(k.split('.')[0]) <= 9 and int(k.split('.')[1]) >= 29
fin = {}
hx = json.load(open('/home/claude/gd42/web/assets/games/br/hexes.json')); old = json.load(open('/home/claude/gd42/data_games/br/terrain_elev_v1.json'))
for k in res:
    if k not in hx: continue
    v = res[k] if res[k] is not None else old.get(k, 0)
    X0 = int(round(H[k][0] * 2)); Y0 = int(round(H[k][1] * 2 + 53))
    tt = tint[Y0 - 7:Y0 + 8, X0 - 7:X0 + 8].reshape(-1); tt = tt[tt >= 0]
    if len(tt) >= 150:
        lv0, n0 = collections.Counter(tt.tolist()).most_common(1)[0]
        if n0 / len(tt) >= 0.95: v = int(lv0)     # el tinte exacto bajo el punto manda sobre la región
    if k in DEC or AIR(k): v = 0
    if v: fin[k] = v
json.dump(fin, open('/home/claude/gd42/data_games/br/terrain_elev.json', 'w'), separators=(',', ':'))
print('final', collections.Counter(fin.values()))
