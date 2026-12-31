// ORÁCULO METAMÓRFICO DE MOVIMIENTO (Ronda 85): propiedades de la regla 20.0/Terrain Effects Chart que se cumplen SIEMPRE, sobre el mapa real (6 430 hexes) y las tablas reales, sin recalcular el coste esperado:
//  M1 monotonía en MA: más puntos de movimiento nunca reducen el alcance ni encarecen un hex alcanzable;  M2 el coste mínimo es independiente del MA (Dijkstra puro: unit.fullMA=false);
//  M3 desigualdad triangular d(a,c) ≤ d(a,b)+d(b,c);  M4 la nieve nunca abarata un hex;  M5 jerarquía de clases a pie ≤ oruga ≤ ruedas (por hex y por tipo de paso);
//  M6 una carretera/sendero nunca encarece un paso (20.1e) y el camino principal no cambia con nieve (GD'42 2.3);  M7 un hex ocupado por el enemigo (20.0g) o un coste extra ≥0 sólo pueden encarecer o impedir;
//  M8 coste de paso ≥ coste del mismo paso sin rasgos de lado (arroyo/río/pendiente suman ≥0).
// Potencia: cada propiedad debe ejercitarse con cambios estrictos (≥ N casos) para no ser vacua.
const H = require('../../web/src/engine/hexmap.js'), MV = require('../../web/src/engine/movement.js'); require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), trees = require('../../web/assets/trees.json'), map = H.build(hx, el, trees), ids = Object.keys(hx);
let seed = 85; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n; let n = 0, bad = 0; const chk = (r, ok, m) => { n++; if (!ok) { bad++; if (bad < 14) console.log('VIOL', r, m); } };
const pw = { strict: { M1: 0, M3: 0, M4: 0, M5: 0, M6: 0, M7: 0, M8: 0 } }; const W = { terrain: map.terrain, neighbors: map.neighbors };
const R = (a, ma, cls, snow, m2) => MV.reach(a, ma, { cls, infantry: cls === 'foot', fullMA: false }, m2 || W, snow);
const CL = ['foot', 'tracked', 'wheeled'];
for (let i = 0; i < 40; i++) { const a = ids[rnd(ids.length)], cls = CL[rnd(3)], snow = !!rnd(2), r1 = R(a, 6 + rnd(6), cls, snow), r2 = R(a, 14 + rnd(10), cls, snow);
  for (const h in r1) { chk('M1-alcance', h in r2, `${a}→${h} alcanzable con menos MA pero no con más (${cls})`); if (h in r2) { chk('M1-coste', r2[h] <= r1[h] + 1e-9, `${a}→${h}: ${r2[h]} > ${r1[h]}`); chk('M2-independiente-del-MA', Math.abs(r2[h] - r1[h]) < 1e-9, `${a}→${h}: ${r1[h]} vs ${r2[h]}`); } }
  if (Object.keys(r2).length > Object.keys(r1).length) pw.strict.M1++;
  // M3 triangular
  const ks = Object.keys(r2); for (let t = 0; t < 6; t++) { const b = ks[rnd(ks.length)], rb = R(b, 24, cls, snow); for (let u = 0; u < 5; u++) { const c = ks[rnd(ks.length)]; if (c in rb && c in r2) { chk('M3-triangular', r2[c] <= r2[b] + rb[c] + 1e-9, `d(${a},${c})=${r2[c]} > d(${a},${b})+d(${b},${c})=${r2[b] + rb[c]}`); if (r2[c] < r2[b] + rb[c] - 1e-9) pw.strict.M3++; } } }
  // M4 nieve
  const rs = R(a, 22, cls, true), rn = R(a, 22, cls, false); for (const h in rn) if (h in rs) { chk('M4-nieve', rs[h] >= rn[h] - 1e-9, `${a}→${h} ${cls}: nieve ${rs[h]} < sin nieve ${rn[h]}`); if (rs[h] > rn[h] + 1e-9) pw.strict.M4++; }
  // M7 enemigo y coste extra
  const blocked = new Set(); for (let t = 0; t < 25; t++) blocked.add(ks[rnd(ks.length)]); blocked.delete(a); const rb = R(a, 22, cls, snow, { terrain: map.terrain, neighbors: map.neighbors, enemyOccupied: h => blocked.has(h) }), rx = R(a, 22, cls, snow, { terrain: map.terrain, neighbors: map.neighbors, extraCost: h => (h.charCodeAt(2) % 3 === 0 ? 1 : 0) }), r0 = R(a, 22, cls, snow);
  for (const h in rb) { chk('M7-enemigo', h in r0 && rb[h] >= r0[h] - 1e-9, `${a}→${h}: con enemigos ${rb[h]} < sin ${r0[h]}`); } for (const h in rx) { chk('M7-extra', h in r0 && rx[h] >= r0[h] - 1e-9, `${a}→${h}: con extra ${rx[h]} < sin ${r0[h]}`); }
  for (const h of Object.keys(r0)) if (!(h in rb)) { pw.strict.M7++; break; } }
