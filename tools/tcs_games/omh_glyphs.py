# Omaha O3: segmenta los glifos de la banda inferior de cada contador y los agrupa por forma (para etiquetar un representante por clase)
import json, glob, os, numpy as np, cv2, pickle
from PIL import Image
D = '/home/claude/games_src/omaha/images/'
files = sorted(f for f in os.listdir(D) if f[:2] in ('US', 'G-') and f.endswith(('.PNG', '.png')) and not f.startswith(('US-LC', 'US-Du', 'US-Rh')))
glyphs = []   # (file, x, colour, vector)
for f in files:
    a = np.array(Image.open(D + f).convert('RGB')); band = a[38:65]
    lum = band.mean(2); red = (band[..., 0] > 140) & (band[..., 1] < 90) & (band[..., 2] < 90)
    ink = (lum < 100) | red
    n, lab, st, _ = cv2.connectedComponentsWithStats(ink.astype(np.uint8), connectivity=8)
    for i in range(1, n):
        x, y, w, h, ar = st[i]
        if h < 9 or ar < 8 or w > 22: continue
        m = (lab[y:y + h, x:x + w] == i).astype(np.uint8) * 255
        v = cv2.resize(m, (12, 18), interpolation=cv2.INTER_AREA).astype(np.float32).ravel() / 255
        isred = bool(red[y:y + h, x:x + w][lab[y:y + h, x:x + w] == i].mean() > .5)
        glyphs.append((f, int(x), isred, int(h), v))
print(len(glyphs), 'glifos')
cls = []   # representantes
asg = []
for g in glyphs:
    v = g[4]; best = -1; bs = 0
    for i, c in enumerate(cls):
        s = float((v * c).sum() / (np.linalg.norm(v) * np.linalg.norm(c) + 1e-6))
        if s > bs: bs = s; best = i
    if bs > .86: asg.append(best)
    else: cls.append(v); asg.append(len(cls) - 1)
print(len(cls), 'clases')
pickle.dump({'glyphs': [(g[0], g[1], g[2], g[3]) for g in glyphs], 'asg': asg, 'cls': cls}, open('/tmp/glyphs.pkl', 'wb'))
cnt = np.bincount(asg); W = Image.new('L', (len(cls) * 40, 70), 255)
for i, c in enumerate(cls): W.paste(Image.fromarray((255 - c.reshape(18, 12) * 255).astype(np.uint8)).resize((36, 54)), (i * 40 + 2, 2))
W.save('/tmp/cls.png'); print(cnt.tolist())
