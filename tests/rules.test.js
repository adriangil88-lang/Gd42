// Reglas TCS 4.02 verificables sin interfaz: cobertura y monotonía de tablas, columnas, dados y morale.
const assert = require('assert'), T = require('../web/src/engine/tables.js'); T.load(require('../web/assets/tables.json'));
const D = [1, 2, 3, 4, 5, 6], d66s = D.flatMap(a => D.map(b => a * 10 + b));
const cols = T.data.fire_table.columns, sev = r => r === 'No Effect' ? 0 : r === 'Morale Check' ? 1 : -parseInt(r) + 1; // más pasos = más grave
// 1. Fire Table (12.x): cada celda d66 de cada columna tiene un único resultado
for (let c = 0; c < cols.length; c++) for (const r of d66s) assert(T.fireResult(c, r) != null, 'Fire Table sin resultado col ' + cols[c] + ' d66 ' + r);
// 2. Monotonía: a mayor columna, el resultado medio nunca es más suave
const avg = c => d66s.reduce((s, r) => s + sev(T.fireResult(c, r)), 0) / d66s.length;
for (let c = 1; c < cols.length; c++) assert(avg(c) >= avg(c - 1) - 1e-9, 'Fire Table no monótona entre ' + cols[c - 1] + ' y ' + cols[c]);
// 3. Columnas de Fuego de Área (1.4/12.2): límites impresos
const colOf = s => cols[T.areaColumn(s)];
for (const [s, c] of [[0, '0'], [1, '1'], [6, '6'], [7, '7-8'], [8, '7-8'], [9, '9-10'], [13, '11-13'], [20, '17-20'], [100, '81-100'], [101, '101+'], [500, '101+']]) assert.strictEqual(colOf(s), c, 'areaColumn(' + s + ')');
// 4. Morale Table (17.2): cobertura total y monotonía (el valor suma bajas de paso y mods: más valor = peor)
const msev = { 'No Effect': 0, Suppressed: 1, SYR: 2, Paralyzed: 3, Surrender: 4 }, mav = v => d66s.reduce((s, r) => s + msev[T.moraleResult(v, r)], 0) / d66s.length;
for (let v = 1; v <= 13; v++) for (const r of d66s) assert(T.moraleResult(v, r) != null, 'Morale sin resultado ' + v + ' ' + r);
for (let v = 2; v <= 13; v++) assert(mav(v) >= mav(v - 1) - 1e-9, 'Morale: valor ' + v + ' mejor que ' + (v - 1));
assert.strictEqual(T.moraleColumn(0), '1 or less'); assert.strictEqual(T.moraleColumn(20), '13+');
// 5. Dados: d6 en 1..6, d66 solo dígitos 1-6 (1.6), contador de tiradas
let s = 99; T.setRng(() => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296); const r0 = T.rolls, seen = new Set();
for (let i = 0; i < 3000; i++) { const x = T.d66(); assert(d66s.includes(x), 'd66 inválido ' + x); seen.add(x); }
assert.strictEqual(seen.size, 36, 'd66 cubre las 36 combinaciones'); assert.strictEqual(T.rolls - r0, 6000, 'cada d66 cuenta 2 tiradas');
// 6. Command Prep (6.9f): fila = rating + tamaño de la Op Sheet (más grande = más difícil); más turnos ponderados = más fácil
for (const type of Object.keys(T.data.command_prep.op_sheet_type_row_for_column_selection)) {
  let prev = null; for (let r = 1; r <= 9; r++) { const n = T.commandPrepTarget(type, 99, r); if (n != null && prev != null) assert(n >= prev, 'Command Prep ' + type + ' fila ' + r); if (n != null) prev = n; }
  for (let r = 1; r <= 9; r++) { let p2 = Infinity; for (const w of [1, 12, 18, 24, 30, 36, 42, 49, 56, 63, 71]) { const n = T.commandPrepTarget(type, w, r); if (n != null) { assert(n <= p2, 'Command Prep ' + type + ' fila ' + r + ' turnos ' + w); p2 = n; } } }
}
console.log('rules OK · Fire', cols.length, 'columnas · Morale 13 valores · d66 36/36');
// 11.1b: B-1 sólo sufre pérdidas de Fuego de Área si ninguno de los firers es Infantry (ejemplo del reglamento: Inf + Mortar → inmune)
{ const A = require('../web/src/engine/actions.js'), b1 = { ty: { defense: { label: 'B-1', target_class: 'Area' } } };
  assert.strictEqual(A.areaVulnerable(b1, ['inf']), false); assert.strictEqual(A.areaVulnerable(b1, ['inf', 'mortar']), false, '11.1b mixto Inf+Mortar');
  assert.strictEqual(A.areaVulnerable(b1, ['mortar', 'low']), true); assert.strictEqual(A.areaVulnerable({ ty: { defense: { label: 'P-3', target_class: 'Point' } } }, ['low']), false, '12.0 los Point targets no sufren Fuego de Área'); console.log('11.1b OK'); }
