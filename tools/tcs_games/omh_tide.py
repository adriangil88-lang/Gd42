# Líneas de marea de Omaha: 7 contornos (costa oscura = línea 1; 6 azul claro = líneas 2..7) -> hex por columna.
import json, collections, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
D = '/home/claude/gd42/data_games/omaha/'
im = Image.open('/home/claude/games_src/omaha/images/Map-Omaha.png').convert('RGB')
a = np.array(im.crop((0, 0, 8329, 1700))).astype(int)
tl = (abs(a[..., 0]-126) < 10) & (abs(a[..., 1]-183) < 10) & (abs(a[..., 2]-194) < 10)
sh = (abs(a[..., 0]-2) < 12) & (abs(a[..., 1]-105) < 14) & (abs(a[..., 2]-131) < 14)
G = json.load(open(D+'grid.json'))['hexes']
cols = collections.defaultdict(list)
for k, (x, y) in G.items():
    if k[0] in 'AB' and y < 1700: cols[(k[0], k[1:3], int(round(x)))].append((y, k))
def contours(x):
    col = tl[:, x-2:x+3].any(axis=1); s = None; runs = []
    for y, v in enumerate(col):
        if v and s is None: s = y
        if (not v) and s is not None: runs.append((s+y)//2); s = None
    mr = []
    for r in runs:
        if mr and r-mr[-1] < 10: mr[-1] = (mr[-1]+r)//2
        else: mr.append(r)
    scs = np.nonzero(sh[:, x-2:x+3].any(axis=1))[0]
    if len(scs) == 0: return None
    shore = int(scs[0]); inl = [r for r in mr if r > shore]
    return [shore]+inl
order = sorted(cols)
ys = {}
for key in order:
    x = key[2]
    if not (3 <= x < 8326): continue
    c = contours(x)
    if c and len(c) == 7: ys[key] = c
out = {}
keys = [k for k in order if 3 <= k[2] < 8326]
for i, key in enumerate(keys):
    z, c, x = key
    if key in ys: y7, interp = ys[key], False
    else:
        # vecino bueno más cercano a cada lado (misma zona)
        L = next((ys[keys[j]] for j in range(i-1, -1, -1) if keys[j] in ys and keys[j][0] == z), None)
        R = next((ys[keys[j]] for j in range(i+1, len(keys)) if keys[j] in ys and keys[j][0] == z), None)
        if L is None or R is None: continue
        y7 = [(l+r)//2 for l, r in zip(L, R)]; interp = True
    lst = cols[key]
    hx = [min(lst, key=lambda t: abs(t[0]-yy))[1] for yy in y7]
    out[z+c] = {'x': x, 'hex_por_linea': hx, 'interpolada': interp}
json.dump(out, open(D+'tide_columns.json', 'w'), ensure_ascii=False, indent=0)
print(len(out), sum(v['interpolada'] for v in out.values()))
