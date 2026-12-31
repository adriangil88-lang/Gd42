# Oráculo 8.2b v2: máscara de contornos filtrada (sólo componentes largas: descarta copas/edificios/texto) + rayo mínimo entre líneas.
import json, numpy as np
from scipy import ndimage as ndi
c = np.load('/tmp/cmask.npy'); H, W = c.shape
d = ndi.binary_dilation(c, iterations=2)                       # une los puntos de las líneas discontinuas
lab, n = ndi.label(d, structure=np.ones((3, 3)))
sl = ndi.find_objects(lab); keep = np.zeros(n + 1, bool)
for i, s in enumerate(sl, 1):
    h = s[0].stop - s[0].start; w = s[1].stop - s[1].start
    if np.hypot(h, w) >= 220: keep[i] = True                    # >= ~2.3 hexes de extensión
m = keep[lab]; print('componentes', n, 'largas', keep.sum(), 'px', m.sum())
np.save('/tmp/cmask_long.npy', m)
hx = json.load(open('web/assets/hexes.json')); el = json.load(open('web/assets/elev.json'))
ths = np.deg2rad(np.arange(0, 180, 3)); R = np.arange(1, 300)
res = {}
for k, v in hx.items():
    if k not in el: continue
    x, y = v[0], v[1]
    if x < 320 or y < 320 or x > W - 320 or y > H - 320: continue
    if m[int(round(y)), int(round(x))]: res[k] = ('on', 0.0); continue
    best = None
    for th in ths:
        dx, dy = np.cos(th), np.sin(th)
        a = m[np.round(y + dy * R).astype(int), np.round(x + dx * R).astype(int)]; b = m[np.round(y - dy * R).astype(int), np.round(x - dx * R).astype(int)]
        if not a.any() or not b.any(): continue
        p = R[np.argmax(a)]; q = R[np.argmax(b)]; L = p + q
        if best is None or L < best[0]: best = (L, min(p, q))
    if best: res[k] = ('between', float(best[1] / best[0]))
mid = [v[1] for k, v in res.items() if v[0] == 'between' and el[k][0] % 10 == 5]; ln = [v[1] for k, v in res.items() if v[0] == 'between' and el[k][0] % 10 == 0]
on_l = sum(1 for k, v in res.items() if v[0] == 'on' and el[k][0] % 10 == 0); on_m = sum(1 for k, v in res.items() if v[0] == 'on' and el[k][0] % 10 == 5)
print('between: +5', len(mid), np.percentile(mid, [25, 50, 75]).round(2), ' cota', len(ln), np.percentile(ln, [25, 50, 75]).round(2)); print('on-line: cota', on_l, '+5', on_m)
ok = sum(1 for g in mid if g >= .25) + sum(1 for g in ln if g < .25); print('acierto', round(100 * ok / (len(mid) + len(ln)), 1), '%')
