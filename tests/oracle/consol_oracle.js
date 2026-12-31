// ORÁCULO INDEPENDIENTE (Ronda 112): GD'42 1.3 «Consolidation». Método: (1) frases del texto de reglas; (2) predicado de elegibilidad reimplementado desde el TEXTO
// (adyacencia leída de hexes.json, tipo de unidad leído de unit_types.json) y comparado con el motor sobre un barrido exhaustivo de configuraciones;
// (3) efectos (pasos, hex, Battalion Morale, transportes); (4) flujo de Command Phase con ganchos humano/IA; (5) AI.consolPick con el peso aprendido `consol`.
const fs = require('fs'), root = require('path').join(__dirname, '../..');
require(root + '/web/src/engine/tables.js').load(require(root + '/web/assets/tables.json'));
const A = require(root + '/web/src/engine/actions.js'), H = require(root + '/web/src/engine/hexmap.js'), AI = require(root + '/web/src/ai/ai.js'), Cl = require(root + '/web/src/engine/clock.js');
const hx = require(root + '/web/assets/hexes.json'), el = require(root + '/web/assets/elev.json'), UT = require(root + '/web/assets/unit_types.json').types, RL = require(root + '/web/assets/rules.json');
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
// ---- T0: el texto de la regla
const blk = RL.docs[0].blocks.find(b => b.id === '1.3').t.replace(/\s+/g, ' ');
for (const ph of ['During the Command Phase of any night turn', 'both players may consolidate', 'platoons, MG units or multistep Vehicle units', 'stacked with or adjacent to each other', 'from the same battalion', 'be the same type', 'may not be Suppressed or Paralyzed', 'Units not assigned to a battalion may not consolidate', 'remove any number of steps desired', 'do NOT count towards Battalion Morale'])
  eq('T0', blk.includes(ph), true, 'frase de 1.3: ' + ph);
