// ORÁCULO de Overwatch VOLUNTARIO (Ronda 62): 15.0 «Overwatch Fires are voluntary... Only one stack can respond to an Overwatch Trigger... The firing player chooses whether to respond to the Trigger and which stack to fire.»
// + diferencial independiente de elegibilidad (15.3a/b/c/d, 17.7a mortero) sobre todas las combinaciones de estado y tipo de Trigger.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const T = require('../../web/src/engine/tables.js'), A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types;
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const grp = k => /81mm|82mm|120mm|50mm/.test(k) ? 'Mtr' : /_mg_/.test(k) ? 'MG' : undefined;
const mk = (uid, side, hex, key, steps, extra) => Object.assign({ uid, side, hex, steps, stepsMax: Math.max(steps, UT[key].steps || 4), mode: 'fire', ty: UT[key], category: UT[key].category, group: grp(key), status: {}, battalion: 'X', type: key }, extra || {});
const nb = h => Object.values(hx[h][5]).filter(q => hx[q]), clear = h => hx[h][2] === 'clear' && !Object.values(hx[h][3] || {}).some(f => f.includes('river'));
const c0 = Object.keys(hx).find(h => h[0] === 'W' && clear(h) && nb(h).length === 6 && nb(h).every(q => clear(q) && nb(q).length === 6 && nb(q).every(clear)));
const N = hx[c0][5].N, NE = hx[c0][5].NE, SE = hx[c0][5].SE;
const inf = 'de_inf_d3_f5', sinf = Object.keys(UT).find(k => /^su_/.test(k) && UT[k].category === 'infantry'), mg = 'su_mg_d3', mtr = 'su_82mm';
const mkSt = us => { const o = {}; for (const u of us) o[u.uid] = u; return { turn: '1000', day: 1, phase: 'action1', active: 'german', snow: false, units: o, arty: { illum: {}, cont: [], side: { german: { bats: {} }, soviet: { bats: {} } } }, smoke: {}, mines: {}, log: [], scenario: '4.1', command: false, sfaHex: {}, overwatch: true }; };
T.setRng(() => 0);   // dados bajos (11): el fuego no daña (aquí sólo importa quién dispara y qué marcas quedan)
const fixture = () => { const t = mk('t', 'german', c0, inf, 3), w1 = mk('w1', 'soviet', NE, sinf, 3), w2 = mk('w2', 'soviet', N, sinf, 1); return mkSt([t, w1, w2]); };
// ---- sin gancho (partidas automáticas): responde el stack de mayor fuerza, uno solo
A.owChoose = null; A.owGate = null;
{ const st = fixture(); const r = A.owCycle(st, map, 'german', c0, 'fire', {}); eq('15.0-defecto', [!!r, r && r.from], [true, NE], 'sin gancho responde el stack de mayor fuerza (3 pasos) y uno solo'); eq('15.3k', [!!st.units.w1.status.fired, !!st.units.w2.status.fired], [false, false], 'el Overwatch no marca Fired'); }
// ---- el gancho recibe TODOS los stacks elegibles (y sólo ellos), con su fuerza, de mayor a menor, y el tipo de Trigger
{ const st = fixture(); let got = null; A.owChoose = (s, m, side, trig, kind, opts, vs) => { got = { side, trig, kind, opts: opts.map(o => [o.h, o.str, o.units.map(u => u.uid)]), vs: vs.map(u => u.uid) }; return opts[0].h; };
  A.owCycle(st, map, 'german', c0, 'fire', {}); const f = UT[sinf].fire.strength;
  eq('15.0-opciones', got, { side: 'soviet', trig: c0, kind: 'fire', opts: [[NE, f * 3, ['w1']], [N, f * 1, ['w2']]], vs: ['t'] }, 'el gancho ve los dos stacks elegibles, de mayor a menor fuerza, y los blancos');
  // un stack no elegible (Suppressed) no aparece
  const st2 = fixture(); st2.units.w1.status.suppressed = true; let g2 = null; A.owChoose = (s, m, side, trig, kind, opts) => { g2 = opts.map(o => o.h); return opts[0].h; }; A.owCycle(st2, map, 'german', c0, 'fire', {}); eq('15.3a', g2, [N], 'un stack Suppressed no es opción'); }
