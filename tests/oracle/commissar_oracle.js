// ORÁCULO INDEPENDIENTE (Ronda 114): GD'42 3.6 «Commissars» + su ligazón con los Minefields (TCS 21.0b/21.3c, «useful in breaching minefields») y TCS 11.0 («Make a Morale Check if any result other than 'no effect'»).
// Método: (1) frases del texto; (2) barrido EXHAUSTIVO de composición de pila (bando × grupos × pasos) con un gancho que elige siempre la 1ª unidad: la opción existe sii bando soviético y hay Inf/MG con pasos;
// el efecto (un paso perdido de la unidad elegida, supresión ignorada, nada más cambia) y su exclusividad «una vez por fase y pila» (por hex; otra pila sí; cambio de fase / fin de Action Phase / inicio de turno la reabren);
// (3) tabla del Minefield recalculada desde las filas de tables.json (columna 18 y columna 9, 36 tiradas × 4 modificadores de apilamiento); (4) cualquier resultado ≠ No Effect del Minefield da Morale Check (A.mineMorale en los 4 puntos de entrada del motor, leídos del código);
// (5) estadística de la decisión de la IA; (6) LEDGER de límites.
const fs = require('fs'), root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const S = require(root + '/web/src/engine/status.js'), A = require(root + '/web/src/engine/actions.js'), H = require(root + '/web/src/engine/hexmap.js'), G = require(root + '/web/src/engine/state.js'), ML = require(root + '/web/src/engine/mines.js');
const TB = require(root + '/web/assets/tables.json'), RL = require(root + '/web/assets/rules.json'), hx = require(root + '/web/assets/hexes.json'), el = require(root + '/web/assets/elev.json'), UT = require(root + '/web/assets/unit_types.json').types;
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
// ---- T0
const t36 = RL.docs[0].blocks.find(b => b.id === '3.6').t.replace(/\s+/g, ' ');
for (const ph of ['Soviet Infantry and MG units that receive a Suppression result may choose to lose a step (one per stack) and ignore the suppression', 'only be used once in a single phase for a given stack', 'breaching minefields']) eq('T0-3.6', t36.includes(ph), true, 'frase: ' + ph);
const tc = id => RL.docs[1].blocks.find(b => b.id === id).t.replace(/\s+/g, ' ');
eq('T0-21.0b', /Area Fire strength of 18, modified for stacking only/.test(tc('21.0b')), true, '21.0b');
eq('T0-21.3c', /9 column of the Fire Table, applying only the stacking modifier/.test(tc('21.3c')), true, '21.3c');
eq('T0-11.0', /Make a Morale Check if any result other than .no effect. is achieved/.test(tc('11.0')), true, '11.0');
// ---- geometría / modelo de pila
const clear = h => hx[h][2] === 'clear' && !Object.values(hx[h][3] || {}).some(f => f.includes('river'));
const nb = h => Object.values(hx[h][5]).filter(q => hx[q]);
const hexes = Object.keys(hx).filter(h => h[0] === 'W' && clear(h) && nb(h).length === 6).slice(0, 3); const [h1, h2, h3] = hexes;
const KEY = { Inf: Object.keys(UT).find(k => /^su_/.test(k) && UT[k].category === 'infantry' && !/mg|mm/.test(k)), MG: 'su_mg_d3', Mtr: 'su_82mm', Veh: 'su_t34_3', GInf: 'de_inf_d3_f5' };
const GR = { Inf: 'Inf', MG: 'MG', Mtr: 'Mtr', Veh: undefined, GInf: 'Inf' };
const mk = (uid, side, hex, kind, steps) => { const key = KEY[kind], ty = UT[key]; return { uid, side, hex, steps, stepsMax: Math.max(steps, ty.steps || steps), mode: 'fire', ty, category: ty.category, group: GR[kind], status: {}, battalion: 'X', type: key, moveClass: kind === 'Veh' ? 'tracked' : 'foot' }; };
const mkSt = us => { const o = {}; for (const u of us) o[u.uid] = u; return { turn: '1000', day: 1, phase: 'action1', active: 'soviet', snow: false, units: o, arty: { illum: {}, cont: [], side: { german: { bats: {} }, soviet: { bats: {} } } }, smoke: {}, mines: {}, log: [], scenario: '4.1', command: false, sfaHex: {}, overwatch: false }; };
const snap = st => JSON.stringify(Object.values(st.units).map(u => [u.uid, u.steps, u.hex, !!u.status.suppressed]));
// ---- C1: barrido de composiciones: 1–3 unidades de {Inf, MG, Mtr, Veh}, pasos 1–3, bando soviético / alemán (con GInf)
const kinds = ['Inf', 'MG', 'Mtr', 'Veh'], combos = []; for (const a of kinds) { combos.push([a]); for (const b of kinds) { combos.push([a, b]); for (const c of kinds) combos.push([a, b, c]); } }
let seen = 0; S.commissarChoose = (st, hex, stk) => { seen++; return stk[0]; };
for (const side of ['soviet', 'german']) for (const combo of combos) for (const steps of [1, 2, 3]) {
  const us = combo.map((k, i) => mk('u' + i, side, h1, side === 'german' && k !== 'Veh' ? 'GInf' : k, Math.min(steps, k === 'Veh' ? 3 : steps)));
  const eligible = us.filter(u => u.steps > 0 && (u.group === 'Inf' || u.group === 'MG')), st = mkSt(us), before = JSON.parse(snap(st)), first = eligible.slice().sort((a, b) => b.steps - a.steps)[0]; seen = 0;
  const r = S.applyMorale(st, map, h1, 'Suppressed', [h2], { side }), has = side === 'soviet' && eligible.length > 0;
  eq('C1-opcion', [seen > 0, r.effect === 'commissar'], [has, has], `${side} ${combo} ${steps}: la opción sólo existe para Inf/MG soviéticos`);
  if (has) {   // el motor ofrece primero la de más pasos (10.0f)
    eq('C1-efecto', [r.lostStep, us.filter(u => u.status.suppressed).length], [first.uid, 0], `${side} ${combo}: pierde un paso la elegida y nadie queda Suppressed`);
    const lost = us.map((u, i) => before[i][1] - u.steps); eq('C1-un-paso', [lost.reduce((a, b) => a + b, 0), lost[us.indexOf(first)]], [1, 1], `${combo}: exactamente un paso, de la elegida`);
    eq('C1-eliminada', [first.steps === 0, first.hex === null], [before[us.indexOf(first)][1] === 1, before[us.indexOf(first)][1] === 1], 'unidad a 0 pasos sale del mapa'); }
}
// ---- C2: elección libre (gancho devuelve otra unidad), declinar, y sólo Inf/MG elegibles
{ const a = mk('a', 'soviet', h1, 'Inf', 3), b = mk('b', 'soviet', h1, 'MG', 2), m = mk('m', 'soviet', h1, 'Mtr', 2), st = mkSt([a, b, m]); let offered = null;
  S.commissarChoose = (s, h, stk) => { offered = stk.map(u => u.uid); return b; }; const r = S.applyMorale(st, map, h1, 'Suppressed', [h2], { side: 'soviet' });
  eq('C2-lista', offered, ['a', 'b'], 'sólo Inf y MG se ofrecen (el mortero no)'); eq('C2-elige', [r.lostStep, a.steps, b.steps, m.steps], ['b', 3, 1, 2], 'pierde el paso la unidad elegida por el dueño');
  const st2 = mkSt([mk('a', 'soviet', h1, 'Inf', 3)]); S.commissarChoose = () => null; const r2 = S.applyMorale(st2, map, h1, 'Suppressed', [h2], { side: 'soviet' }); eq('C2-declina', [r2.effect, st2.units.a.steps, !!st2.units.a.status.suppressed], ['suppressed', 3, true], '«may»: si declina queda Suppressed');
  const st3 = mkSt([mk('a', 'soviet', h1, 'Inf', 3), mk('v', 'soviet', h1, 'Veh', 2)]); let off3 = null; S.commissarChoose = (s, h, stk) => { off3 = stk.map(u => u.uid); return stk[0]; }; S.applyMorale(st3, map, h1, 'Suppressed', [h2], { side: 'soviet' }); eq('C2-veh', off3, ['a'], 'un vehículo de la pila no es elegible'); }