// ---- geometría y utilidades
const nb = h => Object.values(hx[h][5]).filter(q => hx[q]), clear = h => hx[h][2] === 'clear';
const c0 = Object.keys(hx).find(h => h[0] === 'W' && clear(h) && nb(h).length === 6 && nb(h).every(q => clear(q) && nb(q).length === 6 && nb(q).every(clear))); const ring1 = nb(c0), far = nb(ring1[0]).find(q => q !== c0 && !ring1.includes(q) && !nb(c0).includes(q));
const adj = (p, q) => p === q || nb(p).includes(q);
eq('geo', [adj(c0, ring1[0]), adj(c0, far)], [true, false], 'hex a 2 de distancia no es adyacente');
const mk = (uid, side, hex, key, steps, extra) => Object.assign({ uid, side, hex, steps, stepsMax: Math.max(steps, UT[key].steps || steps), mode: 'fire', ty: UT[key], category: UT[key].category, group: ((UT[key].weapon_label || '').match(/MG|mortar|Mtr|AT|IG|AA/) || [])[0], status: {}, battalion: 'X', type: key, ma: 6, moveClass: 'foot', mpUsed: 0 }, extra || {});
const mkSt = (us, turn, phase) => { const st = { turn: turn || '2200', day: 1, phase: phase || 'command', active: null, snow: false, units: {}, arty: { illum: {}, cont: [], missions: [] }, smoke: {}, mines: {}, log: [], scenario: '4.1', command: false, overwatch: false, sfaHex: {}, bm: {}, vm: {} }; for (const u of us) { u.phaseHex = u.hex; st.units[u.uid] = u; } A.bind(st); return st; };
const KEY = { inf: 'de_inf_d3_f5', inf2: 'de_inf_d4_f5', mg: 'de_mg_d2', mg2: 'de_mg_d3', mtr: 'de_81mm_d2', at: 'de_50AT_tow18', veh: 'su_t34_4', veh2: 'su_t34_3', veh1: 'de_stugIIIF' };
for (const k of Object.values(KEY)) eq('datos', !!UT[k], true, 'tipo ' + k + ' existe');
// ---- D1: datos: el máximo de pasos de cada unidad del roster coincide con el de su tipo (el motor mira stepsMax de la unidad; el texto, «multistep Vehicle units»)
for (const r of require(root + '/web/assets/roster.json').units) if (r.category === 'vehicle') eq('D1', (r.steps_max > 1) === ((UT[r.type_key].steps || 1) > 1), true, 'vehículo ' + r.uid + ' steps_max vs tipo');
// ---- Predicado INDEPENDIENTE (desde el texto): sólo platoons (infantería), unidades MG y Vehicles multipaso
const kindOf = u => { const t = UT[u.type]; if (t.category === 'vehicle') return (t.steps || 0) > 1 ? 'V' : null; if (t.category === 'infantry') return 'P'; if (t.category === 'weapon' && t.weapon_label === 'MG') return 'M'; return null; };
const night = t => { const h = Math.floor(+t / 100); return h >= 17 || h <= 5; };   // TCS: Night 1700–0500 (0600/1600 Twilight, 0700 Dawn, 1500 Dusk)
const exp = (st, a, b) => st.phase === 'command' && night(st.turn) && a.side === b.side && a.battalion && a.battalion === b.battalion && a.type === b.type && !!kindOf(a) && !a.status.suppressed && !a.status.paralyzed && !b.status.suppressed && !b.status.paralyzed && adj(a.hex, b.hex);
// ---- C1: barrido exhaustivo de factores (turno × fase × tipo × estado × batallón × distancia × bando)
const cfgs = []; let seen = { T: 0, F: 0 };
for (const turn of ['2200', '0100', '1700', '0500', '1600', '0600', '0700', '1000', '1500', '1800'])
  for (const phase of ['command', 'action1', 'airArty'])
    for (const [kn, key] of Object.entries(KEY))
      for (const stat of [null, 'suppressed', 'paralyzed']) for (const stat2 of [null, 'suppressed', 'paralyzed']) for (const bn of ['same', 'diff', 'none']) for (const where of ['stack', 'adj', 'far']) for (const side2 of ['same', 'other']) {
        const hexB = where === 'stack' ? c0 : where === 'adj' ? ring1[0] : far;
        const sm = UT[key].steps || 1, a = mk('a', 'german', c0, key, Math.min(2, sm), { stepsMax: sm }), b = mk('b', side2 === 'same' ? 'german' : 'soviet', hexB, key, 1, { stepsMax: sm });
        if (bn === 'diff') b.battalion = 'Y'; if (bn === 'none') { a.battalion = undefined; b.battalion = undefined; } if (stat) b.status[stat] = true; if (stat2) a.status[stat2] = true;
        const st = mkSt([a, b], turn, phase); const got = !!A.canConsolidate(st, map, a, b), e = !!exp(st, a, b); seen[e ? 'T' : 'F']++;
        eq('C1', got, e, `${kn} turno ${turn} fase ${phase} estado ${stat}/${stat2} bn ${bn} ${where} ${side2}`); }
