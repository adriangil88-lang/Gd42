// ORÁCULO DE GEOMETRÍA DEL TABLERO (Ronda 78). Independiente de los datos de adyacencia: usa SÓLO las coordenadas de píxel de cada hex.
// (1) Cada enlace vecino (6 direcciones, 37 902 enlaces) apunta, dentro de 12°, a la dirección geométrica que declara (N=arriba, NE, SE, S, SW, NW) y a distancia 93–97 px.
// (2) COMPLETITUD: para cada hex y dirección, si geométricamente hay un hex a 94,5 px (tolerancia 14 px) en esa dirección, el enlace EXISTE y es ese hex; y no hay enlaces a la nada. Un enlace que falte haría impasable un lado; uno erróneo, un salto.
// (3) ETIQUETAS: en el mismo tablero, el delta (columna,fila) del vecino depende SÓLO de la dirección y la paridad de la columna (N: fila+1; NE: col+1, fila+0/+1 según paridad…).
// (4) Cada hex es único en su posición (sin solapes, mínimo 90 px entre centros).
const hx = require('../../web/assets/hexes.json'); let n = 0, bad = 0; const chk = (r, ok, m) => { n++; if (!ok) { bad++; if (bad < 14) console.log('VIOL', r, m); } };
const hs = Object.keys(hx), ANG = { N: -90, NE: -30, SE: 30, S: 90, SW: 150, NW: 210 }, D = { N: [0, -1], NE: [.866, -.5], SE: [.866, .5], S: [0, 1], SW: [-.866, .5], NW: [-.866, -.5] };
const cell = 100, g = new Map(); for (const h of hs) { const k = Math.floor(hx[h][0] / cell) + ',' + Math.floor(hx[h][1] / cell); (g.get(k) || g.set(k, []).get(k)).push(h); }
const near = (x, y) => { const cx = Math.floor(x / cell), cy = Math.floor(y / cell), r = []; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const q of g.get((cx + i) + ',' + (cy + j)) || []) r.push(q); return r; };
let links = 0, pat = {};
for (const h of hs) { const [x, y] = hx[h]; const m = h.match(/^([A-Z]+)(\d+)\.(\d+)$/); chk('geom-id', !!m, h);
  for (const q of near(x, y)) if (q !== h) chk('geom-solape', Math.hypot(hx[q][0] - x, hx[q][1] - y) >= 90, `${h} y ${q} a ${Math.hypot(hx[q][0] - x, hx[q][1] - y).toFixed(1)} px`);
  for (const [d, [ux, uy]] of Object.entries(D)) { const L = hx[h][5][d]; let best = null, bd = 1e9; for (const q of near(x + ux * 94.5, y + uy * 94.5)) { if (q === h) continue; const dd = Math.hypot(hx[q][0] - x - ux * 94.5, hx[q][1] - y - uy * 94.5); if (dd < bd) { bd = dd; best = q; } }
    const geo = bd < 14 ? best : null; chk('geom-completitud', (L || null) === geo, `${h}.${d}: enlace ${L} vs geométrico ${geo} (${bd.toFixed(1)} px)`);
    if (!L) continue; links++; const dx = hx[L][0] - x, dy = hx[L][1] - y, dist = Math.hypot(dx, dy), a = Math.atan2(dy, dx) * 180 / Math.PI, e = Math.abs(((a - ANG[d] + 540) % 360) - 180);
    chk('geom-ángulo', e <= 12, `${h}.${d}→${L} ángulo ${a.toFixed(0)}°`); chk('geom-distancia', dist >= 93 && dist <= 97, `${h}→${L} ${dist.toFixed(1)} px`);
    const b = L.match(/^([A-Z]+)(\d+)\.(\d+)$/); if (m && b && b[1] === m[1]) { const key = d + ':par' + (+m[2] % 2) + ':' + (+b[2] - +m[2]) + ',' + (+b[3] - +m[3]); pat[key] = (pat[key] || 0) + 1; } } }
const byDP = {}; for (const k of Object.keys(pat)) { const [d, p] = k.split(':'); (byDP[d + p] = byDP[d + p] || []).push(k); }
for (const [k, v] of Object.entries(byDP)) chk('geom-etiquetas', v.length === 1, `${k}: varios patrones de delta ${v.join(' ')}`);
chk('geom-n', hs.length === 6430 && links === 37902, `hexes ${hs.length}, enlaces ${links}`);

// (5) RED EXACTA: en cada tablero (W, N, S) x e y de todos los hexes siguen x = a+b·col+c·fila+d·(col%2), y = a'+… por mínimos cuadrados con residuo máximo ≤ 0,15 px (en los datos reales ≤ 0,06): un hex movido 1 px se detecta.
const B = {}; for (const h of hs) { const m = h.match(/^([A-Z]+)(\d+)\.(\d+)$/); (B[m[1]] = B[m[1]] || []).push([+m[2], +m[3], hx[h][0], hx[h][1], h]); }
const fit = (pts, f) => { const X = pts.map(p => [1, p[0], p[1], p[0] % 2]), N = 4, A = Array.from({ length: N }, () => Array(N + 1).fill(0)); X.forEach((x, i) => { for (let a = 0; a < N; a++) { for (let b = 0; b < N; b++) A[a][b] += x[a] * x[b]; A[a][N] += x[a] * f(pts[i]); } });
  for (let i = 0; i < N; i++) { let p = i; for (let r = i + 1; r < N; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;[A[i], A[p]] = [A[p], A[i]]; for (let r = 0; r < N; r++) if (r !== i) { const q = A[r][i] / A[i][i]; for (let c = i; c <= N; c++) A[r][c] -= q * A[i][c]; } }
  const w = A.map((r, i) => r[N] / r[i]); return X.map((x, i) => Math.abs(x.reduce((s, v, j) => s + v * w[j], 0) - f(pts[i]))); };
chk('geom-tableros', JSON.stringify(Object.keys(B).sort()) === '["N","S","W"]', Object.keys(B).join());
for (const [b, pts] of Object.entries(B)) { const ex = fit(pts, p => p[2]), ey = fit(pts, p => p[3]); ex.forEach((e, i) => chk('geom-red', e <= 0.15 && ey[i] <= 0.15, `${pts[i][4]}: residuo x ${e.toFixed(2)} y ${ey[i].toFixed(2)} px`)); }
console.log(`hexgeom_oracle: ${n} comprobaciones, ${bad} violaciones (${hs.length} hexes, ${links} enlaces, patrones de etiqueta ${Object.keys(pat).length})`); process.exit(bad ? 1 : 0);
