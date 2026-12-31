// BR 1.5 Air Power: Aircraft Availability (2d6, tabla impresa), 0600 automático, salidas sólo contra hexes observados, observación aérea de artillería (1.5a). Contadores: P-400 Area15/Point9, F4F Area18/Point10.
const O = '../../web/assets/games/br/', CL = require('../../web/src/engine/clock.js'); CL.config('br'); require('../../web/src/engine/tables.js').load(require(O + 'tables.json'));
const Y = require('../../web/src/engine/aircraft.js'), AM = require('../../web/src/engine/artmission.js'), H = require('../../web/src/engine/hexmap.js'), G = require('../../web/src/engine/state.js');
const T = require(O + 'unit_types.json'), R = require(O + 'roster.json'), D = require(O + 'gd42_data.json'), map = H.build(require(O + 'hexes.json'), require(O + 'elev.json'));
let n = 0, bad = 0; const chk = (w, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; console.log('VIOLACIÓN', w, 'motor', JSON.stringify(g), 'espera', JSON.stringify(e)); } };
// tabla impresa (Tables.gif): 2-7 nada; 8-9 1xP400; 10 1xF4F; 11 2xP400; 12 2xP400+1xF4F
const exp = { 2: [], 3: [], 4: [], 5: [], 6: [], 7: [], 8: [['P-400', 1]], 9: [['P-400', 1]], 10: [['F4F', 1]], 11: [['P-400', 2]], 12: [['P-400', 2], ['F4F', 1]] };
for (const r of Object.keys(exp)) chk('tabla ' + r, Y.brAvail(+r), exp[r]);
// contadores
chk('P-400 valores', [T.types.us_p400.area_fire, T.types.us_p400.point_kill_number, T.types.us_p400.category], [15, 9, 'aircraft']); chk('F4F valores', [T.types.us_f4f.area_fire, T.types.us_f4f.point_kill_number], [18, 10]);
const mk = (turn, day) => { const st = G.newGame(R, T.types, '5.5', { withArrivals: true }); st.turn = turn; st.day = day || '13 Sep'; Y.init(st, D, '5.5'); return st; };
let st = mk('0900'); let r = Y.startTurn(st, [9]); chk('0900 roll 9 → 1 P-400', st.air.pool.soviet, { 'P-400': 1 }); chk('no hay aviones japoneses', st.air.pool.german, {});
st = mk('0900'); Y.startTurn(st, [12]); chk('roll 12', st.air.pool.soviet, { 'P-400': 2, F4F: 1 });
st = mk('0600'); Y.startTurn(st, [2]); chk('0600 automático (ignora la tirada)', st.air.pool.soviet, { 'P-400': 3, F4F: 3 }); chk('0600 sin tirada registrada', st.air.brRoll, null);
st = mk('1000'); Y.startTurn(st, [12]); Y.startTurn(st, [4]); chk('las salidas sin usar se pierden (sin acumular)', st.air.pool.soviet, {});
for (const t of ['0500', '1800', '2100']) { st = mk(t); chk('sin aviones de noche/Twilight ' + t, [Y.startTurn(st, [12]), st.air.pool.soviet], [[], {}]); }
// todas las salidas del turno disponibles (sin límite de 1 por turno)
st = mk('0900'); Y.startTurn(st, [12]); const clearHex = Object.keys(map.hexes).find(h => map.terrain(h) === 'clear'), woodHex = Object.keys(map.hexes).find(h => map.terrain(h) !== 'clear');
chk('1ª salida', Y.place(st, map, { side: 'soviet', type: 'P-400', hex: clearHex, mode: 'area' }).ok, true); chk('2ª salida mismo turno', Y.place(st, map, { side: 'soviet', type: 'P-400', hex: clearHex, mode: 'area' }).ok, true); chk('3ª salida (F4F)', Y.place(st, map, { side: 'soviet', type: 'F4F', hex: clearHex, mode: 'area' }).ok, true);
// 1.5b hexes observados: jungla sin LOS de unidad de EE.UU. no vale; con LOS sí
st = mk('0900'); Y.startTurn(st, [12]); const own = Object.values(st.units).filter(u => u.side === 'soviet' && u.hex);
chk('jungla sin observar rechazada', (() => { const h = Object.keys(map.hexes).find(x => map.terrain(x) !== 'clear' && !Y.brSpotted(st, map, x, 'soviet')); return h ? Y.place(st, map, { side: 'soviet', type: 'P-400', hex: h, mode: 'area' }).ok : false; })(), false);
{ const u0 = Object.values(st.units).find(u => u.side === 'soviet' && u.category === 'infantry'); const nb = Object.keys(map.hexes).find(x => map.terrain(x) === 'clear' && map.neighbors(x).some(q => map.terrain(q.id || q) !== 'clear')); u0.hex = nb; u0.steps = 2; const wood0 = map.neighbors(nb).map(q => q.id || q).find(q => map.terrain(q) !== 'clear'); st.units[u0.uid] = u0;
  chk('el hex de jungla vecino no es despejado', map.terrain(wood0) !== 'clear', true); const spot = wood0; if (spot) chk('jungla con LOS de EE.UU. aceptada', Y.place(st, map, { side: 'soviet', type: 'P-400', hex: spot, mode: 'area' }).ok, true); else chk('hay jungla observada', false, true); }
// 1.5a observación aérea: de día cualquier hex despejado cuenta como observado (rango 3); de noche no
{ const s2 = mk('0900'); s2.day = '13 Sep'; chk('aire: día + despejado', AM.brAirSpot(s2, map, 'soviet', clearHex), true); chk('aire: día + jungla', AM.brAirSpot(s2, map, 'soviet', woodHex), false); chk('aire: sólo EE.UU.', AM.brAirSpot(s2, map, 'german', clearHex), false); s2.turn = '2100'; chk('aire: noche no', AM.brAirSpot(s2, map, 'soviet', clearHex), false); }
CL.config('gd42'); chk('GD42 no aplica 1.5a', AM.brAirSpot({ turn: '0900' }, map, 'soviet', clearHex), false); CL.config('br');
console.log('LEDGER: 1.5b: «hex observado» = despejado o con LOS (cualquier distancia) de una unidad de EE.UU. con pasos; resolución de la salida por TCS 25.2 (base 3/5/7, mods) sin cambios; jungla = woods (base 7 sin camino); el −1 por falta de observador no se aplica a hexes observados; 1.5a exige un observador válido (pelotón de infantería, 1.2a) y cuenta rango ≤3; la tirada de disponibilidad se muestra en el panel (sin popup OK propio).');
console.log('br_air_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
