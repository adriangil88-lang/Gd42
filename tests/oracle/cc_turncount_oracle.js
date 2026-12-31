// Oráculo R140 (CC): nº de turnos impreso en cada cabecera de escenario (5.1–5.9) ↔ reloj del motor (clock.js, config 'cc'), recontado turno a turno.
// Independiente: el esperado sale del texto del libro (pdftotext), el real de K.nextTurn.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '../..'), PDF = '/home/claude/games_src/pdf/216dd0d9-CC_Rules_SP.pdf';
if (!fs.existsSync(PDF)) { console.log('cc_turncount_oracle: PDF ausente, omitido'); process.exit(0); }
let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const T = cp.execFileSync('pdftotext', ['-f', '1', '-l', '16', PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).replace(/\s+/g, ' ');
const K = require(path.join(ROOT, 'web/src/engine/clock.js')); K.config('cc');
// [primer turno impreso, último impreso, turnos impresos, fragmentos literales]
const H = [
  ['8 Jun', '0300', '8 Jun', '0800', 14, ['0300, 8 de Junio', '0800, 8 de Junio (14']],
  ['8 Jun', '0620', '8 Jun', '1520', 28, ['0620, 8 de Junio', '1520, 8 de Junio (28']],
  ['8 Jun', '1940', '8 Jun', '2300', 9, ['1940, 8 de Junio', '2300, 8 de Junio (9']],
  ['8 Jun', '2200', '9 Jun', '0820', 20, ['2200, 8 de Junio', '0820, 9 de Junio (20']],
  ['9 Jun', '1240', '9 Jun', '1600', 11, ['1240, 9 de Junio', '1600, 9 de Junio (11']],
  ['8 Jun', '0300', '8 Jun', '1800', 44, ['1800, 8 Jun (44 turn)']],
  ['8 Jun', '0300', '9 Jun', '1800', 104, ['1800, 9 Jun (104 turn)']],
  ['10 Jun', '0300', '10 Jun', '1600', 38, ['0300, 10 de Junio', '(38']],
  ['11 Jun', '1340', '11 Jun', '1940', 19, ['1340, 11 de Junio', '1940, 11 de Junio (19']],
  ['7 Jun', '0600', '7 Jun', '2400', 51, ['0600, 7 de Junio', '2400, 7 de Junio (51']]];
const count = (d0, t0, d1, t1) => { let d = d0, t = t0, k = 1; for (let i = 0; i < 600; i++) { if (d === d1 && t === t1) return k; const x = K.nextTurn(d, t); if (!x) return -1; d = x.day; t = x.t; k++; } return -2; };
for (const [d0, t0, d1, t1, c, qs] of H) {
  for (const q of qs) chk(T.includes(q), 'cita no hallada «' + q + '»');
  chk(count(d0, t0, d1, t1) === c, d0 + ' ' + t0 + '→' + d1 + ' ' + t1 + ': motor ' + count(d0, t0, d1, t1) + ' ≠ libro ' + c);
}
// los 20 min del turno de las 0620/1520/1940/2220 etc. son turnos reales del reloj (secuencia 20 min 0420–2200, horarios 2300–0400)
chk(K.nextTurn('8 Jun', '2200').t === '2300' && K.nextTurn('8 Jun', '2300').t === '2400' && K.nextTurn('8 Jun', '2400').day === '9 Jun' && K.nextTurn('8 Jun', '2400').t === '0100', 'cambio 20min→horario→medianoche');
console.log('LEDGER TC: visibilidad (noche/amanecer) del Turn Record Track de CC no leída del mapa (ya fijada en clock.js); 5.5/5.6/5.7 asignación escenario↔cabecera por orden de impresión, no por rótulo (el texto en columnas no las liga).');
console.log('cc_turncount_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
