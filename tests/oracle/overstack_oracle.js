// ORÁCULO de SOBREAPILAMIENTO (Ronda 61): 5.0 «Enforce stacking limits at the end of each Action Phase, at the end of each Vehicle Impulse, and during the execution of Assault and Overrun combats (where both sides count stacking independently). The owning player destroys the excess steps» + 5.1 (30 Infantry/Weapons + 6 Vehicle/Carrier; mounted/towed no cuentan).
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const A = require('../../web/src/engine/actions.js'), D = require('../../web/src/engine/deploy.js'), H = require('../../web/src/engine/hexmap.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types;
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const mk = (uid, side, hex, key, steps, extra) => Object.assign({ uid, side, hex, steps, stepsMax: Math.max(steps, UT[key].steps || 4), mode: 'fire', ty: UT[key], category: UT[key].category, status: {}, battalion: 'X', type: key }, extra || {});
const nb = h => Object.values(hx[h][5]).filter(q => hx[q]), clear = h => hx[h][2] === 'clear' && !Object.values(hx[h][3] || {}).some(f => f.includes('river'));
const c0 = Object.keys(hx).find(h => h[0] === 'W' && clear(h) && nb(h).length === 6 && nb(h).every(q => clear(q) && nb(q).length === 6 && nb(q).every(clear)));
const N = hx[c0][5].N, NE = hx[c0][5].NE;
const inf = 'de_inf_d3_f5', sinf = Object.keys(UT).find(k => /^su_/.test(k) && UT[k].category === 'infantry'), t34 = 'su_t34_3';
const mkSt = us => { const o = {}; for (const u of us) o[u.uid] = u; return { turn: '1000', day: 1, phase: 'action1', active: 'german', snow: false, units: o, arty: { illum: {}, cont: [], side: { german: { bats: {} }, soviet: { bats: {} } } }, smoke: {}, mines: {}, log: [], scenario: '4.1', command: false, sfaHex: {}, overwatch: false }; };
const stp = (st, ids) => ids.map(i => st.units[i].steps);
D.overstackPick = null;
// 5.1: 30 pasos de Infantería/Armas exactos NO es overstack; 31 sí (por defecto se quita de la unidad con menos pasos)
{ const us = [mk('a', 'german', c0, inf, 5), mk('b', 'german', c0, inf, 5), mk('c', 'german', c0, inf, 5), mk('d', 'german', c0, inf, 5), mk('e', 'german', c0, inf, 5), mk('f', 'german', c0, inf, 5)]; const st = mkSt(us); eq('5.1', D.enforce(st), [], '30 pasos: sin exceso');
  us.push(mk('g', 'german', c0, inf, 1)); st.units.g = us[6]; const out = D.enforce(st); eq('5.1', [out.length, st.units.g.steps], [1, 0], '31 pasos: se destruye 1 (por defecto de la unidad con menos pasos)'); }
// 5.1: Vehicle/Carrier: 6 pasos
{ const v = [mk('v1', 'soviet', c0, t34, 3), mk('v2', 'soviet', c0, t34, 3)], st = mkSt(v); eq('5.1', D.enforce(st), [], '6 pasos de Vehículos: sin exceso'); st.units.v3 = mk('v3', 'soviet', c0, t34, 1); eq('5.1', D.enforce(st).length, 1, '7 pasos de Vehículos: 1 de exceso'); }
// 5.1: Vehículos e Infantería se cuentan por separado (30+6 en el mismo hex)
{ const us = [mk('i1', 'german', c0, inf, 5), mk('i2', 'german', c0, inf, 5), mk('i3', 'german', c0, inf, 5), mk('i4', 'german', c0, inf, 5), mk('i5', 'german', c0, inf, 5), mk('i6', 'german', c0, inf, 5), mk('v1', 'german', c0, 'de_pz3_tow18' in UT ? 'de_pz3_tow18' : t34, 3)]; const st = mkSt(us); eq('5.1', D.enforce(st), [], '30 Inf + vehículos: cada tipo tiene su propio límite'); }
// 5.0: cada bando cuenta por separado (en un asalto comparten hex)
{ const us = [mk('i1', 'german', c0, inf, 5), mk('i2', 'german', c0, inf, 5), mk('i3', 'german', c0, inf, 5), mk('i4', 'german', c0, inf, 5), mk('i5', 'german', c0, inf, 5), mk('i6', 'german', c0, inf, 5), mk('s1', 'soviet', c0, sinf, 5), mk('s2', 'soviet', c0, sinf, 5), mk('s3', 'soviet', c0, sinf, 5), mk('s4', 'soviet', c0, sinf, 5), mk('s5', 'soviet', c0, sinf, 5), mk('s6', 'soviet', c0, sinf, 5)]; const st = mkSt(us); eq('5.0', D.enforce(st), [], 'dos bandos con 30 pasos cada uno en el mismo hex: sin exceso (se cuentan aparte)'); }
// 5.1: las unidades montadas en un Carrier no cuentan
{ const us = [mk('i1', 'german', c0, inf, 5), mk('i2', 'german', c0, inf, 5), mk('i3', 'german', c0, inf, 5), mk('i4', 'german', c0, inf, 5), mk('i5', 'german', c0, inf, 5), mk('i6', 'german', c0, inf, 5), mk('m', 'german', c0, inf, 5, { mountedOn: { uid: 'x' }, mounted: true })]; const st = mkSt(us); eq('5.1', D.enforce(st), [], 'unidad montada no cuenta'); }
// 5.0 «The owning player destroys the excess steps»: el DUEÑO elige — el gancho decide, aunque no sea la unidad más débil
{ const us = [mk('a', 'german', c0, inf, 5), mk('b', 'german', c0, inf, 5), mk('c', 'german', c0, inf, 5), mk('d', 'german', c0, inf, 5), mk('e', 'german', c0, inf, 5), mk('f', 'german', c0, inf, 5), mk('g', 'german', c0, inf, 2)]; const st = mkSt(us), calls = [];
  D.overstackPick = (s, side, live, excess, kind) => { calls.push([side, live.length, excess, kind]); return live.find(u => u.uid === 'c'); };
  const out = D.enforce(st); D.overstackPick = null; eq('5.0-dueño', [out, stp(st, ['a', 'b', 'c', 'd', 'e', 'f', 'g']), calls], [['c', 'c'], [5, 5, 3, 5, 5, 5, 2], [['german', 7, 2, 'inf'], ['german', 7, 1, 'inf']]], 'el gancho del dueño elige a quién quitar (2 pasos de exceso: 32 pasos) y se consulta una vez por paso'); }
// 5.0: el gancho sólo ve a su propio bando y se invoca por bando
{ const us = []; for (let i = 0; i < 7; i++) us.push(mk('g' + i, 'german', c0, inf, 5)); for (let i = 0; i < 7; i++) us.push(mk('s' + i, 'soviet', c0, sinf, 5)); const st = mkSt(us), sides = []; D.overstackPick = (s, side, live) => { sides.push([side, live.every(u => u.side === side)]); return null; }; D.enforce(st); D.overstackPick = null;
  eq('5.0-por-bando', [sides.map(x => x[0]).sort(), sides.every(x => x[1])], [['german', 'german', 'german', 'german', 'german', 'soviet', 'soviet', 'soviet', 'soviet', 'soviet'], true], 'cada bando decide lo suyo (35 pasos → 5 de exceso por bando)'); }
// 5.0: Asalto: se aplican los límites AL ENTRAR en el hex asaltado (antes del combate), sólo en ese hex, cada bando aparte
{ const us = []; for (let i = 0; i < 7; i++) us.push(mk('g' + i, 'german', N, inf, 5, { mode: 'move', phaseHex: N, ma: 6 })); us.push(mk('t', 'soviet', c0, sinf, 3, { mode: 'move' })); const other = mk('o', 'german', NE, inf, 5), o2 = mk('o2', 'german', NE, inf, 5); us.push(other, o2); for (let i = 0; i < 6; i++) us.push(mk('p' + i, 'german', NE, inf, 5));   // NE: 40 pasos mientras tanto (sin obligación hasta el fin de fase)
  const st = mkSt(us); const calls = []; D.overstackPick = (s, side, live) => { calls.push([side, live[0].hex]); return null; };
  const r = A.assault(st, map, ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6'], c0, {}); D.overstackPick = null;
  if (process.env.DBG) console.log(JSON.stringify([r.ok, r.why, r.outcome]));
  eq('5.0-asalto', [calls.length > 0, calls.every(c => c[0] === 'german' && c[1] === c0), st.units.o.steps], [true, true, 5], 'el exceso del atacante se resuelve en el hex del asalto (el resto del mapa no se toca a mitad de fase)'); }
// 5.0: fin de la Action Phase: se resuelve en todo el mapa
{ const us = []; for (let i = 0; i < 7; i++) us.push(mk('g' + i, 'german', NE, inf, 5)); const st = mkSt(us); let k = 0; D.overstackPick = () => { k++; return null; }; A.endActionPhase(st, 'german'); D.overstackPick = null; eq('5.0-fin-fase', [k, stp(st, ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6']).reduce((a, b) => a + b, 0)], [5, 30], 'al terminar la Action Phase se resuelve el exceso (35 → 30)'); }
console.log('overstack_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
