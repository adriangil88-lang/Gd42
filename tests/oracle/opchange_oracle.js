// ORÁCULO INDEPENDIENTE de cambios en Op Sheets (TCS 6.7c, 6.10a, 6.11a, 6.11d, 6.13a–d). Modelo de referencia escrito a mano a partir del texto.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const OP = require('../../web/src/engine/opsheet.js');
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
let seed = 99; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 4) % k; };
const mk = (side, nb, per) => { const st = { turn: '0900', opsheets: {}, units: {}, command: true }; let i = 0; for (let b = 0; b < nb; b++) for (let k = 0; k < per; k++, i++) st.units['u' + i] = { uid: 'u' + i, side, hex: 'H' + i, steps: 2, category: 'infantry', mode: 'fire', status: {}, moraleGroup: 'B' + b, formation: 'F' + b }; return st; };
const TYPES = ['Attack', 'Hasty Defense', 'Prep.Defense', 'Move'];
// ---- 6.7c: «Never list a unit on more than two Op Sheets—one implemented and one unimplemented or two unimplemented. A unit also cannot be on two unimplemented Op Sheets of the same type (Hasty and Prepared Defense are not the same type). Success/failure sheets do not count.»
for (let it = 0; it < 4000; it++) {
  const st = mk('german', 1, 1), uid = 'u0', prior = [], k = rnd(4);
  for (let i = 0; i < k; i++) { const t = TYPES[rnd(4)]; const r = OP.create(st, 'german', { type: t, uids: [uid] }); const sh = r.ok ? r.sheet : null;
    // modelo: ¿debía admitirse?
    const open = prior.filter(s => s.state === 'open'); let exp = open.length < 2 && !open.some(s => !s.impl && !s.implNew && s.type === t); n++;
    if (!!sh !== exp) viol('6.7c', `previas ${JSON.stringify(open.map(s => [s.type, s.impl]))} nueva ${t}: motor ${!!sh} esperado ${exp}`);
    if (sh) { const rec = { type: t, state: 'open', impl: false }; prior.push(rec); rec.sheet = sh;
      const act = rnd(4); if (act === 0 && !open.some(s => s.impl)) { sh.implemented = true; rec.impl = true; } else if (act === 1) { sh.state = rnd(2) ? 'success' : 'failed'; rec.state = 'closed'; } } }
}
// ---- 6.10a/6.13a: al implementarse una hoja nueva, sus unidades salen de cualquier hoja implementada previa (las sin implementar las conservan)
for (let it = 0; it < 2000; it++) {
  const st = mk('german', 2, 4), ids = Object.keys(st.units), A = OP.create(st, 'german', { type: 'Hasty Defense', uids: ids.slice(0, 6) }).sheet, B = OP.create(st, 'german', { type: 'Attack', uids: ids.slice(2, 5) }).sheet, Cc = OP.create(st, 'german', { type: 'Prep.Defense', uids: ids.slice(4) }).sheet;
  const c0 = Cc.units.slice(); OP.implement(st, A); const a0 = A.units.slice(); OP.implement(st, B); n++;
  const expA = a0.filter(id => !B.units.includes(id)); if (JSON.stringify(A.units) !== JSON.stringify(expA)) viol('6.10a', 'A conserva ' + A.units + ' esperado ' + expA);
  n++; if (JSON.stringify(Cc.units) !== JSON.stringify(c0)) viol('6.10a', 'una hoja sin implementar perdió unidades');
}
// ---- 6.11a: éxito -> todas Unassigned, hoja 'success'; 6.13a/6.11d: éxito/fallo de sólo una parte
for (let it = 0; it < 1000; it++) {
  const st = mk('german', 2, 3), ids = Object.keys(st.units), S = OP.create(st, 'german', { type: 'Attack', uids: ids, rally: ['RP'] }).sheet; OP.implement(st, S);
  const part = ids.filter(() => rnd(2)).slice(0, 4), rest = ids.filter(i => !part.includes(i)), mode = rnd(3);
  if (mode === 0) { OP.succeed(st, S); n += ids.length + 1; if (S.state !== 'success') viol('6.11a', 'estado'); for (const i of ids) if (st.units[i].assigned) viol('6.11a', 'sigue Assigned ' + i); }
  else if (mode === 1) { if (!part.length) continue; OP.fail(st, S, part); n += ids.length + 1; if (S.state !== 'open') viol('6.11d', 'la hoja entera pasó a fallo'); for (const i of part) { const u = st.units[i]; if (u.assigned || !u.failing || S.units.includes(i)) viol('6.11d', 'unidad fallida mal ' + i); } for (const i of rest) if (!st.units[i].assigned || st.units[i].failing || !S.units.includes(i)) viol('6.11d', 'unidad sana alterada ' + i); }
  else { if (!part.length) continue; OP.succeed(st, S, part); n += ids.length + 1; for (const i of part) if (st.units[i].assigned || S.units.includes(i)) viol('6.13a', 'éxito parcial mal ' + i); for (const i of rest) if (!st.units[i].assigned || !S.units.includes(i)) viol('6.13a', 'resto alterado ' + i); if (S.state !== 'open') viol('6.13a', 'hoja cerrada por éxito parcial'); }
}
// ---- 6.13b: quitar unidades de una hoja SIN implementar: el Size no cambia; en una implementada no se puede
for (let it = 0; it < 1000; it++) {
  const st = mk('german', 3, 2), ids = Object.keys(st.units), S = OP.create(st, 'german', { type: 'Attack', uids: ids }).sheet, size0 = S.size, rm = ids.filter(() => rnd(2));
  const r = OP.scratch(st, S, rm), exp = rm.length > 0 && rm.length < ids.length; n++; if (r.ok !== exp) viol('6.13b', `ok ${r.ok} esperado ${exp}`);
  if (r.ok) { n++; OP.resize(st, S); if (S.size !== size0) viol('6.13b', `Size ${size0} → ${S.size}`); if (S.units.some(i => rm.includes(i))) viol('6.13b', 'unidad no quitada'); }
  OP.implement(st, S); n++; if (OP.scratch(st, S, [S.units[0]]).ok) viol('6.13b', 'quitó de una hoja implementada');
}
// ---- 6.13d: ejemplo literal del reglamento (27 turnos, 2 batallones → +1) y barrido general: Weighted × (Elements viejo / Elements nuevo), redondeo normal; Size = nuevo − Staff
{ const st = mk('german', 3, 2), ids = Object.keys(st.units), S = OP.create(st, 'german', { type: 'Attack', uids: ids.slice(0, 4) }).sheet; S.weighted = 27; OP.resize(st, S); n++;
  if (S.size !== 1) viol('6.13d-ej', 'Size inicial ' + S.size + ' esperado 1');
  const r = OP.addUnits(st, S, ids.slice(4)); n += 2; if (!r.ok || S.weighted !== 18) viol('6.13d-ej', 'weighted ' + S.weighted + ' esperado 18'); if (S.size !== 2) viol('6.13d-ej', 'Size nuevo ' + S.size + ' esperado 2'); }
