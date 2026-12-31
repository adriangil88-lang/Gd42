# Omaha O3 (4ª pasada): ventanas por geometría. Corchetes = columnas con trazo vertical continuo; interior con umbral más suave.
import os, json, pickle, numpy as np, cv2
from PIL import Image
D = '/home/claude/games_src/omaha/images/'
files = sorted(f for f in os.listdir(D) if f[:2] in ('US', 'G-') and f.endswith(('.PNG', '.png')) and not f.startswith(('US-LC', 'US-Du', 'US-Rh')) and not f[:-4].endswith('b'))
def segs(cols):
    out = []; s = None
    for i, v in enumerate(list(cols) + [False]):
        if v and s is None: s = i
        if not v and s is not None: out.append((s, i)); s = None
    return out
def parse(f):
    a = np.array(Image.open(D + f).convert('RGB')); y0 = 41; band = a[y0:63]; lum = band.mean(2)
    red = (band[..., 0] > 140) & (band[..., 1] < 90) & (band[..., 2] < 90)
    dark = lum < 150
    # corchetes: columnas con ≥11 filas de tinta consecutivas y vecinas vacías de ancho ≤3
    br = []
    for x in range(dark.shape[1]):
        col = dark[:, x]; run = best = 0
        for v in col: run = run + 1 if v else 0; best = max(best, run)
        if best >= 11: br.append(x)
    groups = segs([x in br for x in range(dark.shape[1])])
    return band, dark, red, groups
if __name__ == '__main__':
    import collections
    c = collections.Counter(); 
    for f in files:
        band, dark, red, g = parse(f); c[len(g)] += 1
    print(c)
    for f in ['G-114.PNG', 'US-485.PNG', 'G-100.PNG', 'US-151.PNG']: print(f, parse(f)[3])
