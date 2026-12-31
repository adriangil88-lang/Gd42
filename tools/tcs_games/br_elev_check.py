# BR: comprobación independiente de la elevación: tinte plano a ≤7 px del punto central de cada hex (sin curvas ni regiones). Imprime JSON.
import json, numpy as np, collections
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
a = np.array(Image.open('/home/claude/games_src/br/images/BR_map.png').convert('RGB')).astype(np.int16)
H = json.load(open('/home/claude/gd42/data_games/br/grid.json'))['hexes']
hx = json.load(open('/home/claude/gd42/web/assets/games/br/hexes.json'))
El = json.load(open('/home/claude/gd42/data_games/br/terrain_elev.json'))
T = {0: (208, 224, 184), 1: (228, 188, 132), 2: (216, 168, 112), 3: (188, 128, 68), 4: (168, 112, 48)}
out = {'puros_ok': 0, 'puros_mal': [], 'sin_tinte_puro': 0, 'puros_lista': []}
for k in hx:
    x, y = H[k]; X = int(round(x * 2)); Y = int(round(y * 2 + 53))
    win = a[Y - 7:Y + 8, X - 7:X + 8].reshape(-1, 3)
    c = collections.Counter()
    for p in win:
        for lv, t in T.items():
            if abs(p - np.array(t)).sum() < 14: c[lv] += 1
    if sum(c.values()) >= 150:
        lv, n = c.most_common(1)[0]
        if n / sum(c.values()) >= 0.95:
            if lv == El.get(k, 0): out['puros_ok'] += 1; out['puros_lista'].append([k, lv])
            else: out['puros_mal'].append([k, El.get(k, 0), lv])
        else: out['sin_tinte_puro'] += 1
    else: out['sin_tinte_puro'] += 1
print(json.dumps(out))
