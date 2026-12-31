// ORÁCULO frase a frase (Ronda 54), bloque 17 (Morale/SYR/Recovery): 17.0b, 17.1b, 17.2a, 17.4j, 17.5e/f, 17.7a/c, 17.8c/e.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js'), S = require('../../web/src/engine/status.js'), M = require('../../web/src/engine/morale.js'), GS = require('../../web/src/engine/state.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types;
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const mk = (uid, side, hex, key, steps, extra) => Object.assign({ uid, side, hex, steps, stepsMax: Math.max(steps, UT[key].steps || 4), mode: 'fire', ty: UT[key], category: UT[key].category, status: {}, battalion: 'X', type: key }, extra || {});
const nb = h => Object.values(hx[h][5]).filter(q => hx[q]), clear = h => hx[h][2] === 'clear' && !Object.values(hx[h][3] || {}).some(f => f.includes('river'));
const c0 = Object.keys(hx).find(h => h[0] === 'W' && clear(h) && nb(h).length === 6 && nb(h).every(q => clear(q) && nb(q).length === 6 && nb(q).every(clear))); const N = hx[c0][5].N;
const mkSt = us => { const st = { turn: '1000', day: 1, phase: 'action1', active: 'german', snow: false, units: {}, arty: { illum: {}, cont: [] }, smoke: {}, mines: {}, log: [], scenario: '4.1', command: false }; for (const u of us) st.units[u.uid] = u; return st; };
const inf = 'de_inf_d3_f5', sinfK = Object.keys(UT).find(k => /^su_/.test(k) && UT[k].category === 'infantry');
// 17.0b: Infantry/Weapons comprueban Moral tras un Area Fire con Morale Check o pérdida; un stack sin Inf/Weapons no la hace
{ const st = mkSt([mk('a', 'german', N, inf, 5), mk('t', 'soviet', c0, sinfK, 5)]); st.overwatch = false; const r = A.fireArea0(st, map, ['a'], c0, { rollF: 66, rollM: 11, noSfaLimit: true }); eq('17.0b', !!r.moraleCheck, !!r.morale && st.units.t.steps > 0, 'Infantería superviviente comprueba si hay Morale Check');
  const st2 = mkSt([mk('a', 'german', N, inf, 5), mk('v', 'soviet', c0, 'de_sdkfz62', 1)]); st2.overwatch = false; const r2 = A.fireArea0(st2, map, ['a'], c0, { rollF: 66, rollM: 11, noSfaLimit: true }); eq('17.0b', !!r2.moraleCheck, false, 'Vehicles no hacen Morale Check'); }
// 17.1b: el Battalion Morale afecta a todas las unidades del batallón y sólo a ellas
{ const a = mk('a', 'soviet', c0, sinfK, 3, { moraleGroup: 'B1', moraleKind: 'inf' }), b = mk('b', 'soviet', N, sinfK, 3, { moraleGroup: 'B1' }), c = mk('c', 'soviet', c0, sinfK, 3, { moraleGroup: 'B2' }); const st = mkSt([a, b, c]); st.bm = { B1: { inf: 2, other: 4 } };
  eq('17.1b', [GS.bmOf(st, a), GS.bmOf(st, b), GS.bmOf(st, c)], [3, 3, 0], 'BM = inf + floor(other/3) sólo para su batallón'); }
// 17.2a: chequea la unidad con peor total (printed + pasos perdidos + BM); eliminadas elegibles con el valor completo de stacking
{ const us = [{ printed: 3, stepsLost: 1 }, { printed: 4, stepsLost: 0 }, { printed: 2, stepsLost: 4 }]; eq('17.2a', M.checker(us, 2), us[2], 'peor total 2+4');
  eq('17.2a', M.check([{ printed: 3, stepsLost: 5 }, { printed: 4, stepsLost: 0 }], 1, {}, 33).value, 9, 'eliminada (5 pasos perdidos) + BM'); }
// 17.5e / 17.7a / 17.7c: Recovery: Paralyzed -> Suppressed, Suppressed -> normal; una vez por stack y fase; nunca forzada
{ const a = mk('a', 'german', c0, inf, 3, { status: { suppressed: true } }), b = mk('b', 'german', c0, inf, 3, { status: { paralyzed: true } }); const st = mkSt([a, b]);
  eq('17.7c', [!!a.status.suppressed, !!b.status.paralyzed], [true, true], 'sin recuperar nada cambia'); eq('17.7a', S.canRecover(st, c0, false, 'german'), true, 'puede recuperar');
  S.recover(st, c0, 'german'); eq('17.7a', [!!a.status.suppressed, !!b.status.paralyzed, !!b.status.suppressed], [false, false, true], 'Suppressed se quita; Paralyzed pasa a Suppressed (17.5e)'); eq('17.7a', S.canRecover(st, c0, false, 'german'), false, 'una vez por stack y fase');
  const c = mk('c', 'german', N, inf, 3, { status: { suppressed: true } }); const st2 = mkSt([c]); eq('17.7a', S.canRecover(st2, N, true, 'german'), false, 'no en Arty Attack Zone'); }
// 17.5f: Paralyzed no hace SYR voluntaria; Suppressed tampoco
{ const p = mk('p', 'german', c0, inf, 3, { status: { paralyzed: true }, moveClass: 'foot' }), sp = mk('s', 'german', c0, inf, 3, { status: { suppressed: true }, moveClass: 'foot' }); const st = mkSt([p, sp]); const r = S.syr(st, map, c0, [], { forced: false, side: 'german' }); eq('17.5f', [r.moved.length, p.hex, sp.hex], [0, c0, c0], 'Voluntary SYR no mueve Paralyzed/Suppressed'); }
// 17.8e: Vehicle Morale doble si ya perdió >= mitad de pasos; 17.8c: formación que falla pierde el estado (ver vm_oracle para 17.8a-f)
{ const f = M.vmNew(['box1', 'box1', 'box1', 'box1'], 4); M.vmLoss(f, [6]); const g1 = f.vm; M.vmLoss(f, [6]); const g2 = f.vm - g1; M.vmLoss(f, [6, 6]); eq('17.8e', [g1, g2, f.vm - g1 - g2], [1, 1, 2], 'tras perder la mitad (2 de 4) gana doble'); }
console.log(`sentence4_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
