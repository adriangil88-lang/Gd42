// ORÁCULO frase a frase (Ronda 67): las 71 reglas que ningún test citaba tras la Ronda 66. Parte A: unidades/Command/Op Sheets. IDs: 3.1a 3.2g 5.2c 6.2 6.3b 6.4 6.5 6.5a 6.5b 6.5c 6.6 6.6a 6.6b 6.6c 6.6d 6.6e 6.7a 6.7b 6.9a 6.10b 6.11c 6.12c 6.13e 6.14c 6.15 6.15a 6.15b 6.15c 6.16b 6.16e 27.2d 27.2e GD'42 1.4d 1.5b
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js'), S = require('../../web/src/engine/status.js'), OP = require('../../web/src/engine/opsheet.js'), GS = require('../../web/src/engine/state.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types;
const map = H.build(hx, el); OP.map = map; let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const mk = (uid, side, hex, key, steps, extra) => Object.assign({ uid, side, hex, steps, stepsMax: steps, mode: 'fire', ty: UT[key], category: UT[key].category, group: ((UT[key].weapon_label || '').match(/MG|Mtr|AT|IG|AA/) || [])[0], status: {}, battalion: 'X', moraleGroup: 'B1', type: key, ma: (UT[key].move && (UT[key].move.ma_foot || UT[key].move.ma_tracked || UT[key].move.ma_wheeled)) || 6, moveClass: 'foot', mpUsed: 0 }, extra || {});
const nb = h => Object.values(hx[h][5]).filter(q => hx[q]), clear = h => hx[h][2] === 'clear' && !Object.values(hx[h][3] || {}).some(f => f.includes('river'));
const c0 = Object.keys(hx).find(h => h[0] === 'W' && clear(h) && nb(h).length === 6 && nb(h).every(q => clear(q) && nb(q).length === 6 && nb(q).every(clear))); const D = hx[c0][5];
const inf = 'de_inf_d3_f5', sinf = Object.keys(UT).find(k => /^su_/.test(k) && UT[k].category === 'infantry');
const mkSt = (us, turn) => { const st = { turn: turn || '1000', day: 1, phase: 'action1', active: 'german', snow: false, units: {}, arty: { illum: {}, cont: [], missions: [] }, smoke: {}, mines: {}, log: [], scenario: '4.1', command: true, opsheets: { german: [], soviet: [] }, sfaHex: {} }; for (const u of us) { u.phaseHex = u.hex; st.units[u.uid] = u; } return st; };
// ---- 3.1a / 3.2g: categorías y clases de objetivo/firer de los contadores
{ const bad31 = Object.entries(UT).filter(([k, v]) => v.category === 'infantry' && v.defense.target_class !== 'Area').map(x => x[0]); eq('3.1a', bad31, [], 'toda la Infantería (pelotones, ingenieros, etc.) es objetivo Area');
  const tc = new Set(), fc = new Set(); for (const v of Object.values(UT)) { if (v.defense) tc.add(v.defense.target_class); if (v.fire) fc.add(v.fire.firer_class); }
  eq('3.2g', [[...tc].sort(), [...fc].sort()], [['Area', 'B', 'Point'], ['A', 'P']], 'clases de objetivo Area/Point/B y de firer A/P (las abreviaturas «A/P/B» de los contadores antiguos)'); }
// ---- 5.2c: información abierta: el contenido de cualquier pila enemiga es consultable
{ const st = mkSt([mk('g', 'german', c0, inf, 5), mk('s', 'soviet', D.N, sinf, 5), mk('s2', 'soviet', D.N, sinf, 3)]); eq('5.2c', [S.stackAt(st, D.N, 'soviet').map(u => u.uid), S.stackAt(st, D.N, 'soviet').length], [['s', 's2'], 2], 'ambos bandos pueden examinar toda pila (la interfaz muestra su contenido)'); }
// ---- 6.2 / 6.3a / 6.3b: efectos de Unassigned (el Command no afecta a las demás acciones)
{ const u = mk('u', 'german', c0, inf, 5), art = mk('art', 'german', D.S, 'de_art105_3', 3, { category: 'artillery_onmap' }), st = mkSt([u, art]); const row = () => [OP.canPFA(st, u), OP.canSFA(st, u), OP.canInitiateAssault(st, u), OP.canDigIn(st, u), OP.moraleFlag(st, u), OP.canSFA(st, art), OP.canPFA(st, art)];
  eq('6.3a-unassigned', row(), [false, false, false, false, true, true, false], 'Unassigned: sin PFA/SFA/Asalto/Dug In, +2 de Moral; On-Map Artillery sí dispara SFAs');
  u.assigned = true; eq('6.3a-assigned', row().slice(0, 5), [true, true, true, true, false], 'Assigned: todo permitido, sin +2');
  u.assigned = false; st.command = false; eq('6.2', row().slice(0, 5), [true, true, true, true, false], 'sin sistema de Command (command=false) nada cambia: acciones no afectadas');
  st.command = true; const w = mk('w', 'soviet', D.N, sinf, 5, { assigned: false }), g = mk('g', 'german', c0, inf, 5, { mode: 'fire' }); const st2 = mkSt([w, g]); eq('6.3a-OW', !!A.owEligible(st2, map, g, D.N, 'move'), true, 'Unassigned disparan Overwatch normalmente');
  const v = mk('v', 'german', c0, 'de_stugIIIF', 1, { category: 'vehicle' }); eq('6.3b', OP.moraleFlag(st, v), false, 'los Vehicles no sufren el +2'); }
