// Oráculo Op Sheets (6.12 Rally Points, 6.14 Preliminary/Reserves/Alternates/Die Roll Checks, 6.16 Dug In): modelo de referencia independiente.
const OP = require('../../web/src/engine/opsheet.js'); let n = 0, bad = 0; const fail = (r, m) => { bad++; if (bad < 25) console.log('VIOL', r, m); };
const chk = (r, c, m) => { n++; if (!c) fail(r, m); };
let seed = 7; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % k; };
const mk = (side, k, bnOf) => { const st = { turn: 1, opsheets: {}, units: {}, command: true }; for (let i = 0; i < k; i++) st.units['u' + i] = { uid: 'u' + i, side, hex: 'H' + i, steps: 2, category: 'infantry', mode: rnd(2) ? 'fire' : 'move', status: rnd(3) ? {} : { dugIn: true }, moraleGroup: 'B' + bnOf(i), formation: '1/2/3 X' }; return st; };
for (let it = 0; it < 20000; it++) {
  const side = rnd(2) ? 'german' : 'soviet', k = 2 + rnd(9), st = mk(side, k, i => i % (1 + rnd(3)) ), type = OP.TYPES[rnd(4)];
  const uids = Object.keys(st.units); const bns = [...new Set(uids.map(i => st.units[i].moraleGroup))]; const rallyBy = {}; bns.forEach((b, i) => rallyBy[b] = 'RP' + i);
  const r = OP.create(st, side, { type, uids, rally: ['RPX'], rallyBy }); if (!r.ok) continue; const sh = r.sheet;
  // 6.12a: un RP por batallón
  const modes0 = {}; uids.forEach(i => modes0[i] = st.units[i].mode);
  const hadDug = {}; uids.forEach(i => hadDug[i] = !!st.units[i].status.dugIn);
  OP.implement(st, sh);
  for (const i of uids) { const u = st.units[i];
    chk('6.12a', u.rally === rallyBy[u.moraleGroup], `RP de ${i} (${u.moraleGroup}) = ${u.rally}`);
    const dug = type === 'Prep.Defense' && modes0[i] === 'fire';          // 6.16 / 6.16a
    chk('6.16a', !!u.status.dugIn === dug, `dugIn ${i} tipo ${type} modo ${modes0[i]} → ${!!u.status.dugIn}`); chk('assigned', u.assigned === true, 'asignada'); }
  // 6.14b reservas: máx. la mitad
  const want = uids.slice(0, rnd(k + 1)); const rs = OP.setReserve(st, sh, want); chk('6.14b-max', rs.ok === (want.length * 2 <= uids.length), `reserva ${want.length}/${uids.length} ok=${rs.ok}`);
  if (rs.ok) for (const i of want) { const u = st.units[i]; chk('6.14b-unassigned', !u.assigned && u.prelim, 'reserva sin comprometer ejecuta Preliminary'); chk('6.16d', !u.status.dugIn, 'reserva no Dug In'); }
  // 6.14d Die Roll Check
  for (let d = 1; d <= 6; d++) { const cpr = side === 'soviet' ? 5 : (OP.cprFor(st, side, sh)); const x = OP.dieRollCheck(st, side, sh, d); const want = cpr < 7 && d >= cpr; chk('6.14d', x.ok === want, `${side} CPR ${cpr} dado ${d} → ${x.ok}`); }
  // comprometer y verificar (6.14b)
  if (rs.ok && want.length) { OP.commitReserve(st, sh, want.slice(0, 1 + rnd(want.length)));
    const before = sh.committing.slice(); const rng = () => 0.999;   // dado 6
    OP.reserveCheck(st, sh, [], rng); const cpr = side === 'soviet' ? 5 : OP.cprFor(st, side, sh);
    for (const i of before) chk('6.14d-commit', st.units[i].assigned === (cpr < 7), `comprometida ${i} assigned=${st.units[i].assigned} CPR ${cpr}`); }
  // 6.14a Preliminary (solo alemán): Unassigned, pierde Dug In, usa RP de la hoja nueva
  if (side === 'german') { const st2 = mk(side, k, i => i % 2); const r2 = OP.create(st2, side, { type: 'Attack', uids: Object.keys(st2.units), rally: ['Z'] }); if (r2.ok) { OP.prelim(st2, r2.sheet); for (const u of Object.values(st2.units)) { chk('6.14a', !u.assigned && u.prelim && u.rally === 'Z' && !u.status.dugIn, JSON.stringify([u.assigned, u.prelim, u.rally, u.status])); } } }
  else { const r2 = OP.prelim(st, sh); chk('GD42-1.4g2', r2.ok === false, 'soviético sin Preliminary'); }
  // 6.12b: tras éxito conservan RP; 6.11b: fallo → RP de la hoja
  const st3 = mk('german', 4, i => i % 2), r3 = OP.create(st3, 'german', { type: 'Attack', uids: Object.keys(st3.units), rallyBy: { B0: 'R0', B1: 'R1' }, rally: [] }); if (r3.ok) { OP.implement(st3, r3.sheet); const s3 = r3.sheet; OP.succeed(st3, s3); for (const u of Object.values(st3.units)) chk('6.12b', u.rally === 'R' + u.moraleGroup.slice(1) && !u.assigned, 'conserva RP ' + u.rally); }
  const st4 = mk('german', 4, i => i % 2), r4 = OP.create(st4, 'german', { type: 'Attack', uids: Object.keys(st4.units), rallyBy: { B0: 'R0', B1: 'R1' }, rally: [] }); if (r4.ok) { OP.implement(st4, r4.sheet); OP.fail(st4, r4.sheet); for (const u of Object.values(st4.units)) chk('6.11b', u.rally === 'R' + u.moraleGroup.slice(1) && u.failing && !u.assigned && !u.status.dugIn, 'fallo RP ' + u.rally); }
}
console.log(`op_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
