// ORÁCULO DE LADOS DE HEX (Ronda 75): (1) SIMETRÍA — un río/arroyo/carretera/sendero pertenece al LADO, no al hex: ambos hexes que comparten el lado deben listar las mismas características
// (el motor lee sólo el lado del hex de salida, A.neighbors: una asimetría haría que cruzar un arroyo costase distinto según el sentido; 11 aristas lo estaban, corregidas en la Ronda 75);
// (2) AGUA independiente por imagen (tools/forest/edge_water.py: 9 muestras azul/turquesa en allmaps.png por cada una de las 18 951 aristas): «river|stream» ⇔ ≥1 muestra azul (fracción ≥0.11).
// El conjunto de discrepancias de (2) está FIJADO exactamente (ledger): cualquier alta/baja de agua en cualquier arista lo altera.
const fs = require('fs'), path = require('path'); const hx = require('../../web/assets/hexes.json'), EW = require('./data/edge_water.json'); let n = 0, bad = 0; const chk = (r, ok, m) => { n++; if (!ok) { bad++; if (bad < 14) console.log('VIOL', r, m); } };
const OP = { N: 'S', S: 'N', NE: 'SW', SW: 'NE', NW: 'SE', SE: 'NW' }, edges = [], seen = new Set(); let asym = 0;
for (const h of Object.keys(hx)) for (const [d, q] of Object.entries(hx[h][5])) { if (!hx[q]) continue; const k = [h, q].sort().join('|'); if (seen.has(k)) continue; seen.add(k);
  const a = (hx[h][3][d] || []).slice().sort(), b = (hx[q][3][OP[d]] || []).slice().sort(); chk('8.x-simetría', JSON.stringify(a) === JSON.stringify(b), `${h}.${d} ${JSON.stringify(a)} ≠ ${q}.${OP[d]} ${JSON.stringify(b)}`); if (JSON.stringify(a) !== JSON.stringify(b)) asym++;
  edges.push([k, a.includes('river') || a.includes('stream')]); }
chk('8.x-aristas', edges.length === EW.aristas && edges.length === 18951, 'nº de aristas ' + edges.length + ' vs ' + EW.aristas);
// el vecino es recíproco (si A lista a B en la dirección d, B lista a A en la opuesta)
for (const h of Object.keys(hx)) for (const [d, q] of Object.entries(hx[h][5])) if (hx[q]) chk('8.x-reciprocidad', hx[q][5][OP[d]] === h, `${h}.${d}→${q} pero ${q}.${OP[d]}→${hx[q][5][OP[d]]}`);
const L = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/hexside_ledger.json'), 'utf8')), T = 0.11, D = edges.filter(([k, w]) => w !== ((EW.azul[k] || 0) >= T)).map(e => e[0]).sort();
{ const re = /^S(5[2-9]|6[0-2])\.0[1-4]$/, cl = D.filter(k => k.split('|').every(x => re.test(x))), W = e => edges.find(x => x[0] === e)[1], sin = cl.filter(k => !W(k)), con = cl.filter(k => W(k));
  chk('8.x-agua-caja-turn-track', sin.length === L.explicadas_por_caja_turn_track && JSON.stringify(con.sort()) === JSON.stringify(L.rio_bajo_caja.sort()), `bajo las cajas del Turn Track: sin río ${sin.length}/${L.explicadas_por_caja_turn_track}, con río ${JSON.stringify(con)}`); }
const water = edges.filter(e => e[1]).length; chk('8.x-agua-acuerdo', 1 - D.length / edges.length >= 0.994, 'acuerdo agua ' + (1 - D.length / edges.length).toFixed(4));
chk('8.x-agua-n', D.length === L.discrepancias.length, `discrepancias ${D.length} vs ledger ${L.discrepancias.length}`); const S = new Set(L.discrepancias); for (const k of D) chk('8.x-agua-nueva', S.has(k), `${k}: agua ${edges.find(e => e[0] === k)[1]} con azul ${(EW.azul[k] || 0)} (no está en el ledger)`);
const S2 = new Set(D); for (const k of L.discrepancias) chk('8.x-agua-obsoleta', S2.has(k), `${k}: estaba en el ledger y ya concuerda`);
chk('8.x-agua-total', water === L.aristas_con_agua, `aristas con agua ${water} vs ${L.aristas_con_agua}`);
console.log(`hexside_oracle: ${n} comprobaciones, ${bad} violaciones (${edges.length} aristas, ${water} con agua, ${D.length} discrepancias fijadas, ${asym} asimétricas)`); process.exit(bad ? 1 : 0);
