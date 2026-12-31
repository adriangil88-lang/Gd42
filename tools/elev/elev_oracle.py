# ORÁCULO INDEPENDIENTE de la regla 8.2b (redondeo a 5 m): sobre la máscara de contornos extraída de allmaps.png (blancos continuos y de puntos),
# para cada hex se aplica el texto: línea por el centro entre los dos contornos con la longitud MÍNIMA; el punto cae en el cuarto más cercano.
# Con contornos de 10 m: fracción < 1/4 (o > 3/4) → cota de contorno (E%10==0); en medio → +5 (E%10==5).  No usa elev.json para calcular lo esperado (sólo para comparar).
import json, numpy as np, sys
from scipy import ndimage as ndi
c = np.load('/tmp/cmask.npy'); H, W = c.shape
hx = json.load(open('web/assets/hexes.json')); el = json.load(open('web/assets/elev.json'))
d = ndi.binary_dilation(c, iterations=3)            # cierra los huecos de las líneas de puntos
ths = np.deg2rad(np.arange(0, 180, 4)); R = np.arange(1, 260)
out = {}
for k, v in hx.items():
    if k not in el: continue
    x, y = v[0], v[1]
    if x < 270 or y < 270 or x > W - 270 or y > H - 270: continue
    if d[int(round(y)), int(round(x))]:
        out[k] = ('on', 0.0, 0.0); continue
    best = None
    for th in ths:
        dx, dy = np.cos(th), np.sin(th)
        xs = np.round(x + dx * R).astype(int); ys = np.round(y + dy * R).astype(int); a = d[ys, xs]
        xn = np.round(x - dx * R).astype(int); yn = np.round(y - dy * R).astype(int); b = d[yn, xn]
        if not a.any() or not b.any(): continue
        p = R[np.argmax(a)]; q = R[np.argmax(b)]; L = p + q
        if best is None or L < best[0]: best = (L, min(p, q))
    if best is None: continue
    out[k] = ('between', float(best[1] / best[0]), int(best[0]))
json.dump(out, open('/tmp/elev_est.json', 'w'))
n = ok = 0; bad = []
for k, (kind, g, L) in out.items():
    E = el[k][0]; mid = (E % 10) == 5
    if kind == 'on': pred_mid = False
    else: pred_mid = g >= 0.25
    n += 1
    if pred_mid == mid: ok += 1
    else: bad.append((k, E, round(g, 3), int(L)))
print('hexes', n, 'coinciden', ok, 'difieren', len(bad), round(100 * ok / n, 1), '%')
json.dump(bad, open('/tmp/elev_bad.json', 'w'))
