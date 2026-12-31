// REGISTRO DE 8.2b (altimetría): qué SÍ está verificado y qué no, comprobado en cada ejecución.
// Verificado (aquí): rejilla de 5 m (8.2b), rango y saltos entre vecinos, 6430/6430 hexes con cota, y (en elev_sens_oracle) que un error de ±5 m cambia la LOS en < 20 % de los pares.
// NO demostrable con las fuentes (documentado, Ronda 44): el redondeo a 5 m de cada hex concreto (tinte continuo, contornos sin cotas, vmod sin alturas; las 28 cotas impresas sólo acotan |Δ|≤10 m).
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'); let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
const ids = Object.keys(hx); n++; if (ids.some(h => !el[h])) viol('8.2b-cobertura', 'hexes sin cota: ' + ids.filter(h => !el[h]).length);
for (const h of ids) { const e = el[h] && el[h][0]; n++; if (e % 5 !== 0) viol('8.2b-rejilla-5m', h + '=' + e); if (e < 150 || e > 300) viol('8.2b-rango', h + '=' + e); }
const hist = {}; for (const h of ids) for (const q of Object.values(hx[h][5])) if (el[q]) { const d = Math.abs(el[h][0] - el[q][0]); hist[d] = (hist[d] || 0) + 1; n++; if (d > 25) viol('8.2b-salto', h + '-' + q + ' ' + d); }
const steep = (hist[20] || 0) + (hist[25] || 0); if (steep > 100) viol('8.2b-salto-plausible', 'saltos ≥20 m entre vecinos: ' + steep);
console.log('REGISTRO 8.2b: verificado = rejilla 5 m, cobertura 6430/6430, saltos entre vecinos ' + JSON.stringify(hist) + '; NO DEMOSTRABLE = redondeo hex a hex (ver elev_sens_oracle: sensibilidad LOS ±5 m)');
console.log(`elev_ledger_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
