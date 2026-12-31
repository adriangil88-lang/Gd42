// Omaha O3b: índice de escenarios (data_games/omaha/scenarios_index.json) frente al texto de las reglas (pdftotext en orden de lectura).
const fs = require('fs'), cp = require('child_process'); const J = require('../../data_games/omaha/scenarios_index.json');
const txt = cp.execSync('pdftotext /home/claude/games_src/pdf/0ec161c9-OMH_Rules.pdf -', { maxBuffer: 1 << 26 }).toString();
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const has = s => txt.includes(s);
chk('6 escenarios de enseñanza', J.teaching.length === 6);
for (const t of J.teaching) { chk('enseñanza ' + t.title + ' inicio ' + t.start, has('Start: ' + t.start)); chk('enseñanza ' + t.title + ' fin ' + t.end, has('End: ' + t.end)); }
chk('9 escenarios principales', J.main.length === 9);
for (const m of J.main) { if (m.first) { chk(m.id + ' primer turno', has('First Turn: ' + m.first)); chk(m.id + ' último turno', has('Last Turn: ' + m.last)); chk(m.id + ' mapas', has('Maps in Play: ' + m.maps)); } }
chk('al menos 5 principales con turnos', J.main.filter(m => m.first && m.last).length >= 5);
console.log('LEDGER: fuerzas, hexes de despliegue, victoria, refuerzos y artillería de cada escenario siguen como texto crudo (columnas intercaladas por pdftotext); falta estructurarlos y compararlos con Omaha-Campaign.vsav; escenarios M7–M9 con formato distinto sin First/Last Turn leído; valores de los contadores pendientes (OCR).');
console.log('omaha_scenarios_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
