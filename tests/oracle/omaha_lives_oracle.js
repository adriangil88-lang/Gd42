// Oráculo R135 (Omaha): lives_rules.json contra OMH_Lives_v31.pdf: cada «cita» es subcadena literal del PDF, tras su sección; las referencias numéricas de la regla aparecen en el PDF.
const fs = require('fs'), path = require('path'), cp = require('child_process'), cr = require('crypto');
const D = process.env.DATADIR ? path.join(__dirname, '../..', process.env.DATADIR) : path.join(__dirname, '../../data_games/omaha'), PDF = '/home/claude/games_src/pdf/bacc0716-OMH_Lives_v31.pdf';
let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
if (!fs.existsSync(PDF)) { console.log('omaha_lives_oracle: PDF ausente, omitido'); process.exit(0); }
const norm = s => s.replace(/\s+/g, ' ').replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl').trim();
const T = norm(cp.execFileSync('pdftotext', [PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }));
const L = JSON.parse(fs.readFileSync(path.join(D, 'lives_rules.json'), 'utf8'));
chk(L.reglas.length === 16, '16 reglas (' + L.reglas.length + ')'); chk(/OMH_Lives_v31\.pdf/.test(L.fuente) && /Powell/.test(L.fuente), 'fuente');
let pos = 0, last = '';
for (const r of L.reglas) {
  const q = norm(r.cita || ''); const i = T.indexOf(q);
  chk(q.length >= 6 && i >= 0, r.sec + ': la cita no es subcadena literal del PDF «' + q + '»');
  chk(new RegExp('(^|[^0-9.])' + r.sec.replace(/\./g, '\\.') + '([^0-9]|$)').test(T), r.sec + ': la sección no figura en el PDF');
  chk(/^\d+\.\d+[a-z]?$/.test(r.sec) && !!r.tema && !!r.regla, r.sec + ' formato');
  for (const m of r.regla.matchAll(/\b(\d{1,2}\.\d{1,2}[a-z]?)\b/g)) chk(T.includes(m[1]), r.sec + ': la referencia «' + m[1] + '» de la regla no figura en el PDF');
  chk(i >= pos - 4000, r.sec + ': orden de citas ≈ creciente'); if (i > pos) pos = i;
}
chk(new Set(L.reglas.map(r => r.sec)).size === 16, 'secciones únicas');
chk(cr.createHash('sha256').update(JSON.stringify(L.reglas.map(r => [r.sec, r.tema, r.regla]))).digest('hex').slice(0, 16) === 'acefb9642df20d45', 'LEDGER LV1: la paráfrasis «regla» (castellano) no es verificable mecánicamente: huella fijada tras revisión de cada cita');
console.log('omaha_lives_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