// 20.1e: carretera ignora costes de arroyo/río en el lado de hex
{ const M=require('../web/src/engine/movement.js'); const a=M.stepCost({terrain:'Clear',roadType:'secondary',sideFeatures:['stream'],cls:'foot'}), b=M.stepCost({terrain:'Clear',roadType:'secondary',sideFeatures:[],cls:'foot'}); if(a.cost!==b.cost) throw new Error('20.1e'); console.log('20.1e OK'); }
// 16.0 AT Roll Table: bases y modificadores impresos (verificados por OCR) + 16.1e
{ const AT = require('../web/src/engine/atroll.js');
  const exp = { 'Billiard Table': [9, 10], Open: [9, 10], 'Partly Protective': [8, 9], Protective: [7, 8] };
  for (const k in exp) { assert.strictEqual(AT.base(k, false), exp[k][0], 'AT base in-hex ' + k); assert.strictEqual(AT.base(k, true), exp[k][1], 'AT base 1 hex ' + k); }
  assert.strictEqual(AT.modifier({ smoke: 1, stackedWithInfantry: 1, firerSuppressed: 1, artyZone: 1, lowVisibility: 1, roadMoving: 1, targetBOrP1P2: 1 }), 1 - 3 - 2 - 2 + 1 + 1 + 1);
  assert.strictEqual(AT.modifier({ lowVisibility: 1, illuminated: 1 }), 0);
  assert.strictEqual(AT.roll('Open', true, {}, 3).attackerStepLost, true); assert.strictEqual(AT.roll('Open', true, {}, 4).attackerStepLost, false);
  console.log('16.0 AT OK'); }
// GD'42 4.0 Victory Levels (literal del reglamento): límites de cada columna por día
{ const V = require('../web/src/engine/victory.js'); V.load({ levels: require('../web/assets/victory.json').levels, towns: [] });
  const P = { '29 Nov': [2, 4, 5, 7], '30 Nov': [4, 6, 7, 10], '1 Dec': [10, 14, 15, 19], '2 Dec': [13, 17, 18, 22], '3 Dec': [15, 19, 20, 24], '4 Dec': [15, 19, 20, 26] };   // último VP de Germ Mjr, Germ Mnr, Draw, Sov Mnr
  for (const d in P) { const [a, b, c, e] = P[d]; const idx = vp => V.level(d, vp).idx;
    assert.deepStrictEqual([idx(0), idx(a), idx(a + 1), idx(b), idx(b + 1), idx(c), idx(c + 1), idx(e), idx(e + 1), idx(99)], [0, 0, 1, 1, 2, 2, 3, 3, 4, 4], 'victory levels ' + d); }
  // desplazamientos 4.0: +1 alemán por 75+ pasos de vehículo soviético, +1 soviético por salida
  assert.strictEqual(V.shift(75, 0), 1); assert.strictEqual(V.shift(74, 0), 0); assert.strictEqual(V.level('1 Dec', 15, 1).idx, 1);
  console.log('4.0 victory levels OK'); }
// 6.9f: ejemplo del reglamento (Attack, 27 turnos ponderados, CPR 3 + tamaño 2 → 52; con 30 → 45)
{ const need = (type, wt, row) => { const r = T.commandPrepRoll(type, wt, row, 66); return r; };
  const C = require('../web/src/engine/command.js'); const tryR = (wt, roll) => C.tryImplement({ type: 'Attack', weighted: wt }, 3, 2, roll);
  const ok = (wt, roll) => { const r = tryR(wt, roll); return r === true || (r && (r.ok || r.implemented)); };
  assert(!ok(27, 51) && ok(27, 52), '6.9f necesita 52 con 27 turnos'); assert(!ok(30, 44) && ok(30, 45), '6.9f necesita 45 con 30 turnos');
  assert(!ok(27, 43) && ok(30, 61), '6.9f ejemplo del libro'); console.log('6.9f example OK'); }
