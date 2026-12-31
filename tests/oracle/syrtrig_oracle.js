// Oráculo 17.4f/g/h/i + 15.3j: cada hex de un SYR genera un Trigger de Overwatch de Movimiento y Barrage/Minefield; 17.4i: los que retroceden ignoran Morale salvo Surrender.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const H = require('../../web/src/engine/hexmap.js'), A = require('../../web/src/engine/actions.js'), S = require('../../web/src/engine/status.js'), hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json');
const map = H.build(hx, el); const ids = Object.keys(hx); let seed = 9; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % k; }; let n = 0, bad = 0, withPath = 0; const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
const origOW = A.owCycle; let calls = [];
A.owCycle = (st, m, side, hex, kind, o) => { calls.push({ side, hex, kind, from: o && o.from }); return null; };
for (let it = 0; it < 1500; it++) {
  const from = ids[rnd(ids.length)]; const nb = map.neighbors(from); if (nb.length < 5) continue; const near = ids.filter(h => h !== from && A.dist(map, h, from) >= 2 && A.dist(map, h, from) <= 4); if (!near.length) continue;
  const th = near[rnd(near.length)];
  const st = { turn: '1000', units: {}, snow: false, smoke: {}, overwatch: true, mines: {}, arty: { cont: [], missions: [] } };
  const mk = (uid, side, hex, extra) => st.units[uid] = Object.assign({ uid, side, hex, steps: 3, stepsMax: 3, status: {}, category: 'infantry', group: 'Inf', mode: 'fire', moraleGroup: 'B', ty: { fire: {}, defense: { value: 3, target_class: 'Area' } } }, extra);
  mk('g1', 'german', from); mk('g2', 'german', from); mk('e', 'soviet', th);
  calls = []; const r = S.syr(st, map, from, [th], { side: 'german', forced: true }); n++;
  if (!r.path) continue; withPath++;
  const hexes = calls.filter(c => c.kind === 'move' && c.side === 'german').map(c => c.hex);
  if (hexes.length !== r.path.length || hexes.some((h, i) => h !== r.path[i])) viol('17.4f', `OW por hex ${JSON.stringify(hexes)} ≠ camino ${JSON.stringify(r.path)}`);
  let prev = from; calls.filter(c => c.kind === 'move').forEach(c => { n++; if (c.from !== prev) viol('15.2c-from', `from ${c.from} esperado ${prev}`); prev = c.hex; });
  if (Object.values(st.units).some(u => u.inSYR)) viol('inSYR-limpieza', 'marca inSYR no retirada');
}
// 17.4i: Morale durante el SYR
A.owCycle = origOW;
for (const res of ['Suppressed', 'Paralyzed', 'SYR', 'Surrender']) for (let it = 0; it < 40; it++) {
  const hex = ids[rnd(ids.length)];
  const st = { turn: '1000', units: {}, snow: false, smoke: {}, overwatch: false, mines: {}, arty: { cont: [], missions: [] } };
  const mk = (uid, o) => st.units[uid] = Object.assign({ uid, side: 'german', hex, steps: 3, stepsMax: 3, status: {}, category: 'infantry', group: 'Inf', mode: 'move', moraleGroup: 'B', ty: { fire: {}, defense: { value: 3, target_class: 'Area' } } }, o);
  mk('a', { inSYR: true }); mk('b', {}); n++;
  S.applyMorale(st, map, hex, res, [], { side: 'german' });
  const a = st.units.a, b = st.units.b;
  if (res !== 'Surrender') { if (a.hex !== hex) viol('17.4i-hex', `${res}: unidad en SYR cambió de hex`); if (a.status.suppressed || a.status.paralyzed || a.steps !== 3) viol('17.4i', `${res}: unidad en SYR afectada`); if (res !== 'SYR' && !(b.status.suppressed || b.status.paralyzed)) viol('17.4i-otros', `${res}: la unidad apilada NO fue afectada`); }
  else { if (a.steps > 0 && b.steps > 0) viol('17.4i-surrender', 'Surrender no afectó'); }
}
console.log('syrtrig_oracle:', n, 'comprobaciones;', withPath, 'SYR con camino;', bad, 'violaciones'); process.exit(bad ? 1 : 0);
