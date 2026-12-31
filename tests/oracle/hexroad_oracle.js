// ORÁCULO DE CARRETERAS/SENDEROS POR IMAGEN (Ronda 76). Independiente: tools/forest/edge_road.py mide en allmaps.png, para cada una de las 18 951 aristas, el «amarillo-verdoso» (R+G-2B, percentil 90 de 30 muestras a ±6 px de la línea del hex, restado el fondo local).
// Reglas (doble umbral, así el ledger es pequeño y exacto): (a) score ≥ T_SI ⇒ la arista DEBE tener primary_road|secondary_road|trail; (b) score ≤ T_NO ⇒ NO debe tenerlo.
// Las discrepancias (arista, sentido) están FIJADAS: cualquier alta/baja de carretera en una arista de score extremo o cualquier cambio de la zona intermedia lo altera. La zona intermedia (T_NO<score<T_SI) NO se verifica por imagen (se declara y se cuenta).
const fs = require('fs'), path = require('path'); const hx = require('../../web/assets/hexes.json'), ER = require('./data/edge_road.json'); let n = 0, bad = 0; const chk = (r, ok, m) => { n++; if (!ok) { bad++; if (bad < 14) console.log('VIOL', r, m); } };
const T_SI = 80, T_NO = 16, R = new Set(['primary_road', 'secondary_road', 'trail']), seen = new Set(), up = [], dn = []; let mid = 0, road = 0, tot = 0;
for (const h of Object.keys(hx)) for (const [d, q] of Object.entries(hx[h][5])) { if (!hx[q]) continue; const k = [h, q].sort().join('|'); if (seen.has(k)) continue; seen.add(k); tot++;
  const f = hx[h][3][d] || [], has = f.some(t => R.has(t)); if (has) road++; const sc = ER.score[k]; if (sc === undefined) { chk('8.x-road-sin-score', false, k); continue; }
  if (sc >= T_SI && !has) up.push(k); else if (sc <= T_NO && has) dn.push(k); else if (sc > T_NO && sc < T_SI) mid++; }
chk('8.x-road-aristas', tot === ER.aristas && tot === 18951, 'aristas ' + tot);
const L = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/hexroad_ledger.json'), 'utf8'));
chk('8.x-road-falta-n', JSON.stringify(up.sort()) === JSON.stringify(L.falta_carretera), `score alto sin carretera: ${up.length} vs ledger ${L.falta_carretera.length}`);
chk('8.x-road-sobra-n', JSON.stringify(dn.sort()) === JSON.stringify(L.sobra_carretera), `carretera con score nulo: ${dn.length} vs ledger ${L.sobra_carretera.length}`);
const S1 = new Set(L.falta_carretera), S2 = new Set(L.sobra_carretera); for (const k of up) chk('8.x-road-nueva-falta', S1.has(k), `${k}: score ${ER.score[k]} sin carretera (no está en el ledger)`); for (const k of dn) chk('8.x-road-nueva-sobra', S2.has(k), `${k}: carretera con score ${ER.score[k]} (no está en el ledger)`);
chk('8.x-road-total', road === L.aristas_con_carretera && mid === L.zona_intermedia, `carretera ${road}/${L.aristas_con_carretera}, intermedia ${mid}/${L.zona_intermedia}`);
console.log(`hexroad_oracle: ${n} comprobaciones, ${bad} violaciones (${tot} aristas, ${road} con carretera/sendero, falta ${up.length}, sobra ${dn.length}, ${mid} en zona intermedia NO verificada por imagen)`); process.exit(bad ? 1 : 0);
