// ORÁCULO de RECUPERACIÓN (Ronda 61): 17.7a–d + Recovery Overwatch (15.1c, 15.3a/b/c/k, 24.3b) + Action Phase paso 5. Esperados escritos desde el texto de 17.7 y 15.3.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const T = require('../../web/src/engine/tables.js'), A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types;
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const mk = (uid, side, hex, key, steps, extra) => Object.assign({ uid, side, hex, steps, stepsMax: Math.max(steps, UT[key].steps || 4), mode: 'fire', ty: UT[key], category: UT[key].category, group: /81mm|82mm|120mm|50mm/.test(key) ? 'Mtr' : /_mg_/.test(key) ? 'MG' : undefined, status: {}, battalion: 'X', type: key }, extra || {});
const nb = h => Object.values(hx[h][5]).filter(q => hx[q]), clear = h => hx[h][2] === 'clear' && !Object.values(hx[h][3] || {}).some(f => f.includes('river'));
const c0 = Object.keys(hx).find(h => h[0] === 'W' && clear(h) && nb(h).length === 6 && nb(h).every(q => clear(q) && nb(q).length === 6 && nb(q).every(clear)));
const N = hx[c0][5].N, NE = hx[c0][5].NE, S2 = hx[c0][5].S, SE = hx[c0][5].SE;
const inf = 'de_inf_d3_f5', sinf = Object.keys(UT).find(k => /^su_/.test(k) && UT[k].category === 'infantry'), mg = 'su_mg_d3' in UT ? 'su_mg_d3' : Object.keys(UT).find(k => /^su_.*mg/.test(k)), mtr = Object.keys(UT).find(k => /^su_.*(82mm|81mm|mtr)/.test(k)) || 'de_81mm_d3';
const mkSt = us => { const o = {}; for (const u of us) o[u.uid] = u; return { turn: '1000', day: 1, phase: 'action1', active: 'german', snow: false, units: o, arty: { illum: {}, cont: [], side: { german: { bats: {} }, soviet: { bats: {} } } }, smoke: {}, mines: {}, log: [], scenario: '4.1', command: false, sfaHex: {}, overwatch: false }; };
const st0 = u => ({ suppressed: !!u.status.suppressed, paralyzed: !!u.status.paralyzed });
// ---- 17.7a: Suppressed → se quita; Paralyzed → Suppressed (nunca se quita directamente); cada unidad la suya
{ const a = mk('a', 'german', c0, inf, 3, { status: { suppressed: true } }), b = mk('b', 'german', c0, inf, 3, { status: { paralyzed: true } }), c = mk('c', 'german', c0, inf, 3); const st = mkSt([a, b, c]); const r = A.recoverStack(st, map, c0, 'german', false);
  eq('17.7a', [r.ok, st0(a), st0(b), st0(c)], [true, { suppressed: false, paralyzed: false }, { suppressed: true, paralyzed: false }, { suppressed: false, paralyzed: false }], 'Suppressed se quita, Paralyzed pasa a Suppressed, el resto sin marcador no cambia'); }
// ---- 17.7a: stack sin marcadores → nada que recuperar
{ const a = mk('a', 'german', c0, inf, 3); const st = mkSt([a]); eq('17.7a', A.recoverStack(st, map, c0, 'german', false).ok, false, 'sin Suppressed/Paralyzed no hay recuperación'); }
// ---- 17.7b: en una Attack Zone de artillería no se recupera (también si la zona la da una misión continua cuyo hex es el propio)
{ const a = mk('a', 'german', c0, inf, 3, { status: { suppressed: true } }); const st = mkSt([a]); st.arty.cont = [{ side: 'soviet', type: 'HE', bats: ['B1'], hex: c0, good: true, fast: false, continuous: true, state: 'active' }]; st.arty.side.soviet.bats.B1 = { kind: 'battery' };
  eq('17.7b', [A.inArtyZone(st, map, c0), A.recoverStack(st, map, c0, 'german', A.inArtyZone(st, map, c0)).ok, a.status.suppressed], [true, false, true], 'en Attack Zone no se recupera');
  st.arty.cont = []; eq('17.7b', A.recoverStack(st, map, c0, 'german', A.inArtyZone(st, map, c0)).ok, true, 'fuera de la zona sí'); }