eq('C1-cobertura', seen.T > 50 && seen.F > 1000, true, 'el barrido contiene casos positivos y negativos: ' + JSON.stringify(seen));
// tipos distintos del mismo batallón
{ const a = mk('a', 'german', c0, KEY.inf, 2), b = mk('b', 'german', c0, KEY.inf2, 1), st = mkSt([a, b]); eq('C2', !!A.canConsolidate(st, map, a, b), false, 'distinto tipo (mismo batallón) no consolida'); }
{ const a = mk('a', 'german', c0, KEY.mg, 2), b = mk('b', 'german', c0, KEY.mtr, 1), st = mkSt([a, b]); eq('C2', !!A.canConsolidate(st, map, a, b), false, 'MG con Mortar no'); }
{ const a = mk('a', 'german', c0, KEY.inf, 2), b = mk('b', 'german', c0, KEY.mg, 1), st = mkSt([a, b]); eq('C2', !!A.canConsolidate(st, map, a, b), false, 'platoon con MG no (tipos distintos)'); }
// ---- E1: efectos
{ const a = mk('a', 'german', c0, KEY.inf, 2, { stepsMax: 5 }), b = mk('b', 'german', ring1[0], KEY.inf, 2, { stepsMax: 5 }), st = mkSt([a, b]); st.bm = { X: { inf: 0, other: 0, counted: 0 } }; const bm0 = JSON.stringify(st.bm);
  const r = A.consolidate(st, map, 'a', 'b', 1); eq('E1', [r.ok, a.steps, b.steps, a.hex, !!r.eliminated], [true, 1, 3, c0, false], '1 paso pasa de a a b ("any number of steps desired")');
  const r2 = A.consolidate(st, map, 'a', 'b', 5); eq('E1', [r2.ok, a.steps, b.steps, a.hex, !!r2.eliminated, JSON.stringify(st.bm)], [true, 0, 4, null, true, bm0], 'pide 5, pasan 1 (los que tiene); a queda eliminada y NO cuenta para Battalion Morale');
  eq('E1-cap', [A.consolidate(st, map, 'a', 'b', 1).ok], [false], 'una unidad eliminada no consolida más'); }
{ const a = mk('a', 'german', c0, KEY.inf, 4, { stepsMax: 5 }), b = mk('b', 'german', c0, KEY.inf, 3, { stepsMax: 5 }), st = mkSt([a, b]); const r = A.consolidate(st, map, 'a', 'b', 4); eq('E2-capacidad', [r.ok, r.moved, a.steps, b.steps], [true, 2, 2, 5], 'el destino no excede su máximo de pasos'); }
{ const a = mk('a', 'german', c0, KEY.inf, 1, { stepsMax: 5 }), b = mk('b', 'german', c0, KEY.inf, 5, { stepsMax: 5 }), st = mkSt([a, b]); eq('E3-lleno', A.consolidate(st, map, 'a', 'b', 1).ok, false, 'destino lleno: nada'); }
{ const a = mk('a', 'german', c0, KEY.inf, 2), b = mk('b', 'german', c0, KEY.inf, 1, { stepsMax: 5 }), st = mkSt([a, b]); eq('E4-cero', [A.consolidate(st, map, 'a', 'b', 0).ok, A.consolidate(st, map, 'a', 'b', -3).ok, A.consolidate(st, map, 'a', 'b', 0.4).ok], [false, false, false], 'n<=0 no hace nada'); }
// ---- E5: unidades montadas / transportes: una unidad eliminada deja de estar transportada; un Vehicle que transporta no cede pasos
{ const v = mk('v', 'german', c0, KEY.veh1, 1), p = mk('p', 'german', c0, KEY.inf, 2, { stepsMax: 5, mounted: true, mountedOn: { uid: 'v', carrier: false } }), q = mk('q', 'german', c0, KEY.inf, 1, { stepsMax: 5 }), st = mkSt([v, p, q]);
  const r = A.consolidate(st, map, 'p', 'q', 2); eq('E5', [r.ok, p.mounted, p.mountedOn, p.hex, p.lastHex], [true, false, null, null, c0], 'la unidad transportada que queda eliminada deja de estar montada'); }
{ const v1 = mk('v1', 'soviet', c0, KEY.veh, 3, { stepsMax: 4 }), v2 = mk('v2', 'soviet', c0, KEY.veh, 1, { stepsMax: 4 }), p = mk('p', 'soviet', c0, KEY.inf, 2, { stepsMax: 5, mounted: true, mountedOn: { uid: 'v1', carrier: false } }), st = mkSt([v1, v2, p]);
  const o = A.consolidateOptions(st, map, 'soviet'); eq('E5b', [o.some(x => x.from === 'v1'), o.some(x => x.from === 'v2' && x.to === 'v1')], [false, true], 'el Vehicle que transporta no cede pasos (no se crean bajas); el otro sí');
  eq('E5b2', A.consolidate(st, map, 'v1', 'v2', 1).ok, false, 'consolidate lo rechaza también'); }
