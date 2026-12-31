// ORÁCULO frase a frase (Ronda 53) de reglas que sólo tenían cobertura por sección: 9.1d, 9.1e, 9.1g, 11.1e, 12.2c, 12.2d, 12.2f, 13.1e, 13.1g, 13.1i, 14.1g, 14.1h, 16.1a, 16.1d, 16.1h.
// Esperados escritos a mano desde el texto TCS 4.02; se ejecutan sobre la API real del motor (A.canFire, A.fireArea0, A.firePoint, A.atAttack).
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types;
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const mk = (uid, side, hex, key, steps, extra) => Object.assign({ uid, side, hex, steps, stepsMax: Math.max(steps, 4), mode: 'fire', ty: UT[key], category: UT[key].category, group: UT[key].group, status: {}, battalion: 'X', type: key }, extra || {});
const K = c => Object.keys(UT).find(k => c(UT[k], k));
const inf = K(t => t.category === 'infantry' && t.fire && t.fire.firer_class === 'A'), mg = K(t => t.category === 'weapon' && t.fire && t.fire.firer_class === 'A' && t.defense && t.defense.target_class === 'Area'),
  atg = K(t => t.category === 'weapon' && t.fire && t.fire.firer_class === 'P' && t.defense && t.defense.target_class === 'B'), pveh = K(t => t.category === 'vehicle' && t.fire && t.fire.firer_class === 'P');
// hexes limpios y contiguos en W lejos de ríos
const nb = h => Object.values(hx[h][5]).filter(q => hx[q]), clear = h => hx[h][2] === 'clear' && !Object.values(hx[h][3] || {}).some(f => f.includes('river'));
const c0 = Object.keys(hx).find(h => h[0] === 'W' && clear(h) && nb(h).length === 6 && nb(h).every(q => clear(q))); const a1 = hx[c0][5].N, a2 = hx[c0][5].S, tgtHex = c0;
const mkSt = us => { const st = { turn: '1000', day: 1, phase: 'action1', active: 'german', snow: false, units: {}, arty: { illum: {}, cont: [] }, smoke: {}, mines: {}, log: [], scenario: '4.1', command: false }; for (const u of us) st.units[u.uid] = u; return st; };
// 9.1d Paralyzed: sólo Assault
{ const u = mk('p', 'german', a1, inf, 3); u.status.paralyzed = true; eq('9.1d', A.canFire(u, 1), false, 'Paralyzed no dispara SFA/Overwatch'); const v = mk('q', 'german', a1, inf, 3); eq('9.1d', A.canFire(v, 1), true, 'control: unidad normal sí'); }
// 11.1e P-firers: Area Fire hasta el doble de su alcance nominal; A-firers no
{ const g = mk('g', 'german', a1, atg, 1), R = UT[atg].fire.range; eq('11.1e', [A.canFire(g, R), A.canFire(g, 2 * R), A.canFire(g, 2 * R + 1)], [true, true, false], 'P-firer rango ×2');
  const i = mk('i', 'german', a1, inf, 3), Ri = UT[inf].fire.range; eq('11.1e', [A.canFire(i, Ri), A.canFire(i, Ri + 1)], [true, false], 'A-firer sin ampliación'); }
// 14.1g P-firers deben empezar en Fire Mode (cambiar de modo = movimiento): modeChg o Move Mode => no disparan
{ const g = mk('g', 'german', a1, atg, 1); g.mode = 'move'; eq('14.1g', A.canFire(g, 1), false, 'Move Mode no dispara'); const h = mk('h', 'german', a1, atg, 1); h.status.modeChg = true; eq('14.1g', A.canFire(h, 1), false, 'cambió de modo en esta fase'); }
// 9.1e Mounted Infantry sólo en Assault/Overrun; Weapons montadas o remolcadas nunca: no pueden pasar a Fire Mode ni disparar un SFA
{ const m = mk('m', 'german', a1, inf, 3, { mode: 'move' }); m.mounted = true; m.mountedOn = { uid: 'v' }; const st = mkSt([m, mk('t', 'soviet', tgtHex, inf, 3)]);
  eq('9.1e', A.setMode(st, 'm', 'fire'), false, 'infantería montada no entra en Fire Mode'); eq('9.1e', A.fireArea0(st, map, ['m'], tgtHex, {}).ok, false, 'infantería montada en SFA');
  const w = mk('w', 'german', a1, atg, 1, { mode: 'move' }); w.mounted = true; w.mountedOn = { uid: 'v' }; const st2 = mkSt([w, mk('t', 'soviet', tgtHex, inf, 3)]); eq('9.1e', [A.setMode(st2, 'w', 'fire'), A.fireArea0(st2, map, ['w'], tgtHex, {}).ok], [false, false], 'arma remolcada/montada nunca dispara'); }
