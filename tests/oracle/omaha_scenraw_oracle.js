// Oráculo R134 (Omaha): scenarios_raw.json y scenarios_index.json contra el TEXTO del reglamento OMH (T0 por subcadena, ya normalizada).
const fs = require('fs'), path = require('path'), cp = require('child_process');
const D = process.env.DATADIR ? path.join(__dirname, '../..', process.env.DATADIR) : path.join(__dirname, '../../data_games/omaha'), PDF = '/home/claude/games_src/pdf/0ec161c9-OMH_Rules.pdf';
let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
if (!fs.existsSync(PDF)) { console.log('omaha_scenraw_oracle: PDF ausente, omitido'); process.exit(0); }
const norm = s => s.replace(/\s+/g, ' ').trim();
const TXT = norm(cp.execFileSync('pdftotext', [PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }));
const PL = cp.execFileSync('pdftotext', [PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n');
const S = JSON.parse(fs.readFileSync(path.join(D, 'scenarios_raw.json'), 'utf8')), I = JSON.parse(fs.readFileSync(path.join(D, 'scenarios_index.json'), 'utf8'));
const EXP = [['1. Armor Fight', '0800', '1000 (7 turns)', 7], ['2. Infantry Fight', '0800', '1100 (10 turns)', 10], ['3. Armor Overrun Assault', '0800', '0900 (4 turns)', 4], ['5. Minefield Assault', '0700', '1100 (13 turns)', 13], ['6. Jabos ! !', '0800', '0900 (4 turns)', 4], [null, '0800', '1000 (7 turns)', 7]];
chk(S.length === EXP.length, 'nº de escenarios de enseñanza ' + S.length);
let prev = -1;
S.forEach((s, i) => { const [t, st, en, tn] = EXP[i] || [];
  chk(s.title === t && s.start === st && s.end === en, 'escenario ' + i + ' título/hora: ' + s.title + ' ' + s.start + ' ' + s.end);
  chk(PL[s.line - 1] === 'Start: ' + st, 'line = nº de línea (1-based) de «Start: ' + st + '» en pdftotext: ' + s.line + ' → «' + PL[s.line - 1] + '»');
  chk(s.line > prev, 'orden de línea creciente ' + s.line); prev = s.line;
  chk(TXT.includes(norm(s.raw)), 'escenario ' + i + ': el texto crudo NO es subcadena literal del PDF');
  chk(TXT.includes('Start: ' + st) && TXT.includes('End: ' + en), 'Start/End impresos ' + st + ' ' + en);
  chk(new RegExp('^\\d+ turns|\\((\\d+) turns\\)').test(en) && +/\((\d+) turns\)/.exec(en)[1] === tn, 'turnos ' + tn);
  for (const k of ['Map Area:', 'Start:', 'End:', 'Artillery:', 'Set Up:', 'Reinforcements:', 'Victory:']) chk(s.raw.includes(k), 'escenario ' + i + ' contiene «' + k + '»');
  if (t) chk(s.raw.startsWith('\n' + t) || s.raw.includes(t), 'título dentro del raw');
});
// el escenario 4 no figura entre los de enseñanza (el 3 va seguido del 5) y el sin título (#7 del índice) conserva sus datos: LEDGER
chk(!S.some(s => /^4\./.test(s.title || '')), 'LEDGER SR1: el escenario 4 no está en el texto de enseñanza');
chk(S[5].title === null && /Start: 0800/.test(S[5].raw), 'LEDGER SR2: último escenario sin título en el texto (cabecera ausente)');
// índice = crudo
const T = I.teaching; chk(Array.isArray(T) && T.length === S.length, 'índice enseñanza = crudo (longitud)');
T.forEach((x, i) => chk(x.title === S[i].title && x.start === S[i].start && x.end === S[i].end, 'índice ' + i + ' = crudo'));
console.log('omaha_scenraw_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
