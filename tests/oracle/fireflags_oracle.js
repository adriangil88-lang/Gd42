// Oráculo 13.1b/c/f, 14.1c/d/g/i, 16.1g: elegibilidad SFA/PFA por marcadores, recalculada desde el texto (exhaustivo en los flags).
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const A = require('../../web/src/engine/actions.js'), OP = require('../../web/src/engine/opsheet.js');
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
const MUT = process.env.MUT;
for (let m = 0; m < 4096; m++) for (const pfa of [0, 1, 2]) for (const cmd of [true, false]) {
  const b = i => !!((m >> i) & 1);
  const f = { fired: b(0), atSFA: b(1), moved: b(2), impMoved: b(3), modeChg: b(4), paral: b(5), fire: b(6), assigned: b(7), onmap: b(8), supp: b(9), steps0: b(10) };
  const u = { uid: 'u', category: f.onmap ? 'artillery_onmap' : 'infantry', mode: f.fire ? 'fire' : 'move', assigned: f.assigned, steps: f.steps0 ? 0 : 1, status: { fired: f.fired, atSFA: f.atSFA, moved: f.moved, impMoved: f.impMoved, modeChg: f.modeChg, paralyzed: f.paral, suppressed: f.supp, pfa }, ty: { fire: { range: 4, firer_class: 'A', strength: 2 } } };
  const st = { command: cmd };
  // 13.1b: Fire Mode continuo, sin Fired, sin PFA ni AT Roll previos; 13.1f Paralyzed no; 13.1c Unassigned no (6.3a: salvo On-Map Artillery)
  const sfaTxt = f.fire && !f.modeChg && !f.fired && pfa === 0 && !f.atSFA && !f.paral && !f.moved && !f.impMoved && !f.steps0;
  const unassignedBlocked = cmd && !f.assigned && !f.onmap;
  const expSFA = sfaTxt && !unassignedBlocked;
  const got = A.canFire(u, 3) && (MUT === 'noassign' || OP.canSFA(st, u)); n++;
  if (!!got !== !!expSFA) viol('13.1', `${JSON.stringify(f)} pfa${pfa} cmd${cmd}: motor ${got} esperado ${expSFA}`);
  // 14.1i: Unassigned no hace PFA (sin sistema de órdenes, sí); la PFA no marca Fired (14.1d) y quien la hace no mueve (14.1c)
  const expPFA = !unassignedBlocked || !cmd ? true : false; n++;
  if (!!OP.canPFA(st, u) !== (cmd ? !!f.assigned : true)) viol('14.1i', `assigned ${f.assigned} cmd ${cmd}`);
  void expPFA;
  // 14.1c: tras ≥1 PFA no se pasa a Move (infantería)
  if (pfa > 0 && f.fire) { const v = { uid: 'v', side: 'german', category: 'infantry', mode: 'fire', status: { pfa }, steps: 1, ma: 4, hex: 'N1.1' }; n++; if (A.setMode({ units: { v } }, 'v', 'move')) viol('14.1c', 'movió tras PFA'); }
}
console.log(`fireflags: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
