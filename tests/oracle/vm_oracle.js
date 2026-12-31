// ORÁCULO INDEPENDIENTE de Vehicle/Battalion Morale (TCS 4.02 17.1a/d, 17.8a-f): simulación propia frente a MORALE.vmLoss / bnRecover / vmRecover.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const M = require('../../web/src/engine/morale.js'); let rs = 7, n = 0, bad = 0; const rnd = m => { rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0; return Math.floor((rs >>> 8) / 16777216 * m); };
const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
for (let it = 0; it < 20000; it++) {
  const len = 3 + rnd(8), track = Array.from({ length: len }, () => ['circle', 'box1', 'box1', 'box2', 'box3'][rnd(5)]), steps = 1 + rnd(20);
  const f = M.vmNew(track, steps); const ref = { pos: 0, vm: 0, lost: 0 };
  for (let k = 0; k < steps + 3; k++) {
    const dice = Array.from({ length: 4 }, () => 1 + rnd(6)), d2 = dice.slice();
    const r = M.vmLoss(f, dice); n++;
    // referencia
    const slot = track[ref.pos]; let gain = 0, fail = false, tests = 0;
    ref.pos++; if (/^box/.test(slot)) { gain = +slot.slice(3); if (ref.lost * 2 >= steps) gain *= 2; } ref.lost++; ref.vm += gain; if (ref.pos >= len) ref.pos = 0;
    for (let i = 0; i < gain; i++) { tests++; if (d2[i] <= ref.vm) fail = true; }
    if (f.vm !== ref.vm) viol('17.8a/e', `vm ${f.vm} ≠ ${ref.vm} (track ${track}, pasos ${steps}, perdido ${ref.lost})`);
    if (r.failed !== fail) viol('17.8b', `fallo ${r.failed} ≠ ${fail}`); if ((r.tests || []).length !== tests) viol('17.8b-n', `tests ${(r.tests || []).length} ≠ ${tests}`);
    if (f.used !== ref.pos) viol('17.8a-pista', `pos ${f.used} ≠ ${ref.pos}`);
  }
  for (let d = 1; d <= 6; d++) { const g = M.vmNew(['box1'], 3); g.vm = rnd(5); const v0 = g.vm; const ok = M.vmRecover(g, d); n++; const e = v0 > 0 && d <= v0; if (ok !== e || g.vm !== (e ? v0 - 1 : v0)) viol('17.8d', `vm ${v0} d${d}`);
    const s = { inf: rnd(4), other: rnd(7), counted: 0 }, bm0 = s.inf + Math.floor(s.other / 3), rr = M.bnRecover(s, d), e2 = bm0 >= 1 && d <= bm0; n++;
    if (rr.ok !== e2) viol('17.1d', `bm ${bm0} d${d}`); if (e2) { const bm1 = s.inf + Math.floor(s.other / 3); if (bm1 !== bm0 - 1 || s.inf < 0 || s.other < 0) viol('17.1d-reduce', `bm ${bm0}→${bm1}`); } }
}
console.log(`vm_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
