// ORÁCULO de Vehicle Impulses (TCS 20.2a–d): propiedades derivadas del texto, no del código.
const A = require('../../web/src/engine/actions.js');
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
const mkU = (ma, o = {}) => Object.assign({ category: 'vehicle', ma, mpUsed: 0, imp: 0, status: {} }, o);
for (let ma = 1; ma <= 40; ma++) {
  // 20.2b: tres Impulses de movimiento seguidos gastan exactamente el MA (el último recibe los MP fraccionarios sobrantes)
  let u = mkU(ma), tot = 0, bud = [];
  for (let i = 0; i < 3; i++) { n++; const b = A.impBudget(u, i === 2 ? 'rest' : 1); bud.push(b); if (b > ma / 3 + 1e-9 && i < 2) viol('20.2b', 'ma ' + ma + ' Impulse ' + (i + 1) + ' = ' + b + ' > 1/3 MA'); tot += b; u.mpUsed += b; u.imp++; }
  n++; if (Math.abs(tot - ma) > 1e-9) viol('20.2b', 'ma ' + ma + ' tres Impulses suman ' + tot);
  // 20.2c: dos Impulses consecutivos a la vez = 2/3 del MA redondeado normalmente (.5 hacia arriba)
  u = mkU(ma); n++; const two = A.impBudget(u, 2), e2 = Math.floor(2 * ma / 3 + 0.5); if (Math.abs(two - e2) > 1e-9) viol('20.2c', 'ma ' + ma + ' dos Impulses = ' + two + ' esperado ' + e2);
  // 20.2c/20.2a: tras 2 Impulses queda uno; tras 3 no hay más
  n++; if (!A.impCan({}, mkU(ma, { imp: 2 }), 'rest') || A.impCan({}, mkU(ma, { imp: 3 }), 'rest') || A.impCan({}, mkU(ma, { imp: 2 }), 2) || A.impCan({}, mkU(ma, { imp: 1 }), 3)) viol('20.2a', 'límite de 3 Impulses');
  // 20.2a/14.1f: una PFA consume un Impulse
  n++; if (A.impCan({}, mkU(ma, { imp: 2, status: { pfa: 1 } }), 'rest')) viol('14.1f/20.2b', 'PFA no consume Impulse');
  // 20.2a: quien dispara una SFA o ya movió normalmente no usa Impulses; sólo Vehicles
  n++; if (A.impCan({}, mkU(ma, { status: { fired: true } }), 1)) viol('20.2a', 'Impulse tras SFA');
  n++; if (A.impCan({}, mkU(ma, { status: { moved: true } }), 1)) viol('20.2a', 'Impulse tras mover normal');
  n++; if (A.impCan({}, mkU(ma, { category: 'infantry' }), 1)) viol('20.2a', 'Impulse de no-Vehicle');
}
console.log('impulse_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