// M5 jerarquía de clases (por hex, mismo origen) y por tipo de paso; M6/M8 sobre stepCost
for (let i = 0; i < 25; i++) { const a = ids[rnd(ids.length)]; for (const snow of [false, true]) { const f = R(a, 20, 'foot', snow), t = R(a, 20, 'tracked', snow), w = R(a, 20, 'wheeled', snow);
  for (const h in w) { chk('M5-oruga≤ruedas', h in t && t[h] <= w[h] + 1e-9, `${a}→${h} snow=${snow}: oruga ${t[h]} > ruedas ${w[h]}`); } for (const h in t) { chk('M5-pie≤oruga', h in f && f[h] <= t[h] + 1e-9, `${a}→${h} snow=${snow}: pie ${f[h]} > oruga ${t[h]}`); if (f[h] < t[h] - 1e-9) pw.strict.M5++; } } }
const TERR = ['clear', 'woods', 'buildings', 'village']; for (const terrain of TERR) for (const cls of CL) for (const snow of [false, true]) { const base = MV.stepCost({ terrain, sideFeatures: [], roadType: null, cls, snow, infantry: cls === 'foot' }).cost;
  for (const rt of ['primary', 'secondary', 'trail']) { const c = MV.stepCost({ terrain, sideFeatures: [], roadType: rt, cls, snow, infantry: cls === 'foot' }).cost; chk('M6-carretera', c <= base + 1e-9, `${terrain}/${cls}/snow=${snow}/${rt}: ${c} > ${base}`); if (c < base - 1e-9) pw.strict.M6++; }
  const p0 = MV.stepCost({ terrain, sideFeatures: [], roadType: 'primary', cls, snow: false, infantry: cls === 'foot' }).cost, p1 = MV.stepCost({ terrain, sideFeatures: [], roadType: 'primary', cls, snow: true, infantry: cls === 'foot' }).cost; chk('M6-primaria-nieve', p0 === p1, `${cls}: primaria ${p0} vs nieve ${p1}`);
  for (const f of [['stream'], ['river'], ['steep'], ['stream', 'steep']]) { const c = MV.stepCost({ terrain, sideFeatures: f, roadType: null, cls, snow, infantry: cls === 'foot' }).cost; chk('M8-rasgos', c >= base - 1e-9, `${terrain}/${cls}/${f}: ${c} < ${base}`); if (c > base + 1e-9) pw.strict.M8++; } }
for (const [k, v] of Object.entries(pw.strict)) chk('potencia-' + k, v >= 5, `la propiedad ${k} sólo se ejercitó ${v} veces`);
console.log(`move_meta_oracle: ${n} comprobaciones, ${bad} violaciones (casos con cambio estricto ${JSON.stringify(pw.strict)})`); process.exit(bad ? 1 : 0);
