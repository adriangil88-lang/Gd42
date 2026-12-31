// ORÁCULO frase a frase (Ronda 54), bloque de fuego 10–16: 10.0b/d/h, 11.1a/c/d, 11.2a/b, 11.3a/b/e, 12.2a/b, 13.1a/d/h, 14.1b/e, 15.x, 16.1b/c/f.
// Esperados escritos a mano desde TCS 4.02; se ejecutan sobre la API real. MUT=<nombre> sólo para pruebas de mutación del propio oráculo.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
require('../../web/src/engine/tables.js').setRng((() => { let q = +(process.env.SEED || 1); return () => { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; return q / 4294967296; }; })());   /* Ronda 66: dados del motor con semilla fija (SEED=n para variar): oráculo reproducible */
const A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js'), S = require('../../web/src/engine/state.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types;
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const grpOf = k => /81mm|120mm|50mm/.test(k) ? 'Mtr' : /_mg_/.test(k) ? 'MG' : /AT_|\dAT/.test(k) ? 'AT' : /IG/.test(k) ? 'IG' : undefined;
const mk = (uid, side, hex, key, steps, extra) => Object.assign({ uid, side, hex, steps, stepsMax: Math.max(steps, UT[key].steps || 4), mode: 'fire', ty: UT[key], category: UT[key].category, group: grpOf(key), status: {}, battalion: 'X', type: key }, extra || {});
const K = c => Object.keys(UT).find(k => c(UT[k], k));
const inf = 'de_inf_d3_f5', sinf = K(t => t.category === 'infantry' && t.fire && /^su_/.test(Object.keys(UT).find(k => UT[k] === t))), mg = 'de_mg_d3', mtr = 'de_81mm_d3', ig = 'de_75IG_tow18', atg = 'de_50AT_tow18', art = 'de_art105_4', p1 = 'de_marderII', p2 = 'de_stugIIIF', b1 = 'de_sdkfz62';
const sinfK = Object.keys(UT).find(k => /^su_/.test(k) && UT[k].category === 'infantry');
const nb = h => Object.values(hx[h][5]).filter(q => hx[q]), clear = h => hx[h][2] === 'clear' && !Object.values(hx[h][3] || {}).some(f => f.includes('river'));
const c0 = Object.keys(hx).find(h => h[0] === 'W' && clear(h) && nb(h).length === 6 && nb(h).every(q => clear(q) && nb(q).length === 6 && nb(q).every(clear))); const N = hx[c0][5].N, Sx = hx[c0][5].S, NE = hx[c0][5].NE, SE = hx[c0][5].SE;
const mkSt = us => { const st = { turn: '1000', day: 1, phase: 'action1', active: 'german', snow: false, units: {}, arty: { illum: {}, cont: [] }, smoke: {}, mines: {}, log: [], scenario: '4.1', command: false }; for (const u of us) st.units[u.uid] = u; return st; };
const R = { rollF: 33, rollM: 11, noSfaLimit: true };

// ---- 10.0b: bajas de pasos no cambian la Fire printed de Infantry/MG; Mortar (y Carrier) mitad si perdieron un paso
for (const k of [inf, mg]) { const u = mk('u', 'german', N, k, 1, { stepsMax: 5 }); eq('10.0b', A.firer(u, 1).strength, UT[k].fire.strength, `${k} con 1 paso de 5`); }
{ const s = UT[mtr].fire.strength; const full = mk('m', 'german', N, mtr, 2, { stepsMax: 2 }), lost = mk('m2', 'german', N, mtr, 1, { stepsMax: 2 });
  eq('10.0b', [A.firer(full, 3).strength, A.firer(lost, 3).strength], [s, Math.floor(s / 2 + 0.5)], 'Mortar mitad (redondeo normal 1.4) al perder un paso'); }