// ---- O1: consolidateOptions coincide con el predicado
{ const us = [mk('a', 'german', c0, KEY.mg, 1), mk('b', 'german', ring1[0], KEY.mg, 1), mk('c', 'german', ring1[1], KEY.mg, 2, { battalion: 'Y' }), mk('d', 'german', far, KEY.mg, 1), mk('e', 'german', c0, KEY.inf, 3, { stepsMax: 5 }), mk('f', 'german', c0, KEY.inf, 2, { stepsMax: 5 }), mk('g', 'german', c0, KEY.at, 1)];
  const st = mkSt(us); const got = A.consolidateOptions(st, map, 'german').map(o => o.from + '>' + o.to).sort();
  const want = []; for (const a of us) for (const b of us) if (a !== b && exp(st, a, b) && Math.min(a.steps, b.stepsMax - b.steps) > 0) want.push(a.uid + '>' + b.uid); eq('O1', got, want.sort(), 'opciones = predicado del texto (MG, platoons; AT/otro batallón/lejos fuera)');
  eq('O1-MG', got.includes('a>b') && got.includes('b>a'), true, 'las unidades MG SÍ consolidan (la regla las nombra)'); }
// ---- F1: flujo de Command Phase (sólo noche; humano → cola; IA → gancho; sin gancho nada)
const pair = (side, bnTurn) => { const a = mk('a', side, c0, KEY.inf, 2, { stepsMax: 5 }), b = mk('b', side, ring1[0], KEY.inf, 2, { stepsMax: 5 }); return mkSt([a, b], bnTurn, 'command'); };
{ A.deferConsol = null; A.consolPick = null; let st = pair('german', '2200'); eq('F1-sin-gancho', [A.commandConsolidate(st, map).length, st.units.a.steps, st.units.b.steps, (st.pendingConsol || []).length], [0, 2, 2, 0], 'sin gancho no se decide por el jugador');
  A.consolPick = (s, m, side) => [{ from: 'a', to: 'b', n: 2 }]; st = pair('german', '2200'); let o = A.commandConsolidate(st, map); eq('F1-IA', [o.length, o[0] && o[0].n, st.units.a.hex, st.units.b.steps], [1, 2, null, 4], 'gancho IA aplica el traspaso');
  st = pair('german', '1000'); o = A.commandConsolidate(st, map); eq('F1-día', [o.length, st.units.b.steps], [0, 2], 'de día no hay consolidación');
  st = pair('german', '1600'); eq('F1-crepúsculo', A.commandConsolidate(st, map).length, 0, '1600 es Twilight, no Night');
  st = pair('german', '2200'); st.phase = 'action1'; eq('F1-fase', A.commandConsolidate(st, map).length, 0, 'fuera de la Command Phase no se consolida');
  A.deferConsol = side => side === 'german'; st = pair('german', '2200'); o = A.commandConsolidate(st, map); eq('F1-humano', [o.length, JSON.stringify(st.pendingConsol), st.units.b.steps], [0, JSON.stringify([{ side: 'german', turn: '2200' }]), 2], 'humano: se encola un popup y NO se decide por él');
  st.phase = 'airArty'; eq('F1-pendiente', [A.consolidate(st, map, 'a', 'b', 1).ok, st.units.a.steps, st.units.b.steps], [true, 1, 3], 'con el popup pendiente de este turno sí se puede consolidar aunque la UI haya avanzado de fase');
  st.turn = '2300'; eq('F1-pendiente-otro-turno', A.consolidate(st, map, 'a', 'b', 1).ok, false, 'el pendiente caduca al cambiar de turno');
  A.deferConsol = null; A.consolPick = null; }
