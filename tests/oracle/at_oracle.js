// ORÁCULO INDEPENDIENTE de AT Rolls (TCS 4.02 16.0/16.1): base por terreno/alcance (ejemplo del libro: Protective a 1 hex = 8), modificadores de la AT Roll Table,
// máx. tiradas = min(pasos atacantes, pasos objetivo), cada paso una tirada, tirada original ≤3 destruye el paso atacante que tira (sin Morale Check).
const T = require('../../web/src/engine/tables.js'); T.load(require('../../web/assets/tables.json'));
const A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types; const map = H.build(hx, el);
let rs = 11, n = 0, bad = 0; const rnd = m => { rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0; return Math.floor((rs >>> 8) / 16777216 * m); }; const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
const BASE = { Open: [9, 10], Partly: [8, 9], Prot: [7, 8] };   // [en el hex, a 1 hex] — tabla impresa
const cls = t => t === 'village' ? 'Prot' : (t === 'woods' || t === 'buildings') ? 'Partly' : 'Open';
const byT = { clear: [], woods: [], village: [] }; for (const h in hx) if (byT[hx[h][2]] && Object.keys(hx[h][5]).length === 6) byT[hx[h][2]].push(h);
const mk = (uid, side, hex, key, steps, extra = {}) => Object.assign({ uid, side, hex, steps, stepsMax: steps, mode: 'fire', ty: UT[key], type: key, category: UT[key].category, status: {}, moraleGroup: side + '/b', moraleKind: UT[key].category === 'vehicle' ? 'vehicle' : 'battalion', ma: 6 }, extra);
for (let it = 0; it < 6000; it++) {
  const tt = ['clear', 'woods', 'village'][rnd(3)], hex = byT[tt][rnd(byT[tt].length)], oneHex = !!rnd(2), night = !!rnd(2), turn = night ? '2200' : '1000';
  const tgtKeys = ['su_t34_3', 'de_sdkfz62', 'de_marderII'], tg = []; const nt = 1 + rnd(3);
  for (let i = 0; i < nt; i++) tg.push(mk('T' + i, 'soviet', hex, tgtKeys[rnd(3)], 1 + rnd(3), { status: { roadMoving: !!rnd(2) && false } }));
  const inf = !!(rnd(3) === 0); const stk = inf ? [mk('S', 'soviet', hex, 'su_inf_d3_f3', 3)] : []; const att = []; const na = 1 + rnd(2), supp = !!(rnd(4) === 0);
  for (let i = 0; i < na; i++) att.push(mk('A' + i, 'german', hexOf(hex), 'de_inf_d2_f7', 1 + rnd(4), { status: supp ? { suppressed: true } : {} }));
  function hexOf(h) { return oneHex ? Object.values(hx[h][5])[0] : h; }
  const st = { units: {}, bm: {}, vm: {}, turn, mines: {}, smoke: {}, arty: { cont: [], illum: {} } }; for (const u of [...tg, ...stk, ...att]) st.units[u.uid] = u; A.bind(st);
  const seq = Array.from({ length: 12 }, () => 2 + rnd(11)), seq0 = seq.slice(); T.twoD6 = () => seq.shift();
  const tSteps0 = tg.map(u => u.steps), aSteps0 = att.map(u => u.steps);
  const r = A.atAttack(st, map, 'german', att, hexOf(hex) === hex ? hex : hex, { inHex: !oneHex }); n++;
  // referencia
  const TS = tSteps0.reduce((a, b) => a + b, 0), AS = aSteps0.reduce((a, b) => a + b, 0), maxR = Math.min(TS, AS);
  const owners = att.flatMap((u, i) => Array(aSteps0[i]).fill(i)); const tSt = tg.map((u, i) => ({ i, s: tSteps0[i] })); let expKills = 0; const aLoss = att.map(() => 0); let used = 0; const tleft = tSteps0.slice();
  for (let k = 0; k < maxR; k++) { const ti = tleft.findIndex(s => s > 0); if (ti < 0) break; const t = tg[ti]; const raw = seq0[used++];
    const mod = (stk.length ? -3 : 0) + (supp ? -2 : 0) + (night ? 1 : 0) + ((t.ty.defense.target_class === 'B' || (t.ty.defense.target_class === 'Point' && t.ty.defense.value <= 2)) ? 1 : 0);
    const need = BASE[cls(tt)][oneHex ? 1 : 0]; if (raw + mod >= need) { tleft[ti]--; expKills++; } if (raw <= 3) aLoss[owners[k]]++; }
  if (r.kills !== expKills) viol('16.0-kills', `${tt} ${oneHex ? '1hex' : 'inhex'} noche=${night} esperado ${expKills} kills, motor ${r.kills}; dados ${seq0.slice(0, 5)} infantería=${inf} supp=${supp}`);
  if (r.rolls.length !== used) viol('16.0-nº-tiradas', `tiradas ${r.rolls.length} ≠ ${used}`);
  att.forEach((u, i) => { if (aSteps0[i] - u.steps !== Math.min(aLoss[i], aSteps0[i])) viol('16.1e', `unidad ${i}: perdió ${aSteps0[i] - u.steps}, esperado ${aLoss[i]}`); });
}
console.log(`at_oracle: ${n} casos, ${bad} violaciones`); process.exit(bad ? 1 : 0);
