// Oráculo 18.8a/18.9d. Conjuntos de candidatos recalculados desde el texto (zona = hex; batallón/varias baterías = hex + 6 adyacentes).
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const H = require('../../web/src/engine/hexmap.js'), AM = require('../../web/src/engine/artmission.js'), hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json');
const map = H.build(hx, el); const ids = Object.keys(hx);
let seed = 11; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % k; }; let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
const MUT = process.env.MUT; // mutación: 'veh-supp' ignora suppressed
for (let it = 0; it < 4000; it++) {
  const hex = ids[rnd(ids.length)], nbs = map.neighbors(hex).map(x => x.id), bn = !!rnd(2);
  const zone = bn ? [hex, ...nbs] : [hex], adj = bn ? [...new Set(nbs.flatMap(h => map.neighbors(h).map(x => x.id)))].filter(h => !zone.includes(h)) : nbs;
  const bats = bn ? ['b1', 'b2'] : ['b1'];
  const st = { first: 'german', turn: 1, units: {}, smoke: {}, arty: { cont: [], illum: {}, missions: [{ side: 'soviet', state: 'adjusted', type: 'HE', hex, bats }], side: { soviet: { bats: { b1: { kind: bn ? 'battalion' : 'battery' }, b2: { kind: 'battery' } } }, german: { bats: {} } } } };
  const pool = [hex, ...nbs, ...adj, ids[rnd(ids.length)]];
  const exp8 = new Set(), exp9 = [];
  for (let i = 0; i < 6; i++) {
    const h = pool[rnd(pool.length)], cat = ['infantry', 'vehicle', 'gun'][rnd(3)], tc = ['Area', 'Point', 'B'][rnd(3)];
    const u = { uid: 'u' + i, side: 'soviet', hex: h, steps: rnd(5) ? 1 + rnd(2) : 0, category: cat, mode: rnd(4) ? 'fire' : 'move', mounted: !rnd(8), status: { suppressed: !rnd(5), paralyzed: !rnd(8), fired: !rnd(5) }, ty: { defense: { target_class: tc } } };
    st.units['u' + i] = u;
    const live = u.steps > 0 && u.mode === 'fire' && !u.status.suppressed;
    if ((zone.includes(h) || adj.includes(h)) && live && (tc === 'Area' || (tc === 'B' && cat !== 'vehicle'))) exp8.add(h);
    if (zone.includes(h) && u.steps > 0 && cat === 'vehicle' && u.mode === 'fire' && (MUT === 'veh-supp' || (!u.status.suppressed && !u.status.paralyzed)) && !u.status.fired && !u.mounted) exp9.push(u.uid);
  }
  const g8 = AM.suppressCandidates(st, map, 'soviet').sort(), e8 = [...exp8].sort(); n++;
  if (JSON.stringify(g8) !== JSON.stringify(e8)) viol('18.8a', `${hex} bn${bn} motor ${g8} esperado ${e8}`);
  const g9 = AM.vehMoveCandidates(st, map, 'soviet').sort(), e9 = exp9.sort(); n++;
  if (JSON.stringify(g9) !== JSON.stringify(e9)) viol('18.9d', `${hex} bn${bn} motor ${g9} esperado ${e9}`);
}
console.log(`arty189: ${n} comprobaciones, ${bad} violaciones`);
process.exit(bad ? 1 : 0);
