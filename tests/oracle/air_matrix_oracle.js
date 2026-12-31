// ORÁCULO INDEPENDIENTE (Ronda 119): TCS 25.1–25.2 (Sorties). Método: matriz exhaustiva dirigida por las TABLAS (tables.json: sortie_success_table y sortie_point_fire_table) y por las cifras impresas de los contadores (unit_types):
// para cada terreno real del mapa × modificadores de la tabla × dado 1..6 (Success) y 2d6 2..12 (Point) se calcula el resultado esperado SIN código del motor y se compara con Y.resolve.
// Además: 25.1e «Only one AA Gun may be committed to any one Sortie» + elección del jugador (aaPick) + AA que no cumple condiciones; 25.2 «each must be resolved independently»; GD'42 2.2/3.3 reservas/turno.
const root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); const TB = require(root + '/web/assets/tables.json'); T.load(TB);
const A = require(root + '/web/src/engine/actions.js'), Y = require(root + '/web/src/engine/aircraft.js'), LR = require('./los_oracle.js'), { map } = LR, UT = require(root + '/web/assets/unit_types.json').types, RL = require(root + '/web/assets/rules.json'), hx = map.hexes;
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 25) console.log('VIOL', r, m); }, eq = (r, g, e, w) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) viol(r, `${w}: motor ${JSON.stringify(g)}, texto/tabla ${JSON.stringify(e)}`); };
const blk = id => RL.docs[1].blocks.find(b => b.id === id).t.replace(/\s+/g, ' ');
for (const [id, ph] of [['25.1e', 'Only one AA Gun may be committed to any one Sortie'], ['25.1e', 'must be in Fire Mode and not marked as Fired, Suppressed or Paralyzed'], ['25.1c', 'greater than or equal to the kill number'], ['25.2', 'If more than one Sortie is directed against a hex, each must be resolved independently'], ['25.1b', 'forfeits the other ability']]) eq('T0-' + id, blk(id).includes(ph), true, ph);
const S = TB.sortie, SS = S.sortie_success_table, PF = S.sortie_point_fire_table;
const base = { open: SS.base_number_to_roll_one_die['Open/Billiard'], prot: SS.base_number_to_roll_one_die['Partly Protective/Protective'], fw: SS.base_number_to_roll_one_die['Full woods hex (no roads or trails)'] };
const M = {}; for (const m of SS.modifiers) M[m.when] = m.mod; const PM = {}; for (const m of PF.modifiers) PM[m.when] = m.mod;
// clasificación del hex SÓLO a partir de hexes.json y la nota de 25.2 («Full woods» = todo bosque y sin carretera/sendero)
const tOf = h => hx[h]; const kindOf = h => { const t = map.terrain(h); if (t === 'clear') return 'open'; if (t === 'woods' && !((hx[h][4] || []).length)) return 'fw'; return 'prot'; };
const byKind = { open: [], prot: [], fw: [] }; for (const h of Object.keys(hx)) { const k = kindOf(h); if (byKind[k].length < 3) byKind[k].push(h); }
const types = UT, ju = UT.de_ju87, il = UT.su_il2;
let k = 0; const mkSt = () => ({ turn: '0900', day: 1, units: {}, smoke: {}, arty: null, overwatch: false, air: { sorties: [], pool: { german: {}, soviet: {} }, flown: { german: 0, soviet: 0 } }, first: 'german' });
const mk = (st, side, hex, o) => { const uid = 'u' + k++; st.units[uid] = Object.assign({ uid, side, hex, steps: 1, mode: 'fire', status: {}, category: 'infantry', ty: { weapon_label: 'Rifle', fire: { range: 6, firer_class: 'A' }, defense: { target_class: 'Area', value: 3 } } }, o); return uid; };
// ---- S1: Sortie Success Table (modo point con blanco válido para llegar a la tirada; se ignora el segundo paso)
let cells = 0;
for (const kind of ['open', 'prot', 'fw']) for (const h of byKind[kind]) for (let mask = 0; mask < 16; mask++) for (let roll = 1; roll <= 6; roll++) {
  const veh = !!(mask & 1), mv = !!(mask & 2), aa = !!(mask & 4), spot = !!(mask & 8); const st = mkSt(); A.bind(st);
  const tgt = mk(st, 'soviet', h, { category: 'vehicle', mode: mv ? 'move' : 'fire', ty: UT.su_t34_3, steps: 3 });
  if (veh && !(mv)) { /* el propio blanco ya es Vehicle; para probar "Vehicle sin Move" usamos un vehículo en Fire Mode */ }
  const t = st.units[tgt]; t.category = veh || mv ? 'vehicle' : 'infantry'; t.mode = mv ? 'move' : 'fire'; if (!veh && !mv) t.ty = { weapon_label: 'Rifle', fire: { range: 6, firer_class: 'A' }, defense: { target_class: 'B', value: 3, label: 'B-3' } };
  if (!veh && mv) t.category = 'infantry';   // unidad en Move Mode que no es Vehicle/Carrier: sólo +1 por Move Mode
  const vehInHex = t.category === 'vehicle' || !!t.carrier; if (spot) { const far = Object.keys(hx).find(x => x !== h && LR.hexD(x, h) === 2 && LR.bounds(x, h).clear); if (!far) continue; mk(st, 'german', far, {}); }
  if (aa) { const near = Object.keys(hx).find(x => x !== h && LR.hexD(x, h) === 1); mk(st, 'soviet', near, { category: 'gun', ty: { weapon_label: 'AA 37mm', fire: { range: 4, firer_class: 'A' } } }); }
  const aaLos = aa && !!Y.findAA(st, map, 'soviet', h); if (aa && !aaLos) continue;
  st.air.sorties = [{ side: 'german', type: 'Ju-87', hex: h, mode: 'point', targetUid: tgt, state: 'placed' }];
  const sp = !!Y.spotter(st, map, 'german', h); if (sp !== spot) continue;
  const rep = Y.resolve(st, map, types, { rolls: [roll], rollP: 2 })[0]; cells++;
  const expMod = (vehInHex ? M['Vehicle or Carrier in hex'] : 0) + (mv ? M['Move Mode unit in hex'] : 0) + (aa ? M['AA gun [25.1e]'] : 0) + (spot ? 0 : M['No spotter [25.2]']);
  eq('S1-base', rep.base, base[kind], `${kind} ${h}`); eq('S1-mod', rep.mod, expMod, `${kind} mask${mask}`); eq('S1-éxito', rep.ok, roll + expMod >= base[kind], `${kind} mask${mask} dado ${roll}`);
  eq('S1-AA-marcado-Fired', aa ? Object.values(st.units).find(u => u.ty.weapon_label === 'AA 37mm').status.fired : true, true, 'el AA comprometido queda Fired'); }
