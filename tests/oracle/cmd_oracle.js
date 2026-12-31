// Oráculo independiente de Command Prep (TCS 6.9b-6.9f): modelo de referencia con la tabla impresa transcrita a mano (p.1)
// frente a CMD.marks / CMD.size / TCS.commandPrepRoll del motor, sobre Op Sheets aleatorias. Exhaustivo en (tipo × WT × fila × tirada).
const T = require('../../web/src/engine/tables.js'); T.load(require('../../web/assets/tables.json')); const C = require('../../web/src/engine/command.js');
let viol = 0, checks = 0; const v = (id, m) => { viol++; if (viol < 30) console.log('VIOLACIÓN', id, m); }; const eq = (id, a, b, m) => { checks++; if (a !== b) v(id, `${m}: motor=${a} impreso=${b}`); };
const COLS = { 'Prep.Defense': [1, 12, 18, 24, 30, 36, 42, 49, 56, 63, 71], Attack: [1, 6, 9, 12, 16, 22, 28, 34, 42, 52, 61], 'Hasty Defense': [1, 3, 6, 9, 12, 17, 22, 26, 32, 40, 45], Move: [1, 2, 4, 6, 8, 12, 15, 18, 22, 28, 34] };
const N = null, ROWS = [[61, 52, 44, 35, 32, 24, 24, 21, 14, 12, 11], [63, 56, 52, 44, 35, 32, 25, 22, 21, 14, 12], [64, 63, 55, 52, 44, 35, 31, 26, 24, 21, 14], [65, 64, 63, 55, 52, 44, 36, 32, 31, 24, 21], [66, 65, 64, 62, 56, 52, 45, 42, 34, 32, 24],
  [N, 65, 65, 64, 62, 56, 52, 46, 43, 34, 32], [N, N, 65, 65, 64, 62, 56, 53, 51, 44, 35], [N, N, N, 65, 65, 63, 62, 56, 54, 52, 46], [N, N, N, N, 65, 64, 63, 62, 56, 54, 52]];
const D66 = []; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) D66.push(a * 10 + b);
const sheet = (type, wt) => ({ type, weighted: wt, units: [] });
for (const type of Object.keys(COLS)) for (let wt = 1; wt <= 120; wt++) for (let rating = 1; rating <= 9; rating++) for (const roll of D66) {
  let col = -1; COLS[type].forEach((t, i) => { if (t <= wt) col = i; }); const need = ROWS[rating - 1][col];
  const r = C.tryImplement(sheet(type, wt), rating, 0, roll); const got = r && r.ok === true;
  eq('CMD-6.9f', got, need != null && roll >= need, `${type} WT${wt} fila${rating} tirada${roll}`);
  if (need != null && r && r.need !== undefined) eq('CMD-6.9f-need', r.need, need, `${type} WT${wt} fila${rating}`);
}
// 6.9d/6.9e: marcas por turno: peor condición; sólo-Vehicles (no Carriers) x3 en Attack/Hasty/Move
let seed = 7; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
for (let i = 0; i < 20000; i++) {
  const n = 1 + rnd(4), U = {}, ids = []; for (let k = 0; k < n; k++) { const id = 'u' + k; ids.push(id); U[id] = { id, element: 'e' + rnd(2), alive: true, assigned: !!rnd(2), prelim: !rnd(4), firedOrFiredUpon: !rnd(3), cat: rnd(2) ? 'veh' : 'other' }; }
  const type = Object.keys(COLS)[rnd(4)], night = !!rnd(2), sh = { type, units: ids };
  let m = 3; if (ids.some(x => U[x].assigned || U[x].prelim) || night) m = 2; if (ids.some(x => U[x].firedOrFiredUpon)) m = 1;
  if (ids.every(x => U[x].cat === 'veh') && type !== 'Prep.Defense') m *= 3;
  eq('CMD-6.9d/e', C.marks(sh, U, { night }), m, JSON.stringify({ type, night, U }));
}
// 6.9b/6.9c: Size = Elements − 1 si hay un batallón entero (mínimo 0)
for (let i = 0; i < 5000; i++) {
  const n = 1 + rnd(6), U = {}, ids = []; for (let k = 0; k < n; k++) { const id = 'u' + k; ids.push(id); U[id] = { id, element: rnd(5) ? 'f' + rnd(3) : null, alive: true }; }
  const bn = {}; const whole = rnd(2); if (whole) bn.B1 = ids.slice(0, 1 + rnd(n)); else bn.B1 = ids.concat(['zz']);   // 'zz' no está en la hoja → batallón incompleto
  const els = new Set(ids.map(x => U[x].element).filter(Boolean)).size; const exp = Math.max(0, els - (whole ? 1 : 0));
  eq('CMD-6.9b/c', C.size({ units: ids }, U, bn), exp, JSON.stringify({ U, bn }));
}
console.log(`cmd_oracle: ${checks} comprobaciones, ${viol} violaciones`); process.exit(viol ? 1 : 0);
