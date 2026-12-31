# Omaha O3: lectura de la banda inferior de cada contador con glifos de referencia (clases etiquetadas a mano) + división de glifos pegados.
import json, os, pickle, numpy as np, cv2
from PIL import Image
D = '/home/claude/games_src/omaha/images/'
d = pickle.load(open('/tmp/glyphs.pkl', 'rb')); cls = d['cls']
L = {0:'3',1:'5',3:'6',5:'A',6:'6',7:'4',8:'2',9:'0',11:'4',12:'2',13:'8',14:'5',15:'1',16:'0',18:'4',20:'B',21:'2',23:'P',24:'3',25:'B',26:'9',29:'7',30:'5',32:'P',33:'1',35:'3',36:'0',37:'5',38:'7',39:'2',40:'6',43:'1',44:'6',45:'A',46:'2',47:'8',48:'6',49:'5',51:'3',53:'1',54:'2',57:'5',58:'5',61:'3',63:'4',64:'0',65:'T',66:'7',68:'1',69:'5',70:'3',71:'F',72:'3',73:'8',74:'6',75:'8',78:'8'}
TPL = [(L[i], cls[i]) for i in L]
def vec(m):
    return cv2.resize(m, (12, 18), interpolation=cv2.INTER_AREA).astype(np.float32).ravel() / 255
def classify(m):
    v = vec(m); best = ('?', 0)
    for ch, t in TPL:
        s = float((v * t).sum() / (np.linalg.norm(v) * np.linalg.norm(t) + 1e-6))
        if s > best[1]: best = (ch, s)
    return best
def split(m, out):
    h, w = m.shape
    if w >= 15:
        cols = (m > 0).sum(0); lo, hi = 5, w - 5
        c = lo + int(np.argmin(cols[lo:hi]))
        if cols[c] <= 3: split(m[:, :c], out); split(m[:, c + 1:], out); return
    out.append(m)
def read(f):
    a = np.array(Image.open(D + f).convert('RGB')); band = a[38:65]; lum = band.mean(2)
    red = (band[..., 0] > 140) & (band[..., 1] < 90) & (band[..., 2] < 90); ink = (lum < 100) | red
    n, lab, st, _ = cv2.connectedComponentsWithStats(ink.astype(np.uint8), connectivity=8); items = []
    for i in range(1, n):
        x, y, w, h, ar = st[i]
        if h < 9 or ar < 8: continue
        m = (lab[y:y + h, x:x + w] == i).astype(np.uint8) * 255; isred = bool(red[y:y + h, x:x + w][lab[y:y + h, x:x + w] == i].mean() > .5)
        if w <= 6 and h >= 15:           # corchete: lado con tinta
            items.append((x, '[' if m[:, :2].sum() > m[:, -2:].sum() else ']', isred, 1.0)); continue
        if h < 14 and w > 7: pass
        parts = []; split(m, parts); off = 0
        for p in parts:
            ch, s = classify(p)
            if s <= .8 and p.shape[1] <= 8 and p.shape[0] >= 14: items.append((x + off, '[' if p[:, :2].sum() > p[:, -2:].sum() else ']', isred, 1.0))
            else: items.append((x + off, ch if s > .8 else '?', isred, round(s, 2)))
            off += p.shape[1] + 1
    items.sort(); return items
if __name__ == '__main__':
    files = sorted(f for f in os.listdir(D) if f[:2] in ('US', 'G-') and f.endswith(('.PNG', '.png')) and not f.startswith(('US-LC', 'US-Du', 'US-Rh')))
    out = {}
    for f in files:
        it = read(f); out[f] = {'txt': ''.join(c for x, c, r, s in it), 'red': ''.join(c for x, c, r, s in it if r), 'minsim': min([s for *_, s in it] or [0])}
    json.dump(out, open('data_games/omaha/counter_ocr.json', 'w'))
    print(len(out), 'contadores;', sum('?' in v['txt'] for v in out.values()), 'con ? ')
    for f in ['US-217.PNG', 'US-207.PNG', 'US-428.PNG', 'US-151.PNG', 'US-485.PNG', 'G-258.PNG', 'G-301.PNG', 'G-114.PNG', 'US-130.PNG']: print(f, out.get(f))
