// Omaha: playas del mapa (sectores, dispersión, mareas) vs imagen y reglas.
const cp = require('child_process'); const B = require('../../data_games/omaha/beach_map.json'), LR = require('../../data_games/omaha/landing_rules.json');
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
// 1) barras amarillas recalculadas desde la imagen
const py = `
from PIL import Image
import numpy as np, cv2, json
Image.MAX_IMAGE_PIXELS=None
im=Image.open('/home/claude/games_src/omaha/images/Map-Omaha.png').convert('RGB')
a=np.array(im.crop((0,0,8329,1100))).astype(int)
r,g,b=a[...,0],a[...,1],a[...,2]
m=((abs(r-247)<12)&(abs(g-230)<14)&(abs(b-93)<30)).astype(np.uint8)
n,lab,st,cen=cv2.connectedComponentsWithStats(m)
xs=sorted({int(st[i,0]) for i in range(1,n) if st[i,4]>300 and st[i,2]<=14 and st[i,0]>1000})
print(json.dumps(xs))`;
const det = JSON.parse(cp.execSync("python3 -I -c \"" + py.replace(/"/g, '\\"') + "\"").toString());
const L = B.limites_sector_x;
chk('13 de 15 barras detectadas en la imagen', det.length === 13 && det.every(x => L.some(l => Math.abs(l - x) <= 3)));
chk('barras ausentes (6559, 7046) son las dos no detectadas', L.filter(l => !det.some(x => Math.abs(l - x) <= 3)).join() === '6559,7046');
chk('paso regular 6 hexes (487 ±4 px) entre límites consecutivos', L.slice(1).every((x, i) => Math.abs(x - L[i] - 6 * 81.207) <= 4.5));
chk('16 sectores nombrados = 15 límites + 1', B.sectores.length === L.length + 1);
// 2) sector de cada punta de flecha según los límites == tabla
const sect = x => { let k = 0; while (k < L.length && x >= L[k]) k++; return B.sectores[k]; };
for (const beach of Object.keys(B.dispersion_d6)) for (let d = 1; d <= 6; d++) { const x = B.puntas_de_flecha_x_px[beach][d - 1]; if (x == null) { chk(beach + ' ' + d + ' = Off Map', B.dispersion_d6[beach][d] === 'Off Map'); continue; } chk(beach + ' dado ' + d + ' (punta x=' + x + ') cae en ' + B.dispersion_d6[beach][d], sect(x) === B.dispersion_d6[beach][d]); }
// 3) coherencia
for (const beach of Object.keys(B.dispersion_d6)) chk(beach + ': 6 resultados', Object.keys(B.dispersion_d6[beach]).length === 6);
const ord = s => s === 'Off Map' ? -1 : B.sectores.indexOf(s);
for (const beach of Object.keys(B.dispersion_d6)) { const v = [1, 2, 3, 4, 5, 6].map(d => ord(B.dispersion_d6[beach][d])); chk(beach + ': destinos no decrecientes con el dado', v.every((x, i) => i === 0 || x >= v[i - 1])); }
chk('Fox Red: 6 dados a 6 sectores distintos consecutivos (FR3..FR8)', ['Fox Red 3', 'Fox Red 4', 'Fox Red 5', 'Fox Red 6', 'Fox Red 7', 'Fox Red 8'].every((s, i) => B.dispersion_d6['Fox Red'][i + 1] === s));
chk('Dog Red 1-2 Off Map (arrastre fuera del mapa A)', B.dispersion_d6['Dog Red']['1'] === 'Off Map' && B.dispersion_d6['Dog Red']['2'] === 'Off Map');
// 4) mareas: 24 horas, una vez cada una
const hours = Object.values(B.tide_lines).flat(); chk('24 horas distintas 0000–2300 en las 7 líneas', hours.length === 24 && new Set(hours).size === 24 && Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0') + '00').every(h => hours.includes(h)));
chk('línea 3 contiene 0700 (la ola de 0740 usa la línea de 0700 según OMAHA_LANDING.md)', B.tide_lines['3'].includes('0700'));
// 5) columnas y líneas de marea por hex
const TC = require('../../data_games/omaha/tide_columns.json'); const SC = B.columnas_por_sector;
chk('93 columnas con 7 hexes cada una', Object.keys(TC).length === 93 && Object.values(TC).every(c => c.hex_por_linea.length === 7));
for (const s of B.sectores) chk('sector ' + s + ': ' + (s === 'Fox Red 8' ? 3 : 6) + ' columnas consecutivas', SC[s].length === (s === 'Fox Red 8' ? 3 : 6) && SC[s].every((c, i) => i === 0 || +c.slice(1) === +SC[s][i - 1].slice(1) + 1 || c[0] !== SC[s][i - 1][0]));
chk('Dog Red 1 = A09..A14 (números 1–6 de la diagonal); Fox Red 8 = B49..B51 (rótulos 1-2, 3-4, 5-6)', SC['Dog Red 1'].join() === 'A09,A10,A11,A12,A13,A14' && SC['Fox Red 8'].join() === 'B49,B50,B51');
chk('cada columna: hexes de la misma columna y filas no crecientes de la línea 1 a la 7 (la marea sube hacia tierra)', Object.entries(TC).every(([c, v]) => v.hex_por_linea.every((h, i) => h.slice(0, 3) === c && (i === 0 || +h.split('.')[1] <= +v.hex_por_linea[i - 1].split('.')[1]))));
chk('línea 1 (costa) de cada columna es la fila más alta (mayor número) y la 7 la más baja', Object.values(TC).every(v => +v.hex_por_linea[0].split('.')[1] > +v.hex_por_linea[6].split('.')[1]));
chk('las 7 líneas abarcan 2–6 filas por columna (≈3.5 hexes entre costa y marea alta)', Object.values(TC).every(v => { const d = +v.hex_por_linea[0].split('.')[1] - +v.hex_por_linea[6].split('.')[1]; return d >= 2 && d <= 6; }));
const interp = Object.values(TC).filter(v => v.interpolada).length; chk('24 columnas interpoladas (cifra fijada)', interp === 24);
// robustez: recalcular con ventana desplazada 9 px y comparar hexes de columnas no interpoladas
const py2 = `
import json, collections, numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
im=Image.open('/home/claude/games_src/omaha/images/Map-Omaha.png').convert('RGB')
a=np.array(im.crop((0,0,8329,1700))).astype(int)
tl=(abs(a[...,0]-126)<10)&(abs(a[...,1]-183)<10)&(abs(a[...,2]-194)<10)
sh=(abs(a[...,0]-2)<12)&(abs(a[...,1]-105)<14)&(abs(a[...,2]-131)<14)
G=json.load(open('/home/claude/gd42/data_games/omaha/grid.json'))['hexes']
TC=json.load(open('/home/claude/gd42/data_games/omaha/tide_columns.json'))
ok=0;tot=0;diff=0
for c,v in TC.items():
    if v['interpolada']: continue
    x=v['x']+9
    col=tl[:,x-2:x+3].any(axis=1);s=None;runs=[]
    for y,q in enumerate(col):
        if q and s is None:s=y
        if (not q) and s is not None: runs.append((s+y)//2);s=None
    mr=[]
    for r in runs:
        if mr and r-mr[-1]<10: mr[-1]=(mr[-1]+r)//2
        else: mr.append(r)
    scs=np.nonzero(sh[:,x-2:x+3].any(axis=1))[0]
    if len(scs)==0: continue
    inl=[r for r in mr if r>scs[0]]
    if len(inl)!=6: continue
    lst=[(G[k][1],k) for k in G if k[:3]==c]
    hx=[min(lst,key=lambda t:abs(t[0]-yy))[1] for yy in [int(scs[0])]+inl]
    tot+=1; diff+=sum(1 for h,g in zip(hx,v['hex_por_linea']) if h!=g)
print(json.dumps([tot,diff]))`;
const [tot, diff] = JSON.parse(cp.execSync("python3 -I -c \"" + py2.replace(/"/g, '\\"') + "\"").toString());
chk('robustez: con la ventana +9 px, ≥ 40 columnas comparables y ≤ 12 % de hexes distintos (' + diff + ' de ' + tot * 7 + ')', tot >= 40 && diff <= 0.12 * tot * 7);
console.log('LEDGER BM: 24 de 93 columnas de marea interpoladas entre vecinas; tolerancia de la lectura = 1 hex en columnas con contorno cerca de un borde; hexes de cada casilla de playa/“beach boxes” del VASSAL sin mapear a hex; sectores de Dog Red 1…: el sector 0 incluye la diagonal amarilla; los números 1–6 bajo «Dog Red 1» (hexes) sin interpretar; obstáculos de playa y brechas sin leer.');
console.log('omaha_beach_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
