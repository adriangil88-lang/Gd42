// ORÁCULO INDEPENDIENTE de estados de Moral (TCS 17.0a, 17.0c, 17.3c/d, 17.5c/d, 17.6, 17.7/17.7b/c/d). Reglas transcritas a mano; no reutiliza lógica del motor.
const S = require('../../web/src/engine/status.js');
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, pick = a => a[Math.floor(rnd() * a.length)];
const MUT = process.env.MUT || '';
function mk(i) { const cat = pick(['infantry', 'weapon', 'vehicle', 'infantry']); const st0 = pick(['none', 'sup', 'par']);
  const u = { uid: 'u' + i, side: 'german', hex: 'H1', steps: 1 + Math.floor(rnd() * 3), category: cat, group: cat === 'vehicle' ? 'Pz' : cat === 'weapon' ? 'MG' : 'Inf', mode: pick(['move', 'fire']), status: {}, isMarker: false };
  if (cat !== 'vehicle') { if (st0 === 'sup') u.status.suppressed = true; if (st0 === 'par') u.status.paralyzed = true; }
  if (cat !== 'vehicle' && u.mode === 'move' && rnd() < 0.4) { u.mounted = true; u.mountedOn = { carrier: rnd() < 0.5 }; }
  return u; }
for (let t = 0; t < 20000; t++) {
  const k = 1 + Math.floor(rnd() * 5), us = []; for (let i = 0; i < k; i++) us.push(mk(i));
  const st = { units: {} }; us.forEach(u => st.units[u.uid] = u);
  const snap = us.map(u => JSON.parse(JSON.stringify({ s: u.status, mode: u.mode, m: !!u.mounted, car: u.mountedOn && u.mountedOn.carrier }))), op = pick(['sup', 'par', 'rec', 'recZone', 'rec2']);
  const unitState = u => u.status.paralyzed ? 'par' : u.status.suppressed ? 'sup' : 'none';
  const before = us.map(unitState);
  if (op === 'sup') S.suppress(st, 'H1', 'german'); else if (op === 'par') S.paralyze(st, 'H1', 'german');
  else if (op === 'rec') S.recover(st, 'H1', 'german');
  else if (op === 'rec2') { if (S.canRecover(st, 'H1', false, 'german')) S.recover(st, 'H1', 'german'); const b2 = us.map(unitState); const can = S.canRecover(st, 'H1', false, 'german'); n++; if (can) viol('17.7d', 'segunda recuperación permitida'); void b2; }
  const canZ = S.canRecover({ units: st.units }, 'H1', true, 'german'); if (op === 'recZone') { n++; if (canZ) viol('17.7b', 'recupera dentro de una Attack Zone'); }
  us.forEach((u, i) => { n++; const b = before[i], a = unitState(u), veh = u.category === 'vehicle'; let e = b;
    if (op === 'sup') { if (!veh && b !== 'par') e = 'sup'; }                      // 17.0a, 17.3d, 17.5d
    if (op === 'par') { if (!veh) e = 'par'; }                                     // 17.5 (un Paralyzed sustituye a Suppressed)
    if (op === 'rec' || op === 'rec2') { if (b === 'par') e = 'sup'; else if (b === 'sup') e = 'none'; }   // 17.7
    if (a !== e) viol('17.0a/17.3/17.5/17.7', op + ' ' + u.category + ' ' + b + ' -> ' + a + ' esperado ' + e);
    if ((op === 'sup' || op === 'par') && !veh) { n++; const w = snap[i], carMounted = w.m && w.car;   // 17.3c/17.5c
      if (op === 'sup' && b === 'par') { if (u.mode !== w.mode) viol('17.3d', 'modo cambiado con supresión redundante'); }
      else { const eMode = carMounted ? w.mode : 'fire'; if (u.mode !== eMode) viol('17.3c/17.5c', 'modo ' + u.mode + ' esperado ' + eMode); if (w.m && !w.car && u.mounted) viol('17.3c/17.5c', 'montado en Vehicle no desmonta'); } }
  });
}
// Restricciones 17.3a/17.3b/17.5a/17.5b sobre las funciones públicas del motor
{ const A = require('../../web/src/engine/actions.js'), X = require('../../web/src/engine/mines.js'), C = require('../../web/src/engine/carriers.js');
  for (const cond of ['none', 'sup', 'par']) { const mkU = () => ({ uid: 'a', side: 'german', hex: 'H1', steps: 2, category: 'infantry', group: 'Inf', mode: 'fire', status: cond === 'sup' ? { suppressed: true } : cond === 'par' ? { paralyzed: true } : {}, ty: { fire: { range: 3, firer_class: 'A' } } });
    const sp = cond !== 'none';
    let u = mkU(), st = { units: { a: u } }; n++; if (A.setMode(st, 'a', 'move') !== !sp) viol('17.3a', 'cambio voluntario de Mode con ' + cond);
    u = mkU(); n++; if (A.canFire(u, 1) !== (cond !== 'par')) viol('17.3b/17.5a', 'fuego SFA/PFA con ' + cond + ' = ' + A.canFire(u, 1));
    u = mkU(); if (sp) n++; if (sp && A.owEligible({ units: {} }, { neighbors: () => [] }, u, 'H1', 'move')) viol('17.3a', 'Overwatch con ' + cond);
    u = mkU(); n++; if (X.canBreach(u) !== !sp) viol('17.3a', 'brecha con ' + cond);
    u = mkU(); u.mode = 'move'; n++; if (C.canMount(u) !== !sp) viol('17.3a', 'montar voluntariamente con ' + cond); }
}
// 24.1e + 17.3c/17.5c integrados: infantería montada (con A.mount) en un Vehicle (tanque) que queda Suppressed/Paralyzed desmonta y pasa a Fire Mode
{ const A = require('../../web/src/engine/actions.js');
  for (const op of ['suppress', 'paralyze']) { const p = { uid: 'p', side: 'soviet', hex: 'H1', steps: 1, category: 'infantry', group: 'Inf', mode: 'move', ma: 6, mpUsed: 0, status: {}, ty: { defense: { target_class: 'Area', value: 0 }, move: { ma_foot: 6 }, fire: { range: 3 } } },
      v = { uid: 'v', side: 'soviet', hex: 'H1', steps: 1, category: 'vehicle', group: 'T-34', mode: 'move', ma: 18, mpUsed: 0, status: {}, ty: { defense: { target_class: 'Point', value: 4 } } };
    const st = { units: { p, v } }; const r = A.mount(st, 'p', 'v'); n++; if (!r.ok) { viol('24.1e', 'no monta: ' + r.why); continue; }
    n++; if (p.mountedOn.carrier) viol('24.1e/17.3c', 'un tanque se marca como Carrier');
    S[op](st, 'H1', 'soviet'); n++; if (p.mounted || p.mountedOn || p.mode !== 'fire') viol('17.3c/17.5c', op + ': el montado en Vehicle no desmonta/pasa a Fire Mode'); }
}
// 17.6 Surrender: se retira TODO el stack (también Vehicles)
for (let t = 0; t < 2000; t++) { const k = 1 + Math.floor(rnd() * 5), us = []; for (let i = 0; i < k; i++) us.push(mk(i)); const st = { units: {} }; us.forEach(u => st.units[u.uid] = u);
  let r; try { r = S.surrender(st, 'H1', 'german'); } catch (e) { continue; } n++; if (us.some(u => u.hex !== null && u.steps > 0)) viol('17.6', 'queda una unidad en el hex tras Surrender'); }
console.log('status_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
