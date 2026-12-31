// BR: moral (2.2 Marines, 2.3 Paracaidistas, 3.3a/3.3b japoneses) recalculado desde el texto del reglamento.
const CL = require('../../web/src/engine/clock.js'); CL.config('br');
require('../../web/src/engine/tables.js').load(require('../../web/assets/games/br/tables.json'));
const A = require('../../web/src/engine/actions.js'), S = require('../../web/src/engine/status.js'), M = require('../../web/src/engine/morale.js');
let n = 0, bad = 0; const chk = (w, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; console.log('VIOLACIÓN', w, 'motor', JSON.stringify(g), 'esperado', JSON.stringify(e)); } };
// 3.3a: 8-11 pasos -1; 12-15 -2; 16-20 -3; texto impreso: 16-20 = -3  «-1 por cada 4 adicionales (redondeo abajo)»
for (const [s, e] of [[1, 0], [7, 0], [8, -1], [11, -1], [12, -2], [15, -2], [16, -3], [19, -3], [20, -3], [21, -4], [24, -5]]) chk('pila ' + s, A.brStackMod(s) + 0, e + 0);
const mk = (steps, side = 'german', extra = []) => { const st = { units: {} }; let i = 0; for (const x of steps) st.units['u' + i] = { uid: 'u' + i, hex: '5.5', side, steps: x, status: {} }, i++; for (const e of extra) st.units['e' + i++] = Object.assign({ hex: '5.5', steps: 1, status: {} }, e); return st; };
chk('flags japoneses 8 pasos', A.brFlags(mk([5, 3]), '5.5', { night: true }), { night: true, extra: -1, nightOff: true, clamp0: true });
chk('flags EE.UU. sin cambio', A.brFlags(mk([5, 3], 'soviet'), '5.5', { night: true }), { night: true });
chk('flags pila mixta sin cambio', A.brFlags(mk([5], 'german', [{ side: 'soviet' }]), '5.5', {}), {});
// valor de moral: 3.3b (sin modificador nocturno) y mínimo 0
chk('3.3b sin modif. nocturno', M.check([{ printed: 3, stepsLost: 0 }], 0, { night: true, nightOff: true, extra: 0 }, 11).value, 3);
chk('con modif. nocturno (EE.UU.)', M.check([{ printed: 3, stepsLost: 0 }], 0, { night: true }, 11).value, 4);
chk('3.3a restar', M.check([{ printed: 3, stepsLost: 0 }], 0, { extra: -2, clamp0: true }, 11).value, 1);
chk('3.3a nivel <0 vale 0', M.check([{ printed: 1, stepsLost: 0 }], 0, { extra: -3, clamp0: true }, 11).value, 0);
chk('sin clamp no cambia (EE.UU.)', M.check([{ printed: 1, stepsLost: 0 }], 0, { extra: -3 }, 11).value, -2);
// 2.2 Marines
const st = { units: { a: { hex: '3.3', steps: 3, battalion: '1st Raider Bn' } } };
chk('Marine SYR → Suppressed', S.brMarineResult(st, '3.3', 'SYR', { side: 'soviet' }), 'Suppressed');
chk('Marine Suppressed fuera de asalto', S.brMarineResult(st, '3.3', 'Suppressed', { side: 'soviet' }), 'Suppressed');
chk('Marine asalto ignora Suppressed', S.brMarineResult(st, '3.3', 'Suppressed', { side: 'soviet', fromAssault: true }), 'No Effect');
chk('Marine asalto ignora SYR', S.brMarineResult(st, '3.3', 'SYR', { side: 'soviet', fromAssault: true }), 'No Effect');
chk('Marine Paralyzed/Surrender no cambian', [S.brMarineResult(st, '3.3', 'Paralyzed', { side: 'soviet', fromAssault: true }), S.brMarineResult(st, '3.3', 'Surrender', { side: 'soviet' })], ['Paralyzed', 'Surrender']);
chk('japonés SYR no cambia', S.brMarineResult(st, '3.3', 'SYR', { side: 'german' }), 'SYR');
// 2.3 Paracaidistas
const sp = { units: { p: { hex: '3.3', steps: 3, battalion: '1st Para Bn' } } };
chk('Para sin Torgerson: SYR normal', S.brMarineResult(sp, '3.3', 'SYR', { side: 'soviet' }), 'SYR');
sp.brTorgerson = true; chk('Para con Torgerson: como Marine', S.brMarineResult(sp, '3.3', 'SYR', { side: 'soviet' }), 'Suppressed');

