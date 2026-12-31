// ORÁCULO independiente de la posición del símbolo de bosque (TCS 8.1h: los símbolos naturales bloquean el LOS sólo si ésta los cruza o toca).
// Evidencia: tools/forest/forest_independent.py re-extrae el verde de copa de allmaps.png a RESOLUCIÓN COMPLETA (el motor usa map_half.jpg con otro criterio: oscuro/blanco)
// y lo compara celda a celda con trees.json. Este oráculo verifica el ledger resultante y que corresponde al trees.json actual (hash).
const fs = require('fs'), path = require('path'), crypto = require('crypto'); const root = path.join(__dirname, '../..');
const L = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/forest_ledger.json'), 'utf8')); let n = 0, bad = 0;
const chk = (r, ok, m) => { n++; if (!ok) { bad++; console.log('VIOL', r, m); } };
chk('8.1h-hash', L.trees_sha === crypto.createHash('sha1').update(fs.readFileSync(path.join(root, 'web/assets/trees.json'))).digest('hex'), 'trees.json cambió: volver a ejecutar tools/forest/forest_independent.py');
chk('8.1h-woods', L.woods_hexes > 1300, 'hexes de bosque comparados: ' + L.woods_hexes);
const g = L.alignment_grid_recall, peak = Object.entries(g).sort((a, b) => b[1] - a[1])[0];
chk('8.1h-alineación', peak[0] === '0,0', 'la máscara guardada coincide con el símbolo independiente sin desplazamiento (pico en ' + peak[0] + ')');
chk('8.1h-recall', L.recall_by_dilation_cells['3'] >= 0.95 && L.recall_by_dilation_cells['2'] >= 0.9 && L.recall_by_dilation_cells['0'] >= 0.5, 'el ≥95 % del follaje independiente cae a ≤3 celdas (18 px) de la máscara: ' + JSON.stringify(L.recall_by_dilation_cells));
chk('8.1h-discrimina', L.mean_green_cells_woods > 8 * L.mean_green_cells_clear, `criterio de verde discrimina: bosque ${L.mean_green_cells_woods} celdas vs despejado ${L.mean_green_cells_clear}`);
console.log(`forest_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