// 22.0f: en Asalto/Overrun sólo se aplican los desplazamientos negativos que NO afectan por igual a ambos bandos
{ const A = require('../web/src/engine/actions.js'), assert2 = require('assert');
  const mk = (side, supp, p2) => ({ side, hex: 'H', steps: 1, status: { suppressed: supp, paralyzed: false }, category: p2 ? 'vehicle' : 'infantry', ty: p2 ? { defense: { target_class: 'Point', value: 2 } } : { defense: {} } });
  const run = (a, d) => { const st = { units: { a1: mk('german', ...a), d1: mk('soviet', ...d) } }; return [A.combatMods(st, 'H', 'german'), A.combatMods(st, 'H', 'soviet')]; };
  let [ma, md] = run([true, false], [false, false]); assert2.deepStrictEqual([ma.firerSuppressed, md.firerSuppressed], [true, false], '22.0f sólo el atacante Suppressed: su fuego −2');
  [ma, md] = run([true, false], [true, false]); assert2.deepStrictEqual([ma.firerSuppressed, md.firerSuppressed], [false, false], '22.0f ambos Suppressed: se ignora');
  [ma, md] = run([false, false], [false, true]); assert2.deepStrictEqual([ma.p2plus, md.p2plus], [true, false], '22.0f P-2+ sólo en el defensor: −2 al fuego del atacante');
  [ma, md] = run([false, true], [false, true]); assert2.deepStrictEqual([ma.p2plus, md.p2plus], [false, false], '22.0f P-2+ en ambos: se ignora');
  console.log('22.0f combatMods OK'); }
// 22.0g: ejemplo del libro (Protective, atacante en Fire Mode −3, defensor Dug-In −5 → 0 y −2) y reglas de cancelación
{ const SS = require('../web/src/engine/assault.js'), a2 = require('assert');
  a2.deepStrictEqual(SS.cancelTerrain(-3, -5), { attacker: 0, defender: -2 }); a2.deepStrictEqual(SS.cancelTerrain(-5, -3), { attacker: -2, defender: 0 });
  a2.deepStrictEqual(SS.cancelTerrain(0, -5), { attacker: 0, defender: -5 }); a2.deepStrictEqual(SS.cancelTerrain(-2, -2), { attacker: 0, defender: 0 });
  a2.strictEqual(SS.fireOrder(false, true), 'attacker'); a2.strictEqual(SS.fireOrder(true, false), 'defender'); a2.strictEqual(SS.fireOrder(true, true), 'simultaneous'); a2.strictEqual(SS.fireOrder(false, false), 'simultaneous');
  const T2 = require('../web/src/engine/tables.js'); const row = T2.data.target_terrain_posture.rows.Protective; a2.strictEqual(row.Fire[0], -3); a2.strictEqual(row['Dug In'][0], -5);
  console.log('22.0g terreno Asalto OK'); }
