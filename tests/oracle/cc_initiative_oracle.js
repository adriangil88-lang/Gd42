// Oráculo R141 (CC): «Iniciativa:» impresa en la cabecera de cada escenario ↔ iniciativa del primer turno del motor (G.rollInitiative kind 'act').
// Esperado: sale del TEXTO (CC_Scenarios_cols.txt, 1 columna) y se cruza con el PDF; real: motor con config 'cc'. 'soviet' = canadiense.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '../..'); let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const txt = fs.readFileSync(path.join(ROOT, 'data_games/cc/CC_Scenarios_cols.txt'), 'utf8').split('\n');
const heads = []; txt.forEach((l, i) => { const m = l.match(/^\s*(5\.[1-9])\s+[A-ZÁÉÍÓÚ]/); if (m && !heads.find(h => h.id === m[1])) heads.push({ id: m[1], i }); });
chk(heads.length === 9, '9 cabeceras 5.1–5.9 halladas: ' + heads.map(h => h.id));
const printed = {}; heads.forEach((h, k) => { const end = k + 1 < heads.length ? heads[k + 1].i : txt.length; for (let j = h.i; j < end; j++) { const m = txt[j].match(/Iniciativa:\s+(\S+)/); if (m) { printed[h.id] = m[1]; break; } } });
const side = w => /^Alem/.test(w) ? 'german' : /^Canad/.test(w) ? 'soviet' : '?';
const EXP = { '5.1': 'german', '5.2': 'german', '5.3': 'soviet', '5.4': 'german', '5.5': 'german', '5.6': 'german', '5.7': 'german', '5.8': 'soviet', '5.9': 'soviet' };
for (const id of Object.keys(EXP)) chk(side(printed[id] || '') === EXP[id], 'texto ' + id + ': «' + printed[id] + '» ≠ ' + EXP[id]);
const PDF = '/home/claude/games_src/pdf/216dd0d9-CC_Rules_SP.pdf';
if (fs.existsSync(PDF)) { const T = cp.execFileSync('pdftotext', ['-f', '6', '-l', '15', PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).replace(/\s+/g, ' '); const c = (re) => (T.match(re) || []).length; chk(c(/Iniciativa: Alemanes/g) === 6, 'PDF: 6 «Iniciativa: Alemanes» (5.1,5.2,5.4,5.5,5.6,5.7) → ' + c(/Iniciativa: Alemanes/g)); chk(c(/Iniciativa: Canadienses?/g) === 3, 'PDF: 3 canadienses (5.3,5.8,5.9) → ' + c(/Iniciativa: Canadienses?/g)); }
// motor
const K = require(path.join(ROOT, 'web/src/engine/clock.js')), G = require(path.join(ROOT, 'web/src/engine/state.js'));
K.config('cc');
for (const id of Object.keys(EXP)) for (const sfx of ['', ' Nombre largo', ' (Hist.)']) { const st = { scenario: id + sfx }; const r = (() => { let k = 0; return G.rollInitiative(st, 'act', () => (k++ % 2 ? 2 : 5)); })(); chk(r.winner === EXP[id], 'motor ' + id + sfx + ': ganador ' + r.winner + ' ≠ ' + EXP[id]); }
{ const st = { scenario: '5.1', _firstDone: true }; let w = new Set(); for (const [a, b] of [[6, 1], [1, 6]]) { let k = 0; w.add(G.rollInitiative(st, 'act', () => (k++ % 2 ? b : a)).winner); } chk(w.size === 2, 'tras el primer turno la iniciativa vuelve a tirarse (2.0)'); }
{ const st = { scenario: '5.1' }; for (const [a, b, e] of [[6, 1, 'german'], [1, 6, 'soviet']]) { let k = 0; const r = G.rollInitiative(st, 'cmd', () => (k++ % 2 ? b : a)); chk(r.winner === e, 'fase de mando tira dados (no fija) ' + r.winner); } }
K.config('gd42'); chk((() => { let k = 0; return G.rollInitiative({ scenario: '5.1' }, 'act', () => (k++ % 2 ? 2 : 5)); })().winner === 'soviet', 'GD42 conserva soviet en el primer turno');
console.log('LEDGER IN: BR y Omaha no imprimen «Initiative» en su reglamento (se conserva soviet = el comportamiento previo); la elección de ir primero/segundo del ganador (G.initChoice) sigue siendo decisión de jugador/IA.');
console.log('cc_initiative_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