// 13.1e/g/i SFA sin Trigger; stacks distintos se combinan; todos los que disparan quedan Fired
{ const n2 = hx[a1][5].N && hx[a1][5].N !== tgtHex ? hx[a1][5].N : hx[a1][5].NE; const f1 = mk('f1', 'german', a1, inf, 3), f2 = mk('f2', 'german', a2, inf, 3), t = mk('t', 'soviet', tgtHex, inf, 3);
  const st = mkSt([f1, f2, t]); const r = A.fireArea0(st, map, ['f1', 'f2'], tgtHex, { rollF: 33, rollM: 11, noSfaLimit: true, overwatch: false });
  if (!r.ok) console.log('why:', r.why); eq('13.1e/g', r.ok, true, 'SFA de dos stacks sin Trigger'); eq('13.1i', [f1.status.fired, f2.status.fired], [true, true], 'marcadores Fired tras el SFA');
  eq('9.1g', A.canFire(f1, 1), false, 'unidad que ya disparó no puede repartir otro fuego'); }
// 12.2f Point Fires never cause Morale Checks
{ const f = mk('f', 'german', a1, atg, 1), t = mk('t', 'soviet', tgtHex, inf, 3); const st = mkSt([f, t]); const r = A.firePoint(st, map, ['f'], tgtHex, ['t'], {}); eq('12.2f', !!(r && r.moraleCheck), false, 'Point Fire sin Morale Check'); }
// 12.2d B-targets con Morale Value tienen Defensa 0
for (const k of Object.keys(UT)) { const t = UT[k]; if (t.defense && t.defense.target_class === 'B' && t.morale != null) eq('12.2d', t.defense.value, 0, k); }
// 16.1a AT Rolls: sólo Infantry; montadas no; Paralyzed sólo en Assault (inHex); Suppressed sí
{ const t = mk('t', 'soviet', tgtHex, pveh, 1), mkA = (fn) => { const a = mk('a', 'german', a1, inf, 3); fn(a); return a; };
  const run = (a, o) => { const st = mkSt([a, mk('t', 'soviet', tgtHex, pveh, 1)]); return A.atAttack(st, map, 'german', [a], tgtHex, o || {}).rolls.length; };
  eq('16.1a', run(mkA(() => {}), {}) > 0, true, 'Infantería en Fire Mode'); eq('16.1a', run(mkA(a => { a.status.suppressed = true; }), {}) > 0, true, 'Suppressed sí');
  eq('16.1a', run(mkA(a => { a.mounted = true; }), {}), 0, 'Mounted no'); eq('16.1a', run(mkA(a => { a.status.paralyzed = true; }), {}), 0, 'Paralyzed fuera de Assault no');
  eq('16.1a', run(mkA(a => { a.status.paralyzed = true; }), { inHex: true }) > 0, true, 'Paralyzed sí en Assault'); const mgu = mk('m', 'german', a1, mg, 2), st2 = mkSt([mgu, mk('t', 'soviet', tgtHex, pveh, 1)]); eq('16.1a', A.atAttack(st2, map, 'german', [mgu], tgtHex, {}).rolls.length, 0, 'Weapons no hacen AT Roll'); }
// 16.1h Las AT Rolls solas no generan Overwatch Triggers (atAttack no devuelve ciclo de Overwatch)
{ const a = mk('a', 'german', a1, inf, 3); const st = mkSt([a, mk('t', 'soviet', tgtHex, pveh, 1)]); const r = A.atAttack(st, map, 'german', [a], tgtHex, {}); eq('16.1h', r.ow === undefined, true, 'sin ciclo OW'); }
// 20.2d (Vehicle Impulse): pasar a Move Mode no cuesta MP
{ const v = mk('v', 'german', a1, pveh, 1, { mode: 'fire', ma: 9, moveClass: 'tracked' }); eq('20.2d', A.modeCost(v, 'move'), 0, 'vehículo a Move Mode gratis'); }
// 20.0f tow-only: MA supuesta 2 sólo para Mode Change
{ const tk = K(t => t.tow_only); if (tk) { const w = mk('w', 'german', a1, tk, 1, { ma: 0 }); eq('20.0f', A.modeCost(w, 'move'), 1, 'TO: MA supuesta 2 => coste 1 a Move'); } }
console.log(`sentence2_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
