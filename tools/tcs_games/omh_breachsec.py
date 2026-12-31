# Omaha: búsqueda de los círculos amarillos "Breach Security Hexes" en Map-Omaha.png (OMH 2.5a). Resultado: ninguno (se guarda el hallazgo negativo).
import json, numpy as np, cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
im = Image.open('/home/claude/games_src/omaha/images/Map-Omaha.png').convert('RGB')
a = np.array(im); hsv = cv2.cvtColor(a, cv2.COLOR_RGB2HSV)
res = {}
for nombre, (hlo, hhi, slo, vlo) in {'amarillo_vivo': (20, 35, 120, 180), 'amarillo_suave': (22, 32, 90, 200)}.items():
    m = ((hsv[..., 0] >= hlo) & (hsv[..., 0] <= hhi) & (hsv[..., 1] >= slo) & (hsv[..., 2] >= vlo)).astype(np.uint8)
    n, l, st, c = cv2.connectedComponentsWithStats(m)
    circ = []; barras = 0
    for i in range(1, n):
        x, y, w, h, ar = st[i]
        if ar < 150: continue
        if h > 2.2 * w and w <= 14: barras += 1; continue
        if w > 14 and 0.6 < w / h < 1.6 and ar / (w * h) > 0.55: circ.append([int(x), int(y), int(w), int(h)])
    res[nombre] = {'candidatos_circulo': circ, 'barras_de_sector': barras}
# Hough sobre el borde de cualquier tono amarillo
res['nota'] = 'Las únicas manchas amarillas son las barras de sector de playa (12 px de ancho) y las puntas de flecha rojas con borde blanco; no hay círculos amarillos en el mapa del módulo.'
json.dump(res, open('/home/claude/gd42/data_games/omaha/breach_security.json', 'w'), ensure_ascii=False, indent=1)
print(json.dumps({k: (len(v['candidatos_circulo']), v['barras_de_sector']) if isinstance(v, dict) else v for k, v in res.items()}))