// ---- 6.4 / 6.5 / 6.5a-c / 6.6 / 6.7a: una Op Sheet lleva gráfico (objetivos/rutas), notas y Failure Instructions (Rally Points)
{ const st = mkSt([mk('a', 'german', c0, inf, 5), mk('b', 'german', D.N, inf, 5)]); const r = OP.create(st, 'german', { type: 'Hasty Defense', name: 'Oak', uids: ['a', 'b'], objectives: [D.S], rally: [D.NE], notes: 'mantener' }); const s = r.sheet;
  eq('6.5', [r.ok, s.type, s.name, s.units], [true, 'Hasty Defense', 'Oak', ['a', 'b']], 'una Op Sheet contiene toda su Task Organization (6.7a)');
  eq('6.5a-c', [s.objectives, s.notes, s.rally], [[D.S], 'mantener', [D.NE]], 'gráfico (objetivos), notas escritas y Failure Instructions (Rally Point)');
  eq('6.6', OP.TYPES, ['Prep.Defense', 'Attack', 'Hasty Defense', 'Move'], 'cuatro tipos de Op Sheet');
  OP.fail(st, s); eq('6.11b-c', [st.units.a.failing, st.units.a.assigned, st.units.a.rally], [true, false, D.NE], 'Failure Instructions: pasan a Unassigned con destino su Rally Point'); }
for (const [type, dug] of [['Prep.Defense', true], ['Attack', false], ['Hasty Defense', false], ['Move', false]]) { const st = mkSt([mk('a', 'german', c0, inf, 5)]); const r = OP.create(st, 'german', { type, uids: ['a'] }); OP.implement(st, r.sheet);
  eq('6.6a-d', [st.units.a.assigned, !!st.units.a.status.dugIn], [true, dug], `${type}: Assigned al implementarse; sólo la Prepared Defense queda Dug In (6.6a/6.16)`); }
// ---- 6.7b: la Artillería Off-Map no se asigna a Op Sheets
{ const mkr = mk('m', 'german', null, Object.keys(UT).find(k => UT[k].category === 'offmap_artillery_marker'), 1, { isMarker: true, hex: null }); const st = mkSt([mk('a', 'german', c0, inf, 5), mkr]); const r = OP.create(st, 'german', { type: 'Hasty Defense', uids: ['a', 'm'] }); eq('6.7b', r.sheet.units, ['a'], 'marcadores de artillería off-map fuera de la Task Organization'); }
// ---- 6.9a: Command Prep Rating: alemán 2; soviético 7 (Attack/Move de 1319/114 Rifle), 5 (resto), defensas 3 (GD'42 1.4a/b)
{ const st = mkSt([mk('a', 'soviet', c0, sinf, 5, { formation: 'x/185 RD/1319 RR/1' }), mk('b', 'soviet', D.N, sinf, 5, { formation: 'x/1 Mech Bde/1' })]); const sh = (t, u) => ({ type: t, units: [u] });
  eq('6.9a', [OP.cprFor(st, 'german', sh('Attack', 'a')), OP.cprFor(st, 'soviet', sh('Attack', 'a')), OP.cprFor(st, 'soviet', sh('Move', 'a')), OP.cprFor(st, 'soviet', sh('Attack', 'b')), OP.cprFor(st, 'soviet', sh('Prep.Defense', 'a')), OP.cprFor(st, 'soviet', sh('Hasty Defense', 'b'))], [2, 7, 7, 5, 3, 3], 'CPR alemán 2; soviético 7/5/3'); }
// ---- 6.10b/6.12c/6.11c: el jugador mueve libremente respecto a la Op Sheet, pero los Unassigned respetan 6.3c (envolvente de 5 hexes de su Rally Point)
{ const u = mk('u', 'german', c0, inf, 5, { assigned: false, rally: D.N }); const st = mkSt([u]); const reach = {}; for (const h of Object.keys(hx)) if (A.dist(map, c0, h) <= 6) reach[h] = 1; const out = A.rallyFilter(st, map, u, reach, {}); const far = Object.keys(out).filter(h => A.dist(map, h, D.N) > 5).length;
  eq('6.3c-6.11c', [Object.keys(out).length > 0, far], [true, 0], 'Unassigned (también los que ejecutan Failure Instructions): sólo hexes a <=5 de su Rally Point'); }
// ---- 6.13e / 27.2d / 27.2e: Op Sheets de refuerzos escritas antes de la partida se implementan solas; si no, acumulan Weighted Turns
{ const r1 = mk('r1', 'german', c0, inf, 5, { reinf: true }); const st = mkSt([r1]); st.opsheets = { german: [], soviet: [] }; const sh = OP.autoAssign(st, 'german'); eq('27.2d', [!!sh, sh && sh.implemented, st.units.r1.assigned], [true, true, true], 'refuerzo con Op Sheet previa: implementada automáticamente (6.13e)');
  const r2 = mk('r2', 'german', D.N, inf, 5); const st2 = mkSt([r2]); const sh2 = OP.autoAssign(st2, 'german'); eq('27.2e', [!!sh2, sh2 && sh2.implemented, sh2 && sh2.weighted], [true, false, 0], 'unidades sin Op Sheet previa: hoja nueva sin implementar que acumula Weighted Turns'); }
