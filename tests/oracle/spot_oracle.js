// Oráculo 7.1 (Spotting Range Table) con la tabla impresa copiada a mano (columnas 0,1,2,3,4,6,8,12,∞; base 3 / 4 / 8).
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const H = require('../../web/src/engine/hexmap.js'), A = require('../../web/src/engine/actions.js'), hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json');
const map = H.build(hx, el); const ids = Object.keys(hx);
let seed = 3; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % k; }; let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
const COLS = [0, 1, 2, 3, 4, 6, 8, 12, Infinity];
const protective = t => ['woods', 'buildings', 'village', 'obscured'].includes(t);
function ref(tu, f, o) {   // o: {terr, kind, illum, smokeT, smokeF, zoneT, zoneF}
  let c = tu.cat === 'veh' ? 6 : tu.cat === 'gun' ? 4 : 3; let s = 0;
  if (protective(o.terr)) s -= 1; if (tu.fired) s += 4; if (tu.road) s += 2; if (tu.move) s += 1;
  if (o.kind === 'Night') s -= o.illum ? 1 : 3; if (o.kind === 'Twilight') s -= 1; if (tu.dug) s -= 1; if (f.dug) s += 1;
  if (o.smokeT) s -= 1; if (o.smokeF) s -= 1; if (o.zoneT) s -= 1; if (o.zoneF) s -= 1; if (tu.supp) s -= 1; if (f.supp) s -= 1;
  c += s; return c < 0 ? 0 : c > 8 ? Infinity : COLS[c]; }
const turns = { Day: '1000', Night: '2200', Twilight: '0600' };
for (let it = 0; it < 6000; it++) {
  const th = ids[rnd(ids.length)], nb = map.neighbors(th).map(x => x.id), fh = nb[rnd(nb.length)];
  const kind = ['Day', 'Night', 'Twilight'][rnd(3)], turn = turns[kind];
  const tu = { cat: ['inf', 'veh', 'gun'][rnd(3)], fired: !rnd(4), road: !rnd(6), move: !rnd(3), dug: !rnd(5), supp: !rnd(6) }, f = { dug: !rnd(4), supp: !rnd(5) };
  const o = { terr: map.terrain(th), kind, illum: kind === 'Night' && !rnd(3), smokeT: !rnd(6), smokeF: !rnd(6), zoneT: !rnd(6), zoneF: !rnd(6) };
  const st = { turn, units: {}, smoke: {}, arty: { cont: [], illum: {} }, snow: false };
  const t = { uid: 't', side: 'soviet', hex: th, steps: 1, status: { fired: tu.fired, roadMoving: tu.road, dugIn: tu.dug, suppressed: tu.supp }, mode: tu.move ? 'move' : 'fire', category: tu.cat === 'veh' ? 'vehicle' : tu.cat === 'gun' ? 'weapon' : 'infantry', group: tu.cat === 'gun' ? 'IG' : 'Inf', ty: { fire: {} } };
  const fu = { uid: 'f', side: 'german', hex: fh, steps: 1, status: { dugIn: f.dug, suppressed: f.supp }, mode: 'fire', category: 'infantry', ty: { fire: {} } };
  st.units.t = t; st.units.f = fu;
  const mark = (h, key) => { if (key === 'smoke') st.smoke[h] = [{ kind: 'mortar', level: 1, owner: 'german', turn }]; else st.arty.cont.push({ hex: h }); };
  if (o.smokeT) mark(th, 'smoke'); if (o.smokeF) mark(fh, 'smoke'); if (o.zoneT) mark(th, 'zone'); if (o.zoneF) mark(fh, 'zone');
  if (o.illum) st.arty.illum[th] = { r: 5 };
  // evitar que humo/zona de un hex vecino contamine al otro: «humo» barrage cuenta adyacente; aquí humo normal sólo en su hex; la zona (battalion) sólo si bats>1 (no)
  const got = A.spotRangeUnit(st, map, t, th, fu), exp = ref(tu, f, o); n++;
  if (got !== exp) viol('7.1e', `${JSON.stringify(tu)} ${JSON.stringify(f)} ${JSON.stringify(o)} motor ${got} esperado ${exp}`);
  // 7.1e: el hex usa la unidad de rango MÁS LARGO
  const t2 = Object.assign({}, t, { uid: 't2', category: 'vehicle', group: 'Veh', status: Object.assign({}, t.status) }); st.units.t2 = t2; n++;
  const mx = Math.max(A.spotRangeUnit(st, map, t, th, fu), A.spotRangeUnit(st, map, t2, th, fu)); if (A.spotRange(st, map, 'soviet', th, fu) !== mx) viol('7.1e-longest', 'no usa la unidad de mayor rango');
}
console.log('spot_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
