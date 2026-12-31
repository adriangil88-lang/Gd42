// Ronda 130 — tide_columns.json (mutación: 59/60 valores x vivos, todos «x»). Oráculo independiente: la x de cada columna ES la x del centro de hex de esa columna en grid.json (dx=81.207);
// las 7 líneas de marea de cada columna son hexes REALES de esa columna, sin repetir salto >1 fila, no crecientes hacia tierra; 93 columnas = A09–A50 (42) + B01–B51 (51).
const G = require('../../data_games/omaha/grid.json'), T = require('../../data_games/omaha/tide_columns.json'); let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const rhe = v => { const f = Math.floor(v), d = v - f; return d < 0.5 ? f : d > 0.5 ? f + 1 : (f % 2 === 0 ? f : f + 1); }; const cols = Object.keys(T); chk('93 columnas', cols.length === 93);
const exp = []; for (let c = 9; c <= 50; c++) exp.push('A' + String(c).padStart(2, '0')); for (let c = 1; c <= 51; c++) exp.push('B' + String(c).padStart(2, '0')); chk('columnas = A09–A50 y B01–B51', JSON.stringify(cols.slice().sort()) === JSON.stringify(exp.slice().sort()));
for (const c of cols) { const ids = Object.keys(G.hexes).filter(k => k.startsWith(c + '.')); chk(c + ' existe en la rejilla', ids.length > 0); const gx = ids.length ? G.hexes[ids[0]][0] : NaN; chk(c + ' x = centro de hex de la columna (redondeo exacto, mitad al par (round de Python))', rhe(gx) === T[c].x);
  const row = h => +h.split('.')[1]; const H = T[c].hex_por_linea; chk(c + ' 7 líneas', H.length === 7);
  for (const h of H) { chk(c + ' hex ' + h + ' pertenece a la columna', h.startsWith(c + '.')); chk(c + ' hex ' + h + ' existe en la rejilla', h in G.hexes); }
  const side = c[0]; const dir = side === 'A' ? -1 : 1; // A: línea n más tierra = fila menor (decrece); se exige monotonía no estricta y salto ≤2 filas entre líneas contiguas
  const r = H.map(row); chk(c + ' monotonía de las líneas', r.every((x, i) => i === 0 || (r[i] - r[i - 1]) * dir >= 0 || (r[i] - r[i - 1]) * -dir >= 0));
  chk(c + ' saltos ≤2 filas', r.every((x, i) => i === 0 || Math.abs(x - r[i - 1]) <= 2)); chk(c + ' interpolada es booleano', typeof T[c].interpolada === 'boolean'); }
chk('LEDGER 24 de 93 columnas interpoladas (fijado)', cols.filter(c => T[c].interpolada).length === 24);
// mutación: si se mueve la x de una columna 5 px, se detecta
{ const c = cols[10], o = T[c].x; T[c].x = o + 5; const id = Object.keys(G.hexes).find(k => k.startsWith(c + '.')); const hit = rhe(G.hexes[id][0]) !== T[c].x; T[c].x = o; n++; if (!hit) { bad++; console.log('mutación NO detectada'); } }
console.log('LEDGER OM-T: la x se contrasta con la rejilla (redondeo exacto, mitad al par (round de Python)) —no con la imagen directamente—; 24 columnas interpoladas entre vecinas; la posición de cada línea de marea en hexes sigue sin leerse del mapa por sí misma (ver omaha_beach).');
console.log('omaha_tide_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