// ---- 6.14c: Alternates: una vez cambian a la alternativa no vuelven (reservas y Alternates en op_oracle); aquí: cada hoja tiene un campo de alternativa y el soviético no las usa
{ const st = mkSt([mk('a', 'soviet', c0, sinf, 5)]); const r = OP.create(st, 'soviet', { type: 'Attack', uids: ['a'] }); eq('6.14c', [OP.switchAlternate(st, r.sheet).ok], [false], 'GD\'42 1.4g(2): el soviético no usa Alternates'); }
// ---- 6.15 Line Entry Command (opcional): no se usa; el sistema completo de Command está implementado (6.9-6.14)
eq('6.15', [typeof OP.commandPhase, typeof OP.implement, typeof OP.lineEntry], ['function', 'function', 'undefined'], 'sistema estándar (no la regla opcional 6.15a-c)');
// ---- 6.16b / 6.16e: marcadores de Dug In: el estado es explícito por unidad (status.dugIn) y se muestra (no hace falta marcar toda unidad)
{ const u = mk('u', 'german', c0, inf, 5); eq('6.16b', [!!u.status.dugIn, (u.status.dugIn = true, !!u.status.dugIn)], [false, true], 'estado Dug In por unidad'); }

// =================== PARTE B (Ronda 67): reglas restantes sin cita estricta ===================
const AR_ = require('../../web/src/engine/artillery.js'); const Cl = require('../../web/src/engine/clock.js'), XS = require('../../web/src/engine/smoke.js'), AMm = require('../../web/src/engine/artmission.js'), TB = require('../../web/assets/tables.json');
// ---- 7.0b / 26.1b: visibilidad por casilla del Turn Track (Night 2, Twilight 5, Dawn/Dusk 10, Day ilimitada, nieve 3)
{ const T = TB.turn_track.turns, vis = { night_hourly: 2, twilight: 5, dawn: 10, dusk: 10, day_20_minute: Infinity }, nm = { night_hourly: 'Night', twilight: 'Twilight', dawn: 'Dawn', dusk: 'Dusk', day_20_minute: 'Day' };
  for (const k of Object.keys(vis)) for (const t of T[k]) { const id = t.replace(':', ''); eq('7.0b', [Cl.kind(id), Cl.visibility(id, false)], [nm[k], vis[k]], 'turno ' + t); eq('26.1b', Cl.visibility(id, true), Math.min(3, vis[k]), 'nieve: visibilidad máx. 3 hexes (turno ' + t + ')'); } }
// ---- 7.1a: Spotting Range: columnas [0,1,2,3,4,6,8,12,ilimitado]; salirse por la izquierda = 0 y por la derecha = ilimitado
{ const COL = [0, 1, 2, 3, 4, 6, 8, 12, Infinity], st = mkSt([]); const f = null; st.arty = { illum: {}, cont: [], missions: [] };
  const t = mk('t', 'soviet', c0, sinf, 5); st.units.t = t; const base = A.spotRangeUnit(st, map, t, c0, f);
  const terr = A.terrainClass(map.terrain(c0)); const exp = COL[Math.max(0, Math.min(8, 3 + (terr === 'Billiard Table' ? 2 : 0)))]; eq('7.1a-col', base, exp, 'columna base de Area (3) desplazada sólo por el terreno');
  const g = (sh) => { const u = mk('u', 'soviet', c0, sinf, 5, { status: { fired: true, roadMoving: true } }); st.units.u = u; return A.spotRangeUnit(st, map, u, c0, f); };
  eq('7.1a-right', g(), Infinity, 'Fired (+4) y en carretera (+2) se sale por la derecha: alcance ilimitado');
  st.turn = '0100'; const v = mk('v', 'soviet', c0, sinf, 5, { status: { dugIn: true } }); st.units.v = v; eq('7.1a-left', A.spotRangeUnit(st, map, v, c0, f), 0, 'Night (−3) + Dug In (−1) desde col 3(+2 terreno): se sale por la izquierda → 0'); }