// 3.4c banzai: redondeo normal de 1d6/2 y cambio de resultados del japonés que inicia el asalto
for (const [d, e] of [[1, 1], [2, 1], [3, 2], [4, 2], [5, 3], [6, 3]]) chk('1d6/2 con ' + d, S.brBanzaiSteps(d), e);
{ const mkj = () => { const st0 = { units: {}, turn: '2000', day: '12 Sep' }; st0.units.j1 = { uid: 'j1', hex: '4.4', side: 'german', steps: 5, stepsMax: 5, category: 'infantry', status: {}, battalion: 'x' }; st0.units.j2 = { uid: 'j2', hex: '4.4', side: 'german', steps: 2, stepsMax: 5, category: 'infantry', status: {}, battalion: 'x' }; return st0; };
  const ap = (res, o) => { const st0 = mkj(); S.afterLoss = null; const r = S.brBanzai(st0, '4.4', res, Object.assign({ side: 'german', fromAssault: true, initiator: true }, o)); return [r, st0]; };
  let [r, st1] = ap('Suppressed', {}); chk('banzai Suppressed → pierde 1 paso, sin Suppressed', [r.lost.length, st1.units.j1.steps + st1.units.j2.steps, !!st1.units.j1.status.suppressed], [1, 6, false]);
  [r, st1] = ap('SYR', { banzaiRoll: 5 }); chk('banzai SYR d6=5 → 3 pasos', [r.lost.length, st1.units.j1.steps + st1.units.j2.steps], [3, 4]);
  [r, st1] = ap('Paralyzed', { banzaiRoll: 1 }); chk('banzai Paralyzed d6=1 → 1 paso', r.lost.length, 1);
  chk('banzai Surrender no cambia (lo trata surrender)', S.brBanzai(mkj(), '4.4', 'Surrender', { side: 'german', fromAssault: true, initiator: true }), null);
  chk('el defensor japonés NO usa banzai', S.brBanzai(mkj(), '4.4', 'Suppressed', { side: 'german', fromAssault: true, initiator: false }), null);
  chk('marine no usa banzai', S.brBanzai(mkj(), '4.4', 'Suppressed', { side: 'soviet', fromAssault: true, initiator: true }), null); }
// 3.4a: restricción de primera acción
{ const st0 = { units: { j: { uid: 'j', hex: '4.4', phaseHex: '4.4', side: 'german', category: 'infantry', steps: 3, status: { moved: true } }, m: { uid: 'm', hex: '4.5', side: 'soviet', steps: 3, status: {} } } };
  const mp = { neighbors: h => h === '4.4' ? [{ id: '4.5' }] : h === '4.5' ? [{ id: '4.4' }] : [{ id: '9.9' }] };
  chk('banzai: ya movió y sigue adyacente → bloqueado', A.brBanzaiLocked(st0, mp, st0.units.j), true);
  st0.units.j.status = {}; chk('banzai: primera acción libre', A.brBanzaiLocked(st0, mp, st0.units.j), false);
  st0.units.j.status = { fired: true }; st0.units.j.hex = '7.7'; chk('banzai: ya no adyacente → liberado', A.brBanzaiLocked(st0, mp, st0.units.j), false);
  st0.units.j.hex = '4.4'; st0.units.j.side = 'soviet'; chk('sólo japoneses', A.brBanzaiLocked(st0, mp, st0.units.j), false); }

// 2.3 Torgerson y 2.5 Edson
{ const G = require('../../web/src/engine/state.js');
  const st = { scenario: '5.2', turn: '2040', units: { p: { uid: 'p', battalion: '1st Para Bn', moraleGroup: '1st Para Bn', moraleKind: 'battalion', category: 'infantry', steps: 0, hex: null } } };
  G.initMorale(st); chk('Para empieza con 1 punto de moral', st.bm['1st Para Bn'].inf, 1);
  const lose = i => G.stepLost(st, { uid: 'q' + i, moraleGroup: '1st Para Bn', moraleKind: 'battalion', category: 'infantry' }, true, M);
  chk('sin recuperar el punto irrecuperable', G.hourlyMorale(st, [1]).bn.length, 0);
  lose(1); chk('moral 2: sin Torgerson', st.brTorgerson === undefined, true); chk('moral 2 recupera (1)', G.hourlyMorale(st, [1]).bn.length, 1);
  st.bm['1st Para Bn'].inf = 2; lose(2); chk('al llegar a 3: Torgerson y recupera 1 punto (2)', [!!st.brTorgerson, st.bm['1st Para Bn'].inf], [true, 2]);
  const sr = { scenario: '5.2', turn: '1020', firstTurn: '0600', units: { r: { uid: 'r', battalion: '1st Raider Bn', moraleGroup: '1st Raider Bn', moraleKind: 'battalion', category: 'infantry', steps: 3, hex: '1.1' } }, bm: { '1st Raider Bn': { inf: 2, other: 0, counted: 0 }, '2/4 (2 Div)': { inf: 2, other: 0, counted: 0 } } };
  const e = G.hourlyMorale(sr, [1], '1st Raider Bn'); chk('Edson: sólo el 1st Raider Bn tira cada turno', e.bn.map(x => x.k), ['1st Raider Bn']); }
