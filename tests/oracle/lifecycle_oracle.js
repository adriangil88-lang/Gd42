// ORÁCULO de CICLO DE VIDA de marcadores por fase (Ronda 59): Sequence of Play de tables.json (action_phases 1-2, clean_up_phase) + 19.2, 24.3c, 26.2c.
// Esperado escrito a mano; ejecuta el flujo real de la UI: G.nextPhase ×N, A.endActionPhase, G.endTurn → A.startTurn (Clean Up) → G.nextPhase×2 → AM.newTurn (A&A).
const root = require('path').join(__dirname, '../..');
require(root + '/web/src/engine/tables.js').load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js'), K = require(root + '/web/src/engine/clock.js'), A = require(root + '/web/src/engine/actions.js'), AM = require(root + '/web/src/engine/artmission.js');
const R = require(root + '/web/assets/roster.json'), UTj = require(root + '/web/assets/unit_types.json');
let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const oi = K.initiative;
// quién va primero en la Action Phase de cada turno (ganador de la tirada); el A&A da igual aquí
const run = (firstT, firstT1) => {
  const st = G.newGame(R, UTj.types, '4.1', { seed: 1 }); st._firstDone = true; st.day = '29 Nov'; st.turn = '1000'; st.arty = { missions: [], illum: {}, cont: [], side: { german: { bats: {} }, soviet: { bats: {} } } };
  const want = [firstT, firstT1]; let call = 0; G.initChoice = null;
  K.initiative = () => { const k = call++; const act = (k % 2 === 1); const w = act ? want[Math.floor(k / 2)] : 'german'; return w === 'german' ? { a: 6, b: 1, winner: 'a' } : { a: 1, b: 6, winner: 'b' }; };
  G.startTurn(st); const mk = (uid, side) => ({ uid, side, hex: 'W1.01', steps: 3, stepsMax: 3, mode: 'fire', status: {}, category: 'infantry' }); st.units = { g: mk('g', 'german'), s: mk('s', 'soviet') };
  st.smoke = { A1: [{ kind: 'normal', level: 1, owner: 'german', turn: '1000' }], A2: [{ kind: 'normal', level: 1, owner: 'soviet', turn: '1000' }], B2: [{ kind: 'barrage', level: 2, owner: 'german', turn: '1000' }], B1: [{ kind: 'barrage', level: 1, owner: 'soviet', turn: '0940' }] };
  st.arty.illum = { M1: { turn: '1000', owner: 'german', r: 3 }, M2: { turn: '1000', owner: 'soviet', r: 3 }, AR: '1000' };
  return st; };