// ---- 17.7c: nadie está obligado (el motor no recupera solo): marcar y avanzar la fase no quita Suppressed
{ const a = mk('a', 'german', c0, inf, 3, { status: { suppressed: true } }); const st = mkSt([a]); A.endActionPhase(st, 'german'); eq('17.7c', st0(a), { suppressed: true, paralyzed: false }, 'terminar la fase NO recupera automáticamente'); }
// ---- 17.7d: una vez por Action Phase por stack; en la siguiente fase se puede de nuevo (Paralyzed necesita dos fases)
{ const a = mk('a', 'german', c0, inf, 3, { status: { paralyzed: true } }); const st = mkSt([a]); const r1 = A.recoverStack(st, map, c0, 'german', false).ok, r2 = A.recoverStack(st, map, c0, 'german', false).ok; eq('17.7d', [r1, r2, st0(a)], [true, false, { suppressed: true, paralyzed: false }], 'segunda recuperación en la misma fase: no');
  A.endActionPhase(st, 'german'); const r3 = A.recoverStack(st, map, c0, 'german', false).ok; eq('17.7d', [r3, st0(a)], [true, { suppressed: false, paralyzed: false }], 'siguiente Action Phase: Suppressed se quita'); }
// ---- 17.7d: «stack-by-stack»: dos stacks distintos recuperan cada uno su vez
{ const a = mk('a', 'german', c0, inf, 3, { status: { suppressed: true } }), b = mk('b', 'german', N, inf, 3, { status: { suppressed: true } }); const st = mkSt([a, b]); eq('17.7d', [A.recoverStack(st, map, c0, 'german', false).ok, A.recoverStack(st, map, N, 'german', false).ok], [true, true], 'cada stack recupera una vez'); }
// ---- Recovery Overwatch: elegibilidad del no-fasante (17.7a + 15.3a/b/c + 24.3b); distancia 3 (a distancia >1 las unidades Fired sólo pueden en Recovery)
const far = Object.keys(hx).find(h => h !== c0 && A.dist(map, h, c0, 20) === 2 && A.los(h, c0, map, {}).clear && clear(h) && hx[h][5].N && hx[hx[h][5].N]) || c0; const dd = A.dist(map, far, c0, 20);
const elig = (mod, kind, key = sinf) => { const t = mk('t', 'german', c0, inf, 3, { status: { suppressed: true } }); const w = mk('w', 'soviet', far, key, 3); if (mod) mod(w, t); const st = mkSt([t, w]); return A.owEligible(st, map, w, c0, kind, {}); };
eq('15.3b', dd, 2, 'fixture: distancia 2'); { const t = mk('t', 'german', c0, inf, 3, { status: { suppressed: true } }), w = mk('w', 'soviet', far, sinf, 3); const st = mkSt([t, w]); if (process.env.DBG) console.log(far, A.canSee(st, map, far, c0), A.los(far, c0, map, {}).clear, !!A.spotsHex(st, map, w, c0, 'german'), hx[far][2]); }
eq('15.3b/17.7a', [elig(w => { w.status.fired = true; }, 'recovery'), elig(w => { w.status.fired = true; }, 'fire'), elig(w => { w.status.fired = true; }, 'move')], [true, false, false], 'Fired dispara Overwatch de Recovery pero no el de Movimiento/Fuego a rango >1');
eq('15.3a', [elig(w => { w.status.suppressed = true; }, 'recovery'), elig(w => { w.status.paralyzed = true; }, 'recovery'), elig(w => { w.mode = 'move'; }, 'recovery'), elig(w => { w.steps = 0; }, 'recovery')], [false, false, false, false], 'Suppressed/Paralyzed/Move Mode/eliminada no disparan Overwatch');
eq('15.3c', [elig(w => { w.status.fired = true; }, 'fire', mg || sinf), elig(w => { w.status.fired = true; }, 'move', mg || sinf)], mg ? [true, true] : [false, false], 'una MG con Fired SÍ dispara Overwatch a rango >1 (15.3c); la infantería no');
// ---- Recovery OW: mortero con Fired NO dispara (excepción de 17.7a)
{ const t = mk('t', 'german', c0, inf, 3, { status: { suppressed: true } }); const m = mk('m', 'soviet', far, mtr, 2, { status: { fired: true } }); const o = mk('o', 'soviet', hx[far][5].N, sinf, 3); const st = mkSt([t, m, o]); eq('17.7a-mortero', A.owEligible(st, map, m, c0, 'recovery', {}), false, 'un Mortar con Fired no dispara al Recovery Trigger');
  m.status.fired = false; eq('24.3a', [A.owEligible(st, map, m, c0, 'recovery', {}), A.mortarObservers(st, map, m, c0).length > 0], [true, true], 'el mismo Mortar sin Fired y con observador sí dispara (7.1c)'); }
