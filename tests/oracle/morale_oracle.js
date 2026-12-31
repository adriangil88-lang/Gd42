// ORÁCULO INDEPENDIENTE de la Prueba de Moral (TCS 4.02 §17.2). Sólo usa tables.json (tabla impresa) + texto del reglamento.
const RULES = {
  'MOR-VALUE': 'Morale value equals: Printed Morale + Step losses + Battalion Morale + Morale Table Modifiers',
  'MOR-WORST': 'greatest total of printed unit Morale, step losses, and Battalion Morale',
  'MOR-ROLL': 'Roll two dice (11..66). Read down the column to the row containing the dice roll'
};
const FLAG2ROW = { artyZone: /Arty Attack Zone/, paralyzed: /Paralyzed/, night: /Night/, dugIn: /Dug In/, p2plus: /P-2/, crossFire: /Cross Fire/, protectiveOrPartly: /Partly Prot/, sortie: /Sortie/, unassigned: /Unassigned/ };
function expectMorale(T, inp) {
  const worst = Math.max(...inp.units.map(u => u.printed + u.stepsLost + inp.bm));
  let mods = 0; for (const [k, on] of Object.entries(inp.flags || {})) { if (!on) continue; const row = T.morale_modifiers.list.find(r => FLAG2ROW[k] && FLAG2ROW[k].test(r.when)); if (!row) return { unknownFlag: k }; mods += row.mod; }
  const value = worst + mods, cols = T.morale_table.columns;
  const col = value <= 1 ? cols[0] : value >= 13 ? cols[cols.length - 1] : String(value);
  let result = null; for (const [res, byCol] of Object.entries(T.morale_table.rows_roll_ranges_by_column)) { const s = byCol[col]; if (s == null) continue; const m = /^(\d+)(?:\.\.(\d+))?/.exec(String(s)); const a = +m[1], b = m[2] ? +m[2] : a; if (inp.roll >= a && inp.roll <= b) { result = res; break; } }
  return { value, col, result };
}
module.exports = { RULES, expectMorale };