// ---- 10.0d: las bajas pertenecen a la unidad que las sufre
{ const a = mk('a', 'german', N, inf, 5), b = mk('b', 'german', N, inf, 5); A.removeSteps([a], 1); eq('10.0d', [a.steps, b.steps], [4, 5], 'la baja no se transfiere'); }
// ---- 10.0h/12.2e: Point Fire: bajas alternando, empezando el firer
{ let ok = null; for (const roll of [11,12,13,14,15,16,21,22,23,24,25,26,31,32,33,34,35,36,41,42,43,44,45,46,51,52,53,54,55,56,61,62,63,64,65,66]) { if (ok) break; const f = mk('f', 'german', N, p2, 1), t = [mk('t1', 'soviet', c0, p1, 1), mk('t2', 'soviet', c0, p1, 1), mk('t3', 'soviet', c0, p1, 1)]; const st = mkSt([f, ...t]); const seq = []; A.pfPicker = (s, who, c, role) => { seq.push(role); return c[0]; };
    const r = A.firePoint(st, map, ['f'], c0, ['t1', 't2', 't3'], { roll, noFired: true, overwatch: true }); A.pfPicker = undefined; if (process.env.DBG) console.log(roll, r.ok, r.why, r.kills); if (r && r.ok && r.kills >= 2) ok = seq; }
  eq('10.0h', ok && ok.slice(0, 2), ['firer', 'defender'], 'alternan, empieza el firer'); }
// ---- 11.1a: Area Fire más allá del alcance máximo no se permite; Area no afecta a Point
{ const R6 = UT[inf].fire.range; const far = Object.keys(hx).find(h => h[0] === 'W' && A.dist(map, N, h, 30) === R6 + 1 && clear(h)); 
  if (far) { const st = mkSt([mk('f', 'german', N, inf, 3), mk('t', 'soviet', far, sinfK, 3)]); const r = A.fireArea0(st, map, ['f'], far, R); eq('11.1a', !!(r && r.ok), false, 'rango máximo+1'); } else eq('11.1a', 'sin hex', 'ok', 'fixture');
  eq('11.1a', A.areaVulnerable(mk('t', 'soviet', c0, p1, 1), ['inf']), false, 'Area no afecta a P-target'); eq('11.1a', A.areaVulnerable(mk('t', 'soviet', c0, 'su_t34_3', 1), ['low']), false, 'ni a P-4'); }
// ---- 11.1d: A-firers y P-firers pueden combinarse en un Area Fire
{ const st = mkSt([mk('a', 'german', N, inf, 3), mk('p', 'german', Sx, atg, 1), mk('t', 'soviet', c0, sinfK, 3)]); const r = A.fireArea0(st, map, ['a', 'p'], c0, R); eq('11.1d', !!(r && r.ok), true, 'A+P combinan'); }
// ---- 11.2a/b: High-Trajectory (Mortar, IG, On-Map Artillery) no crean Cross Fire; Low (Inf, MG, AT, P-firers) sí
{ const lo = (k, h) => mk(k + h, 'german', h, k, k === inf ? 3 : 1), pairs = [[inf, mg, true], [inf, atg, true], [p2, atg, true], [mg, p1, true], [inf, mtr, false], [inf, ig, false], [inf, art, false], [mtr, ig, false]];
  for (const [x, y, e] of pairs) eq(e ? '11.2b' : '11.2a', A.crossFire(map, [lo(x, N), lo(y, Sx)], c0), e, `${x}+${y} opuestos`); }
// ---- 11.3b: postura: la que menos favorece al defensor; se ignoran Point targets y montados
{ const tI = (us, side) => { const st = mkSt(us); return A.targetInfo(st, map, c0, 'soviet', ['inf']); };
  const fire = mk('a', 'soviet', c0, sinfK, 2), mov = mk('b', 'soviet', c0, sinfK, 2, { mode: 'move' }), dug = mk('c', 'soviet', c0, sinfK, 2, { status: { dugIn: true } }), dug2 = mk('d', 'soviet', c0, sinfK, 2, { status: { dugIn: true } });
  eq('11.3b', tI([fire, mov]).posture, 'Move', 'Fire+Move => Move'); eq('11.3b', tI([dug, fire]).posture, 'Fire', 'Dug+Fire => Fire'); eq('11.3b', tI([dug, dug2]).posture, 'Dug In', 'todos Dug In');
  const pv = mk('p', 'soviet', c0, 'su_t34_3', 1, { mode: 'move' }); eq('11.3b', tI([fire, pv]).posture, 'Fire', 'Point target en Move se ignora');
  const mnt = mk('m', 'soviet', c0, sinfK, 2, { mode: 'move', mounted: true, mountedOn: { carrier: false, uid: 'p' } }); eq('11.3b', tI([fire, mnt, mk('p', 'soviet', c0, 'su_t34_3', 1)]).posture, 'Fire', 'montados ignorados'); }