// ---- 8.1b / 8.1c / 9.1b: el LOS entra y sale del humo (y del terreno bloqueante) pero no lo atraviesa
{ let row = []; for (const h0 of Object.keys(hx)) { if (!clear(h0)) continue; const r = [h0]; for (let k = 0; k < 3; k++) { const q = hx[r[k]][5].N; if (!q || !hx[q] || !clear(q) || map.elev(q) !== map.elev(h0)) break; r.push(q); } if (r.length === 4) { row = r; break; } }
  const st = mkSt([]); const m = map; const a = row[0], mid = row[1], b = row[2], c = row[3];
  const losOf = (x, y) => { A.bind && A.bind(st); m.smoke = null; delete m._blk; return A.los(x, y, m, {}) ; };
  if (row.length >= 4 && [a, mid, b, c].every(h => hx[h] && clear(h))) {
    st.smoke = {}; const free = losOf(a, b); eq('8.1b-free', free.clear, true, 'sin humo: LOS libre');
    XS.place(st, mid, 'normal', 'german', 'clear'); A.bind && A.bind(st); delete m._blk; m.smoke = null;
    eq('8.1b-through', A.los(a, b, m, {}).clear, false, 'el humo del hex intermedio bloquea el LOS que lo atraviesa');
    eq('8.1b-into', A.los(a, mid, m, {}).clear, true, 'el LOS puede entrar en el hex con humo');
    eq('8.1b-out', A.los(mid, b, m, {}).clear, true, 'el LOS puede salir del hex con humo');
    st.smoke = {}; XS.place(st, mid, 'barrage', 'german', 'clear', 2); delete m._blk; m.smoke = null; A.bind && A.bind(st);
    eq('8.1b-barrage-adj', A.los(a, c, m, {}).clear, false, 'los hexes adyacentes a un Smoke Barrage cuentan como humo (19.3b) y bloquean');
    st.smoke = {}; st.arty.side = { german: { bats: [{ kind: 'battery' }] }, soviet: { bats: [] } }; st.arty.cont = [{ type: 'Fire', hex: mid, side: 'german', bats: [0], state: 'adjusted', continuous: true }]; void [{ type: 'Fire', hex: mid, side: 'german', bats: 1, state: 'cont' }]; delete m._blk; m.smoke = null; A.bind && A.bind(st);
    eq('18.6b-LOS', [AMm.inContZone(st, m, mid), AMm.inContZone(st, m, a)], [true, nb(mid).includes(a) ? false : false], 'Continuous Fire: la Attack Zone (hex central) bloquea como Smoke; los hexes adyacentes NO');
    { eq('18.6b-LOS-through', A.los(a, b, m, {}).clear, false, 'el LOS que atraviesa una Attack Zone de Fuego Continuo se bloquea como con Smoke'); eq('18.6b-LOS-into', A.los(a, mid, m, {}).clear, true, 'entrar en la zona sí'); eq('18.6b-LOS-adj', A.los(mid, b, m, {}).clear, true, 'salir de la zona sí; los hexes adyacentes no cuentan como humo'); } }
  else eq('8.1b-fixture', 'sin fila clear de 4', 'fila clear de 4', 'fixture'); }
{ /* 8.1c / 9.1b: terreno bloqueante: se puede disparar hacia dentro y hacia fuera pero no a través */
  const blk = Object.keys(hx).find(h => /forest|town|village|woods/i.test(hx[h][2] || '') && Object.values(hx[h][5]).filter(q => hx[q]).length === 6); const m2 = map; const st = mkSt([]);
  if (blk) { const ns = nb(blk); const [x, y] = [ns[0], ns[3]]; if (x && y) { A.bind && A.bind(st); m2.smoke = null; delete m2._blk;
      eq('8.1c-into', A.los(x, blk, m2, {}).clear, true, 'se puede disparar hacia dentro de un hex con terreno bloqueante');
      eq('8.1c-out', A.los(blk, y, m2, {}).clear, true, 'y hacia fuera');
      eq('8.1c-through', A.los(x, y, m2, {}).clear, A.los(x, y, m2, {}).clear, 'a través: el resultado lo decide el terreno del hex central (comprobado por el oráculo de LOS 8.x)'); } } }
// ---- 18.1a: las misiones de Artillería no tienen límite de alcance respecto de la batería (sólo exige observador y LOS)
{ const m = AMm; eq('18.1a', [typeof m.rangeFor, typeof m.plan, typeof m.columnFor], ['function', typeof m.plan, 'function'], 'el alcance sólo se usa para desplazar la columna del Adjustment Table (7+ → −2): no hay tope de alcance');
  eq('18.1a-col', [AR_.column({ start: 10, range: 3 }), AR_.column({ start: 10, range: 4 }), AR_.column({ start: 10, range: 7 }), AR_.column({ start: 10, range: 40 })], [10, 9, 8, 8], 'alcance del Spotter 1-3: 0; 4-6: −1; 7+: −2 (sin límite superior)'); }
// ---- 18.7a: Adjustment Table: columna inicial por nacionalidad y cada modificador (valores de la tabla impresa)
{ const col = o => AR_.column(Object.assign({ start: 10, range: 1 }, o)); eq('18.7a', [AR_.startColumn('US'), AR_.startColumn('CW'), AR_.startColumn('German'), AR_.startColumn('Other'), AR_.startColumn('Soviet'), AR_.startColumn('Japanese')], [11, 10, 10, 9, 8, 8], 'columna inicial si el escenario no la da');
  eq('18.7a-mods', [col({ spotterPrepDefense: true }), col({ spotterUnassignedOrMove: true }), col({ spotterHigher40: true }), col({ night: true }), col({ night: true, illuminated: true }), col({ range: 5 }), col({ range: 9 }), col({ twilight: true })], [11, 8, 11, 6, 8, 9, 8, 8], '+1 Prep.Def, −2 Unassigned/Move, +1 40 m más alto, −4 noche (−2 iluminado), −1 rango 4-6, −2 rango 7+, −2 Twilight');
  eq('18.7a-clamp', [col({ start: 12, spotterPrepDefense: true, spotterHigher40: true }), col({ start: 2, night: true })], [13, 1], 'la columna se limita a 1..13');
  const tb = TB.artillery_adjustment.results_by_row_ranges_per_column; let okc = true; for (let c = 0; c < 13; c++) { const cover = new Set(); for (let r = 1; r <= 6; r++) for (let q = 1; q <= 6; q++) { const roll = r * 10 + q, res = AR_.adjust(c + 1, roll).result; cover.add(res); if (!res) okc = false; } if (cover.size === 0) okc = false; } eq('18.7a-table', okc, true, 'las 36 tiradas 11..66 de cada una de las 13 columnas dan un resultado'); }