eq('S1-cobertura', cells > 400, true, 'celdas de la matriz ejecutadas: ' + cells);
// ---- S2: Sortie Point Fire Table × número de kill impreso
let pc = 0; for (const [name, uk, sd] of [['Ju-87', 'de_ju87', 'german'], ['IL-2', 'su_il2', 'soviet']]) { const st0 = UT[uk]; for (const kind of ['open', 'prot']) for (let mask = 0; mask < 8; mask++) for (const tk of ['su_t34_3', 'de_pzIVF2', 'de_75IG_tow18', 'su_t70_4']) for (let sum = 2; sum <= 12; sum++) {
  const h = byKind[kind][0], dug = !!(mask & 1), mv = !!(mask & 2); const st = mkSt(); A.bind(st); const def = sd === 'german' ? 'soviet' : 'german'; const tt = UT[tk]; const isVeh = tt.category === 'vehicle';
  const tid = mk(st, def, h, { category: tt.category === 'weapon' ? 'weapon' : tt.category, ty: tt, steps: 3, mode: mv ? 'move' : 'fire', status: dug ? { dugIn: true } : {} });
  st.air.sorties = [{ side: sd, type: name, hex: h, mode: 'point', targetUid: tid, state: 'placed' }]; mk(st, sd, Object.keys(hx).find(x => LR.hexD(x, h) === 2 && LR.bounds(x, h).clear), {});
  const d = tt.defense; const dv = d.value != null ? d.value : +(/B-(\d)/.exec(d.label) || [0, 9])[1]; const rep = Y.resolve(st, map, types, { rolls: [6], rollP: sum, noAA: true })[0]; pc++;
  if (!rep.point) { viol('S2-sin-tirada', `${name} ${tk} ${kind}`); continue; }
  const mod = (kind === 'prot' ? PM['Partly Protective or Protective'] : 0) + (isVeh && mv ? PM['Vehicle or Carrier in Move Mode'] : 0) + (dv <= 2 ? PM['Defense is 2 or less'] : 0) + (dug ? PM['Dug In'] : 0);
  eq('S2-mod', rep.point.mod, mod, `${name}→${tk} ${kind} dug${dug} mv${mv}`); eq('S2-need', rep.point.need, st0.point_kill_number, `${name} número impreso`); eq('S2-kill', rep.point.kill, sum + mod >= st0.point_kill_number, `${name}→${tk} suma ${sum} mod ${mod}`);
  eq('S2-pasos', st.units[tid].steps, 3 - (sum + mod >= st0.point_kill_number ? 1 : 0), 'un único paso destruido por Sortie'); } }