chk('3.4b japonés iniciador no pasa a Fire Mode', A.brBanzaiStay('german', 'german'), true); chk('3.4b el defensor sí puede', A.brBanzaiStay('soviet', 'german'), false); chk('3.4b Marines atacan: pueden', A.brBanzaiStay('soviet', 'soviet'), false);

// Prep Ratings (2.1b, 3.1b) y restricciones de movimiento (2.1c, 2.7)
{ const OP = require('../../web/src/engine/opsheet.js'); const st0 = { units: { r: { battalion: '1st Raider Bn' }, p: { battalion: '1st Para Bn' } } };
  chk('Prep japonés 6', OP.brRating(st0, 'german', ['p']), 6); chk('Prep EE.UU. 4', OP.brRating(st0, 'soviet', ['p']), 4); chk('Prep 1st Raider 1', OP.brRating(st0, 'soviet', ['r']), 1);
  chk('cprFor BR japonés', OP.cprFor(st0, 'german', { units: ['p'], type: 'Attack' }), 6); chk('cprFor BR Marines Prep Defense', OP.cprFor(st0, 'soviet', { units: ['p'], type: 'Prep.Defense' }), 4); }
{ const art = A.brUnitBlock({ battalion: '5/11 Marines' }), pio = A.brUnitBlock({ battalion: '1st Pioneer Bn' });
  chk('5/11 no entra en fila 29', art('x', '16.29'), true); chk('5/11 sí en fila 30', art('x', '16.30'), false); chk('5/11 sí en fila 31', art('x', '16.31'), false);
  chk('Pioneer no entra en col 9', pio('x', '9.12'), true); chk('Pioneer sí en col 8', pio('x', '8.12'), false); chk('Marine normal sin restricción', A.brUnitBlock({ battalion: '1st Raider Bn' }), null); }

{ const OP = require('../../web/src/engine/opsheet.js'); const st0 = { firstTurn: '2000' }; const pu = (steps) => ({ battalion: '1st Pioneer Bn', steps, stepsMax: 5 });
  chk('Pioneer: hoja inicial exenta', OP.brPioneerOK(st0, { created: '2000', type: 'Attack' }, pu(5)), true);
  chk('Pioneer: nueva hoja sin pérdidas → no', OP.brPioneerOK(st0, { created: '2200', type: 'Prep.Defense' }, pu(5)), false);
  chk('Pioneer: nueva hoja con pérdida y defensiva → sí', OP.brPioneerOK(st0, { created: '2200', type: 'Hasty Defense' }, pu(4)), true);
  chk('Pioneer: nueva hoja con pérdida pero Attack → no', OP.brPioneerOK(st0, { created: '2200', type: 'Attack' }, pu(4)), false);
  chk('otros batallones sin restricción', OP.brPioneerOK(st0, { created: '2200', type: 'Attack' }, { battalion: '1st Para Bn', steps: 5, stepsMax: 5 }), true); }

// 2.6 noche: US Attack sin objetivo de recuperar terreno
{ const OP = require('../../web/src/engine/opsheet.js'); const mkst = t => ({ turn: t, units: {}, opsheets: { soviet: [{ id: 1, side: 'soviet', type: 'Attack', implemented: true, state: 'open', units: [] }, { id: 2, side: 'soviet', type: 'Attack', implemented: true, state: 'open', recapture: true, units: [] }, { id: 3, side: 'soviet', type: 'Prep.Defense', implemented: true, state: 'open', units: [] }], german: [{ id: 9, side: 'german', type: 'Attack', implemented: true, state: 'open', units: [] }] } });
  let s0 = mkst('1800'); let h = OP.nightHalt(s0, 'soviet', 1); chk('1800: falla el Attack sin recuperar terreno', h.failed, [1]); chk('el Attack de recuperación sigue', s0.opsheets.soviet[1].state, 'open');
  s0 = mkst('2000'); chk('sólo el primer turno nocturno', OP.nightHalt(s0, 'soviet', 1).failed, []);
  s0 = mkst('1800'); chk('los japoneses no sufren 2.6', OP.nightHalt(s0, 'german', 1).failed, []);
  chk('no se implementa de noche sin recapture', [OP.brNoImpl(mkst('2000'), 'soviet', { type: 'Attack' }), OP.brNoImpl(mkst('2000'), 'soviet', { type: 'Attack', recapture: true }), OP.brNoImpl(mkst('1000'), 'soviet', { type: 'Attack' }), OP.brNoImpl(mkst('2000'), 'german', { type: 'Attack' })], [true, false, false, false]); }

