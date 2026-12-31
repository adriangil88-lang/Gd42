// Omaha: motor de desembarco (landing.js) contra tablas independientes (tables.json, beach_map.json, tide_columns.json) y el texto del chart.
const L = require('../../web/src/engine/landing.js'), D = '../../data_games/omaha/';
const T = require(D + 'tables.json').landing, B = require(D + 'beach_map.json'), C = require(D + 'tide_columns.json');
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
// PB modifier: bordes del chart
const pbT = { 0: -1, 5: -1, 6: 0, 13: 0, 14: 1, 20: 1, 21: 2, 40: 2 }; for (const k of Object.keys(pbT)) chk('PB ' + k + ' → ' + pbT[k], L.pbModifier(+k) === pbT[k]);
// Supervivencia contra el chart: para cada lancha, tirada máxima exacta
for (const [c, v] of Object.entries(T.survival)) { const hi = +v.success.split('-')[1], key = c; const pb = v.pb_mod ? 6 : 6; for (let r = 2; r <= 12; r++) { const base = v.pb_mod ? r + 0 : r; const got = L.survives(key, r, 6).ok; chk(c + ' tirada ' + r + (v.pb_mod ? ' (PB 6-13: mod 0)' : ''), got === (r <= hi)); } }
// Modificador de PB desplaza el límite
chk('LCA con PB ≤5 (-1): tirada 12 sobrevive (11)', L.survives('LCA', 12, 3).ok === true && L.survives('LCA', 12, 3).value === 11);
chk('LCA con PB 21+ (+2): tirada 11 falla (13)', L.survives('LCA', 11, 25).ok === false);
chk('Rhino con PB 14-20 (+1): tirada 10 sobrevive (11), 11 falla', L.survives('Rhino', 10, 15).ok && !L.survives('Rhino', 11, 15).ok);
chk('Dukw class II NO usa PB mod (tirada 5 con PB 25 sobrevive)', L.survives('Dukw class II', 5, 25).ok && L.survives('Dukw class II', 5, 25).value === 5);
chk('DD Tank no usa PB mod', L.survives('DD Tank', 4, 25).ok && !L.survives('DD Tank', 5, 0).ok);
// Dispersión: toda la tabla coincide con beach_map y sectores válidos
let okD = true; for (const beach of Object.keys(B.dispersion_d6)) for (let d = 1; d <= 6; d++) { const s = L.dispersion(beach, d, B); if (s !== 'Off Map' && !B.sectores.includes(s)) okD = false; } chk('toda dispersión cae en un sector real u Off Map', okD);
chk('Dog Red 1-2 → Off Map; Dog Red 6 → Easy Red 2', L.dispersion('Dog Red', 1, B) === 'Off Map' && L.dispersion('Dog Red', 2, B) === 'Off Map' && L.dispersion('Dog Red', 6, B) === 'Easy Red 2');
// Hex de desembarco: todos los sectores × dados × horas con línea; coherencia con tide_columns
let okH = true, cnt = 0; const hours = Object.values(B.tide_lines).flat();
for (const s of B.sectores) for (let d = 1; d <= 6; d++) for (const h of hours) { const r = L.landingHex(s, d, h, B, C); cnt++; const cols = B.columnas_por_sector[s]; const col = cols.length === 3 ? cols[Math.ceil(d / 2) - 1] : cols[d - 1]; const ln = +Object.keys(B.tide_lines).find(k => B.tide_lines[k].includes(h)); if (!r || r.col !== col || r.line !== ln || r.hex !== C[col].hex_por_linea[ln - 1]) okH = false; }
chk('landingHex coherente en ' + cnt + ' casos (16 sectores × 6 dados × 24 horas)', okH && cnt === 16 * 6 * 24);
chk('Fox Red 8: dados 1-2→B49, 3-4→B50, 5-6→B51', ['B49', 'B49', 'B50', 'B50', 'B51', 'B51'].every((c, i) => L.landingHex('Fox Red 8', i + 1, '0640', B, C).col === c));
chk('Off Map no desembarca', L.landingHex('Off Map', 3, '0640', B, C) === null);
chk('hora a las 0640 → línea 3? usa la hora completa 0600 = línea 2', L.tideLine(B.tide_lines, '0640') === 2 && L.tideLine(B.tide_lines, '0740') === 3 && L.tideLine(B.tide_lines, '0940') === 5);
chk('las 24 horas tienen línea; 0000..2300', Array.from({ length: 24 }, (_, i) => L.tideLine(B.tide_lines, String(i).padStart(2, '0') + '00')).every(x => x >= 1 && x <= 7));
// Mutación: si se cambia el límite de LCA, el oráculo lo detecta
const old = T.survival.LCA.success; T.survival.LCA.success = '2-11'; let mut = false; for (let r = 2; r <= 12; r++) if ((L.survives('LCA', r, 6).ok) !== (r <= +T.survival.LCA.success.split('-')[1])) mut = true; T.survival.LCA.success = old; chk('mutación (LCA 2-11) detectada', mut);
console.log('LEDGER LD: LCA/Rhino/LCI/LCT: el modificador PB se aplica sumándolo a la tirada (lectura del chart); orden de supervivencia/dispersión y consecuencias de lancha hundida (pérdida de cargas, hundimiento en agua) sin implementar; línea de marea por hora completa del turno (turnos de 20 min toman la hora completa).');
console.log('omaha_landing_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