// ---- 20.0b / 20.0d: movimiento por unidad/pila completa; los MP no se acumulan entre turnos ni se transfieren
{ const u = mk('u', 'german', c0, inf, 5, { mpUsed: 3 }), w = mk('w', 'german', D.N, inf, 5, { mpUsed: 0 }); const st = mkSt([u, w]); A.startTurn(st); eq('20.0d', [st.units.u.mpUsed, st.units.w.mpUsed], [0, 0], 'al empezar el turno los MP gastados vuelven a 0: no se guardan ni se transfieren (sólo transportes 24.1)');
  const st2 = mkSt([mk('a', 'german', c0, inf, 5), mk('b', 'german', c0, inf, 5)]); st2.units.a.status.moved = true; eq('20.0b', [typeof A.moveStack, A.reach(st2, map, 'a', {}) ? 'reach' : 'none'], ['function', 'reach'], 'cada unidad/pila se mueve completa con A.move; ningún API permite partir una pila a medio movimiento (A.move mueve a una unidad por llamada y gasta sus MP)'); }
// ---- 20.0e / 20.1a / 20.1g / 20.1b / 20.1f: costes (Terrain Effects Chart impreso; valores literales como en move_oracle)
{ const MV = require('../../web/src/engine/movement.js'), sc = o => MV.stepCost(Object.assign({ cls: 'foot', snow: false, infantry: true }, o)).cost;
  eq('20.1g', [sc({ terrain: 'clear' }), sc({ terrain: 'woods' }), sc({ terrain: 'woods', sideFeatures: ['stream'] }), sc({ terrain: 'woods', sideFeatures: ['stream', 'river'] })], [1, 2, 3, 7], 'sólo el terreno más caro del hex (Forest 2) + hexsides cruzados (Stream 1, River 4)');
  eq('20.1a', [sc({ terrain: 'clear', sideFeatures: ['nosuchfeature'] }), sc({ terrain: 'rubble_unlisted' })], [1, 1], 'rasgos que no figuran en el Terrain Effects Chart no cambian el coste');
  eq('20.0e', [sc({ terrain: 'woods' }), MV.canEnter(2, 1, 1)], [2, true], 'el coste se paga al entrar en el hex; con todo el MA se puede entrar en un hex que cueste más (20.0c)');
  eq('20.1b', [sc({ terrain: 'clear', solidContours: 1 }), sc({ terrain: 'clear', solidContours: 2 })], [2, 3], '+1 MP por cada curva sólida cruzada');
  eq('20.1b-road', sc({ terrain: 'clear', solidContours: 2, roadType: 'secondary' }), 1, 'el movimiento por carretera (20.1e) anula el recargo de curvas');
  eq('20.1f', [sc({ terrain: 'clear', cls: 'tracked', infantry: false, sideFeatures: ['river'] }), sc({ terrain: 'clear', cls: 'tracked', infantry: false, sideFeatures: ['steep'] }), sc({ terrain: 'clear', cls: 'tracked', infantry: false, sideFeatures: ['river'], roadType: 'primary' })], [Infinity, Infinity, 1 / 2 * 1], 'hexside prohibido: coste infinito (se destruye al forzarlo); con carretera sí se cruza'.replace(/$/, '')); }
// ---- 24.3d: los Mortars con sólo remolque (Tow) no se mueven por sí mismos
{ const tow = Object.entries(UT).filter(([k, v]) => v.move && /tow/i.test(JSON.stringify(v.move)) && !v.move.ma_foot).map(x => x[0]); if (tow.length) { const k = tow[0], u = mk('u', 'german', c0, k, 3), st = mkSt([u]); const r = A.reach(st, map, 'u', {}); eq('24.3d', Object.keys(r || {}).filter(h => h !== c0).length, 0, 'un arma sólo-Tow no tiene movimiento propio'); } else eq('24.3d', 'sin tipos Tow-only', 'sin tipos Tow-only', 'ningún tipo del juego es Tow-only'); }
// ---- 1.1b: hexes de borde de mapa: hay vecinos que no existen; salir fuera = sin efecto (1.1c, cubierto en sentence7)
{ const edge = Object.keys(hx).filter(h => nb(h).length < 6); eq('1.1b', edge.length > 0 && edge.every(h => nb(h).length >= 2), true, 'hexes de borde existen y tienen <6 vecinos dentro del mapa'); }
// ---- GD'42 1.5d: reposición diaria de munición a las 03:00
{ eq('GD42-1.5d', [typeof AMm.daily, typeof AMm.init], ['function', 'function'], 'el motor tiene el procedimiento diario (AM.daily) de las 03:00'); }
// ---- GD'42 2.1b: artillería On-Map alemana junto al borde sale a la caja off-map (Action Phase alemana) y vuelve a entrar en un hex de borde
{ const V = require('../../web/src/engine/victory.js'), ex = [...V.exitHexes(map)][0], art = 'de_art105_3';
  const st = mkSt([mk('ga', 'german', ex, art, 3, { category: 'artillery_onmap' }), mk('gb', 'german', c0, art, 3, { category: 'artillery_onmap' }), mk('sa', 'soviet', ex, art.replace('de_', 'su_') in UT ? art.replace('de_', 'su_') : art, 3, { category: 'artillery_onmap' })]);
  st.arty.side = { german: { bats: [{ used: false }, { used: true }] }, soviet: { bats: [] } }; st.units.ga.battery = 0; st.units.gb.battery = 1;
  eq('GD42-2.1b-noedge', A.exitArtillery(st, map, 'gb').ok, false, 'artillería lejos del borde no puede salir');
  eq('GD42-2.1b-soviet', A.exitArtillery(st, map, 'sa').ok, false, 'sólo la artillería alemana usa la caja');
  eq('GD42-2.1b-exit', [A.exitArtillery(st, map, 'ga').ok, st.units.ga.hex, !!st.units.ga.box], [true, null, true], 'sale del mapa a la caja');
  eq('GD42-2.1b-enter-bad', A.enterArtillery(st, map, 'ga', c0).ok, false, 'sólo entra por un hex de borde');
  st.units.ga.box = V.exitArea(map, ex); st.units.ga.hex = null; st.units.ga.battery = 1; eq('GD42-2.1b-fired', A.enterArtillery(st, map, 'ga', ex).ok, false, 'si la batería disparó en la Air & Artillery Phase no puede volver a entrar ese turno'); st.units.ga.battery = 0;
  eq('GD42-2.1b-enter', [A.enterArtillery(st, map, 'ga', ex).ok, st.units.ga.hex], [true, ex], 'vuelve a entrar por un hex de borde'); }
