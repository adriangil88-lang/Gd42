// Oráculo R151 — CC 2.9 Repliegue nocturno: texto del libro ↔ motor (A.ccNightWithdraw / ccNightBarred / ccCanEnter).
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '../..'); let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const PDF = '/home/claude/games_src/pdf/216dd0d9-CC_Rules_SP.pdf';
if (fs.existsSync(PDF)) { const T = cp.execFileSync('pdftotext', [PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).replace(/- /g, '').replace(/\s+/g, '');
  for (const q of ['Repliegue nocturno', 'primer turno de noche', 'abandonar el mapa', 'del día siguiente']) chk(T.includes(q.replace(/\s+/g, '')), 'texto 2.9 no contiene ' + q); }
const A = require(path.join(ROOT, 'web/src/engine/actions.js')), Cl = require(path.join(ROOT, 'web/src/engine/clock.js')), OP = require(path.join(ROOT, 'web/src/engine/opsheet.js')), G = require(path.join(ROOT, 'web/src/engine/state.js'));
Cl.config('cc');
chk(Cl.kind('2300') === 'Night' && Cl.kind('0420') === 'Dawn' && Cl.kind('0100') === 'Night', 'reloj: 2300 noche, 0420 amanecer');
const mk = turn => ({ day: '8 Jun', turn, units: {
  h1: { uid: 'h1', side: 'soviet', name: 'B-1 Hus Sherman', hex: '10.10', steps: 1, status: {}, assigned: true },
  h2: { uid: 'h2', side: 'soviet', name: 'C-1 Hus Firefly', hex: '10.11', steps: 1, status: {}, assigned: true },
  r1: { uid: 'r1', side: 'soviet', name: 'A Coy RR', hex: '10.12', steps: 1, status: {}, assigned: true },
  g1: { uid: 'g1', side: 'german', name: 'Hus Panzer', hex: '20.20', steps: 1, status: {}, assigned: true } },
  opsheets: { soviet: [{ id: 's1', side: 'soviet', implemented: true, state: 'open', units: ['h1', 'h2', 'r1'] }, { id: 's2', side: 'soviet', implemented: false, state: 'open', units: [] }], german: [] } });
let st = mk('2200'); chk(A.ccNightWithdraw(st).length === 0 && !st.units.h1.failing, 'no antes de 2300');
st = mk('0100'); chk(A.ccNightWithdraw(st).length === 0, '0100 no es el turno del repliegue (LEDGER)');
st = mk('2300'); const o = A.ccNightWithdraw(st);
chk(o.length === 2 && st.units.h1.failing && st.units.h2.failing && !st.units.h1.assigned, 'los Húsares fallan en su hoja implementada');
chk(!st.units.r1.failing && st.units.r1.assigned, 'otras unidades no fallan');
chk(!st.units.g1.failing, 'los alemanes no');
chk(st.opsheets.soviet[0].units.join() === 'r1', 'salen de la hoja');
st = mk('2300'); st.opsheets.soviet[0].implemented = false; chk(A.ccNightWithdraw(st).length === 0 && !st.units.h1.failing, 'hoja no implementada: no falla');
st = mk('2300'); st.opsheets.soviet[0].state = 'failed'; chk(A.ccNightWithdraw(st).length === 0, 'hoja no abierta: no falla');
// reentrada
st = mk('2300'); A.ccNightWithdraw(st); const u = st.units.h1;
for (const [d, t, barred] of [['8 Jun', '2400', true], ['9 Jun', '0100', true], ['9 Jun', '0400', true], ['9 Jun', '0420', false], ['9 Jun', '0900', false]]) { st.day = d; st.turn = t; chk(A.ccNightBarred(st, u) === barred, `reentrada ${d} ${t} barred=${barred}`); }
st.day = '8 Jun'; st.turn = '2400'; u.offmap = true; u.hex = null; u.exitDay = '8 Jun'; u.exitTurn = '2300'; const r = A.ccCanEnter(st, { hexes: {} }, 'h1', '1.1'); chk(!r.ok && /2\.9/.test(r.why), 'ccCanEnter bloquea con motivo 2.9: ' + r.why);
chk(!A.ccNightBarred(st, st.units.r1), 'no-Húsar nunca barrado');
// 5.x: último día
st = mk('2300'); st.day = '11 Jun'; A.ccNightWithdraw(st); st.day = '11 Jun'; st.turn = '2400'; chk(A.ccNightBarred(st, st.units.h1), 'último día: sin día siguiente => barrado');
Cl.config('gd42'); st = mk('2300'); chk(A.ccNightWithdraw(st).length === 0, 'sólo en CC'); Cl.config('cc');
// startTurn integra el hook
const src = fs.readFileSync(path.join(ROOT, 'web/src/engine/state.js'), 'utf8'); chk(/G\.onCCNightW\(st\)/.test(src) && /pendingCCNight/.test(src), 'startTurn llama al repliegue y anuncia con popup');
console.log('LEDGER NW: (1) «primer turno de noche de cada día» = 2300 (si fuese 0100 los Húsares no combatirían nunca); amanecer = 0420; (2) la salida del mapa «tan pronto como sea posible» usa el mecanismo 1.4 de unidades en fallo (la IA sale con su peso ccExit; el humano elige); (3) reentrada exige además hoja nueva (1.4).');
console.log('cc_night_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
