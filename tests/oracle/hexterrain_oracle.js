// ORÁCULO INDEPENDIENTE hex a hex del terreno «woods» (Ronda 74): las 6430 clasificaciones woods/no-woods de hexes.json contra el verde de copa re-extraído de allmaps.png a resolución completa
// (tools/forest/hex_green.py; criterio y rejilla distintos del motor, sólo celdas DENTRO del hex). Regla: «woods» ⇔ ≥2 celdas verdes. El conjunto de DISCREPANCIAS está fijado EXACTAMENTE (ledger):
// cualquier cambio de clase (woods↔otro) de cualquier hex lo altera, así que la mutación se detecta. Acuerdo exigido ≥ 98 %.
const fs = require('fs'), path = require('path'); const hx = require('../../web/assets/hexes.json'), G = require('./data/hex_green.json').verdes; let n = 0, bad = 0; const chk = (r, ok, m) => { n++; if (!ok) { bad++; if (bad < 12) console.log('VIOL', r, m); } };
const T = 2, D = Object.keys(hx).filter(h => (hx[h][2] === 'woods') !== ((G[h] || 0) >= T)).sort();
const LEDGER = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/hexterrain_ledger.json'), 'utf8'));
chk('8.1-hexes', Object.keys(hx).length === 6430, 'nº de hexes ' + Object.keys(hx).length);
chk('8.1-acuerdo', 1 - D.length / Object.keys(hx).length >= 0.98, 'acuerdo woods/no-woods ' + (1 - D.length / 6430).toFixed(4));
chk('8.1-ledger-n', D.length === LEDGER.discrepancias.length, `discrepancias ${D.length} vs ledger ${LEDGER.discrepancias.length}`);
const S = new Set(LEDGER.discrepancias); for (const h of D) chk('8.1-nueva-discrepancia', S.has(h), `${h}: terreno ${hx[h][2]} con ${G[h] || 0} celdas verdes (no está en el ledger)`);
const S2 = new Set(D); for (const h of LEDGER.discrepancias) chk('8.1-ledger-obsoleta', S2.has(h), `${h}: estaba en el ledger y ya concuerda (¿se corrigió el terreno?)`);
// sensibilidad (prueba de la propia prueba): cambiar de clase CUALQUIER hex altera el conjunto de discrepancias
{ let ok = true; for (const h of Object.keys(hx).filter((_, i) => i % 53 === 0)) { const w = hx[h][2] === 'woods', agree = w === ((G[h] || 0) >= T); const after = !w === ((G[h] || 0) >= T); if (agree === after) ok = false; } chk('8.1-sensibilidad', ok, 'el cambio de clase no altera la discrepancia'); }
// ---- Parte 2: «edificios» (village/buildings) frente a despejado, por fracción gris/blanco independiente (tools/forest/hex_settle.py), sólo hexes no-woods; umbral 0.04; discrepancias fijadas exactamente
{ const SF = require('./data/hex_settle.json').fraccion, T2 = 0.04, D2 = Object.keys(hx).filter(h => hx[h][2] !== 'woods' && ((hx[h][2] === 'village' || hx[h][2] === 'buildings') !== ((SF[h] || 0) >= T2))).sort(), L2 = LEDGER.settle_discrepancias, nonw = Object.keys(hx).filter(h => hx[h][2] !== 'woods').length;
  chk('8.1h-edificios-acuerdo', 1 - D2.length / nonw >= 0.96, 'acuerdo edificios/despejado ' + (1 - D2.length / nonw).toFixed(4));
  chk('8.1h-edificios-n', D2.length === L2.length, `discrepancias ${D2.length} vs ledger ${L2.length}`);
  const SS = new Set(L2); for (const h of D2) chk('8.1h-edificios-nueva', SS.has(h), `${h}: terreno ${hx[h][2]} con fracción ${(SF[h] || 0)} (no está en el ledger)`);
  const SD = new Set(D2); for (const h of L2) chk('8.1h-edificios-obsoleta', SD.has(h), `${h}: en el ledger y ya concuerda`);
  const pop = Object.keys(hx).filter(h => hx[h][2] === 'village' || hx[h][2] === 'buildings'); chk('8.1h-edificios-n-hexes', pop.length === 394, 'hexes con edificios ' + pop.length);
  console.log(`  edificios: ${D2.length} discrepancias fijadas, acuerdo ${(1 - D2.length / nonw).toFixed(4)}`); }
console.log(`hexterrain_oracle: ${n} comprobaciones, ${bad} violaciones (acuerdo ${(1 - D.length / 6430).toFixed(4)}, ${D.length} discrepancias fijadas)`); process.exit(bad ? 1 : 0);