{ const OP = require('../../web/src/engine/opsheet.js'); const u = { uid: 'a', battalion: '5/11 Marines' }; const mk = failed => ({ firstTurn: '2000', opsheets: { soviet: [{ state: failed ? 'failed' : 'open', units: ['a'] }] } });
  chk('5/11 nueva hoja sin fallo → no', OP.br511OK(mk(false), { created: '2200', side: 'soviet' }, u), false); chk('5/11 nueva hoja tras fallo → sí', OP.br511OK(mk(true), { created: '2200', side: 'soviet' }, u), true);
  chk('5/11 hoja inicial', OP.br511OK(mk(false), { created: '2000', side: 'soviet' }, u), true); }
console.log('LEDGER: «stacking points» de 3.3a = pasos (asumido); 2.2 «no doblar moral» y 3.3c: obsoletas en v4.0 (BR_400_changes: «3.3c Ignore»; v4.0 no dobla moral en asalto); la unidad que pierde pasos en banzai la elige S.banzaiPick (sin popup aún); Edson 2.5: tirada por turno implementada; Prep Rating con alguna unidad del 1st Raider Bn en la hoja = 1 (mixta: asumido).');
// BR 2.6: «recuperar terreno perdido» = objetivo en un hex ocupado antes por unidades de EE.UU. en una hoja Hasty/Prep Defense y hoy sin ocupar; el dueño lo declara (brAsk)
{ const OP = require('../../web/src/engine/opsheet.js'); const defSheet = { id: 9, side: 'soviet', type: 'Prep.Defense', implemented: true, state: 'open', units: ['u1'] };
  const st = { day: '12 Sep', turn: '1800', units: { u1: { uid: 'u1', side: 'soviet', hex: '5.5', steps: 2 }, j1: { uid: 'j1', side: 'german', hex: '7.7', steps: 2 } }, opsheets: { soviet: [defSheet, { id: 1, side: 'soviet', type: 'Attack', implemented: true, state: 'open', units: [], objectives: [] }] } };
  OP.brTrack(st); chk('brTrack anota el hex de la defensa', st.brHeld, { '5.5': true }); chk('sin pérdida: nada que recuperar', OP.brLost(st), []);
  st.units.u1.hex = '5.6'; st.brHeld['5.5'] = true; chk('hex abandonado = terreno perdido', OP.brLost(st), ['5.5']);
  const att = st.opsheets.soviet[1]; chk('objetivo en hex perdido ⇒ recapture', (att.objectives = ['5.5'], OP.brRecapture(st, att)), true); chk('objetivo en hex no perdido ⇒ no', (att.objectives = ['9.9'], OP.brRecapture(st, att)), false);
  chk('hex re-ocupado por EE.UU. ya no es perdido', (att.objectives = ['5.5'], st.units.u1.hex = '5.5', OP.brRecapture(st, att)), false); st.units.u1.hex = '5.6';
  att.objectives = []; OP.brChooseRecapture = (s_, sh, lost) => lost[0]; chk('declarar recuperar ⇒ se implementa de noche', [OP.brNoImpl(Object.assign({}, st, { turn: '2000' }), 'soviet', att), att.objectives], [false, ['5.5']]);
  att.objectives = []; att.brAsked = null; OP.brChooseRecapture = () => null; chk('no declarar ⇒ no se implementa de noche', OP.brNoImpl(Object.assign({}, st, { turn: '2000' }), 'soviet', att), true);
  att.objectives = []; att.brAsked = null; OP.brChooseRecapture = (s_, sh, lost) => lost[0]; chk('1800: la hoja declarada no falla', OP.nightHalt(st, 'soviet', 1).failed, []); OP.brChooseRecapture = null; }
// BR 3.4c: elección de la unidad que pierde el paso (hook S.banzaiPick) y su uso por la IA (peso ovsWeak)
{ const S2 = require('../../web/src/engine/status.js'), AI = require('../../web/src/ai/ai.js'), TTx = require('../../web/src/engine/tables.js'); let q = 5; TTx.setRng(() => (q = (q * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const us = [{ uid: 'a', steps: 1, ty: { fire: { strength: 1 } } }, { uid: 'b', steps: 2, ty: { fire: { strength: 4 } } }, { uid: 'c', steps: 2, ty: { fire: { strength: 2 } } }];
  const freq = w => { AI.sideW['german:2'] = Object.assign({}, AI.DEFAULT_W, { ovsWeak: w }); let k = 0; for (let i = 0; i < 400; i++) if (AI.banzaiPick({}, us, 1, 2).uid === 'a') k++; return k / 400; };
  const lo = freq(0.2), hi = freq(1.8); chk('ovsWeak modula la elección del banzai (más peso → más a menudo la más débil)', lo < hi - 0.2, true); AI.sideW = {};
  chk('hook humano existe (S.banzaiPick es sustituible)', S2.banzaiPick === null || typeof S2.banzaiPick === 'function', true); }
console.log('br_morale_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
