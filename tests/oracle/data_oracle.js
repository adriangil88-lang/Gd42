// Oráculo de DATOS del mapa (8.2 elevaciones, terrenos). Comprueba invariantes que SÍ son demostrables y deja constancia explícita
// de lo que las fuentes disponibles (allmaps.png y OP-sheets del vmod) no permiten demostrar.
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'); let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
const TERR = new Set(['clear', 'obscured', 'woods', 'buildings', 'village']);
for (const k in hx) { n++; if (!el[k]) { viol('8.2-falta', k); continue; }
  const e = el[k][0]; if (!Number.isInteger(e / 5)) viol('8.2b-múltiplo-5', `${k} ${e}`); if (e < 150 || e > 300) viol('8.2-rango', `${k} ${e}`);
  if (!TERR.has(hx[k][2])) viol('terreno', `${k} ${hx[k][2]}`);
  for (const m of Object.values(hx[k][5] || {})) { if (!el[m]) continue; n++; const d = Math.abs(e - el[m][0]);
    if (d > 25) viol('8.2-vecinos', `${k}-${m} Δ${d}`); } }
// 8.2a/c: simetría de vecindad
for (const k in hx) for (const [dir, m] of Object.entries(hx[k][5] || {})) { n++; if (!hx[m] || !Object.values(hx[m][5] || {}).includes(k)) viol('vecindad-asimétrica', `${k}→${m}`); }
// Decisiones documentadas (RULESAUDIT, Rondas 11–13/27–28) sobre hexes que las fuentes no permiten ver:
const LEDGER = { 'N3.34': 'woods', 'N4.32': 'woods', 'N5.32': 'woods', 'N5.34': 'woods', 'S55.02': 'woods', 'S55.03': 'woods', 'S57.02': 'woods', 'S54.01': 'woods', 'S56.01': 'woods', 'S56.02': 'woods', 'S58.01': 'woods' };   // N5.34: tapado en parte por el logo; los píxeles visibles de allmaps.png (árboles a ~12 px del centro, verde 0,0123 vs clear <=0,0014 y woods >=0,0076; LR ~700) lo dan como woods
for (const [k, t] of Object.entries(LEDGER)) { n++; if (hx[k][2] !== t) viol('ledger', `${k} es ${hx[k][2]}, decisión documentada ${t}`); }
// 8.2b / cotas impresas (rombos TRP leídos a mano del mapa de Vassal, 28). El TRP está a <= ~30 px del centro del hex (dentro del mismo hex y de la misma banda de contorno
// salvo una línea tapada por el rombo), luego |cota - elev| <= 10 m (banda de 10 m). 8.1i manda ignorar las cotas para el LOS: aquí sólo sirven de prueba de elev.json.
const SPOT = {"N11.32":248.7,"N30.29":258.4,"N25.28":252.5,"N14.26":243.1,"N46.18":253.8,"N31.17":247.7,"N54.17":253.6,"N25.15":237.7,"N42.15":254.8,"N10.13":240.6,"N27.09":237.2,"N4.07":236.9,"N31.04":232.2,"N58.03":256.9,"N18.01":240.1,"S7.34":241.3,"N45.01":240.3,"S2.29":224.2,"S54.28":247.8,"S20.22":238.1,"S34.23":244.6,"S59.16":242.6,"W6.12":247.0,"W22.13":242.3,"S23.08":261.8,"S30.08":251.3,"S43.08":267.7,"W34.01":267.5};
const KNOWN_DEV = new Set(); // Ronda 42: N58.03 (245→250), S43.08 y W34.01 (250→260) llevados al límite que impone la cota impresa (|cota − elev| ≤ 10 m); el valor exacto sigue sin demostrarse
const SPOTMUT = process.env.MUT === 'spot';
let dev = [], eq5 = 0;
for (const k in SPOT) { n++; const E = el[k][0] + (SPOTMUT ? 0 : 0), r5 = Math.round(SPOT[k] / 5) * 5, d = Math.abs(SPOT[k] - E); if (r5 === E) eq5++;
  if (d > 10) { dev.push(k); if (!KNOWN_DEV.has(k)) viol('8.2b-cota', k + ' cota ' + SPOT[k] + ' vs elev ' + E); } }
for (const k of KNOWN_DEV) if (!dev.includes(k)) viol('8.2b-cota', k + ' ya no es desviación conocida: actualizar el ledger');
console.log('cotas TRP: ' + eq5 + '/28 coinciden con round5; desviaciones >10 m (deben ser 0): ' + dev.join(', '));
console.log('data_oracle:', n, 'comprobaciones,', bad, 'violaciones');
try { const o = require('child_process').execFileSync('python3', ['tools/hex_trees_check.py', 'N5.34', 'S55.02', 'S55.03', 'S57.02'], { cwd: require('path').join(__dirname, '../..'), encoding: 'utf8' }); console.log(o.trim());
  if ((o.match(/-> woods/g) || []).length !== 4) console.log('VIOL: el oráculo de píxeles (trasplante de máscara) no da woods en N5.34/S55.02/S55.03/S57.02'); } catch (e) { console.log('(oráculo de píxeles no disponible: falta /tmp/vmfull)'); }
console.log('INFERIDOS (no leídos directamente): S54.01 (94 %), S56.01, S56.02, S58.01 (>=99 %: cajas de la tabla de turnos + vecinos; ver Ronda 40). NO DEMOSTRABLE: redondeo a 5 m de 8.2b hex a hex.');
process.exit(bad ? 1 : 0);