for (let it = 0; it < 1500; it++) {
  const nb = 2 + rnd(4), st = mk('german', nb, 1 + rnd(3)), ids = Object.keys(st.units), per = ids.length / nb, k = 1 + rnd(nb - 1), S = OP.create(st, 'german', { type: TYPES[rnd(3)], uids: ids.slice(0, k * per) }).sheet; S.weighted = rnd(60);
  const w0 = S.weighted, add = ids.slice(k * per, (k + 1) * per), r = OP.addUnits(st, S, add); n += 2; if (!r.ok) { viol('6.13d', 'no añadió ' + r.why); continue; }
  const exp = Math.floor(w0 * k / (k + 1) + 0.5); if (S.weighted !== exp) viol('6.13d', `${w0}×${k}/${k + 1} = ${S.weighted} esperado ${exp}`);
  const whole = k + 1 > 0 && Object.values(st.units).filter(u => u.moraleGroup === 'B0').every(u => S.units.includes(u.uid)) ? 1 : 0; if (S.size !== Math.max(0, k + 1 - whole)) viol('6.13d-size', `Size ${S.size} esperado ${Math.max(0, k + 1 - whole)}`);
}
// ---- 6.13c: unidades añadidas a una hoja IMPLEMENTADA no funcionan con ella (conservan su estado anterior) hasta hacer su tirada; tras superarla quedan Assigned. Sólo Vehicles a una hoja de Vehicles (6.9e)
for (let it = 0; it < 500; it++) {
  const st = mk('german', 2, 3), ids = Object.keys(st.units), S = OP.create(st, 'german', { type: 'Hasty Defense', uids: ids.slice(0, 3) }).sheet; OP.implement(st, S);
  const add = ids.slice(3, 6), pre = {}; add.forEach((i, k) => { pre[i] = (it + k) % 2 === 0; st.units[i].assigned = pre[i]; }); const r = OP.addUnits(st, S, add); n += 1 + add.length; if (!r.ok) { viol('6.13c', r.why); continue; }
  for (const i of add) if (!!st.units[i].assigned !== pre[i]) viol('6.13c', 'la unidad añadida cambió de estado Assigned antes de su tirada (sigue con su hoja anterior o Unassigned) ' + i);
  for (const i of ids.slice(0, 3)) if (!st.units[i].assigned) viol('6.13c', 'las unidades originales dejaron de estar Assigned');
  const rep = OP.commandPhase(st, 'german', 'all', () => 0.999); n++;   // dado máximo: 66
  const joined = add.every(i => st.units[i].assigned); if (!joined && !rep.some(x => x.join === add.length)) viol('6.13c', 'no se hizo la tirada de las unidades añadidas');
}
{ const st = mk('german', 1, 3), ids = Object.keys(st.units); for (const i of ids) st.units[i].category = 'vehicle'; st.units.x = { uid: 'x', side: 'german', hex: 'HX', steps: 2, category: 'infantry', mode: 'fire', status: {}, moraleGroup: 'B9' };
  const S = OP.create(st, 'german', { type: 'Move', uids: ids }).sheet; OP.implement(st, S); n++; const r = OP.addUnits(st, S, ['x']); if (r.ok) viol('6.9e/6.13c', 'infantería añadida a hoja de Vehicles'); }
console.log('opchange_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