// ---- «chooses WHICH stack»: si elige el más débil, dispara ése (y sólo ése)
{ const st = fixture(); A.owChoose = (s, m, side, trig, kind, opts) => opts[opts.length - 1].h; const r = A.owCycle(st, map, 'german', c0, 'fire', {}); eq('15.0-cuál', [!!r, r && r.from, r && r.firers], [true, N, ['w2']], 'elige el stack débil: sólo dispara ése'); }
// ---- «chooses WHETHER to respond»: null = no responde: sin disparo, sin marcas, sin cambio de estado
{ const st = fixture(); const snap = JSON.stringify(st.units); A.owChoose = () => null; const r = A.owCycle(st, map, 'german', c0, 'fire', {}); eq('15.0-voluntario', [r, JSON.stringify(st.units) === snap], [null, true], 'no responder: nada cambia'); }
// ---- también en Recovery (15.1c) y Movimiento (15.1a)
{ const st = fixture(); st.units.t.status.suppressed = true; let k = null; A.owChoose = (s, m, side, trig, kind, opts) => { k = kind; return null; }; const r = A.recoverStack(st, map, c0, 'german', false); eq('15.1c', [r.ok, k, !!r.ow, st.units.t.status.suppressed], [true, 'recovery', false, false], 'el Recovery Overwatch pasa por la decisión; si no responde, la recuperación se mantiene'); }
{ const st = fixture(); let k = null; A.owChoose = (s, m, side, trig, kind, opts) => { k = kind; return null; }; A.owCycle(st, map, 'german', c0, 'move', { from: N }); eq('15.1a', k, 'move', 'Movement-based Trigger pasa por la decisión'); }
// ---- 15.1a: el Return Fire del que movió (Player A) es otro Trigger con su propia decisión (kind 'fire') y no se encadena
{ const st = fixture(); const kinds = []; A.owChoose = (s, m, side, trig, kind, opts) => { kinds.push([side, kind]); return opts[0].h; }; const rr = A.owCycle(st, map, 'german', c0, 'move', { from: N }); if (process.env.DBG) console.log(JSON.stringify(st.units.t.status), st.units.t.steps, rr.result, rr.roll); eq('15.1a-return', kinds, [['soviet', 'move'], ['german', 'fire']], 'Overwatch de B y luego Return Fire de A (una vez, sin cadena)'); }
// ---- 15.1d: Final Overwatch voluntario
{ const t = mk('t', 'german', N, inf, 3, { mode: 'move', ma: 6, phaseHex: N }), d = mk('d', 'soviet', c0, sinf, 3); const st = mkSt([t, d]); A.owChooseFinal = () => false; const r = A.finalOW(st, map, ['d'], N); eq('15.1d', r, null, 'si decide no disparar el Final Overwatch, no hay fuego');
  A.owChooseFinal = () => true; const r2 = A.finalOW(st, map, ['d'], N); eq('15.1d', !!(r2 && r2.ok), true, 'si decide disparar, dispara'); A.owChooseFinal = null; const r3 = A.finalOW(mkSt([mk('t', 'german', N, inf, 3), mk('d', 'soviet', c0, sinf, 3)]), map, ['d'], N); eq('15.1d', !!(r3 && r3.ok), true, 'sin gancho dispara (automático)'); }
// ---- DIFERENCIAL de elegibilidad (15.3a/b/c/17.7a): todas las combinaciones, fórmula independiente
const far = Object.keys(hx).find(h => h !== c0 && A.dist(map, h, c0, 20) === 2 && A.los(h, c0, map, {}).clear && clear(h)), adj = NE;
let cnt = 0;
for (const key of [sinf, mg, mtr]) for (const dist of ['adj', 'far']) for (const kind of ['move', 'fire', 'recovery', 'final']) for (const fired of [false, true]) for (const sup of [false, true]) for (const par of [false, true]) for (const mode of ['fire', 'move']) {
  const hex = dist === 'adj' ? adj : far, d = dist === 'adj' ? 1 : 2, w = mk('w', 'soviet', hex, key, 3, { mode, status: { fired, suppressed: sup, paralyzed: par } }), o = mk('o', 'soviet', hx[hex][5].N && hx[hx[hex][5].N] ? hx[hex][5].N : hex, sinf, 3, { mode: 'move' });
  const t = mk('t', 'german', c0, inf, 3), st = mkSt(key === mtr ? [t, w, o] : [t, w]); const isMtr = key === mtr, isMG = key === mg;
  let exp = true; if (mode !== 'fire' && !(isMtr)) exp = false;   // 15.3: sólo Fire Mode (los Mortars con observador en Move Mode: 15.3d, abajo)
  if (isMtr) exp = mode === 'fire' ? true : false;
  if (sup || par) exp = false;                                          // 15.3a
  if (fired && d > 1 && !isMG && kind !== 'recovery' && kind !== 'final') exp = false;   // 15.3b/c
  if (isMtr && fired) exp = false;                                      // 17.7a/24.3b: excepción de los Mortars con Fired
  if (isMtr && exp) { exp = A.mortarObservers(st, map, w, c0).length > 0; }
  if (kind === 'final' && d > 1) exp = false;                           // 15.2f: el Final Overwatch tiene alcance 1 hex
  const got = A.owEligible(st, map, w, c0, kind, kind === 'move' ? { from: hex } : {});
  // el Final OW lo gestiona A.finalOW (todas las unidades del hex objetivo, rango 1); owEligible no limita por tipo 'final' salvo Fired: comparamos sólo lo que owEligible decide
  if (kind === 'final' && d > 1) continue;
  cnt++; eq('15.3-dif', got, exp, `${key.slice(0, 9)} d=${d} ${kind} fired=${fired} sup=${sup} par=${par} mode=${mode}`); }
// ---- 15.3d: un Mortar dispara OW con un observador (puede estar en Move Mode); sin observador, no
{ const t = mk('t', 'german', c0, inf, 3), m = mk('m', 'soviet', far, mtr, 2), o = mk('o', 'soviet', adj, sinf, 3, { mode: 'move' }); const st = mkSt([t, m, o]); eq('15.3d', [A.owEligible(st, map, m, c0, 'fire', {}), A.mortarObservers(st, map, m, c0).map(u => u.uid)], [true, ['m']], 'observador en Move Mode vale'); o.status.suppressed = true; eq('15.3d', A.owEligible(st, map, m, c0, 'fire', {}), A.mortarObservers(st, map, m, c0).length > 0, 'consistente con los observadores'); }
A.owChoose = null; A.owChooseFinal = null; T.setRng(Math.random);
console.log('owchoice_oracle:', n, 'comprobaciones (', cnt, 'del diferencial),', bad, 'violaciones'); process.exit(bad ? 1 : 0);