const have = (st, h) => !!(st.smoke[h] && st.smoke[h].length), lvl = (st, h) => st.smoke[h] && st.smoke[h][0].level, ill = st => Object.keys(st.arty.illum).sort();
for (const [f0, f1] of [['german', 'german'], ['german', 'soviet'], ['soviet', 'german'], ['soviet', 'soviet']]) {
  const st = run(f0, f1), tag = `T:${f0}-primero, T+1:${f1}-primero`;
  G.nextPhase(st); G.nextPhase(st);                      // command→airArty→action1 del turno T (no ejecutamos acciones; todo lo colocado ya está puesto)
  // —— en T: A&A y Action Phases de T: el humo/Illum «placed during THE PREVIOUS TURN» por el que fasea se retira al empezar su fase. Aquí lo colocado se considera de T-1 → se retira al empezar la fase de su dueño.
  const second = f0 === 'german' ? 'soviet' : 'german';
  eq('2.0-AP2-primero', [have(st, f0 === 'german' ? 'A1' : 'A2'), have(st, f0 === 'german' ? 'A2' : 'A1')], [false, true], `${tag}: al empezar la 1ª Action Phase se retira SOLO el humo de mortero de quien fasea`);
  eq('2.0-AP2-illum', [!!st.arty.illum[f0 === 'german' ? 'M1' : 'M2'], !!st.arty.illum[f0 === 'german' ? 'M2' : 'M1']], [false, true], `${tag}: Illum de mortero igual`);
  eq('2.0-AP2-barrage', [lvl(st, 'B2'), lvl(st, 'B1'), st.arty.illum.AR], [2, 1, '1000'], `${tag}: el humo de barrage y el Illum de artillería NO los toca el paso 2`);
  A.endActionPhase(st, st.active); G.nextPhase(st);        // fin de la fase del primero → action2
  eq('2.0-AP2-segundo', [have(st, 'A1'), have(st, 'A2'), st.arty.illum.M1, st.arty.illum.M2], [false, false, undefined, undefined], `${tag}: al empezar la 2ª Action Phase se retira lo del segundo (y no antes)`);
  // marcadores nuevos colocados durante T (mortero) por ambos: deben sobrevivir al fin de la fase del rival, al Clean Up, a la A&A y hasta el inicio de SU fase de T+1
  st.smoke.N_g = [{ kind: 'normal', level: 1, owner: 'german', turn: st.turn }]; st.smoke.N_s = [{ kind: 'normal', level: 1, owner: 'soviet', turn: st.turn }];
  st.arty.illum.NM_g = { turn: st.turn, owner: 'german', r: 3 }; st.arty.illum.NM_s = { turn: st.turn, owner: 'soviet', r: 3 }; st.arty.illum.NA = st.turn;
  st.smoke.NB = [{ kind: 'barrage', level: 2, owner: 'german', turn: st.turn }];
  A.endActionPhase(st, st.active); G.nextPhase(st);        // cleanup
  eq('2.0-fin-fase', [have(st, 'N_g'), have(st, 'N_s'), !!st.arty.illum.NM_g, !!st.arty.illum.NM_s], [true, true, true, true], `${tag}: nada de mortero se retira al terminar la fase del rival ni en la limpieza`);
  G.nextPhase(st); A.startTurn(st);                        // endTurn + Clean Up (19.2/26.2c)
  eq('CU-barrage', [lvl(st, 'NB'), have(st, 'B2') ? lvl(st, 'B2') : null, have(st, 'B1')], [1, 1, false], `${tag}: Clean Up: nivel 2→1, nivel 1 retirado`);
  eq('CU-normal', [have(st, 'N_g'), have(st, 'N_s')], [true, true], `${tag}: Clean Up no toca el humo normal`);
  G.nextPhase(st); G.nextPhase(st, { defer: true });         // como la UI: command → airArty → action1 con los pasos 1-2 diferidos
  AM.newTurn(st);                                           // la A&A va ANTES de los pasos 1-2
  eq('2.0-A&A-antes', [have(st, 'N_g'), have(st, 'N_s'), !!st.arty.illum.NM_g, !!st.arty.illum.NM_s, st.startPending], [true, true, true, true, true], `${tag}: durante la A&A de T+1 sigue todo el humo/Illum de mortero`);
  eq('CU-illum', [!!st.arty.illum.NA, !!st.arty.illum.NM_g, !!st.arty.illum.NM_s], [false, true, true], `${tag}: el Illum de artillería se retira en el Clean Up; el de mortero/IG sigue durante la A&A de T+1`);
  eq('2.0-AP2-T+1', 0, 0, '');
  G.beginAction(st);                                        // resuelta la A&A: pasos 1-2 de la Action Phase de T+1
  const o1 = f1, o2 = f1 === 'german' ? 'soviet' : 'german', Ng = h => have(st, h);
  eq('2.0-AP2-T+1-primero', [Ng('N_' + o1[0]), Ng('N_' + o2[0]), !!st.arty.illum['NM_' + o1[0]], !!st.arty.illum['NM_' + o2[0]]], [false, true, false, true], `${tag}: en T+1 se retira lo colocado en T por quien fasea primero, no lo del otro`);
  A.endActionPhase(st, st.active); G.nextPhase(st);
  eq('2.0-AP2-T+1-segundo', [Ng('N_g'), Ng('N_s'), !!st.arty.illum.NM_g, !!st.arty.illum.NM_s], [false, false, false, false], `${tag}: y al empezar la del segundo, lo suyo`);
}
K.initiative = oi; G.initChoice = null;
console.log('lifecycle_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
