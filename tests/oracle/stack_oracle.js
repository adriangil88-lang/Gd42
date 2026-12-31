// Oráculo 5.1 + 24.2a: stacking. Recalculado desde el texto: 30 pasos Inf/Weapons + 6 Vehicle/Carrier; llevados/remolcados no cuentan;
// unidad con Carrier integrado en Move Mode = Carrier ficticio de 1 paso (2 si objetivo Area con 3+ pasos).
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const D = require('../../web/src/engine/deploy.js');
let seed = 5; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % k; }; let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
const MUT = process.env.MUT;
const mk = (i, hex) => { const k = rnd(5), steps = 1 + rnd(5), mode = rnd(2) ? 'move' : 'fire';
  return { uid: 'u' + i, side: 'german', hex, steps, mode, mountedOn: !rnd(8) ? { carrier: 'z' } : null, category: k === 0 ? 'vehicle' : k === 1 ? 'carrier' : k === 2 ? 'weapon' : 'infantry', integrated: k >= 2 && !!rnd(2), ty: { defense: { target_class: k === 3 || k === 4 ? 'Area' : 'B' } } }; };
for (let it = 0; it < 20000; it++) {
  const hex = 'N1.1', us = []; for (let i = 0, c = 1 + rnd(7); i < c; i++) us.push(mk(i, hex));
  const nu = mk(99, 'N1.2'); const st = { units: {} }; us.forEach(u => st.units[u.uid] = u);
  const veh = x => x.category === 'vehicle' || x.category === 'carrier';
  let V = 0, I = 0;
  const wv = x => { if (x.mountedOn || x.steps <= 0) return 0; if (veh(x)) return x.steps; if (x.integrated && x.mode === 'move' && MUT !== 'noNotional') return (x.ty.defense.target_class === 'Area' && x.steps >= 3) ? 2 : 1; return 0; };
  const wi = x => (x.mountedOn || x.steps <= 0) ? 0 : (veh(x) || (x.integrated && x.mode === 'move' && MUT !== 'noNotional')) ? 0 : x.steps;
  for (const u of us) { V += wv(u); I += wi(u); }
  // stackOk para la unidad entrante
  const exp = V + wv(nu) <= 6 && I + wi(nu) <= 30; const got = D.stackOk(st, hex, Object.assign({}, nu, { mountedOn: null })); n++;
  const nu2 = Object.assign({}, nu, { mountedOn: null }), exp2 = V + wv(nu2) <= 6 && I + wi(nu2) <= 30;
  if (got !== exp2) viol('5.1/24.2a', `entrante ${JSON.stringify(nu2)} motor ${got} esperado ${exp2} V${V} I${I}`);
  // 5.1d enforce: tras enforce, ambos totales <= límite y no se destruyen pasos de más
  const before = us.map(u => u.steps); const st2 = { units: {}, log: [] }; us.forEach(u => st2.units[u.uid] = Object.assign({ status: {}, stepsMax: 9, ty: u.ty }, u, { status: {} }));
  D.enforce(st2, {}); let V2 = 0, I2 = 0; for (const u of Object.values(st2.units)) { V2 += wv(u); I2 += wi(u); } n++;
  if (V2 > 6 || I2 > 30) viol('5.1d', `tras enforce V${V2} I${I2} `+JSON.stringify(Object.values(st2.units).map(u=>[u.category,u.steps,u.mode,u.integrated,!!u.mountedOn,u.hex])));
  if (V <= 6 && I <= 30 && us.some((u, i) => st2.units[u.uid].steps !== before[i])) viol('5.1d', 'enforce destruyó sin sobreapilar');
}
console.log(`stack: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