// ---- La recuperación dispara el Recovery Trigger: con un tirador elegible el rival dispara (r.ow != null); sin ninguno, no
{ T.setRng(() => 0);   // dados bajos
  const t = mk('t', 'german', c0, inf, 3, { status: { suppressed: true } }), w = mk('w', 'soviet', NE, sinf, 3); const st = mkSt([t, w]); const r = A.recoverStack(st, map, c0, 'german', false);
  eq('17.7a-OW', [r.ok, !!r.ow, !!w.status.fired], [true, true, false], 'el rival adyacente dispara al Recovery Trigger y ese Overwatch NO le marca Fired (15.3k)');
  const t2 = mk('t', 'german', c0, inf, 3, { status: { suppressed: true } }), w2 = mk('w', 'soviet', NE, sinf, 3, { status: { suppressed: true } }); const st2 = mkSt([t2, w2]); const r2 = A.recoverStack(st2, map, c0, 'german', false);
  eq('15.3a', [r2.ok, !!r2.ow], [true, false], 'un rival Suppressed no dispara: sin Overwatch');
  const t3 = mk('t', 'german', c0, inf, 3, { status: { suppressed: true } }), w3 = mk('w', 'soviet', NE, sinf, 3, { status: { fired: true } }); const st3 = mkSt([t3, w3]); const r3 = A.recoverStack(st3, map, c0, 'german', false);
  eq('17.7a-Fired', [r3.ok, !!r3.ow], [true, true], 'un rival con Fired SÍ dispara al Recovery Trigger'); }
// ---- «Remember that units... recovering units must be spotted»: de noche (visibilidad 2) a distancia 3 el rival no ve → sin Overwatch
{ T.setRng(() => 0); const t = mk('t', 'german', c0, inf, 3, { status: { suppressed: true } }), w = mk('w', 'soviet', far, sinf, 3); const st = mkSt([t, w]); st.turn = '2400'; const r = A.recoverStack(st, map, c0, 'german', false); eq('17.7a-spotted', [r.ok, !!r.ow], [true, false], 'sin Spotting (noche, 3 hexes) no hay Overwatch de Recovery'); }
// ---- Un solo stack responde por Trigger (15.0): dos stacks elegibles → un solo disparo
{ T.setRng(() => 0); const t = mk('t', 'german', c0, inf, 3, { status: { suppressed: true } }), w = mk('w', 'soviet', NE, sinf, 3), w2 = mk('w2', 'soviet', N, sinf, 3); const st = mkSt([t, w, w2]); const r = A.recoverStack(st, map, c0, 'german', false); eq('15.0', [!!r.ow, new Set([r.ow && r.ow.from]).size], [true, 1], 'un solo stack del no-fasante responde al Trigger'); }
// ---- La recuperación de los Paralyzed: el Overwatch ve ya el estado Suppressed («Use this new status in any ensuing combats»)
{ let seen = null; const orig = A.owCycle; A.owCycle = (st, map_, side, hex, kind, o) => { if (!seen) seen = st0(st.units.t); return orig(st, map_, side, hex, kind, o); };
  const t = mk('t', 'german', c0, inf, 3, { status: { paralyzed: true } }); const st = mkSt([t]); A.recoverStack(st, map, c0, 'german', false); A.owCycle = orig; eq('17.7a-estado', seen, { suppressed: true, paralyzed: false }, 'el Recovery Overwatch se resuelve con el estado ya cambiado'); }
T.setRng(Math.random);
console.log('recovery_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
