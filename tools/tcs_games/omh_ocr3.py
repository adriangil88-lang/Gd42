# Omaha O3: lee "FP [centro] último" de cada contador: números gruesos por clases etiquetadas; número central (fuente fina) por tesseract con 3 variantes de ampliación (acepta solo si coinciden)
import os, json, pickle, subprocess, numpy as np, cv2
from PIL import Image
rows = pickle.load(open('/tmp/rows.pkl', 'rb')); CB = pickle.load(open('/tmp/cl2.pkl', 'rb'))['cb']
LAB = {0: '5', 1: '3', 4: '2', 5: '1', 6: '4', 7: '0', 8: '1', 16: '7', 18: '6', 19: '1', 22: '6', 27: '1', 33: '3'}
D = '/home/claude/games_src/omaha/images/'
def vec(m): return cv2.resize(m, (12, 18), interpolation=cv2.INTER_AREA).astype(np.float32).ravel() / 255
def bold(m):
    v = vec(m); best = ('?', 0)
    for i, ch in LAB.items():
        c = CB[i]; s = float((v * c).sum() / (np.linalg.norm(v) * np.linalg.norm(c) + 1e-6))
        if s > best[1]: best = (ch, s)
    return best[0] if best[1] > .82 else '?'
def tess(im, psm):
    im.save('/tmp/m.png'); return subprocess.run(['tesseract', '/tmp/m.png', '-', '--psm', str(psm), '-c', 'tessedit_char_whitelist=0123456789-'], capture_output=True, text=True).stdout.strip().replace(' ', '')
def mid(f, c):
    a = np.array(Image.open(D + f).convert('RGB'))[38:65]; x, w = c['x'], c['w']; crop = a[:, max(0, x + 3):x + w - 3]
    if crop.shape[1] < 3: return ['', '', '']
    g = crop.mean(2); outs = []
    for sc in (8, 10, 12):
        im = Image.fromarray(np.clip((g - g.min()) / max(1, np.ptp(g)) * 255, 0, 255).astype(np.uint8)).resize((crop.shape[1] * sc, crop.shape[0] * sc), Image.LANCZOS)
        im = Image.fromarray(np.pad(np.array(im), 40, constant_values=255)); outs.append(tess(im, 7))
    return outs
R = {}
for f, cs in rows.items():
    if len(cs) == 3:
        b0, b2 = bold(cs[0]['m']), bold(cs[2]['m']); mm = mid(f, cs[1])
        R[f] = {'fp': b0, 'last': b2, 'lastRed': cs[2]['red'], 'mid': mm}
json.dump(R, open('/tmp/r3.json', 'w'))
T = {'US-485': '4|10|4', 'G-460': '-|-|1', 'US-151': '8|72|1', 'G-114': '2|8|2', 'G-451': '4|20|2', 'G-130': '4|20|3', 'G-258': '6|6|3', 'G-172': '5|6|5', 'US-311': '3|10|4', 'G-450': '9|6|1', 'US-202': '4|6|3', 'G-163': '4|20|5', 'US-428': '3|5|0', 'G-416': '1|6|1', 'US-217': '6|20|4', 'US-041': '3|6|2', 'US-207': '6|20|3', 'G-259': '8|20|4'}
ok = 0
for k, v in T.items():
    r = R.get(k + '.PNG'); print(k, v, r)