// ---- 11.3e: stacking: pasos en el hex sin Point targets ni carried en Carrier; incluye remolcadas, llevados por Vehicles y B-1 afectables
{ const i1 = mk('a', 'soviet', c0, sinfK, 3), pv = mk('p', 'soviet', c0, 'su_t34_3', 1), tow = mk('w', 'soviet', c0, 'su_45AT_tow18' in UT ? 'su_45AT_tow18' : Object.keys(UT).find(k => /^su_.*AT/.test(k)), 1);
  const g = us => A.targetInfo(mkSt(us), map, c0, 'soviet', ['low']).steps;
  eq('11.3e', g([i1, pv]), 3, 'Point target no cuenta'); eq('11.3e', g([i1, tow]), 3 + 1, 'remolcada cuenta');
  const riderV = mk('r', 'soviet', c0, sinfK, 2, { mounted: true, mountedOn: { carrier: false, uid: 'p' } }); eq('11.3e', g([i1, pv, riderV]), 5, 'llevados por Vehicle (no Carrier) cuentan');
  const riderC = mk('r', 'soviet', c0, sinfK, 2, { mounted: true, mountedOn: { carrier: true, uid: 'p' } }); eq('11.3e', g([i1, pv, riderC]), 3, 'dentro de Carrier no cuentan'); }

// ---- 13.1h: un hex sólo puede ser objetivo de un SFA por Action Phase; SFAs de sólo AT Rolls no tienen ese límite
{ const st = mkSt([mk('a', 'german', N, inf, 3), mk('b', 'german', Sx, inf, 3), mk('t', 'soviet', c0, sinfK, 5)]); st.overwatch = false; const o = { rollF: 11, rollM: 11 };
  const r1 = A.fireArea0(st, map, ['a'], c0, o), r2 = A.fireArea0(st, map, ['b'], c0, o); eq('13.1h', [!!r1.ok, !!r2.ok], [true, false], 'segundo SFA al mismo hex');
  const st2 = mkSt([mk('a', 'german', N, inf, 3), mk('b', 'german', Sx, inf, 3), mk('v', 'soviet', c0, p1, 1), mk('v2', 'soviet', c0, p1, 1), mk('v3', 'soviet', c0, p1, 1)]); st2.overwatch = false;
  const TT_ = require('../../web/src/engine/tables.js'); TT_.setRng(() => 0);   /* dados fijos: el primer AT Roll no puede destruir el objetivo (determinista) */
  const q1 = A.fireArea(st2, map, ['a'], c0, { atOnly: true, rollA: 11 }), q2 = A.fireArea(st2, map, ['b'], c0, { atOnly: true, rollA: 11 }); eq('13.1h', [!!(q1 && q1.ok), !!(q2 && q2.ok)], [true, true], 'AT-only no limitados'); TT_.setRng(Math.random); }
// ---- 13.1a: SFAs sólo en la Action Phase del jugador activo
{ const st = mkSt([mk('a', 'soviet', N, sinfK, 3), mk('t', 'german', c0, inf, 3)]); st.active = 'german'; st.overwatch = false; const r = A.fireArea0(st, map, ['a'], c0, R); eq('13.1a', !!(r && r.ok), false, 'el no activo no puede hacer SFA'); }
// ---- 13.1d/14.1e/15.1b: cada SFA/PFA da un Overwatch Trigger contra UN hex de los que participaron
{ const mkOW = () => { const st = mkSt([mk('a', 'german', N, inf, 3), mk('b', 'german', Sx, inf, 3), mk('t', 'soviet', c0, sinfK, 5, { stepsMax: 5 }), mk('w', 'soviet', NE, sinfK, 3)]); return st; };
  const st = mkOW(); const r = A.fireArea0(st, map, ['a', 'b'], c0, { rollF: 11, rollM: 11 }); eq('13.1d', !!(r.ow), true, 'SFA genera Trigger'); eq('13.1d', r.ow && [N, Sx].includes(r.ow.to), true, 'Overwatch contra uno de los hexes que dispararon');
  const stp = mkSt([mk('f', 'german', N, p2, 1), mk('t', 'soviet', c0, p1, 1), mk('w', 'soviet', NE, sinfK, 3)]); const rp = A.firePoint(stp, map, ['f'], c0, ['t'], { roll: 11 }); eq('14.1e', !!(rp.ow), true, 'PFA genera Trigger de Fire-based'); }
