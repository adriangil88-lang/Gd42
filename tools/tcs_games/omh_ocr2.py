# Omaha O3: segunda pasada: número entre corchetes (fuente fina) y primer/último número (fuente gruesa), con unión de trazos rotos por dilatación
import os, json, pickle, numpy as np, cv2
from PIL import Image
D = '/home/claude/games_src/omaha/images/'
files = sorted(f for f in os.listdir(D) if f[:2] in ('US', 'G-') and f.endswith(('.PNG', '.png')) and not f.startswith(('US-LC', 'US-Du', 'US-Rh')))
rows = {}
for f in files:
    a = np.array(Image.open(D + f).convert('RGB')); band = a[38:65]; lum = band.mean(2)
    red = (band[..., 0] > 140) & (band[..., 1] < 90) & (band[..., 2] < 90); ink = ((lum < 100) | red).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(ink, np.ones((3, 3), np.uint8)), connectivity=8)
    comps = []
    for i in range(1, n):
        x, y, w, h, ar = st[i]
        if h < 9 or ar < 20 or y < 2: continue      # y<2 descarta la flecha roja
        m = (ink[y:y + h, x:x + w] * (lab[y:y + h, x:x + w] == i)).astype(np.uint8) * 255
        comps.append({'x': int(x), 'w': int(w), 'h': int(h), 'red': bool(red[y:y + h, x:x + w].any() and red[y:y + h, x:x + w].sum() > .3 * (m > 0).sum()), 'm': m})
    comps.sort(key=lambda c: c['x']); rows[f] = comps
pickle.dump(rows, open('/tmp/rows.pkl', 'wb'))
import collections
print(collections.Counter(len(c) for c in rows.values()).most_common(8))
print(collections.Counter((c['h']) for r in rows.values() for c in r).most_common(12))