// ---- S3: 25.1e un solo AA por Sortie, el candidato lo elige el no-fásico; AA inválidos nunca
{ const h = byKind.open[0]; const st = mkSt(); A.bind(st); const tg = mk(st, 'soviet', h, { category: 'vehicle', ty: UT.su_t34_3, steps: 3 }); mk(st, 'german', Object.keys(hx).find(x => LR.hexD(x, h) === 2 && LR.bounds(x, h).clear), {});
  const ring = Object.keys(hx).filter(x => LR.hexD(x, h) === 1 && LR.bounds(x, h).clear); const aaTy = { weapon_label: 'AA 37mm', fire: { range: 4, firer_class: 'A' } };
  const a1 = mk(st, 'soviet', ring[0], { category: 'gun', ty: aaTy }), a2 = mk(st, 'soviet', ring[1], { category: 'gun', ty: aaTy }), a3 = mk(st, 'soviet', ring[2], { category: 'gun', ty: aaTy, status: { fired: true } }), a4 = mk(st, 'soviet', ring[3], { category: 'gun', ty: aaTy, mode: 'move' }), a5 = mk(st, 'soviet', ring[4] || ring[0], { category: 'gun', ty: aaTy, status: { suppressed: true } });
  eq('S3-candidatos', Y.findAAAll(st, map, 'soviet', h).map(u => u.uid), [a1, a2], 'sólo AA en Fire Mode sin Fired/Suppressed/Paralyzed');
  for (const pick of [a1, a2]) { const s2 = JSON.parse(JSON.stringify(st)); A.bind(s2); s2.air.sorties = [{ side: 'german', type: 'Ju-87', hex: h, mode: 'point', targetUid: tg, state: 'placed' }]; let offered = null; const rep = Y.resolve(s2, map, types, { rolls: [6], rollP: 2, aaPick: (side, cs) => { offered = cs.map(u => u.uid); return s2.units[pick]; } })[0];
    eq('S3-elige-el-jugador', rep.aa, pick, 'se compromete el cañón elegido'); eq('S3-lista-ofrecida', offered, [a1, a2], 'el picker recibe sólo candidatos válidos'); eq('S3-sólo-uno', [a1, a2].filter(u => s2.units[u].status.fired).length, 1, 'sólo UN cañón AA por Sortie'); }
  const s3 = JSON.parse(JSON.stringify(st)); A.bind(s3); s3.air.sorties = [{ side: 'german', type: 'Ju-87', hex: h, mode: 'point', targetUid: tg, state: 'placed' }, { side: 'german', type: 'Ju-87', hex: h, mode: 'point', targetUid: tg, state: 'placed' }];
  const rr = Y.resolve(s3, map, types, { rolls: [6, 6], rollP: 2 }); eq('S3-dos-sorties-independientes', [rr.length, rr[0].aa && rr[1].aa ? 'dos' : (rr[0].aa ? 'primera' : 'ninguna'), !!rr[1].aa], [2, 'dos', true], '25.2: cada Sortie se resuelve independiente; el segundo AA (otro cañón) puede defender la segunda');
  eq('S3-dos-AA-distintos', rr[0].aa !== rr[1].aa, true, 'un mismo cañón (ya Fired) no defiende dos Sorties'); }
const LEDGER = [['L1', 'GD\'42 3.3: máximo una Sortie por bando y turno ⇒ el orden de resolución («in any order desired») sólo importa entre bandos, que sigue el orden de iniciativa de la fase.'], ['L2', 'La IA elige el AA con el peso aprendido de agresión (≥1 el de más pasos).'], ['L3', 'Billiard no existe en este mapa: la clase «Open/Billiard» se contrasta con terreno clear.']];
console.log(`air_matrix_oracle: ${n} comprobaciones, ${bad} violaciones; LEDGER ${LEDGER.length} límites fijados`); process.exit(bad ? 1 : 0);