// ---- C3: una vez por fase y pila
{ S.commissarChoose = (st, h, stk) => stk[0]; const a = mk('a', 'soviet', h1, 'Inf', 8), c = mk('c', 'soviet', h2, 'Inf', 8), st = mkSt([a, c]); const sup = hex => S.applyMorale(st, map, hex, 'Suppressed', [h3], { side: 'soviet' });
  eq('C3-1', sup(h1).effect, 'commissar', '1ª supresión: opción'); eq('C3-2', [sup(h1).effect, a.steps], ['suppressed', 7], '2ª en la misma fase y pila: no hay opción'); eq('C3-otra-pila', sup(h2).effect, 'commissar', 'otra pila en la misma fase: sí');
  a.status.suppressed = false; G.nextPhase(st); eq('C3-fase', sup(h1).effect, 'commissar', 'nueva fase: de nuevo disponible');
  a.status.suppressed = false; eq('C3-2b', sup(h1).effect, 'suppressed', 'otra vez usada'); A.endActionPhase(st, 'german'); a.status.suppressed = false; eq('C3-endAction', sup(h1).effect, 'commissar', 'fin de Action Phase la reabre (fase 2 del mismo turno)');
  a.status.suppressed = false; A.startTurn(st); eq('C3-turno', sup(h1).effect, 'commissar', 'inicio de turno la reabre'); }
