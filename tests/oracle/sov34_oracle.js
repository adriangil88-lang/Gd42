// ORÁCULO GD'42 3.4a/3.4b (restricciones de los tanques soviéticos): un solo tipo de Impulse por turno; el fuego combinado sólo desde el mismo hex. Los alemanes no tienen esa restricción.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const H = require('../../web/src/engine/hexmap.js'), A = require('../../web/src/engine/actions.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), map = H.build(hx, el), ids = Object.keys(hx);
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
const mkT = (side, hex, mode) => ({ uid: 't' + Math.random(), side, hex, steps: 1, category: 'vehicle', group: 'T-34', mode, ma: 18, mpUsed: 0, status: {}, moveClass: 'tracked', ty: { fire: { strength: 4, range: 5, firer_class: 'P' } } });
for (const side of ['soviet', 'german']) for (const first of ['fire-mode', 'move']) {
  const h0 = ids.find(h => map.neighbors(h).length === 6 && map.terrain(h) === 'clear'), t = mkT(side, h0, first === 'fire-mode' ? 'move' : 'move'); const st = { turn: '1000', units: { [t.uid]: t }, snow: false, smoke: {} };
  let ok1, ok2;
  if (first === 'move') { const nb = map.neighbors(h0).find(x => map.terrain(x.id) === 'clear'); if (!nb) continue; ok1 = A.move(st, map, t.uid, nb.id, { impK: 1 }); ok2 = A.setMode(st, t.uid, 'fire'); n++;
    const expect2 = side !== 'soviet'; if (ok1 && ok2 !== expect2) viol('GD42 3.4b', `${side}: tras Impulse de movimiento, cambio a Fire Mode = ${ok2}, esperado ${expect2}`); }
  else { ok1 = A.setMode(st, t.uid, 'fire'); t.mode = 'fire'; ok2 = A.setMode(st, t.uid, 'move'); const nb = map.neighbors(t.hex).find(x => map.terrain(x.id) === 'clear'); if (!nb) continue; const ok3 = A.move(st, map, t.uid, nb.id, { impK: 1 }); n++;
    const expect3 = side !== 'soviet'; if (ok1 && !!ok3 !== expect3) viol('GD42 3.4b', `${side}: tras Impulse de fuego, movimiento = ${ok3}, esperado ${expect3}`); } }
// 3.4a: fuego combinado de vehículos soviéticos sólo desde el mismo hex
for (let it = 0; it < 200; it++) { const a = ids[it * 7 % ids.length], b = ids[(it * 13 + 5) % ids.length], u1 = mkT('soviet', a, 'fire'), u2 = mkT('soviet', b, 'fire'); const r = A.sovVehicleFire([u1, u2], [{}, {}]); n++; if ((a === b) !== (r === null)) viol('GD42 3.4a', `${a} y ${b}: ${r}`); }
console.log('sov34_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
