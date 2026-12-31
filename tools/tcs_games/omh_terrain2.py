# Omaha O2b: carreteras primarias (negro grueso) y secundarias (marrón) por lado, río (relleno azul) por hex, defensa (banda gris) por hex. Aumenta data_games/omaha/terrain.json
import json, numpy as np, cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
G = json.load(open('data_games/omaha/grid.json')); H = G['hexes']; DX = G['dx']; DY = G['dy']; R = DX / 1.5
T = json.load(open('data_games/omaha/terrain.json'))
im = np.array(Image.open('/home/claude/games_src/omaha/images/Map-Omaha.png').convert('RGB')).astype(np.int16); r, g, b = im[..., 0], im[..., 1], im[..., 2]
def big(m, minarea):
    n, lab, st, _ = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=8); keep = np.zeros(n, bool); keep[1:] = st[1:, 4] >= minarea; return keep[lab]
blk = (r < 45) & (g < 45) & (b < 45)
prim = big(blk, 1500)                                   # la red de carreteras es un componente enorme; edificios y texto son pequeños
prim = cv2.morphologyEx(prim.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)).astype(bool)   # quita rótulos pegados
brown = (r > 165) & (r < 205) & (g > 100) & (g < 135) & (b > 40) & (b < 80); sec = big(brown, 800)
dil = lambda m, k: cv2.dilate(m.astype(np.uint8), np.ones((k, k), np.uint8)).astype(bool)
prim_d, sec_d = dil(prim, 3), dil(sec, 3)
riv = (r > 184) & (r < 198) & (g > 220) & (g < 232) & (b > 228) & (b < 240)
grey = (abs(r - g) < 4) & (abs(g - b) < 6) & (r > 176) & (r < 206); gband = big(grey, 3000)
DIRS = {'N': (0, -DY), 'NE': (DX, -DY / 2), 'SE': (DX, DY / 2)}
idx = {(round(x / 4), round(y / 4)): k for k, (x, y) in H.items()}
def near(x, y):
    for a in (-1, 0, 1):
        for c in (-1, 0, 1):
            k = idx.get((round(x / 4) + a, round(y / 4) + c))
            if k and abs(H[k][0] - x) < 3 and abs(H[k][1] - y) < 3: return k
def hit(m, x, y, d):
    dxn, dyn = DIRS[d]; ang = np.arctan2(dyn, dxn); mx, my = x + dxn / 2, y + dyn / 2; px, py = -np.sin(ang), np.cos(ang)
    for t in np.linspace(-0.8, 0.8, 21):
        X = int(round(mx + px * R / 2 * t)); Y = int(round(my + py * R / 2 * t))
        if 0 <= Y < m.shape[0] and 0 <= X < m.shape[1] and m[Y, X]: return True
    return False
np_, ns_ = 0, 0
for k, (x, y) in H.items():
    X0, Y0 = int(x) - 38, int(y) - 38; yy, xx = np.mgrid[0:76, 0:76]; disk = ((xx - 38) ** 2 + (yy - 38) ** 2 < 36 ** 2) & (yy > 24)
    f = lambda m: round(float((m[Y0:Y0 + 76, X0:X0 + 76] & disk).sum()) / disk.sum(), 3)
    h = T['hexes'][k]; h['river'] = f(riv); h['defband'] = f(gband); h['prim'] = f(prim_d); h['sec'] = f(sec_d)
    for d in DIRS:
        n = near(x + DIRS[d][0], y + DIRS[d][1])
        if not n: continue
        e = k + '|' + n; ed = T['edges'].setdefault(e, {})
        if hit(prim_d, x, y, d): ed['roadP'] = 1; np_ += 1
        if hit(sec_d, x, y, d): ed['roadS'] = 1; ns_ += 1
        if not ed: del T['edges'][e]
json.dump(T, open('data_games/omaha/terrain.json', 'w')); print('lados carretera primaria', np_, 'secundaria', ns_)
