# BR: Aeródromo (Billiard Table, camión 1) y Hangares (Partly Protective) del TEC. Aeródromo = hexes cuyo punto central cae sobre el dibujo de la pista/calles de rodaje
# (anillo de 6–10 px sin verde claro ≥ 0.5; los hexes con ≤0.5 quedan como claro); Hangares = hex más cercano al centroide de cada uno de los 4 iconos de hangar.
import json, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
a = np.array(Image.open('/home/claude/games_src/br/images/BR_map.png').convert('RGB')).astype(int)
H = json.load(open('/home/claude/gd42/data_games/br/grid.json'))['hexes']; hx = json.load(open('/home/claude/gd42/web/assets/games/br/hexes.json'))
G = np.array((208, 224, 184)); ring = {}
yy, xx = np.mgrid[-10:11, -10:11]; rm = (xx ** 2 + yy ** 2 >= 36) & (xx ** 2 + yy ** 2 <= 100)
for k, (x, y) in H.items():
    c, r = map(int, k.split('.'))
    if k not in hx or c > 8 or r < 32: continue          # la pista y calles de rodaje: columnas 1-8, filas 32-35 (el rótulo «Hangers»/la «D» no cuentan)
    X = int(round(x * 2)); Y = int(round(y * 2 + 53)); win = a[Y - 10:Y + 11, X - 10:X + 11][rm]
    ring[k] = float(((np.abs(win - G).sum(1) > 40) & (win.min(1) < 235)).mean())
air = sorted(k for k, v in ring.items() if v >= 0.5)
# Hangares: 4 iconos (centroide en píxeles de BR_map.png tomados del mapa; el oráculo verifica que ahí hay glifo verde oscuro)
HANG = [(450, 905), (535, 850), (620, 805), (705, 750)]
cen = {k: (v[0] * 2, v[1] * 2 + 53) for k, v in H.items() if k in hx}
hang = sorted({min(cen, key=lambda k: (cen[k][0] - px) ** 2 + (cen[k][1] - py) ** 2) for px, py in HANG})
json.dump({'airfield': air, 'hangars': hang, 'ring': {k: round(v, 2) for k, v in ring.items() if v > 0}, 'iconos_hangar_px': HANG}, open('/home/claude/gd42/data_games/br/terrain_airfield.json', 'w'), separators=(',', ':'))
print(air, hang)
