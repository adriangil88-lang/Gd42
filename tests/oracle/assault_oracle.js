// ORÁCULO INDEPENDIENTE de Asalto/Overrun/Overwatch (TCS 4.02 22.0, 23.0, 15.2–15.3): tabla de verdad escrita desde el texto, comparada con assault.js y overwatch.js por enumeración exhaustiva.
const S = require('../../web/src/engine/assault.js'), O = require('../../web/src/engine/overwatch.js');
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); }; const eq = (r, got, exp, m) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${m}: esperado ${JSON.stringify(exp)} motor ${JSON.stringify(got)}`); };
// 22.0g: «If both sides have negative terrain modifiers, cancel enough shifts for both sides to bring the smaller negative modifier to 0.»
for (let a = -8; a <= 4; a++) for (let d = -8; d <= 4; d++) { const exp = (a < 0 && d < 0) ? (a > d ? { attacker: 0, defender: d - a } : { attacker: a - d, defender: 0 }) : { attacker: a, defender: d }; eq('22.0g', S.cancelTerrain(a, d), exp, `a${a} d${d}`); }
eq('22.0g-ej', S.cancelTerrain(-3, -5), { attacker: 0, defender: -2 }, 'ejemplo del libro');
// 22.0 paso 6: orden de fuego
for (const a of [0, 1]) for (const d of [0, 1]) eq('22.0-6', S.fireOrder(!!a, !!d), (!a && d) ? 'attacker' : (!d && a) ? 'defender' : 'simultaneous', `aS${a} dS${d}`);
// 22.0f: ignorar desplazamientos negativos iguales para ambos
{ const a = { night: -2, smoke: -1, x: -3, y: 2, z: -1 }, d = { night: -2, smoke: -2, x: 1, y: 2 }; eq('22.0f', S.dropCommonShifts(a, d), { smoke: -1, x: -3, y: 2, z: -1 }, 'mixto'); }
// 22.0c + 17.x: resultados de moral en rondas posteriores
const OUT = { normal: { Suppressed: 'suppressed', Paralyzed: 'paralyzed', SYR: 'syr', Surrender: 'surrender', 'No Effect': 'none' }, suppressed: { Suppressed: 'syr_or_lose_step', Paralyzed: 'paralyzed', SYR: 'syr', Surrender: 'surrender', 'No Effect': 'none' }, paralyzed: { Suppressed: 'syr', Paralyzed: 'surrender', SYR: 'syr', Surrender: 'surrender', 'No Effect': 'none' } };
for (const st of Object.keys(OUT)) for (const r of Object.keys(OUT.normal)) { const o = S.roundMoraleOutcome(st, r); eq('22.0c', o.action, OUT[st][r], `${st}+${r}`); if (st === 'paralyzed' && r === 'Suppressed') eq('22.0c-mitad', !!(o.halfSteps), true, 'Paralyzed+Suppressed: SYR perdiendo la mitad'); }
for (let s = 1; s <= 12; s++) eq('17.4-mitad', S.paralyzedSyrLoss(s), Math.floor((s + 1) / 2), `pasos ${s}`);
// 22.0b / 23.0e: quién dispara
for (const kind of ['assault', 'overrun']) for (const cat of ['inf', 'wpn', 'veh']) for (const type of ['x', 'mortar', 'mg']) for (const mounted of [false, 'towed', 'carried']) for (const mode of ['fire', 'move']) for (const state of ['normal', 'suppressed', 'paralyzed']) {
  const u = { cat, type, mounted, mode, state }; let exp = true;
  if (type === 'mortar') exp = false; else if (mounted === 'towed') exp = false; else if (cat === 'wpn' && mounted) exp = false; else if (cat === 'wpn' && mode !== 'fire') exp = false; else if (kind === 'overrun' && state === 'paralyzed') exp = false;
  eq('22.0b/23.0e', S.canFire(u, kind), exp, JSON.stringify(u) + kind); }
// 23.0a/b: Overrun: coste de entrada ≤ 3 y MP suficientes para entrar y salir
for (let e = 0; e <= 6; e++) for (let x = 0; x <= 6; x++) for (const ma of [3, 6, 9, 12]) eq('23.0a/b', S.canOverrun(e, x, ma), e <= 3 && e + x <= ma, `entrada${e} salida${x} MA${ma}`);
// 15.3a/b/c/9.1c, 15.2e/f
for (const state of ['normal', 'suppressed', 'paralyzed']) for (const mode of ['fire', 'move']) for (const fired of [false, true]) for (const type of ['inf', 'mg', 'mortar']) for (const mounted of [false, true]) for (const range of [1, 2, 5]) for (const trigger of ['move', 'fire', 'recovery', 'final']) {
  const u = { state, mode, fired, type, mounted, range }; let exp = true;
  if (state !== 'normal') exp = false; else if (mounted) exp = false; else if (type === 'mortar' && fired) exp = false; else if (mode !== 'fire') exp = false; else if (fired && (trigger === 'move' || trigger === 'fire') && range > 1 && type !== 'mg') exp = false;
  eq('15.3', O.canRespond(u, trigger), exp, JSON.stringify(u) + trigger); }
for (const state of ['normal', 'suppressed', 'paralyzed']) for (const type of ['inf', 'mortar']) for (const fired of [false, true]) for (const mounted of [false, true]) eq('15.2f/15.2e', O.canFinalOW({ state, type, fired, mounted }), state === 'normal' && !(type === 'mortar' && fired) && !mounted, `${state}/${type}/fired${fired}/mounted${mounted}`);
// 15.2c: Protective / Partly Protective a distancia > 1 exige LOS al hex que deja
for (const t of ['Open', 'Billiard Table', 'Partly Protective', 'Protective']) for (const d of [1, 2, 4]) eq('15.2c', O.needsLeavingHexLOS(t, d), d > 1 && (t === 'Protective' || t === 'Partly Protective'), `${t} d${d}`);

// integración con el motor: A.owEligible (lo que realmente decide el Overwatch) contra la misma tabla de verdad, sobre hexes reales a la distancia pedida (de día, sin obstáculos)
{ require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
  const A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js'), hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types; const map = H.build(hx, el);
  const open = Object.keys(hx).filter(h => hx[h][2] === 'clear' && h[0] === 'W' && Object.keys(hx[h][5]).length === 6); let nn = 0, n2 = 0;
  const walk = (h, k) => { let c = h; const dirs = ['N', 'NE', 'SE', 'S', 'SW', 'NW']; for (let i = 0; i < k; i++) { const nx = hx[c][5].S; if (!nx || hx[nx][2] !== 'clear') return null; c = nx; } return c; };
  const types = [['su_smg', undefined], ['su_mg_d3', 'MG'], ['su_t60_3', undefined]];
  for (const h0 of open.slice(0, 300)) for (const [key, grp] of types) for (const d of [1, 2, 3]) { const fh = walk(h0, d); if (!fh) continue; if (!A.los(fh, h0, map, {}).clear) continue; const R = UT[key].fire.range; if (d > R + 0) { } 
    for (const fired of [false, true]) for (const state of ['normal', 'suppressed', 'paralyzed']) for (const mode of ['fire', 'move']) for (const kind of ['move', 'fire', 'recovery', 'final']) {
      const u = { uid: 'u', side: 'soviet', hex: fh, steps: 1, stepsMax: 1, mode, ty: UT[key], category: UT[key].category, group: grp, status: { fired, suppressed: state === 'suppressed', paralyzed: state === 'paralyzed' } };
      const tg = { uid: 't', side: 'german', hex: h0, steps: 1, stepsMax: 1, mode: 'move', ty: UT.su_smg, category: 'infantry', status: {} };
      const st = { turn: '1000', day: 1, units: { u, t: tg }, arty: { illum: {}, cont: [] }, smoke: {}, snow: false };
      const got = !!A.owEligible(st, map, u, h0, kind, {}); let exp = state === 'normal' && mode === 'fire' && d <= R; if (exp && fired && d > 1 && grp !== 'MG' && (kind === 'move' || kind === 'fire')) exp = false;
      n++; nn++; if (got !== exp) viol('15.3-motor', `${key} d${d}/R${R} fired${fired} ${state} ${mode} ${kind}: esperado ${exp} motor ${got}`); } }
  console.log('  (integración A.owEligible: ' + nn + ' casos)'); }
console.log(`assault_oracle (con motor): ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
