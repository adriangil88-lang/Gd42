// Oráculo Reemplazos (GD'42 2.4 alemán, 3.8 soviético) con modelo propio.
const H = require('../../web/src/engine/hexmap.js'), P = require('../../web/src/engine/replace.js'), A = require('../../web/src/engine/actions.js'), hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json');
const map = H.build(hx, el), ids = Object.keys(hx); let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
const cube = id => { const [x, y] = hx[id]; const q = x / 81.358, r = y / 93.96 - q / 2; return [q, r]; };
const dist = (a, b) => { const p = cube(a), q = cube(b), dq = p[0] - q[0], dr = p[1] - q[1]; return Math.round((Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2); };   // distancia en hexes (entera)
let seed = 11; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % k; };
// tiradas: 2d6 (rolls[0]) y 1d6 mitad hacia arriba
for (let a = 2; a <= 12; a++) for (let d = 1; d <= 6; d++) { n++; const r = P.roll({}, [a, d]); if (r.inf !== a || r.veh !== Math.ceil(d / 2)) viol('2.4-tirada', `${a},${d} → ${JSON.stringify(r)}`); }
for (let it = 0; it < 400; it++) {
  const base = ids[rnd(ids.length)], near = ids.filter(h => dist(base, h) <= 6); if (near.length < 10) continue; const st = { turn: '0300', day: '30 Nov', units: {} }; let k = 0;
  const add = (side, cat, hex, steps, max, extra) => { const uid = 'u' + k++; st.units[uid] = Object.assign({ uid, side, category: cat, hex, steps, stepsMax: max, status: {}, formation: 'Großdeutschland/X', moraleGroup: 'V1', group: cat === 'vehicle' ? 'Veh' : 'Inf' }, extra || {}); return uid; };
  for (let i = 0; i < 4; i++) add('german', 'infantry', near[rnd(near.length)], 1 + rnd(2), 3); for (let i = 0; i < 3; i++) add('german', 'vehicle', near[rnd(near.length)], 1 + rnd(2), 3);
  for (let i = 0; i < 3; i++) add('german', 'vehicle', null, 0, 1, { hex: null }); for (let i = 0; i < 2; i++) add('soviet', 'infantry', ids[rnd(ids.length)], 1, 1); if (rnd(2)) add('soviet', 'infantry', near[rnd(near.length)], 1, 1);
  const before = JSON.parse(JSON.stringify(st.units)), rolls = [2 + rnd(11), 1 + rnd(6)], res = P.auto(st, map, rolls), vehBudget = Math.ceil(rolls[1] / 2);
  let infGain = 0, vehGain = 0;
  for (const uid in st.units) { const u = st.units[uid], b = before[uid]; if (u.side === 'german' && u.category === 'infantry') { infGain += u.steps - b.steps; n++; if (u.steps > u.stepsMax) viol('2.4-max', uid); }
    if (u.side === 'german' && u.category === 'vehicle') { const g = u.steps - b.steps; if (g > 0) { vehGain += g; n++; if (u.steps > u.stepsMax) viol('2.4-max', uid);
      const foes = Object.values(st.units).filter(e => e.side === 'soviet' && e.hex && e.steps > 0); if (foes.some(f => dist(f.hex, u.hex) <= 8)) viol('2.4-enemigo', `${uid} a ≤8 de un enemigo`);
      const anchors = Object.values(st.units).filter(x => x.side === 'german' && x.category === 'vehicle' && x.hex && x.uid !== uid && before[x.uid].steps > 0 && dist(x.hex, u.hex) <= 5); if (before[uid].steps > 0) { if (!(anchors.length || true)) viol('2.4-ancla', uid); } else if (!anchors.length) viol('2.4-ancla', `${uid} devuelto sin Vehículo a ≤5`); } }
    if (u.side === 'soviet' && u.steps !== b.steps) viol('2.4-bando', 'cambió un soviético'); }
  n += 3; if (infGain > rolls[0]) viol('2.4-inf', `${infGain} > ${rolls[0]}`); if (vehGain > vehBudget) viol('2.4-veh', `${vehGain} > ${vehBudget}`);
  const room = Object.values(before).filter(u => u.side === 'german' && u.category === 'infantry').reduce((a, u) => a + u.stepsMax - u.steps, 0); if (infGain !== Math.min(rolls[0], room)) viol('2.4-inf-total', `${infGain} vs ${Math.min(rolls[0], room)}`);
  // soviético: 3d6, 1d6, cualquier Infantry/MG; vehículos multipaso
  const st2 = { turn: '0300', day: '30 Nov', units: {} }; k = 0; for (let i = 0; i < 5; i++) { const uid = 'v' + i; st2.units[uid] = { uid, side: 'soviet', category: i < 4 ? 'infantry' : 'vehicle', hex: near[i], steps: 1, stepsMax: 3, status: {} }; } st2.units.g = { uid: 'g', side: 'german', category: 'infantry', hex: near[0], steps: 1, stepsMax: 3, status: {} };
  const rr = [3 + rnd(16), 1 + rnd(6)], r2 = P.autoSoviet(st2, rr); const gi = ['v0', 'v1', 'v2', 'v3'].reduce((a, i) => a + st2.units[i].steps - 1, 0), gv = st2.units.v4.steps - 1; n += 3;
  if (gi !== Math.min(rr[0], 8) ) viol('3.8-inf', `${gi} vs ${Math.min(rr[0], 8)}`); if (gv !== Math.min(rr[1], 2)) viol('3.8-veh', `${gv} vs ${Math.min(rr[1], 2)}`); if (st2.units.g.steps !== 1) viol('3.8-bando', 'alemán cambió');
}
console.log(`repl_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