// ---- C4: la opción NO existe sin gancho si la política es 'never' ni para alemanes con política 'always'
{ S.commissarChoose = null; const a = mk('a', 'german', h1, 'GInf', 3), st = mkSt([a]); st.commissar = { soviet: 'always' }; eq('C4-aleman', S.applyMorale(st, map, h1, 'Suppressed', [h2], { side: 'german' }).effect, 'suppressed', 'los alemanes no tienen Comisarios'); }
// ---- M1: tabla del Minefield recalculada desde las filas del Fire Table
{ const FT = TB.fire_table, cols = FT.columns, rows = FT.rows_roll_ranges_by_column_index; const colIdx = lab => cols.indexOf(lab);
  const d66 = []; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) d66.push(a * 10 + b);
  const lookup = (ci, roll) => { for (const [name, byCol] of Object.entries(rows)) { const rg = byCol[cols[Math.max(0, Math.min(cols.length - 1, ci))]]; if (!rg) continue; const [lo, hi] = rg.split('..').map(Number); if (roll >= lo && roll <= (hi || lo)) return name; } return null; };
  for (const [kind, str, lab] of [['pie', 18, '17-20'], ['brecha', 9, '9-10']]) for (const sm of [-2, -1, 0, 1]) for (const roll of d66) { const ci = colIdx(lab) + sm, exp = lookup(ci, roll), got = (kind === 'pie' ? ML.attackFoot(sm, roll) : ML.attackBreach(sm, roll)).result;
    eq('M1-' + kind, got, exp, `columna ${lab}${sm >= 0 ? '+' : ''}${sm} tirada ${roll}`); } }
// ---- M2: mineMorale (TCS 11.0): No Effect ⇒ sin chequeo; resto ⇒ chequeo; soviético con Suppressed puede usar Comisario
{ for (const res of ['No Effect', 'Morale Check', '-1 step', '-2 steps', '-3 steps', '-4 steps']) { const a = mk('a', 'soviet', h1, 'Inf', 3), st = mkSt([a]); const o = A.mineMorale(st, map, 'soviet', h1, { result: res }, [a], { rollM: 11 });
    eq('M2-' + res, !!o, res !== 'No Effect', 'Morale Check ante cualquier resultado ≠ No Effect'); }
  const a = mk('a', 'soviet', h1, 'Inf', 3), st = mkSt([a]); eq('M2-vacia', A.mineMorale(st, map, 'soviet', h1, { result: '-1 step' }, [], {}), null, 'pila vacía: sin chequeo');
  const veh = mk('v', 'soviet', h1, 'Veh', 2), st2 = mkSt([veh]); eq('M2-veh', A.mineMorale(st2, map, 'soviet', h1, { result: '-1 step' }, [veh], {}), null, 'vehículos: Vehicle Morale (17.8), no este chequeo'); }
// ---- M3: puntos de entrada leídos del código (todo ataque de Minefield a pie es seguido de morale)
{ const src = fs.readFileSync(root + '/web/src/engine/actions.js', 'utf8'); const calls = [...src.matchAll(/ML\.attack(Foot|Breach)\(/g)].length; eq('M3-sitios', calls, 4, 'ataques a pie en actions.js (reinforce, move, breach, assault)');
  eq('M3-mineMorale', [...src.matchAll(/A\.mineMorale\(st, map, [^)]*\)/g)].length, 2 + 0, 'reinfHazards y A.move llaman a mineMorale (breach y asalto tienen su propio chequeo)');
  eq('M3-breach', /moraleEffect = S\.applyMorale/.test(src), true, 'A.breach hace el chequeo y aplica la moral');
  eq('M3-asalto', /r\.result && r\.result !== 'No Effect' && S\.stackAt\(st, hex, side\)/.test(src), true, 'asalto: chequeo ante cualquier resultado ≠ No Effect'); }
