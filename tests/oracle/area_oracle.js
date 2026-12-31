// ORÁCULO INDEPENDIENTE del Fuego de Área (TCS 4.02 §11 + 1.4). No importa nada del motor: sólo lee las tablas impresas (tables.json)
// y aplica el TEXTO del reglamento. Cada regla lleva su frase literal, que text_check.js verifica contra el PDF.
const RULES = {
  'AREA-PROC': 'Total the applied Fire strength and find the column heading containing that amount.',
  'AREA-LEFT': 'Attacks adjusted to the left of the zero column have no effect.',
  'AREA-RIGHT': 'rolled on the 101+ column',
  'ROUND': 'When rounding must occur, do so only after making all modifications',
  'INF-BONUS': 'At range one, add one-half of all Infantry steps, rounding normally.',
  'RANGE': 'apply the one that most favors the defender',
  'TERR-BOLD': 'use the numbers in bold font in the right-hand columns',
  'STACK': 'To find the stacking modifier, count the steps in the hex'
};
const label = s => { const m = /^(\d+)(?:-(\d+))?(\+)?$/.exec(s); const lo = +m[1]; return { lo, hi: m[3] ? Infinity : (m[2] ? +m[2] : lo) }; };
const roundN = x => Math.floor(x + 0.5); // 1.4: .00-.49 abajo, .50-.99 arriba
// in: { firers:[{cls:'inf'|'low'|'high'|'mortar', strength, steps, range}], target:{terrain,posture,steps,spotted,artyOrMortar}, mods:{...}, terrainOverride?, roll }
function expectArea(T, inp) {
  const cols = T.fire_table.columns.map(label);
  // 11.3d + 1.4: la fuerza se redondea UNA sola vez, tras todas las modificaciones
  let strength = 0, half = 0;
  for (const f of inp.firers) { strength += f.strength; if (f.cls === 'inf') { if (f.range === 0) strength += f.steps; else if (f.range === 1) half += f.steps / 2; } }
  strength = roundN(strength + half);
  let base = cols.findIndex(c => strength >= c.lo && strength <= c.hi); if (base < 0) base = strength > cols[cols.length - 1].lo ? cols.length - 1 : 0;
  const low = inp.firers.some(f => f.cls === 'inf' || f.cls === 'low');
  const cell = T.target_terrain_posture.rows[inp.target.terrain][inp.target.posture];
  const terr = inp.terrainOverride !== undefined ? inp.terrainOverride : (!inp.target.spotted && low ? cell[1] : cell[0]);
  const rc = T.area_fire_range.range_columns, rk = { inf: 'Inf', low: 'Low', high: 'High', mortar: 'Mortar' };
  const rIdx = r => rc.findIndex(c => { const m = /^(\d+)(?:-(\d+))?(\+)?$/.exec(c); const lo = +m[1], hi = m[3] ? Infinity : (m[2] ? +m[2] : lo); return r >= lo && r <= hi; });
  const rng = Math.min(...inp.firers.map(f => T.area_fire_range.rows[rk[f.cls]][rIdx(f.range)]));
  const sr = T.area_target_stacking.rows.find(r => { const l = label(r.steps); return inp.target.steps >= l.lo && inp.target.steps <= l.hi; }) || T.area_target_stacking.rows[T.area_target_stacking.rows.length - 1];
  const indirect = !inp.target.spotted || inp.target.artyOrMortar || inp.firers.every(f => f.cls === 'mortar');
  const stack = sr.star && !indirect ? 0 : sr.mod;
  const m = inp.mods || {}; let oth = 0;
  if (!m.artillery) { if (m.night) oth -= 2; if (m.illuminated || m.twilight) oth -= 1; if (m.smoke) oth -= 1; if (m.artyZone) oth -= 2; }
  if (m.roadMoving) oth += 2; if (m.allSuppressed && !inp.firers.every(f => f.range === 0)) oth -= 2;
  if (m.p2plus && low) oth -= 2; if (m.firerSuppressed) oth -= 2; if (m.crossFire) oth += 4;
  const raw = base + terr + rng + stack + oth;
  if (raw < 0) return { strength, rawCol: raw, col: null, result: 'No Effect', left: true };            // AREA-LEFT: sin tirada
  const col = Math.min(cols.length - 1, raw);                                                           // AREA-RIGHT
  const key = T.fire_table.columns[col]; let result = null;
  for (const [res, byCol] of Object.entries(T.fire_table.rows_roll_ranges_by_column_index)) { const s = byCol[key]; if (s == null) continue; const mm = /^(?:UNCERTAIN:\s*)?(\d+)(?:\.\.(\d+))?/.exec(String(s)); const a = +mm[1], b = mm[2] ? +mm[2] : a; if (inp.roll >= a && inp.roll <= b) { result = res; break; } }
  if (result == null && key === '81-100' && inp.roll >= 11 && inp.roll <= 23) result = '-1 step'; // celda impresa en blanco (tables.json uncertain_cells)
  return { strength, rawCol: raw, col, colLabel: key, result };
}
module.exports = { RULES, expectArea };
