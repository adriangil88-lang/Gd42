// ORÁCULO INDEPENDIENTE de las pérdidas (TCS 4.02 10.0, 24.1d/e, 17.4): proporción de pasajeros 10.0g («2-step truck carrying a 5-step platoon loses one step → the platoon loses three steps»),
// destrucción del Carrier arrastra a los pasajeros (24.1d), y toda unidad eliminada se contabiliza en su Battalion Morale (10.0c) y libera el hex — también las eliminadas por una SYR (17.4b/c).
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const A = require('../../web/src/engine/actions.js'), S = require('../../web/src/engine/status.js'), H = require('../../web/src/engine/hexmap.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types; const map = H.build(hx, el);
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
const mk = (uid, side, hex, key, steps, extra = {}) => Object.assign({ uid, side, hex, steps, stepsMax: steps, mode: 'move', ty: UT[key], type: key, category: UT[key].category, status: {}, moraleGroup: side + '/bn1', moraleKind: UT[key].category === 'vehicle' ? 'vehicle' : 'battalion', battalion: 'B', ma: 6 }, extra);
const hexA = Object.keys(hx).find(h => hx[h][2] === 'clear');
// 10.0g: n pasos del transportador, k perdidos, pasajeros de P pasos → pierden ceil(P·k/n) (el libro: 2 pasos, 1 perdido, 5 de pasajeros → 3)
let rs = 1; const rnd = m => { rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0; return Math.floor((rs >>> 8) / 16777216 * m); };
for (let it = 0; it < 3000; it++) {
  const nv = 1 + rnd(4), k = 1 + rnd(nv), nPass = 1 + rnd(2), ps = []; const st = { units: {}, bm: {}, vm: {}, turn: '1000', mines: {}, smoke: {} };
  const v = mk('V', 'german', hexA, 'su_t34_3', nv, { moraleKind: 'vehicle' }); v.ty = JSON.parse(JSON.stringify(UT.su_t34_3)); v.ty.defense.value = 3;   // P-defensa ≥3: 2 pasos de Area por paso
  v.stepsMax = nv; st.units.V = v; let P = 0;
  for (let i = 0; i < nPass; i++) { if (P >= 2 * nv) break; const s = 1 + rnd(Math.min(5, 2 * nv - P)); const p = mk('P' + i, 'german', hexA, 'su_inf_d3_f3', s, { mounted: true, mountedOn: { carrier: true, uid: 'V' }, mode: 'move' }); st.units['P' + i] = p; ps.push(p); P += s; }
  A.bind(st); const before = ps.map(p => p.steps); A.removeSteps([v], k); n++;
  const lostP = P - ps.reduce((a, p) => a + p.steps, 0), expLost = (k >= nv) ? P : Math.ceil(P * k / nv);
  // la capacidad restante puede forzar pérdidas adicionales (24.1e): nunca menos que la proporción
  const cap = v.steps * 2, minLost = Math.max(expLost, Math.max(0, P - cap));
  if (k >= nv) { if (lostP !== P || ps.some(p => p.steps > 0 || p.hex)) viol('24.1d', `transportador destruido: pasajeros perdidos ${lostP}/${P}`); }
  else if (lostP < expLost) viol('10.0g', `n${nv} k${k} P${P}: pierden ${lostP}, esperado ≥ ${expLost}`);
  else if (lostP > minLost + 0) { viol('10.0g-exceso', `n${nv} k${k} P${P}: pierden ${lostP}, máximo ${minLost}`); }
  const infElim = ps.filter(p => p.steps === 0).length, bm = (st.bm['german/bn1'] || { inf: 0 }).inf; if (bm !== infElim) viol('10.0c-BM', `eliminados ${infElim}, contados ${bm}`);
  for (const p of ps) if (p.steps === 0 && (p.hex || p.mounted)) viol('10.0c-hex', p.uid);
}
// 17.4b/c: cañones que no pueden retirarse en una SYR (AT/IG/AA/Mtr/Art sin transporte) se eliminan → BM + hex liberado
for (const key of ['su_762AT_tow12', 'su_762IG_tow12']) for (const grp of ['AT', 'IG']) {
  const st = { units: {}, bm: {}, vm: {}, turn: '1000', mines: {}, smoke: {}, snow: false }; const u = mk('G', 'german', hexA, key, 2, { group: grp, mode: 'fire', moraleKind: 'battalion' }); st.units.G = u; u.status = { suppressed: true };
  const e = mk('E', 'soviet', Object.values(hx[hexA][5])[0], 'su_inf_d3_f3', 3, { mode: 'fire' }); st.units.E = e; A.bind(st);
  const r = S.syr(st, map, hexA, [e.hex], { side: 'german', forced: true }); n++;
  if (u.steps !== 0) viol('17.4-cañón', `${key}/${grp}: steps ${u.steps}`); if (u.hex) viol('10.0c-hex-SYR', `${key}: hex ${u.hex}`);
  const b = st.bm['german/bn1']; if (!b || (b.other + b.inf) !== 1) viol('10.0c-BM-SYR', `${key}/${grp}: BM ${JSON.stringify(b)}`); }
// 22.0 / 24.1: un pasajero no puede asaltar solo (su hex es el del Carrier); tras un Asalto del Carrier sus pasajeros están en su hex
{ const nb = Object.values(hx[hexA][5])[0]; const st = { units: {}, bm: {}, vm: {}, turn: '1000', mines: {}, smoke: {} }; const v = mk('V', 'german', hexA, 'su_t34_3', 2); const p = mk('P', 'german', hexA, 'su_inf_d3_f3', 3, { mounted: true, mountedOn: { carrier: true, uid: 'V' }, mode: 'move', ma: 6, assigned: true }); st.units.V = v; st.units.P = p; A.bind(st); n++;
  { const q = mk('Q', 'german', hexA, 'su_inf_d3_f3', 3, { mode: 'move', ma: 6, assigned: true }); st.units.Q = q; if (!A.assaultEligible(st, map, q, nb)) viol('22.0-control', 'el oráculo no ejerce el caso (infantería a pie no elegible)'); }
  if (A.assaultEligible(st, map, p, nb)) viol('22.0/24.1', 'un pasajero puede iniciar un asalto sin su Carrier'); }
// 17.1c: Weapon/Infantry eliminada sin Battalion Morale → cuenta para el batallón (mismo bando) con la unidad más cercana; vehículos nunca
{ const far = Object.keys(hx).find(h => A.dist(map, h, hexA) > 12), nb = Object.values(hx[hexA][5])[0];
  for (const [near, nearG, farG] of [[hexA, 'german/bnNear', 'german/bnFar'], [far, 'german/bnFar', 'german/bnNear']]) {
    const st = { units: {}, bm: {}, vm: {}, turn: '1000', mines: {}, smoke: {} };
    st.units.N = mk('N', 'german', near, 'su_inf_d3_f3', 3, { moraleGroup: nearG }); st.units.F = mk('F', 'german', near === hexA ? far : hexA, 'su_inf_d3_f3', 3, { moraleGroup: farG });
    st.units.E = mk('E', 'soviet', nb, 'su_inf_d3_f3', 3, { moraleGroup: 'soviet/x' });   // el enemigo cercano no cuenta
    st.units.W = mk('W', 'german', near === hexA ? nb : Object.values(hx[near][5])[0], 'su_762AT_tow12', 1, { moraleGroup: undefined, group: 'AT' }); delete st.units.W.moraleGroup;
    A.bind(st); A.dist(map, hexA, nb); A.removeSteps([st.units.W], 1); n++;
    const b = st.bm[nearG], other = st.bm[farG]; if (!b || b.other !== 1 || (other && (other.other || other.inf))) viol('17.1c', `arma sin batallón: BM ${JSON.stringify(st.bm)} (esperado ${nearG})`);
    if (st.bm['soviet/x']) viol('17.1c-bando', 'contó para el bando enemigo'); } }
// 17.6: Surrender elimina todas las unidades del hex (también vehículos) y cuentan para Battalion y Vehicle Morale
{ const st = { units: {}, bm: {}, vm: {}, turn: '1000', mines: {}, smoke: {} }; st.units.I1 = mk('I1', 'german', hexA, 'su_inf_d3_f3', 3, { moraleGroup: 'german/b1' }); st.units.I2 = mk('I2', 'german', hexA, 'su_inf_d3_f3', 2, { moraleGroup: 'german/b1' });
  st.units.V1 = mk('V1', 'german', hexA, 'su_t34_3', 2, { moraleGroup: 'german/v1', moraleKind: 'vehicle' }); st.units.X = mk('X', 'german', Object.values(hx[hexA][5])[0], 'su_inf_d3_f3', 3, { moraleGroup: 'german/b1' });
  require('../../web/src/engine/state.js').initMorale(st); A.bind(st); const out = S.surrender(st, hexA, 'german'); n++;
  if (out.length !== 3 || [st.units.I1, st.units.I2, st.units.V1].some(u => u.steps !== 0 || u.hex)) viol('17.6', 'no se retiraron todas las unidades del hex'); if (st.units.X.steps !== 3) viol('17.6-otro-hex', 'afectó a otro hex');
  const b = st.bm['german/b1']; if (!b || b.inf !== 2) viol('17.6-BM', 'Battalion Morale no cuenta los pelotones rendidos ' + JSON.stringify(b)); const vf = st.vm['german/v1']; if (!vf || vf.stepsLost !== 2) viol('17.6-VM', 'Vehicle Morale no cuenta los pasos de vehículo rendidos ' + JSON.stringify(vf)); }
// 10.0f: Area Fire: primera pérdida de la mayor unidad no montada (decide el defensor si hay varias), el defensor asigna la mitad (redondeo arriba) del resto, el atacante el resto; montadas intactas mientras haya otras; 10.0e exceso ignorado
for (let it = 0; it < 4000; it++) { const k = 2 + rnd(3), nn = 1 + rnd(14), st = { units: {}, bm: {}, vm: {}, turn: '1000', mines: {}, smoke: {} }, us = [];
  for (let i = 0; i < k; i++) { const u = mk('U' + i, 'german', hexA, 'su_inf_d3_f3', rnd(2) ? 5 : 1 + rnd(5)); st.units[u.uid] = u; us.push(u); }
  const mt = mk('M', 'german', hexA, 'su_inf_d3_f3', 3, { mounted: true, mountedOn: { carrier: true, uid: 'V' } }); st.units.M = mt; const all = [...us, mt]; A.bind(st); const roles = []; A.areaPicker = (s, who, cands, role) => { roles.push(role); return cands[0]; };
  const before = us.map(u => u.steps), tot = before.reduce((a, b) => a + b, 0), mx = Math.max(...before); const r = A.removeArea(all, nn); A.areaPicker = null; n++;
  const lostNM = tot - us.reduce((a, u) => a + u.steps, 0), exp = Math.min(nn, tot);
  if (lostNM !== exp) viol('10.0e/f-total', `n=${nn} steps=${before}: perdidos ${lostNM}, esperado ${exp}`); if (nn <= tot && mt.steps !== 3) viol('10.0f-montadas', 'se tocó una unidad montada con otras disponibles');
  if (!us.some((u, i) => before[i] === mx && u.steps < before[i])) viol('10.0f-mayor', `la primera pérdida no salió de la mayor ${before}`);
  const rest = nn - 1; const defN = roles.filter(x => x === 'def').length, atkN = roles.filter(x => x === 'atk').length; const unconstrained = us.length >= 3 && before.every(x => x === 5) && nn <= 8;   // picks sólo cuando hay ≥2 candidatos
  if (unconstrained && nn > 1 && (defN !== Math.ceil(rest / 2) || atkN !== Math.floor(rest / 2))) viol('10.0f-mitad', `n=${nn}: def ${defN}/atk ${atkN}, esperado ${Math.ceil(rest / 2)}/${Math.floor(rest / 2)}`); }
console.log(`losses_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
