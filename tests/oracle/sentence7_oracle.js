// ORÁCULO frase a frase (Ronda 66): reglas que NINGÚN test citaba (auditoría estricta: sólo citas en tests/, no en motor/RULESAUDIT). Cubre 1.1c/18.6c (Scatter Diagram), 10.0a, 26.1a/6.9d-e, 3.5, 1.3, 9.1a, 18.6c+3.1c (zona/dispersión/Point del Rocket), 3.3. IDs citados: 24.6a 24.6d 24.5a 3.7 24.1a 24.1b 24.1c 9.3a 9.3b 9.3c 7.1d 1.1c 3.1c 3.3 3.5 1.3 9.1a 10.0a 18.6c 26.1a
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js'), AM = require('../../web/src/engine/artmission.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types;
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const ctr = h => hx[h].slice(0, 2);
// ---- Scatter Diagram impreso en el mapa (leído de la imagen): 1 arriba, 2 arriba-derecha, 3 abajo-derecha, 4 abajo, 5 abajo-izquierda, 6 arriba-izquierda. Expectativa GEOMÉTRICA (centros de hex), independiente de los nombres de dirección.
const ANG = { 1: -90, 2: -30, 3: 30, 4: 90, 5: 150, 6: -150 };   // grados (y hacia abajo): arriba, arriba-dcha, abajo-dcha, abajo, abajo-izq, arriba-izq
const dd = (a, b) => { let d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
let edge = 0, inner = 0;
for (const h of Object.keys(hx).filter((_, i) => i % 7 === 0)) { const C = ctr(h); const nid = Object.values(hx[h][5]).filter(q => hx[q]); if (nid.length < 6) edge++; else inner++;
  for (let k = 1; k <= 6; k++) { const got = AM.stepDir(map, h, k);
    const cand = nid.find(q => dd(Math.atan2(ctr(q)[1] - C[1], ctr(q)[0] - C[0]) * 180 / Math.PI, ANG[k]) < 15);
    eq('18.6c-diagrama', got, cand || null, `${h} dado ${k}`); } }
eq('18.6c-cobertura', [edge > 0, inner > 0], [true, true], `hexes de borde (${edge}) e interiores (${inner}) comprobados`);
// ---- 1.1c: una dispersión que sale del mapa no tiene efecto (m.state 'offmap', el marcador no se mueve ni ataca)
{ const edgeHex = Object.keys(hx).find(h => hx[h][5].N && !hx[hx[h][5].N] && Object.values(hx[h][5]).filter(q => hx[q]).length >= 3);
  if (edgeHex) { const mkM = () => ({ preplanned: true, hex: edgeHex, side: 'german', bats: [], type: 'HE', state: 'placed' }); const st = { arty: { side: { german: { bats: {}, ammo: {} } }, missions: [] }, units: {}, turn: '1000' };
    const m = mkM(); const r = AM.adjust(st, map, m, { dir: 1, dist: 6, adj: 1 });   // dado 1 = norte (fuera del mapa), 3 hexes
    eq('1.1c-dispersión', [m.state, m.hex, !!r.offMap], ['offmap', edgeHex, true], `desde ${edgeHex} hacia el norte (fuera del mapa) => sin efecto`);
    const m2 = mkM(); AM.adjust(st, map, m2, { dir: 4, dist: 1, adj: 1 }); eq('1.1c-resto', m2.state === 'offmap', false, 'hacia dentro del mapa sigue siendo válida'); } }

// ---- fixtures comunes
const T = require('../../web/src/engine/tables.js'), C = require('../../web/src/engine/command.js'), Cl = require('../../web/src/engine/clock.js');
const mk = (uid, side, hex, key, steps, extra) => Object.assign({ uid, side, hex, steps, stepsMax: steps, mode: 'fire', ty: UT[key], category: UT[key].category, group: ((UT[key].weapon_label || '').match(/MG|mortar|Mtr|AT|IG|AA/) || [])[0], status: {}, battalion: 'X', type: key, ma: (UT[key].move && (UT[key].move.ma_foot || UT[key].move.ma_tracked || UT[key].move.ma_wheeled)) || 6, moveClass: 'foot', mpUsed: 0 }, extra || {});
const nb = h => Object.values(hx[h][5]).filter(q => hx[q]), clear = h => hx[h][2] === 'clear' && !Object.values(hx[h][3] || {}).some(f => f.includes('river'));
const c0 = Object.keys(hx).find(h => h[0] === 'W' && clear(h) && nb(h).length === 6 && nb(h).every(q => clear(q) && nb(q).length === 6 && nb(q).every(clear))); const D = hx[c0][5];
const mkSt = (us, turn) => { const st = { turn: turn || '1000', day: 1, phase: 'action1', active: 'german', snow: false, units: {}, arty: { illum: {}, cont: [], missions: [] }, smoke: {}, mines: {}, log: [], scenario: '4.1', command: false, overwatch: false, sfaHex: {} }; for (const u of us) { u.phaseHex = u.hex; st.units[u.uid] = u; } return st; };
// ---- 10.0a: pasos impresos por tipo (platoon de infantería 5; Mortar/secciones/MG 2; cañones 1)
{ const bad10 = []; for (const [k, v] of Object.entries(UT)) { if (v.category === 'infantry' && v.steps !== 5) bad10.push(k + ':' + v.steps); if (v.category === 'weapon' && /MG|mortar|Mtr|81mm|82mm|120mm/.test(v.weapon_label || '') && v.steps !== 2) bad10.push(k + ':' + v.steps); if (v.category === 'weapon' && /AT|IG|AA/.test(v.weapon_label || '') && !/MG/.test(v.weapon_label) && v.steps !== 1) bad10.push(k + ':' + v.steps); }
  eq('10.0a', bad10, [], 'infantería 5 pasos; Mortars y MG 2 pasos; cañones 1 paso'); }
// ---- 26.1a / 6.9d / 6.9e: marcas de Weighted Turns por turno (máx. 2 de noche; 6 para Vehicle Op Sheets)
{ const U = { i: { assigned: false, cat: 'inf' }, v: { assigned: false, cat: 'veh' }, a: { assigned: true, cat: 'inf' }, f: { firedOrFiredUpon: true, cat: 'inf' }, fv: { firedOrFiredUpon: true, cat: 'veh' } };
  const mm = (units, type, night) => C.marks({ type, units }, U, { night: !!night });
  eq('26.1a', [mm(['i'], 'Attack', true), mm(['v'], 'Attack', true), mm(['v'], 'Move', true), mm(['i'], 'Attack', false), mm(['a'], 'Attack', false), mm(['f'], 'Attack', false), mm(['v'], 'Attack', false), mm(['fv'], 'Attack', false), mm(['v'], 'Prep.Defense', false), mm(['v'], 'Hasty Defense', false)],
    [2, 6, 6, 3, 2, 1, 9, 3, 3, 9], 'noche: 2 (6 Vehicle); día: 3/2/1; Vehicle ×3 salvo Prepared Defense'); }
// ---- GD'42 3.5: el 1319 RR y la 114 Rifle Bde no usan Vehicles como Carriers
{ const mkv = (f) => { const p = mk('p', 'soviet', c0, Object.keys(UT).find(k => /^su_/.test(k) && UT[k].category === 'infantry'), 5, { mode: 'move', formation: f, group: 'Inf' }), v = mk('v', 'soviet', c0, 'su_t34_4', 4, { mode: 'move', group: 'Veh' }); return [mkSt([p, v]), p, v]; };
  const r = f => { const [st, p, v] = mkv(f); return typeof A.canCarry(st, p, v) === 'string' ? A.canCarry(st, p, v) : 'ok'; };
  eq('3.5', [/3\.5/.test(r('x/185 RD/1319 RR/1')), /3\.5/.test(r('x/114 RB/1 Bn')), r('x/1 Mech Bde/1 Bn')], [true, true, 'ok'], '1319 RR y 114 Rifle: prohibido; otras formaciones soviéticas sí'); }
// ---- 1.3 Consolidación (noche): mismo batallón y tipo, sin Suppressed/Paralyzed, apilados o adyacentes, sólo platoons/MG/Vehicles multipaso; sin batallón no
{ const inf = 'de_inf_d3_f5', night = '2200'; const go = (over, a2, a1) => { const a = mk('a', 'german', c0, inf, 5, Object.assign({ steps: 2 }, a1 || {})), b = mk('b', 'german', D.N, inf, 5, Object.assign({ steps: 3 }, over || {})); const st = mkSt([a, b], a2 || night); st.phase = 'command'; return !!A.canConsolidate(st, map, a, b); };
  eq('1.3', [Cl.kind('2200'), go(), go({}, '1000'), go({ battalion: 'Y' }), go({ type: 'de_inf_d4_f5' }), go({ status: { suppressed: true } }), go({ status: { paralyzed: true } }), go({ battalion: undefined }, night, { battalion: undefined }), go({ hex: D.N }), go({ hex: hx[D.N][5].N })], ['Night', true, false, false, false, false, false, false, true, false], 'noche, mismo batallón/tipo, sin Suppressed/Paralyzed, con batallón, adyacentes (no a 2 hexes)');
  const a = mk('a', 'german', c0, inf, 5, { steps: 2 }), b = mk('b', 'german', c0, inf, 5, { steps: 3 }), st = mkSt([a, b], night); st.phase = 'command'; st.bm = { X: { inf: 0, other: 0 } }; const r = A.consolidate(st, map, 'a', 'b', 2);
  eq('1.3-pasos', [r.ok, a.steps, b.steps, a.hex, JSON.stringify(st.bm.X)], [true, 0, 5, null, JSON.stringify({ inf: 0, other: 0 })], 'los pasos pasan de una a otra; la eliminada no cuenta para Battalion Morale'); }
// ---- 9.1a: hasta 3 PFAs por turno; Overwatch ilimitado; tras PFA no hay SFA; Fired impide PFA; Mortar una vez por Action Phase
{ T.setRng(() => 0); const cross = (k) => { const g = mk('g', 'german', c0, 'de_50AT_tow18', 1, { group: 'AT' }), t = mk('t', 'soviet', D.N, 'su_t34_4', 4, { group: 'Veh', mode: 'fire' }); return [mkSt([g, t]), g, t]; };
  { const [st, g] = cross(); const okc = []; for (let i = 0; i < 4; i++) { const r = A.firePoint(st, map, ['g'], D.N, ['t'], {}); okc.push(!!r.ok); } eq('9.1a-3PFA', [okc, g.status.pfa], [[true, true, true, false], 3], 'tres PFAs y la cuarta se rechaza'); eq('9.1a-sinSFA', A.canFire(g, 1), false, 'tras una PFA no puede hacer SFA el mismo turno'); }
  { const [st, g] = cross(); let okc = 0; for (let i = 0; i < 6; i++) { const r = A.firePoint(st, map, ['g'], D.N, ['t'], { overwatch: true }); if (r.ok) okc++; } eq('9.1a-OW', [okc, g.status.pfa || 0], [6, 0], 'Overwatch: sin límite y sin consumir PFAs'); }
  { const [st, g] = cross(); g.status.fired = true; eq('9.1a-Fired', !!A.firePoint(st, map, ['g'], D.N, ['t'], {}).ok, false, 'tras un SFA (Fired) no hay PFA'); }
  { const m = mk('m', 'german', c0, 'de_81mm_d3', 2, { group: 'Mtr' }); const st = mkSt([m]); m.status.fired = true; eq('9.1a-mortero', [A.canFire(m, 1), A.owEligible(st, map, m, D.N, 'fire')], [false, false], 'un Mortar con Fired no vuelve a disparar (una vez por Action Phase) ni en Overwatch'); } }

// ---- 18.6c + GD'42 3.1c: Rocket (Katyusha): Attack Zone = radio 5 (marcador «Radius 5» del vmod); dispersión = dado de distancia (1-6) sin tope; nunca cae en el hex objetivo
{ const bfs = (h0, R) => { const d = { [h0]: 0 }; let q = [h0]; while (q.length) { const nx = []; for (const h of q) for (const t of Object.values(hx[h][5])) if (hx[t] && d[t] === undefined) { d[t] = d[h] + 1; if (d[t] < R + 3) nx.push(t); } q = nx; } return d; };
  const mkR = hex => { const mkU = { uid: 'mk', side: 'soviet', hex: null, steps: 1, category: 'offmap_rocket_marker', ty: UT.su_bm13, status: {} }; return { first: 'german', turn: '1000', units: { mk: mkU }, smoke: {}, arty: { cont: [], illum: {}, missions: [{ side: 'soviet', state: 'adjusted', type: 'Rocket', hex, bats: ['r1'] }], side: { soviet: { bats: { r1: { kind: 'rocket', marker: 'mk', name: 'r1' } }, ammo: {} }, german: { bats: {} } } } }; };
  const d = bfs(c0, 6), st = mkR(c0); let okIn = 0, okOut = 0, nIn = 0, nOut = 0;
  for (const h of Object.keys(d)) { const got = AM.inAttackZone(st, map, h); if (d[h] <= 5) { nIn++; if (got) okIn++; } else { nOut++; if (!got) okOut++; } }
  eq('18.6c-zona-radio5', [okIn === nIn, okOut === nOut, nIn > 7], [true, true, true], `radio 5 alrededor del marcador: ${nIn} hexes dentro (91 como máximo), ${nOut} fuera`);
  const st2 = mkR(c0); const m = st2.arty.missions[0]; m.preplanned = false; const r = AM.adjust(st2, map, m, { dir: 1, dist: 6 });   // dado blanco 6 al norte: 6 hexes, sin tope de 5
  let h6 = c0; for (let k = 0; k < 6; k++) h6 = hx[h6] && hx[h6][5].N; eq('18.6c-dispersión', [m.hex, m.hex !== c0], [h6, true], 'Rocket: dado 6 = 6 hexes (sin tope); nunca en el hex objetivo'); }

// ---- GD'42 3.1c: el Rocket tira contra Point targets en la tabla de Artillería Point con −1 (10+ destruye)
{ const fire = roll => { const mkU = { uid: 'mk', side: 'soviet', hex: null, steps: 1, category: 'offmap_rocket_marker', ty: UT.su_bm13, status: {} }; const tk = mk('tk', 'german', c0, 'de_stugIIIF', 3, { group: 'Veh' });
    const st = { first: 'german', turn: '1000', day: 1, units: { mk: mkU, tk }, smoke: {}, mines: {}, log: [], scenario: '4.1', arty: { cont: [], illum: {}, missions: [{ side: 'soviet', state: 'adjusted', type: 'Rocket', hex: c0, good: true, bats: ['r1'] }], side: { soviet: { bats: { r1: { kind: 'rocket', marker: 'mk', name: 'r1' } }, ammo: {} }, german: { bats: {} } } } };
    try { AM.fireForEffect(st, map, { rollP: roll, rollA: 66, rollM: 66 }); } catch (e) { return 'ERR ' + e.message; } return tk.steps; };
  eq('3.1c-point', [fire(10), fire(11), fire(12)], [3, 0, 0], 'Rocket vs Point: 2d6−1 >= 10: con 10 falla; con 11 destruye cada paso (la tirada fija se repite por paso)'); }

// ---- GD'42 3.3 Air Power: máximo una Sortie por turno en turnos claros de día; las no usadas se pierden con nieve o al llegar el crepúsculo/atardecer
{ const Y = require('../../web/src/engine/aircraft.js'); const mkA = (turn, snow) => ({ turn, snow: !!snow, units: {}, air: { sched: [], pool: { german: {}, soviet: { 'IL-2': 3 } }, arrivedTurn: { german: null, soviet: null }, flown: { german: 0, soviet: 0 }, sorties: [] } });
  const a = mkA('1000'); const p1 = Y.place(a, map, { side: 'soviet', type: 'IL-2', hex: c0, mode: 'area' }); const p2 = Y.place(a, map, { side: 'soviet', type: 'IL-2', hex: c0, mode: 'area' });
  eq('3.3-una-por-turno', [p1.ok, p2.ok, a.air.pool.soviet['IL-2']], [true, false, 2], 'una Sortie por turno de día claro');
  a.turn = '1030'; Y.startTurn(a, []); eq('3.3-siguiente-turno', [Y.canPlace(a, 'soviet'), a.air.pool.soviet['IL-2']], [true, 2], 'el turno siguiente (día) vuelve a poder usarse una');
  const d = mkA('1600'); Y.startTurn(d, []); eq('3.3-crepúsculo', [Y.canPlace(d, 'soviet'), JSON.stringify(d.air.pool.soviet)], [false, '{}'], 'al llegar el crepúsculo/Dusk las no usadas se pierden');
  const n = mkA('1000', true); Y.startTurn(n, []); eq('3.3-nieve', [Y.canPlace(n, 'soviet'), JSON.stringify(n.air.pool.soviet)], [false, '{}'], 'con nieve se pierden'); }

// ---- 7.1d / 9.3c: SFA contra objetivo NO spotted con algún firer Low-Trajectory usa la columna en negrita de Target Terrain/Posture (tabla impresa: [normal, negrita]); si todos son High/Mortar, la normal
{ const F = require('../../web/src/engine/fire.js'), TT = require('../../web/assets/tables.json').target_terrain_posture.rows; let k = 0, ok = 0;
  const lt = { cls: 'low', strength: 10, range: 2, steps: 1 }, inf0 = { cls: 'inf', strength: 8, range: 2, steps: 3 }, mt = { cls: 'mortar', strength: 10, range: 3, steps: 1 }, hi = { cls: 'high', strength: 10, range: 3, steps: 1 };
  for (const terr of Object.keys(TT)) for (const post of ['Move', 'Fire', 'Dug In']) for (const spotted of [true, false]) for (const [nm, fs, anyLT] of [['LT', [lt], true], ['infantería', [inf0], true], ['mortero', [mt], false], ['high', [hi], false], ['mixto', [mt, lt], true]]) {
    const r = F.area(fs, { terrain: terr, posture: post, steps: 3, spotted }, {}, 33); const want = TT[terr][post][!spotted && anyLT ? 1 : 0]; k++; if (r.shifts.terrain === want) ok++; else viol('9.3c', `${terr}/${post} spotted=${spotted} ${nm}: motor ${r.shifts.terrain}, tabla ${want}`); n++; }
  eq('7.1d-9.3c', ok, k, 'columna normal/negrita en 3 posturas × 4 terrenos × spotted/unspotted × tipos de firer'); }
// ---- 9.3a: clase del terreno de combate por terreno del hex (Terrain Effects Chart GD'42): hex con bosque (aunque sea parcial) = Partly Protective; la clasificación del motor = columna «combat» del chart
{ const rows = require('../../web/assets/tables.json').gd42_terrain_effects.rows; const norm = c => /Open|Billiard/.test(c) ? 'Open' : /Partial|Partly/.test(c) ? 'Partly Protective' : /Protective/.test(c) ? 'Protective' : c;
  const byName = {}; for (const r of rows) byName[r.terrain] = norm(r.combat);
  eq('9.3a', [A.terrainClass('clear'), A.terrainClass('woods'), A.terrainClass('buildings'), A.terrainClass('village')], [byName.Clear, byName.Forest, byName.Buildings, byName.Village], 'terreno del hex → clase de protección del Terrain Effects Chart');
  // hexsides (arroyo/río): nunca más protectores que el hex (Open/Billiard): no cambian la clase (el más protector manda)
  eq('9.3a-hexside', [byName.Stream, byName.River], ['Open', 'Open'], 'Stream = Open; River = Billiard Table (sólo con Trigger en el accidente, 15.2c): no superan al terreno del hex'); }
// ---- 9.3b: los Minefields atacan sin efecto del terreno (la función de ataque sólo admite modificador de pila)
{ const X = require('../../web/src/engine/mines.js'); eq('9.3b', [X.attackFoot.length <= 2, X.attackBreach.length <= 2], [true, true], 'attackFoot/attackBreach no reciben terreno'); }

// ---- 24.1a/b: montar cuesta 3 MP al Carrier y 1 MP a la unidad; ambos en Move Mode y sin Suppressed/Paralyzed; sólo unidades Area; desmontar igual
{ const sinf = Object.keys(UT).find(k => /^su_/.test(k) && UT[k].category === 'infantry'); const mkP = (over) => { const p = mk('p', 'soviet', c0, sinf, 3, Object.assign({ mode: 'move', ma: 6, group: 'Inf', formation: 'x/1 Mech Bde/1' }, over || {})), v = mk('v', 'soviet', c0, 'su_t34_4', 4, { mode: 'move', ma: 12, group: 'Veh' }); return [mkSt([p, v]), p, v]; };
  { const [st, p, v] = mkP(); const r = A.mount(st, 'p', 'v'); eq('24.1b-coste', [r.ok, v.mpUsed, p.mpUsed, p.mounted, p.mode], [true, 3, 1, true, 'move'], '3 MP al Carrier y 1 MP al montado'); const d = A.dismount(st, 'p'); eq('24.1b-desmontar', [d.ok, v.mpUsed, p.mpUsed, !!p.mounted], [true, 6, 2, false], 'desmontar cuesta lo mismo'); }
  for (const [nm, over] of [['Suppressed', { status: { suppressed: true } }], ['Paralyzed', { status: { paralyzed: true } }], ['Fire Mode', { mode: 'fire' }]]) { const [st] = mkP(over); eq('24.1b-' + nm, !!A.mount(st, 'p', 'v').ok, false, `${nm} no monta`); }
  { const [st, p, v] = mkP(); v.status.suppressed = true; eq('24.1b-carrier-suppressed', !!A.mount(st, 'p', 'v').ok, false, 'Carrier Suppressed no recibe'); }
  { const [st, p, v] = mkP(); A.mount(st, 'p', 'v'); p.status.suppressed = true; v.mpUsed = 0; p.mpUsed = 0; eq('24.1b-dismount-supp', !!A.dismount(st, 'p').ok, false, 'Suppressed no desmonta voluntariamente'); }
  { const g = mk('g', 'soviet', c0, 'su_762AT_tow12', 1, { mode: 'move', ma: 2, group: 'AT' }), v = mk('v', 'soviet', c0, 'su_t34_4', 4, { mode: 'move', ma: 12, group: 'Veh' }); const st = mkSt([g, v]); eq('24.1a-Area', !!A.mount(st, 'g', 'v').ok, false, 'sólo unidades Area se transportan (un AT no)'); }
  { const [st, p, v] = mkP(); p.steps = 5; p.stepsMax = 5; v.steps = 1; v.stepsMax = 1; eq('24.1e-capacidad', !!A.mount(st, 'p', 'v').ok, false, 'más pasos que la capacidad del Vehicle no suben'); } }
// ---- 24.1c: sólo la Infantería montada dispara en Asalto/Overrun
{ const C2 = require('../../web/src/engine/carriers.js'); eq('24.1c', [C2.canFireInAssault({ mounted: true, category: 'infantry' }), C2.canFireInAssault({ mounted: true, category: 'weapon' }), C2.canFireInAssault({ mounted: false, category: 'infantry' })], [true, false, false], 'sólo Mounted Infantry'); }

// ---- GD'42 3.7: la 3ª Mech Bde nunca cruza el Luchessa hacia el norte; la 10ª Mech Bde no cruza el río al oeste de N33.01
{ const refX = hx['N33.01'][0]; const cross = []; for (const h of Object.keys(hx)) for (const [d, q] of Object.entries(hx[h][5])) if (hx[q] && ((hx[h][3] || {})[d] || []).includes('river')) cross.push([h, d, q]);
  const u3 = { side: 'soviet', formation: 'x/3 Mech Bde/1' }, u10 = { side: 'soviet', formation: 'x/10 Mech Bde/1' }, g = { side: 'german', formation: 'x/3 Mech Bde/1' }, other = { side: 'soviet', formation: 'x/1 Mech Bde/1' };
  const b3 = A.riverBlock(map, u3), b10 = A.riverBlock(map, u10); let ok = 0, tot = 0;
  for (const [h, d, q] of cross) { const west = (hx[h][0] + hx[q][0]) / 2 < refX - 1, north = ['N', 'NE', 'NW'].includes(d); tot++;
    if (b3(h, q) === north && b10(h, q) === west) ok++; else viol('3.7', `${h}→${q} (${d}): 3ª ${b3(h, q)} (esperado ${north}), 10ª ${b10(h, q)} (esperado ${west})`); n++; }
  eq('3.7', [A.riverBlock(map, g), A.riverBlock(map, other), tot > 50, ok === tot], [null, null, true, true], `${tot} cruces de río: 3ª bloquea N/NE/NW, 10ª bloquea al oeste de N33.01; otras unidades/alemanes sin restricción`); }

// ---- 24.6a / 24.6d / 24.5a: On-Map Artillery = B-0, High-Trajectory A-firers; sólo Smoke/Illum como parte de una Artillery Mission (no por SFA); IG de 100 mm o más puede disparar Smoke/Illum en lugar de una SFA (75 mm no)
{ const bad = []; for (const [k, v] of Object.entries(UT)) if (v.category === 'artillery_onmap') { if (v.defense.label !== 'B-0' || v.fire.firer_class !== 'A' || v.fire.trajectory !== 'high') bad.push(k); } eq('24.6a', bad, [], 'On-Map Artillery: B-0, A-firer, High Trajectory');
  const ok = key => { const u = mk('u', 'german', c0, key, UT[key].steps || 1, { mode: 'fire' }); u.group = UT[key].category === 'artillery_onmap' ? 'Art' : ((UT[key].weapon_label || '').match(/IG|Mtr/) || [])[0] || 'IG'; return !!A.canIndirectSmoke(u); };
  eq('24.5a', [ok('de_150IG_trk12'), ok('de_75IG_tow18'), ok('su_762IG_tow12')], [true, false, false], 'IG >= 100 mm sí; 75 y 76,2 mm no');
  eq('24.6d', [ok('de_art105_3'), ok('de_art150_2')], [false, false], 'On-Map Artillery no dispara Smoke/Illum por su cuenta (sólo en una Artillery Mission)'); }
console.log(`sentence7_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