// ---- F2: la IA no consolida en la Action Phase (antes lo hacía AI.playAction)
{ const src = fs.readFileSync(root + '/web/src/ai/ai.js', 'utf8'); eq('F2', /autoConsolidate/.test(src), false, 'ai.js ya no consolida en la Action Phase'); eq('F2b', /autoConsolidate/.test(fs.readFileSync(root + '/web/src/engine/actions.js', 'utf8')), false, 'sin consolidación automática en el motor'); }
// ---- I1: la IA decide con el peso aprendido `consol`
{ const mkMany = () => { const us = []; let i = 0; for (const h of [c0, c0, c0, c0]) us.push(mk('u' + (i++), 'german', h, KEY.inf, 1, { stepsMax: 5 })); us.push(mk('w0', 'german', ring1[0], KEY.mg, 1), mk('w1', 'german', ring1[0], KEY.mg, 1)); return mkSt(us, '2200', 'command'); };
  const W = AI.W(3, 'german'); const w0 = W.consol; eq('I1-peso', typeof w0 === 'number' && w0 >= 0 && w0 <= 1, true, 'existe el peso `consol` en [0,1]');
  const run = (w, seed) => { W.consol = w; let s = (Math.imul(seed, 2654435761) >>> 0) || 1; const R0 = Math.random; Math.random = () => { s = (Math.imul(s ^ (s >>> 15), 2246822519) + 374761393) >>> 0; s = (s ^ (s >>> 13)) >>> 0; return s / 4294967296; }; const st = mkMany(); const mv = AI.consolPick(st, map, 'german'); Math.random = R0; return { st, mv }; };
  let r = run(0, 7); eq('I1-0', r.mv.length, 0, 'peso 0: nunca consolida');
  r = run(1, 7); eq('I1-1', r.mv.length > 0, true, 'peso 1: consolida todo lo posible'); const stepsBefore = Object.values(r.st.units).reduce((a, u) => a + u.steps, 0);
  for (const m of r.mv) { const ok = A.consolidate(r.st, map, m.from, m.to, m.n); eq('I1-legal', [ok.ok, ok.moved], [true, m.n], 'cada movimiento de la IA es legal y completo ' + m.from + '>' + m.to); }
  eq('I1-pasos', Object.values(r.st.units).reduce((a, u) => a + u.steps, 0), stepsBefore, 'la IA no crea ni destruye pasos');
  const one = w => { let hit = 0; for (let k = 0; k < 400; k++) { W.consol = w; let q = k + 11; const R0 = Math.random; Math.random = () => { q = (q + 0x6D2B79F5) >>> 0; let t = q; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; const st = mkSt([mk('p', 'german', c0, KEY.inf, 1, { stepsMax: 5 }), mk('q', 'german', c0, KEY.inf, 1, { stepsMax: 5 })], '2200', 'command'); hit += AI.consolPick(st, map, 'german').length; Math.random = R0; } return hit / 400; };
  const f0 = one(0), f5 = one(0.5), f1 = one(1); eq('I1-prob', [f0, f5 > 0.68 && f5 < 0.82, f1], [0, true, 1], 'dos sentidos posibles del mismo traspaso, cada uno aceptado con probabilidad = peso (P=1-(1-w)^2=0.75): ' + [f0, f5, f1].join('/')); W.consol = w0; }
// ---- I2: política de la IA: cede la unidad con menos pasos a otra que los absorba ENTEROS (nunca un traspaso parcial) y sin invertir
{ const W = AI.W(3, 'german'), w0 = W.consol; W.consol = 1; const st = mkSt([mk('p', 'german', c0, KEY.inf, 3, { stepsMax: 5 }), mk('q', 'german', c0, KEY.inf, 4, { stepsMax: 5 })], '2200', 'command'); eq('I2-capacidad', AI.consolPick(st, map, 'german').length, 0, 'ningún traspaso que no quepa entero');
  const st2 = mkSt([mk('p', 'german', c0, KEY.inf, 1, { stepsMax: 5 }), mk('q', 'german', c0, KEY.inf, 3, { stepsMax: 5 })], '2200', 'command'); const mv = AI.consolPick(st2, map, 'german'); eq('I2-sentido', mv.map(m => m.from + '>' + m.to + ':' + m.n), ['p>q:1'], 'la más débil cede a la más fuerte, no al revés'); const st3 = mkSt([mk('p', 'german', c0, KEY.inf, 2, { stepsMax: 6 }), mk('q', 'german', c0, KEY.inf, 3, { stepsMax: 3 })], '2200', 'command'); eq('I2-no-invierte', AI.consolPick(st3, map, 'german').length, 0, 'no cede la unidad más fuerte a la más débil'); W.consol = w0; }
// ---- U1: la interfaz ya no tiene el botón automático y sí el popup con elección
{ const g = fs.readFileSync(root + '/web/src/ui/game.js', 'utf8'); eq('U1', [/gdCons/.test(g), /consNext/.test(g), /GDActions\.deferConsol\s*=/.test(g), /commandConsolidate/.test(g), /pendingConsol/.test(g)], [false, true, true, true, true], 'UI: popup de Consolidación en Command Phase, sin botón automático'); }
// ---- L: LÍMITES FIJADOS (ledger tipado: cada uno con su comprobación; lo que el texto no cubre y el motor decide de forma fija y documentada)
const LEDGER = {
  'L1 Mortar/AT/IG/AA no consolidan': () => { const a = mk('a', 'german', c0, KEY.mtr, 2), b = mk('b', 'german', c0, KEY.mtr, 1), st = mkSt([a, b]); return [!!A.canConsolidate(st, map, a, b), A.consolKind(a)]; },
  'L2 el texto «platoons, MG units or multistep Vehicle units» se lee como lista cerrada (los Mortar son «weapon», no MG)': () => [A.consolKind(mk('x', 'german', c0, KEY.at, 1)), A.consolKind(mk('y', 'german', c0, KEY.veh1, 1))],
  'L3 Vehicle Morale no se toca: sólo se consideran Battalion Morale (el texto) y se deja st.vm intacto': () => { const a = mk('a', 'soviet', c0, KEY.veh, 1, { stepsMax: 4 }), b = mk('b', 'soviet', c0, KEY.veh, 2, { stepsMax: 4 }), st = mkSt([a, b]); st.vm = { F: { vm: 1 } }; A.consolidate(st, map, 'a', 'b', 1); return [JSON.stringify(st.vm), a.hex]; },
  'L4 un Vehicle que transporta unidades no cede pasos (evita bajas por 24.1d/e)': () => { const v1 = mk('v1', 'soviet', c0, KEY.veh, 3, { stepsMax: 4 }), v2 = mk('v2', 'soviet', c0, KEY.veh, 1, { stepsMax: 4 }), p = mk('p', 'soviet', c0, KEY.inf, 1, { stepsMax: 5, mounted: true, mountedOn: { uid: 'v1', carrier: false } }), st = mkSt([v1, v2, p]); return A.consolidate(st, map, 'v1', 'v2', 1).ok; },
  'L5 el humano decide por popup en la Command Phase; en red sólo el lado local (el remoto usa el gancho de IA)': () => { A.deferConsol = s => s === 'german'; const st = mkSt([mk('a', 'german', c0, KEY.inf, 1, { stepsMax: 5 }), mk('b', 'german', c0, KEY.inf, 1, { stepsMax: 5 }), mk('c', 'soviet', ring1[1], KEY.inf, 1, { stepsMax: 5 }), mk('d', 'soviet', ring1[1], KEY.inf, 1, { stepsMax: 5 })]); A.consolPick = (s, m, side) => side === 'soviet' ? [{ from: 'c', to: 'd', n: 1 }] : []; const o = A.commandConsolidate(st, map); A.deferConsol = null; A.consolPick = null; return [o.map(x => x.side), (st.pendingConsol || []).map(x => x.side)]; },
  'L6 un Consolidación no puede dejar una unidad sin hex salvo que quede a 0 pasos (eliminada)': () => { const a = mk('a', 'german', c0, KEY.inf, 3, { stepsMax: 5 }), b = mk('b', 'german', c0, KEY.inf, 1, { stepsMax: 5 }), st = mkSt([a, b]); A.consolidate(st, map, 'a', 'b', 2); return [a.steps, a.hex === c0, b.steps]; },
};
const LEXP = { 'L1 Mortar/AT/IG/AA no consolidan': [false, null], 'L2 el texto «platoons, MG units or multistep Vehicle units» se lee como lista cerrada (los Mortar son «weapon», no MG)': [null, null],
  'L3 Vehicle Morale no se toca: sólo se consideran Battalion Morale (el texto) y se deja st.vm intacto': ['{"F":{"vm":1}}', null], 'L4 un Vehicle que transporta unidades no cede pasos (evita bajas por 24.1d/e)': false,
  'L5 el humano decide por popup en la Command Phase; en red sólo el lado local (el remoto usa el gancho de IA)': [['soviet'], ['german']], 'L6 un Consolidación no puede dejar una unidad sin hex salvo que quede a 0 pasos (eliminada)': [1, true, 3] };
for (const k of Object.keys(LEDGER)) { const got = LEDGER[k](); eq('LEDGER', got, LEXP[k], k); }
eq('LEDGER-completo', Object.keys(LEDGER).length, 6, 'seis límites fijados');
console.log(`consol_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