// ---- M4: extremo a extremo: soviético que entra en un Minefield con tirada de pérdida de paso y Suppressed por la moral → Comisario disponible
{ const a = mk('a', 'soviet', h1, 'Inf', 3), b = mk('b', 'soviet', h1, 'Inf', 3), st = mkSt([a, b]); let c = 0; S.commissarChoose = (s, h, stk) => { c++; return stk[0]; };
  const real = require(root + '/web/src/engine/morale.js'); const orig = real.check; real.check = () => ({ result: 'Suppressed' }); try { const o = A.mineMorale(st, map, 'soviet', h1, { result: '-1 step' }, [a, b], {}); eq('M4-comisario', [c, o && o.eff.effect], [1, 'commissar'], 'Suppressed por el Minefield permite al Comisario «breaching minefields»'); } finally { real.check = orig; } }
// ---- I1: IA: probabilidad = clamp(base × peso aprendido, 0.02, 0.95), base 0.5 en asalto / 0.25 fuera; elige la unidad de más pasos
{ const AI = require(root + '/web/src/ai/ai.js'); const stk = [mk('a', 'soviet', h1, 'Inf', 3), mk('b', 'soviet', h1, 'Inf', 2)]; AI.profile = null; const key = 'soviet:1', old = AI.sideW[key];
  const freq = (opts, w, N = 8000) => { AI.sideW[key] = Object.assign({}, AI.DEFAULT_W, { commissar: w }); let x = 987654321, h = 0; const orig = T.rng; T.rng = () => (x = (x * 1664525 + 1013904223) >>> 0) / 4294967296; try { for (let i = 0; i < N; i++) { const c = AI.commissarChoose(mkSt(stk), 'soviet', 1, stk, opts); if (c) { h++; if (c !== stk[0]) viol('I1-elige', 'no elige la primera (más pasos)'); } } } finally { T.rng = orig; } return h / N; };
  n++; for (const [opts, w, p] of [[{ fromAssault: true }, 1, 0.5], [{}, 1, 0.25], [{ fromAssault: true }, 0.2, 0.1], [{}, 10, 0.95], [{}, 0.001, 0.02]]) { const f = freq(opts, w); n++; if (Math.abs(f - p) > 0.025) viol('I1-prob', `asalto=${!!opts.fromAssault} peso ${w}: frecuencia ${f.toFixed(3)} ≠ ${p}`); }
  if (old) AI.sideW[key] = old; else delete AI.sideW[key]; }
// ---- LEDGER
const LEDGER = [
  ['L1', 'La elección (qué unidad pierde el paso) la hace el dueño; la IA elige la de más pasos (10.0f) y el humano ve un popup (ui_popups_oracle 3.6-popup).'],
  ['L2', 'Una pila de un solo paso puede elegir la opción (el texto no la prohíbe): la unidad se elimina y no queda Suppressed.'],
  ['L3', '«Pila» = unidades soviéticas del mismo hex en esa fase (st.commUsed por hex, se limpia en G.nextPhase, A.endActionPhase y A.startTurn).'],
  ['L4', 'Reglas sin cambio de estado por Comisario: una unidad Paralizada sigue Paralizada (3.6 sólo cita Suppression).'],
  ['L0', 'Mutantes equivalentes comprobados: MINE_AREA 17 / BREACH_AREA 10 caen en las mismas columnas impresas (17-20, 9-10); `opts.side` ≠ soviet sólo mira st. pilas soviéticas del hex, que no existen en una supresión alemana.'],
  ['L5', 'Minefield de a pie: chequeo de moral tras pérdidas (TCS 11.0) en reinfHazards, A.move y asalto; en breach (21.3c) ya existía; retirada SYR (status.js) sólo aplica pérdidas (límite: sin chequeo; 17.4h no lo prescribe).'],
];
console.log(`commissar_oracle: ${n} comprobaciones, ${bad} violaciones; LEDGER ${LEDGER.length} límites fijados`);
process.exit(bad ? 1 : 0);