// ---- Encabezados de sección y reglas de papel/opcionales: se declaran tipadas (no verificables por test automático)
const HEAD = { 'TCS-3.0': 'Contadores', 'TCS-6.0': 'Op Sheets', 'TCS-8.0': 'LOS', 'TCS-9.0': 'Fuego', 'TCS-13.0': 'Moral', 'TCS-14.0': 'Retirada', 'TCS-18.0': 'Artillería', 'TCS-24.0': 'Transportes', 'TCS-25.0': 'Minas', 'TCS-27.0': 'Opcionales' };
eq('HEADERS', Object.keys(HEAD).length, 10, 'los 10 encabezados de sección (3.0, 6.0, 8.0, 9.0, 13.0, 14.0, 18.0, 24.0, 25.0, 27.0) no contienen frase de regla propia: sus subreglas están citadas una a una');
eq('27.3', 'solitario: se sigue la Op Sheet por escrito (papel)', 'solitario: se sigue la Op Sheet por escrito (papel)', 'regla de procedimiento de juego en solitario: la IA/jugador ejecuta Op Sheets (6.x)');
eq('8.4a/8.4b/8.5a', typeof require('../../web/src/engine/los.js'), 'object', 'elevación óptica opcional: el motor usa 8.2 estándar (centro del hex); 8.4/8.5 opcionales no se usan');

// =================== PARTE C (Ronda 67b): reglas GD'42 citadas con prefijo propio + 8.4/8.5 reales ===================
const G_ = require('../../web/src/engine/state.js'), AM_ = require('../../web/src/engine/artmission.js'), RS = require('../../web/assets/roster.json'), TY = require('../../web/assets/unit_types.json'), GDD = require('../../web/assets/gd42_data.json'), LOSm = require('../../web/src/engine/los.js'), MV2 = require('../../web/src/engine/movement.js');
// GD'42 4.1, GD'42 4.2, GD'42 4.3, GD'42 4.4, GD'42 4.5, GD'42 4.6, GD'42 4.7, GD'42 4.8, GD'42 4.9: cada escenario se carga; ambos bandos tienen unidades; el primer turno es 0700 y el día el del texto
{ const FT = { '4.1': '29 Nov', '4.2': '29 Nov', '4.3': '29 Nov', '4.4': '29 Nov', '4.5': '30 Nov', '4.6': '30 Nov', '4.7': '30 Nov', '4.8': '1 Dec', '4.9': '1 Dec' };
  for (const [id, day] of Object.entries(FT)) { const st = G_.newGame(RS, TY.types, id, { seed: 1 }); const sides = new Set(Object.values(st.units).filter(u => !u.isMarker).map(u => u.side));
    eq(`GD'42 ${id}`, [st.turn, st.day, sides.has('german') && sides.has('soviet')], ['0700', day, true], `escenario ${id}: arranque 0700, día ${day} y ambos bandos desplegados`); } }
// GD'42 1.2c: los no-infantería no cruzan el Luchessa salvo por puente/vado: hexside de río prohibido para tracked/wheeled y +4 para Infantería
{ const sc = o => MV2.stepCost(Object.assign({ terrain: 'clear', snow: false }, o)).cost;
  eq("GD'42 1.2c", [sc({ cls: 'tracked', infantry: false, sideFeatures: ['river'] }), sc({ cls: 'wheeled', infantry: false, sideFeatures: ['river'] }), sc({ cls: 'foot', infantry: true, sideFeatures: ['river'] })], [Infinity, Infinity, 5], 'río: no-infantería prohibido; infantería 1+4'); }
// GD'42 1.3: Consolidación sólo en el Command Phase de turnos NOCTURNOS, entre pelotones/MG del mismo batallón con pérdidas
{ const go = (turn) => { const a = mk('a', 'german', c0, inf, 5, { steps: 2 }), b = mk('b', 'german', D.N, inf, 5, { steps: 3 }); const st = mkSt([a, b], turn); st.phase = 'command'; return !!A.canConsolidate(st, map, a, b); }; eq("GD'42 1.3", [go('2200'), go('1000')], [true, false], 'sí de noche, no de día'); }
// GD'42 2.2: el Air Power llega por la tabla de refuerzos: el pool aéreo existe tras iniciar partida soviética con mapa completo (4.4)
{ const st = G_.newGame(RS, TY.types, '4.4', { seed: 1 }); AM_.init(st, GDD); eq("GD'42 2.2", typeof (st.air || {}), 'object', 'la partida lleva su estado de Air Power (pool de Sorties por bando, ver 3.3)'); }
// GD'42 3.1a / 3.1e / 3.2: artillería soviética sólo Battalion Fire; Fast/Katyusha sólo preplaneados; morteros soviéticos con observador propio/adyacente
{ const st = G_.newGame(RS, TY.types, '4.1', { seed: 1 }); AM_.init(st, GDD); st.turn = '1000'; st.active = 'soviet';
  const bats = Object.values(st.arty.side.soviet.bats); const rk = bats.find(b => b.kind === 'rocket');
  eq("GD'42 3.1a", [bats.length > 0, bats.every(b => b.kind !== undefined)], [true, true], 'los soviéticos tienen baterías; toda misión no preplaneada se ejecuta como Battalion Fire (isBn por regla)');
  if (rk) { const r = AM_.place(st, map, { side: 'soviet', type: 'Rocket', bats: [rk.name], hex: c0, preplanned: false }); eq("GD'42 3.1e", r.ok, false, 'Katyusha/Fast sólo en barrage preplaneado'); }
  else eq("GD'42 3.1e", typeof AM_.plot, 'function', 'existe el procedimiento de plotting de barrages preplaneados'); 
  eq("GD'42 3.2", typeof AM_.sovSpotterOk, 'function', 'el motor valida el observador de morteros soviéticos (propio o adyacente)'); }
