// Oráculo Sorties (25.1e AA, 25.2 observador, tabla de éxito): estado sintético sobre el mapa real con LOS de referencia independiente (los_oracle.js).
const LR = require('./los_oracle.js'), { map, hexD } = LR, Y = require('../../web/src/engine/aircraft.js'), A = require('../../web/src/engine/actions.js'), hx = map.hexes, ids = Object.keys(hx);
const el = require('../../web/assets/elev.json');
// GD'42 1.2a (interpretación: el símbolo bloquea hacia su lado alto, cono de ±60° desde el hexside, solo no adyacentes, quien está en el lado bajo y adyacente)
const steep = (a, b) => { if (hexD(a, b) <= 1) return false; const low = x => { const e = el[x]; if (!e || !e[2] || !e[2].length) return false; return e[2].some(d => { const nid = hx[x][5][d]; return nid && hx[nid] && el[nid][0] > e[0]; }); }; return low(a) || low(b); };
const clearLos = (a, b) => !steep(a, b) && LR.bounds(a, b).clear, blockedLos = (a, b) => steep(a, b) || LR.bounds(a, b).blocked;
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
let seed = 21; const rnd = k => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * k); };
const types = ['Open', 'x']; 
for (let it = 0; it < 3000; it++) {
  const base = ids[rnd(ids.length)], pool = ids.filter(h => hexD(base, h) <= 8); if (pool.length < 20) continue;
  const target = pool[rnd(pool.length)], st = { turn: '0900', units: {}, smoke: {} }; let k = 0;
  const mk = (side, hex, o) => { const uid = 'u' + k++; st.units[uid] = Object.assign({ uid, side, hex, steps: 1, mode: 'fire', status: {}, category: 'infantry', ty: { weapon_label: 'Rifle', fire: { range: 6, firer_class: 'A' } } }, o); return uid; };
  if (it % 2) { const ring = ids.filter(h => [6, 7].includes(hexD(target, h)) && hexD(base, h) <= 14); if (ring.length) mk('german', ring[rnd(ring.length)], {}); const dd = 1 + rnd(4), ringA = ids.filter(h => hexD(target, h) === dd); if (ringA.length) mk('soviet', ringA[rnd(ringA.length)], { category: 'gun', ty: { weapon_label: 'AA 88mm', fire: { range: 1 + rnd(3), firer_class: rnd(2) ? 'P' : 'A' } } }); } else
  for (let i = 0; i < 1 + rnd(4); i++) mk('german', pool[rnd(pool.length)], rnd(4) ? {} : { mode: 'move' });
  for (let i = 0; i < rnd(3); i++) mk('german', pool[rnd(pool.length)], { status: { suppressed: true } });
  for (let i = 0; i < rnd(3); i++) mk('soviet', pool[rnd(pool.length)], { category: 'gun', ty: { weapon_label: 'AA 37mm', fire: { range: 2 + rnd(4), firer_class: rnd(2) ? 'P' : 'A' } }, status: rnd(4) ? {} : { fired: true } });
  A.bind(st);
  // observador (25.2): amigo a ≤6 hexes con LOS al hex objetivo, en Fire Mode, ni Suppressed ni Paralyzed
  const eng = !!Y.spotter(st, map, 'german', target); const cands = Object.values(st.units).filter(u => u.side === 'german' && u.mode === 'fire' && !u.status.suppressed && !u.status.paralyzed && hexD(u.hex, target) <= 6);
  const sure = cands.some(u => clearLos(u.hex, target)), maybe = cands.some(u => !blockedLos(u.hex, target)); n++;
  if (eng && !maybe) viol('25.2-observador', `motor ve observador pero todos bloqueados (${target})`); if (!eng && sure) viol('25.2-observador', `motor sin observador aunque hay LOS clara (${target})`);
  // AA (25.1e): sin Fired/Suppressed/Paralyzed, Fire Mode, LOS y rango (A: alcance impreso; P: largo = 2x)
  const aaEng = Y.findAA(st, map, 'soviet', target); const aaC = Object.values(st.units).filter(u => u.side === 'soviet' && /AA/.test(u.ty.weapon_label) && u.mode === 'fire' && !u.status.fired && !u.status.suppressed && !u.status.paralyzed && hexD(u.hex, target) <= (u.ty.fire.firer_class === 'P' ? 2 : 1) * u.ty.fire.range);
  const aaSure = aaC.some(u => clearLos(u.hex, target)), aaMaybe = aaC.some(u => !blockedLos(u.hex, target)); n++;
  if (process.env.DBG && aaC.length) console.log('aa', aaC.map(u => u.ty.fire.firer_class + u.ty.fire.range + '@' + hexD(u.hex, target)).join(','), 'eng', !!aaEng, 'sure', aaSure);
  if (aaEng && !aaMaybe) viol('25.1e-AA', 'motor usa AA sin LOS'); if (!aaEng && aaSure) viol('25.1e-AA', 'motor ignora AA con LOS clara ' + target + ' ' + aaC.map(u => u.hex + ':' + u.ty.fire.firer_class + u.ty.fire.range + ':' + hexD(u.hex, target) + JSON.stringify(u.status) + u.mode).join(','));
}
// Errata GD'42 (1 Aug 09) item 8: sorties recibidas en turno de nieve se pierden de inmediato
{ const Cl = require('../../web/src/engine/clock.js'); for (const snow of [true, false]) for (let k = 0; k < 40; k++) { const sch = [{ side: 'german', date: 1, time: '1000', list: [{ type: 'Ju-87' }], done: false }]; const turn = '1000'; const st = { turn, day: 1, snow, air: { sched: sch, pool: { german: {}, soviet: {} }, arrivedTurn: {}, flown: {}, sorties: [] } };
  Y.startTurn(st, [1 + rnd(6)]); const left = Object.values(st.air.pool.german).reduce((a, b) => a + b, 0); n++;
  if (snow && left !== 0) viol('errata-2.2-nieve', 'sorties de turno de nieve no perdidas: ' + left);
  if (!snow && Cl.kind(turn) === 'Day' && left === 0) viol('errata-2.2-sinnieve', 'sorties perdidas sin nieve'); } }
console.log(`aircraft_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