// GD'42 1.4b: la activación de Reservas soviética usa siempre rating 5 (aunque la hoja sea Attack con rating 7); el alemán usa su rating (2)
{ const OP = require('../web/src/engine/opsheet.js'), a3 = require('assert');
  const st = { units: {}, opsheets: { soviet: [], german: [] } }, sh = { type: 'Attack', units: [] };
  a3.strictEqual(OP.dieRollCheck(st, 'soviet', sh, 5).ok, true); a3.strictEqual(OP.dieRollCheck(st, 'soviet', sh, 4).ok, false); a3.strictEqual(OP.dieRollCheck(st, 'soviet', sh, 5).cpr, 5);
  a3.strictEqual(OP.dieRollCheck(st, 'german', sh, 2).ok, true); a3.strictEqual(OP.dieRollCheck(st, 'german', sh, 1).ok, false); console.log('GD42 1.4b reservas OK'); }
{ // 27.2a / GD'42 1.5c: entrada de refuerzos paga el primer hex; SW soviético 1/3 MP o 1 impulso
  const G = require('../web/src/engine/state.js'), A2 = require('../web/src/engine/actions.js'), Hm = require('../web/src/engine/hexmap.js');
  const hx = require('../web/assets/hexes.json'), el = require('../web/assets/elev.json'), mp = Hm.build(hx, el), hex = Object.keys(hx).find(h => mp.terrain(h) === 'woods');
  const st = { snow: false, mines: {}, smoke: {}, units: { f: { uid: 'f', side: 'soviet', category: 'infantry', ma: 6, mpUsed: 0, pending: 'SW', status: {}, steps: 1 }, v: { uid: 'v', side: 'soviet', category: 'vehicle', ma: 12, pending: 'SW', status: {}, steps: 1 } } };
  G.place(st, 'f', hex); G.place(st, 'v', hex); assert.strictEqual(st.units.f.mpUsed, 4, 'SW: queda 1/3 de 6 = 2 MP'); assert.strictEqual(st.units.v.imp, 2, 'SW: 1 impulso restante');
  const c = A2.reinfEntryCost(st, mp, st.units.f, hex); assert.ok(c >= 1, 'coste del primer hex'); st.units.f.mpUsed = 4; assert.strictEqual(A2.reinfCanEnter(st, mp, { ...st.units.f, mpUsed: 0 }, hex), c <= 2);
  console.log('27.2a entrada de refuerzos OK');
}
// 14.1c: una unidad que ha hecho una PFA no puede pasar a Move Mode ni mover (salvo Vehicle Impulses)
{ const A = require('../web/src/engine/actions.js'); const u = { uid: 'x', side: 'german', category: 'weapon', mode: 'fire', status: { pfa: 1 }, steps: 1, ma: 4, hex: 'N1.1' }; const st = { units: { x: u } }; assert.strictEqual(A.setMode(st, 'x', 'move'), false, '14.1c'); assert.strictEqual(u.mode, 'fire'); u.status.pfa = 0; assert.strictEqual(A.setMode(st, 'x', 'move'), true); console.log('14.1c PFA no mueve OK'); }
// 4.1a: Tow-only units: MA supuesta de 2 → Fire→Move cuesta 1 MP; 4.1b: Vehicle/Carrier Move→Fire = 1/3 MA (redondeo normal)
{ const A = require('../web/src/engine/actions.js'); assert.strictEqual(A.modeCost({ mode: 'fire', ma: 18, moveClass: 'wheeled', category: 'weapon', ty: { tow_only: true } }, 'move'), 1, '4.1a tow-only');
  assert.strictEqual(A.modeCost({ mode: 'fire', ma: 6, moveClass: 'foot', category: 'infantry', ty: {} }, 'move'), 3); assert.strictEqual(A.modeCost({ mode: 'fire', ma: 5, moveClass: 'foot', category: 'infantry', ty: {} }, 'move'), 3);
  assert.strictEqual(A.modeCost({ mode: 'move', ma: 6, moveClass: 'foot', category: 'infantry', ty: {} }, 'fire'), 0);
  assert.strictEqual(A.modeCost({ mode: 'move', ma: 20, category: 'vehicle', ty: {} }, 'fire'), 7); assert.strictEqual(A.modeCost({ mode: 'move', ma: 16, category: 'carrier', ty: {} }, 'fire'), 5); assert.strictEqual(A.modeCost({ mode: 'fire', ma: 20, category: 'vehicle', ty: {} }, 'move'), 0); console.log('4.1 modeCost OK'); }
// 6.3a: Unassigned On-Map Artillery puede disparar SFAs; el resto de Unassigned no; nadie Unassigned dispara PFAs
{ const OP = require('../web/src/engine/opsheet.js'); const st = {}; assert.ok(OP.canSFA(st, { category: 'artillery_onmap' })); assert.ok(!OP.canSFA(st, { category: 'infantry' })); assert.ok(!OP.canPFA(st, { category: 'artillery_onmap' })); assert.ok(OP.canPFA(st, { category: 'weapon', assigned: true })); console.log('6.3a OK'); }
// 5.1: 6 pasos Vehicle/Carrier + 30 Inf/Weapons por hex; mounted/towed no cuentan; pasos sobrantes = pérdidas
{ const D = require('../web/src/engine/deploy.js'); const mk = (uid, cat, steps, x = {}) => Object.assign({ uid, side: 'german', category: cat, steps, stepsMax: steps, hex: 'N1.1', status: {}, mode: 'move' }, x);
  const st = { units: { a: mk('a', 'vehicle', 4), b: mk('b', 'carrier', 4), c: mk('c', 'infantry', 5, { mountedOn: { carrier: true, uid: 'b' }, mounted: true }), d: mk('d', 'infantry', 5), e: mk('e', 'infantry', 5), f: mk('f', 'infantry', 5), g: mk('g', 'infantry', 5), h: mk('h', 'infantry', 5), i: mk('i', 'infantry', 5), j: mk('j', 'weapon', 2) }, log: [] };
  const out = D.enforce(st); const vs = st.units.a.steps + st.units.b.steps, is = ['d', 'e', 'f', 'g', 'h', 'i', 'j'].reduce((s, k) => s + st.units[k].steps, 0);
  assert.strictEqual(vs, 6, '5.1 Vehicle+Carrier = 6'); assert.strictEqual(is, 30 - 0, '5.1 Inf/Weapons ≤ 30'); assert.strictEqual(st.units.c.steps, 5, 'mounted no cuenta'); assert.strictEqual(out.length, 2 + 2, 'pasos destruidos'); console.log('5.1 stacking OK'); }
