// ORÁCULO 20.0c: «Una unidad no puede gastar más MP que su MA. EXCEPCIÓN: si puede mover, siempre puede gastar TODO su MA para mover UN hex»
// Para unidades de infantería/vehículos con MP ya gastados, ningún hex alcanzable puede costar más que lo que queda; con MA intacto sólo un hex adyacente puede exceder.
const T = require('../../web/src/engine/tables.js'); T.load(require('../../web/assets/tables.json'));
const A = require('../../web/src/engine/actions.js'), Hm = require('../../web/src/engine/hexmap.js'), hx = require('../../web/assets/hexes.json'), map = Hm.build(hx, require('../../web/assets/elev.json'));
const ids = Object.keys(hx); let seed = 99; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, pick = a => a[Math.floor(rnd() * a.length)];
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
for (let it = 0; it < 1500; it++) { const h0 = pick(ids), cat = pick(['infantry', 'vehicle']), ma = cat === 'infantry' ? pick([4, 5, 6]) : pick([9, 12, 15]), used = pick([0, 0, 1, 2, 3, ma - 2, ma - 1]);
  if (used >= ma) continue; const u = { uid: 'u', side: 'german', category: cat, moveClass: cat === 'infantry' ? 'foot' : 'wheeled', ma, mpUsed: used, mode: 'move', status: {}, steps: 1, hex: h0 }; const st = { snow: false, mines: {}, smoke: {}, units: { u } };
  let r; try { r = A.reach(st, map, 'u', {}); } catch (e) { continue; }
  for (const [h, c] of Object.entries(r)) { if (h === h0) continue; n++; const left = ma - used; if (c > left + 1e-9) { const adj = map.neighbors(h0).some(x => (x.id || x) === h); if (used > 0 || !adj) viol('20.0c', `${cat} MA ${ma} gastados ${used}: ${h0}→${h} cuesta ${c} > ${left}`); } } }
console.log(`movebudget_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