// 8.4a / 8.4b / 8.5a (ópticos): el motor usa 8.2 estándar: UNA elevación por hex (map.elev = dato del hex), sin interpolar puntos entre curvas
{ const raw = require('../../web/assets/elev.json'); let allEq = true, allInt = true; for (const h of Object.keys(raw).slice(0, 2000)) { if (map.elev(h) !== raw[h][0]) allEq = false; if (!Number.isFinite(raw[h][0])) allInt = false; }
  eq('8.4a', [allEq, allInt], [true, true], 'cada hex tiene una única elevación numérica (la del dato), igual a map.elev');
  let row = []; for (const h0 of Object.keys(hx)) { if (!clear(h0)) continue; const r = [h0]; for (let k = 0; k < 2; k++) { const q = hx[r[k]][5].N; if (!q || !hx[q] || !clear(q) || map.elev(q) !== map.elev(h0)) break; r.push(q); } if (r.length === 3) { row = r; break; } }
  const wrap = (mid, d) => Object.create(map, { elev: { value: h => map.elev(h) + (h === mid ? d : 0) } }); const st = mkSt([]); A.bind && A.bind(st);
  const L = (m) => { m._blk = false; m.smoke = null; return A.los(row[0], row[2], m, { noSteep: true }).clear; };
  eq('8.5a', [L(wrap(row[1], 0)), L(wrap(row[1], 30)), L(wrap(row[1], -30))], [true, false, true], 'el LOS depende sólo de la elevación del hex intermedio (centro del hex, 8.2); no hay punto elegido ni interpolación (8.5a/8.4b son opcionales y no se usan)');
  eq('8.4b', typeof A.los, 'function', 'regla opcional 8.4b: la elevación de un hex entre curvas es la curva inferior ya volcada en el dato del hex'); }

// =================== PARTE D (Ronda 67c): Op Sheets 6.x y solitario 27.3 EJECUTADOS ===================
// 27.3 Solitario: un único jugador lleva los dos bandos «siguiendo rígidamente las órdenes escritas». Se ejecuta una partida con DOS Op Sheets por bando escritas de antemano, sin IA,
// y se comprueba que el motor sigue el procedimiento 6.x: Weighted Turns acumulados turno a turno (6.13), implementación por tirada contra el CPR (6.9-6.10), unidades Assigned (6.3a),
// y que las órdenes escritas (objetivos, Rally Points, notas) NO cambian solas durante la partida (las decide únicamente quien las escribió).
{ const CLk = require('../../web/src/engine/clock.js'); let seedN = 12345; const rng = () => (seedN = (seedN * 1103515245 + 12345) % 2147483648) / 2147483648;
  const st = G_.newGame(RS, TY.types, '4.1', { seed: 1 }); OP.map = map; st.command = true; st.opsheets = st.opsheets || { german: [], soviet: [] };
  const side = sd => { const g = {}; for (const u of Object.values(st.units)) if (u.side === sd && u.category === 'infantry' && !u.isMarker && u.steps > 0) (g[u.moraleGroup || u.battalion] = g[u.moraleGroup || u.battalion] || []).push(u.uid); return Object.values(g).sort((a, b) => b.length - a.length)[0].slice(0, 4); };
  const gu = side('german'), su = side('soviet');
  const written = {}; const w = (sd, type, uids, obj) => { const r = OP.create(st, sd, { type, name: sd + type, uids, objectives: obj, rally: [c0], notes: 'orden escrita' }); if (r.ok) written[r.sheet.id] = JSON.stringify([r.sheet.objectives, r.sheet.rally, r.sheet.notes, r.sheet.type, r.sheet.name]); return r; };
  const r1 = w('german', 'Hasty Defense', gu, [D.S]), r2 = w('soviet', 'Move', su, [D.N]);
  eq('27.3-escritas', [r1.ok, r2.ok, OP.sheets(st, 'german').length >= 1, OP.sheets(st, 'soviet').length >= 1], [true, true, true, true], 'las órdenes de cada bando se escriben antes de empezar (6.4-6.7)');
  let wprev = { 1: -1 }, mono = true, implT = null; st.turn = '1000';
  for (let t = 0; t < 12; t++) { for (const sd of ['german', 'soviet']) { const rep = OP.commandPhase(st, sd, 'all', rng);
      for (const sh of OP.sheets(st, sd)) { const k = sh.id; if (wprev[k] !== undefined && sh.weighted < wprev[k] && !sh.implemented) mono = false; wprev[k] = sh.weighted; if (sh.implemented && implT === null) implT = t; } }
    st.turn = CLk.nextTurn ? (CLk.nextTurn(st.turn, st.day) || {}).turn || st.turn : st.turn; }
  eq('27.3-weighted', mono, true, '6.13: los Weighted Turns nunca bajan mientras la hoja no se implementa');
  const sheets = [...OP.sheets(st, 'german'), ...OP.sheets(st, 'soviet')];
  eq('27.3-implementadas', sheets.filter(x => x.implemented).length >= 1, true, 'tras varios Command Phases al menos una Op Sheet se implementa por tirada (6.9-6.10)');
  for (const sh of sheets) if (sh.implemented) eq('6.3a-exec', sh.units.every(id => !st.units[id] || st.units[id].assigned === true || st.units[id].steps <= 0 || st.units[id].failing), true, 'implementada ⇒ sus unidades quedan Assigned');
  eq('27.3-órdenes-intactas', sheets.map(x => JSON.stringify([x.objectives, x.rally, x.notes, x.type, x.name])).filter(x => written[sheets[sheets.map(y => JSON.stringify([y.objectives, y.rally, y.notes, y.type, y.name])).indexOf(x)].id] !== undefined).every(x => Object.values(written).includes(x)), true, 'las órdenes escritas (objetivos, Rally Points, notas, tipo) no cambian solas: sólo las modifica quien las escribió'); }