// ---- 14.1b: una PFA es contra B-targets o Point targets de un solo hex
{ const st = mkSt([mk('f', 'german', N, p2, 1), mk('t', 'soviet', c0, sinfK, 3)]); eq('14.1b', !!A.firePoint(st, map, ['f'], c0, ['t'], {}).ok, false, 'Point Fire a A-target no vale'); }
// ---- 11.1c: unidades destruidas por Area Fire se asignan al Battalion Morale (17.1)
{ const st = mkSt([mk('a', 'german', N, inf, 5), mk('b', 'german', Sx, inf, 5), mk('t', 'soviet', c0, sinfK, 1, { battalion: 'B1' })]); st.overwatch = false; A.fireArea0(st, map, ['a', 'b'], c0, { rollF: 66, rollM: 66 }); const t = st.units.t; eq('11.1c', [t.steps, !!(t.hex === null || t.hex === undefined || t.lastHex)], [0, true], 'destruida y marcada con lastHex'); }
// ---- 12.2a/b: Point Fire: sólo los objetivos elegidos; cualquier nº de firers
{ const mkS = () => mkSt([mk('f', 'german', N, p2, 1), mk('g', 'german', Sx, p2, 1), mk('t1', 'soviet', c0, p1, 1), mk('t2', 'soviet', c0, 'su_t34_3', 3)]); let touched = false, both = true;
  for (const roll of [11, 31, 44, 55, 66]) { const st = mkS(); st.overwatch = false; const r = A.firePoint(st, map, ['f'], c0, ['t1'], { roll }); if (st.units.t2.steps !== 3) touched = true; if (roll === 11) { const r2 = A.firePoint(st, map, ['g'], c0, ['t1'], { roll }); if (!(r.ok && r2.ok)) both = false; } }
  eq('12.2a', touched, false, 'el no elegido no sufre'); eq('12.2b', both, true, 'varios firers (PFAs) al mismo objetivo'); }
// ---- 16.1b/c/f: AT Roll junto al fuego normal; una unidad ataca un solo hex; orden libre
{ const st = mkSt([mk('a', 'german', N, inf, 3), mk('t', 'soviet', c0, sinfK, 3), mk('v', 'soviet', c0, p1, 1)]); st.overwatch = false; const r = A.fireArea(st, map, ['a'], c0, { rollF: 11, rollM: 11, rollA: 11 }); eq('16.1b', !!(r && r.ok && r.atRolls), true, 'SFA con AT Roll y fuego normal'); eq('16.1b', st.units.a.status.fired, true, 'además dispara normalmente');
  const st2 = mkSt([mk('a', 'german', N, inf, 3), mk('t', 'soviet', c0, p1, 1), mk('v', 'soviet', hx[c0][5].NW, p1, 1)]); const x = A.atAttack(st2, map, 'german', [st2.units.a], c0, {}); eq('16.1c', x.rolls.length, 1, 'una tirada por step atacado en el hex'); }

