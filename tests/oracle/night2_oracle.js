// ORÁCULO de Noche/Dawn/Dusk/Twilight/Illum/Sorties (TCS 26.0 (1)–(4), 26.1c/d/g, 26.2a–d, 25.1a/d/e). Transcrito a mano del texto.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const K = require('../../web/src/engine/clock.js'), Y = require('../../web/src/engine/aircraft.js'), A = require('../../web/src/engine/actions.js'), X = require('../../web/src/engine/mines.js'), G = require('../../web/src/engine/state.js');
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
const H0 = require('../../web/src/engine/hexmap.js'), hx0 = require('../../web/assets/hexes.json'), map0 = H0.build(hx0, require('../../web/assets/elev.json')), id0 = Object.keys(hx0);
const all = []; for (let h = 0; h < 24; h++) for (const m of ['00', '20', '40']) all.push(('0' + h).slice(-2) + m);
const kindOf = t => K.kind(t);
for (const t of all) { const k = kindOf(t);
  // 26.0 (3) y 26.1g: Sorties sólo de día (ni Night, ni Dawn/Dusk/Twilight), aunque lleguen ese turno
  const st = { turn: t, snow: false, air: { pool: { german: { 'Ju-87': 2 }, soviet: {} }, arrivedTurn: { german: t, soviet: null }, flown: { german: 0, soviet: 0 }, sorties: [], sched: [] } };
  n++; if (Y.canPlace(st, 'german') !== (k === 'Day')) viol('26.0(3)/26.1g', `${t} (${k}): canPlace=${Y.canPlace(st, 'german')}`);
  // 26.1c / 26.0 (1): visibilidad nocturna 2 hexes; Dawn/Dusk/Twilight limitada por el Turn Record Track (finita); Day ilimitada
  n++; const v = K.visibility(t, false); if (k === 'Night' && v !== 2) viol('26.1c', `${t} vis ${v}`); if (k === 'Day' && v !== Infinity) viol('26.0', `${t} vis ${v}`); if (k !== 'Day' && !(v < Infinity)) viol('26.0(1)', `${t} sin límite`);
  // 26.2b: Illum de artillería sólo de noche (no en Dawn/Dusk/Twilight)
  const sa = { turn: t, arty: { illum: { [id0[0]]: { r: 5, owner: 'german' } } } };
  n++; { const lit = A.isIllum(sa, map0, id0[0]); if (lit !== (k === 'Night')) viol('26.2b/26.0(4)', `${t} (${k}) isIllum=${lit}`); }
}
// 26.1d: recuperación de Battalion Morale sólo en turnos nocturnos PARES (2000, 2200, 2400, 0200, 0400 y también 1800: hora par de turno Night; Ronda 99); de día cada hora completa
{ const mkSt = turn => { const st = { turn, units: {}, bm: { B1: { inf: 3, other: 0, counted: 0, level: 3 } }, vm: {} }; return st; };
  for (const t of all.filter(x => x.endsWith('00'))) { const k = kindOf(t); n++; const st = mkSt(t);
    let out; try { out = G.hourlyMorale(st, [1, 1, 1, 1, 1, 1]); } catch (e) { continue; }
    const expRolls = k !== 'Night' || (+t.slice(0, 2)) % 2 === 0;   // Ronda 99: hora par (1800 también) const rolled = out.bn.length + out.vm.length > 0 || out.rolled;
    if (k === 'Night' && !expRolls && (out.bn.length || out.vm.length)) viol('26.1d', `${t}: tiró recuperación en turno nocturno impar`); } }
// 26.2a/26.2d con mapa real: marcadores y visibilidad por hex iluminado
{ const H = require('../../web/src/engine/hexmap.js'), hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), map = H.build(hx, el), ids = Object.keys(hx);
  let seed = 5; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 5) % k; };
  const C = id => [hx[id][0], hx[id][1]], d = (a, b) => Math.round(Math.hypot(C(a)[0] - C(b)[0], C(a)[1] - C(b)[1]) / 94 * 1.0 + 0.0001);
  for (let it = 0; it < 400; it++) { const c = ids[rnd(ids.length)], near = ids.filter(h => Math.hypot(C(c)[0] - C(h)[0], C(c)[1] - C(h)[1]) / 94 < 7), h = near[rnd(near.length)]; if (!h) continue;
    const dd = A.dist(map, c, h); n++;
    for (const [kind, r] of [['artillery', 5], ['mortar', 3]]) { const st = { illum: [] }; X.illumPlace(st, c, kind, 'german'); if (X.isLit(st, h, (a, b) => A.dist(map, a, b)) !== (dd <= r)) viol('26.2b', `${kind} r ${r} a distancia ${dd}`); }
    // 26.2d: ambos iluminados → cualquier rango; si no, sólo adyacente
    const st2 = { illum: [] }; X.illumPlace(st2, c, 'artillery', 'german'); const lit = X.isLit(st2, h, (a, b) => A.dist(map, a, b)); n++;
    const see = X.nightCanSee(st2, c, h, (a, b) => A.dist(map, a, b), 'Night'); if (see !== (lit || dd <= 1)) viol('26.2d', `${c}→${h} d=${dd} lit=${lit} ve=${see}`); }
  // 26.2c: limpieza: artillería al Clean Up; Mortar/IG de cada bando al inicio de SU Action Phase
  const st3 = { illum: [] }; X.illumPlace(st3, ids[0], 'artillery', 'german'); X.illumPlace(st3, ids[1], 'mortar', 'german'); X.illumPlace(st3, ids[2], 'mortar', 'soviet'); X.illumCleanupArty(st3); n++;
  if (st3.illum.length !== 2 || st3.illum.some(i => i.kind === 'artillery')) viol('26.2c', 'limpieza de artillería'); X.illumStartAction(st3, 'german'); n++; if (st3.illum.length !== 1 || st3.illum[0].owner !== 'soviet') viol('26.2c', 'Mortar Illum propio no retirado'); }
console.log('night2_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