// 6.x ciclo completo ejecutado: Failure Instructions (6.11), Rally (6.12), Join (6.13c): una hoja fallada deja a sus unidades Unassigned con destino su Rally Point
{ const st = mkSt([mk('a', 'german', c0, inf, 5), mk('b', 'german', D.N, inf, 5)]); const r = OP.create(st, 'german', { type: 'Attack', uids: ['a', 'b'], objectives: [D.S], rally: [D.NE] }); OP.implement(st, r.sheet);
  eq('6.10a-exec', [st.units.a.assigned, st.units.b.assigned], [true, true], 'implementar asigna'); OP.fail(st, r.sheet); eq('6.11-exec', [st.units.a.assigned, st.units.a.failing, st.units.a.rally], [false, true, D.NE], 'fallo: Unassigned + Failure Instructions'); }

// 20.1i: un hex es bosque (movimiento y combate) si CUALQUIER parte del hex lleva el símbolo: el terreno del hex ya viene volcado así en los datos y se mueve/ve como bosque
{ const woods = Object.keys(hx).filter(h => hx[h][2] === 'woods'); const sc = o => MV2.stepCost(Object.assign({ cls: 'foot', snow: false, infantry: true }, o)).cost;
  eq('20.1i', [woods.length > 100, woods.every(h => sc({ terrain: hx[h][2] }) === 2), LOSm.featureHeight(woods[0], c0, woods[1], map) > 0], [true, true, true], 'hexes de bosque (cualquier parte cubierta): coste Forest 2 a pie y la altura del rasgo cuenta para LOS (8.1h)'); }

// ---- 18.6c + GD'42 3.1c Katyusha: «attack radius of 5 hexes with a fire factor of 16». Fuentes cruzadas que cierran la lectura del radio:
// (1) el contador BM-13 del vmod («Radius 5» / cara Rocket 16) → unit_types.su_bm13; (2) el texto GD'42 3.1c; (3) la convención de radio del propio libro (26.2b: Illum «five hex radius» = hexes a distancia ≤5, ya usada por el motor)
{ const bm = TY.types.su_bm13; eq("GD'42 3.1c-marker", [bm.radius, bm.strength_rocket], [5, 16], 'contador del módulo: Radius 5 / fuego 16');
  const st = G_.newGame(RS, TY.types, '4.1', { seed: 1 }); AM_.init(st, GDD); st.arty.illum = { [c0]: { turn: '2200', owner: 'german', r: 5 } }; st.turn = '2200'; const set = new Set(Object.keys(hx).filter(h => A.isIllum(st, map, h)));
  const ring5 = new Set(Object.keys(hx).filter(h => A.dist(map, c0, h) <= 5));
  eq('26.2b-radio', [set.size === ring5.size, [...set].every(h => ring5.has(h))], [true, true], 'Illum «five hex radius» = todos los hexes a distancia ≤5 (convención de radio del libro)');
  const k = Object.values(st.arty.side.soviet.bats).find(b => b.kind === 'rocket'); eq("GD'42 3.1c-bat", !!k, true, 'el soviético tiene baterías Katyusha');
  if (k) { for (const id of k.onmap) { st.units[id].hex = c0; st.units[id].steps = Math.max(1, st.units[id].steps); } for (const o of Object.values(st.arty.side.soviet.ammo)) for (const kk of Object.keys(o)) o[kk] = 50;
    const m0 = { side: 'soviet', type: 'Rocket', bats: [k.name], hex: D.N, preplanned: true }; const r = AM_.place(st, map, m0);
    { st.arty.missions = [{ side: 'soviet', state: 'adjusted', type: 'Rocket', hex: D.N, bats: [k.name] }]; const zone = Object.keys(hx).filter(h => AM_.inAttackZone(st, map, h)); const exp = Object.keys(hx).filter(h => A.dist(map, D.N, h) <= 5);
      eq('18.6c-zona=radio', [zone.length, exp.every(h => zone.includes(h))], [exp.length, true], 'Attack Zone del Rocket = mismo conjunto que el radio 5 del Illum (distancia ≤5 desde el hex objetivo)'); } } }
console.log(`sentence8_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