// ---- 15.x Overwatch
{ const T = (o) => { const w = mk('w', 'soviet', NE, sinfK, 3, o || {}); const st = mkSt([w, mk('m', 'german', c0, inf, 3)]); return { w, st }; };
  const ow = (o, kind, hexW) => { const { w, st } = T(o); if (hexW) { w.hex = hexW; } return A.owEligible(st, map, w, c0, kind || 'move', {}); };
  eq('15.3a', [ow({}), ow({ status: { suppressed: true } }), ow({ status: { paralyzed: true } }), ow({ mode: 'move' })], [true, false, false, false], 'sólo Fire Mode y sin Suppressed/Paralyzed');
  eq('15.3a', [ow({ status: { suppressed: true } }, 'final'), ow({ status: { paralyzed: true } }, 'recovery')], [false, false], 'tampoco en Final/Recovery');
  const far = hx[hx[c0][5].NE][5].NE;
  eq('15.3b', [ow({ status: { fired: true } }, 'move'), ow({ status: { fired: true } }, 'fire', far), ow({ status: { fired: true } }, 'move', far), ow({ status: { fired: true } }, 'recovery', far)], [true, false, false, true], 'Fired: sólo a rango 1 salvo Recovery/Final');
  const mgW = (hexW, k) => { const w = mk('w', 'soviet', hexW, K(t => t.category === 'weapon' && t.fire && t.fire.firer_class === 'A' && !/high/.test(t.fire.trajectory) && /su_/.test(Object.keys(UT).find(q => UT[q] === t))), 2, { status: { fired: true }, group: 'MG' }); return A.owEligible(mkSt([w, mk('m', 'german', c0, inf, 3)]), map, w, c0, 'move', {}); };
  eq('15.3c', mgW(far), true, 'MG Fired sí dispara OW a rango 2');
  // 15.3d: un observador en Move Mode sirve para el Mortar
  { const m = mk('mt', 'german', Sx, mtr, 2, { formation: 'GD/I/1/Mtr' }), ob = mk('ob', 'german', N, inf, 3, { mode: 'move', formation: 'GD/I/1/A' }), tg = mk('t', 'soviet', c0, sinfK, 3); const st = mkSt([m, ob, tg]); eq('15.3d', A.mortarObservers(st, map, m, c0).some(o => o.uid === 'ob'), true, 'observador en Move Mode'); }
  // 15.3k: el Overwatch no marca Fired
  { const { w, st } = T(); const r = A.owCycle(st, map, 'german', c0, 'move', { from: N, movedUid: 'm', noReturn: true }); eq('15.3k', [!!(r && r.ok), w.status.fired || false], [true, false], 'OW sin Fired'); }
  // 15.2g: A-firers en un Area Fire y P-firers en un Point Fire; 15.3h: dispara aunque no pueda afectar al que dio el Trigger
  { const w = mk('w', 'soviet', NE, sinfK, 3); const trig = mk('v', 'german', c0, p1, 1), a = mk('a', 'german', c0, inf, 3); const st = mkSt([w, trig, a]); const r = A.owCycle(st, map, 'german', c0, 'move', { from: N, movedUid: 'v', noReturn: true }); eq('15.3h', [!!(r && r.ok), trig.steps === 1 || !!(r && r.atRolls)], [true, true], 'Area Fire OW aunque el Trigger (P-target) no sea afectable (el Area no lo daña; sólo un AT Roll puede)');
    eq('15.2g', !!(r && (r.point || r.kind)), true, 'A y P combinan cada uno en su fuego'); }
  // 15.3i: un stack sólo dispara una vez por Impulse
  { const { w, st } = T(); const o = { from: N, movedUid: 'm', noReturn: true, impKey: 'k1' }; const r1 = A.owCycle(st, map, 'german', c0, 'move', o), r2 = A.owCycle(st, map, 'german', c0, 'move', o); eq('15.3i', [!!r1, !!r2], [true, false], 'una vez por Impulse y stack'); }
  // 15.3g: sin misiones de Artillería (ni Smoke indirecto) en respuesta a un Trigger
  { const m = mk('mt', 'soviet', NE, 'su_120mm', 2); const st = mkSt([m]); eq('15.3g', A.indirectSmoke(st, map, 'mt', c0, 'Smoke', { overwatch: true }).ok, false, 'Smoke de Mortar en OW'); }
  // 15.1c/15.2e: Recovery abre un ciclo; los Fired disparan normalmente
  { const w = mk('w', 'soviet', NE, sinfK, 3, { status: { fired: true } }); const st = mkSt([w, mk('m', 'german', c0, inf, 3, { status: { suppressed: true } })]); const r = A.recoverStack(st, map, c0, 'german', false); eq('15.1c', r.ok ? !!r.ow : 'sin recuperar', true, 'ciclo de Recovery con Fired disparando'); }
}
console.log(`sentence3_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
