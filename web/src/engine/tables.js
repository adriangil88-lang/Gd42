// Consulta de tablas TCS (datos de assets/tables.json). Módulo UMD: navegador y node.
(function (root) {
  const T = { data: null };
  // ---- dados ----
  T.rng = Math.random;
  T.setRng = f => { T.rng = f; };
  T.rolls = 0; // contador de tiradas (para Deshacer)
  T.d6 = () => { T.rolls++; return 1 + Math.floor(T.rng() * 6); };
  T.d66 = () => { const r = T.d6(), w = T.d6(); return r * 10 + w; }; // dado rojo = decenas, blanco = unidades (1.6)
  T.twoD6 = () => T.d6() + T.d6();
  // ---- util ----
  const inRange = (spec, v) => {
    if (spec == null) return false;
    const m = /^(?:UNCERTAIN:\s*)?(\d+)(?:\.\.(\d+))?(?:\s*\(.*\))?$/.exec(String(spec)); if (!m) throw new Error('rango ilegible: ' + spec);
    const a = +m[1], b = m[2] ? +m[2] : a; return v >= a && v <= b;
  };
  T.load = d => { T.data = d; return T; };
  // ---- Fire Table (9.0-13.0) ----
  // col: índice 0..19 (columna de la tabla ya desplazada y acotada). Devuelve el nombre del resultado.
  T.fireResult = (colIdx, roll) => {
    const f = T.data.fire_table, key = f.columns[Math.max(0, Math.min(f.columns.length - 1, colIdx))];
    for (const [res, byCol] of Object.entries(f.rows_roll_ranges_by_column_index)) if (inRange(byCol[key], roll)) return res;
    // celda incierta: 81-100, 11..23 sin resultado impreso -> mejor lectura '-1 step'
    if (key === '81-100' && roll >= 11 && roll <= 23) return '-1 step';
    return null;
  };
  // Columna de la tabla para una fuerza de fuego de área (tras redondeo 1.4): primera col cuyo límite superior >= fuerza.
  T.areaColumn = strength => {
    const cols = T.data.fire_table.columns;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i]; const m = /^(\d+)(?:-(\d+))?(\+)?$/.exec(c);
      const lo = +m[1], hi = m[3] ? Infinity : (m[2] ? +m[2] : lo);
      if (strength >= lo && strength <= hi) return i;
    }
    return strength < 0 ? 0 : cols.length - 1;
  };
  // ---- Morale Table (17.2) ----
  T.moraleColumn = value => {
    const cols = T.data.morale_table.columns; // ['1 or less','2',...,'13+']
    if (value <= 1) return cols[0]; if (value >= 13) return cols[cols.length - 1]; return String(value);
  };
  T.moraleResult = (value, roll) => {
    const col = T.moraleColumn(value);
    for (const [res, byCol] of Object.entries(T.data.morale_table.rows_roll_ranges_by_column)) if (inRange(byCol[col], roll)) return res;
    return null;
  };
  // ---- Command Prep Table (6.9f) ----
  // type: 'Prep.Defense'|'Attack'|'Hasty Defense'|'Move'; weighted: turnos ponderados; rating: Command Prep + tamaño (1..9, tope 9)
  // Devuelve el valor mínimo de d66 para implementar o null si no puede implementarse.
  T.commandPrepTarget = (type, weighted, rating) => {
    const c = T.data.command_prep, hdr = c.op_sheet_type_row_for_column_selection[type];
    if (!hdr) throw new Error('tipo de Op Sheet desconocido: ' + type);
    let idx = -1; for (let i = 0; i < hdr.length; i++) if (hdr[i] <= weighted) idx = i;
    if (idx < 0) return null; // todavía no alcanza la primera columna
    const r = Math.max(1, Math.min(9, rating)); const row = c.rows_by_command_prep_plus_op_sheet_size[String(r)];
    return row ? row[idx] : null;
  };
  T.commandPrepRoll = (type, weighted, rating, roll = T.d66()) => {
    const need = T.commandPrepTarget(type, weighted, rating);
    return { need, roll, ok: need != null && roll >= need };
  };
  if (typeof module !== 'undefined') module.exports = T; else root.TCS = T;
})(typeof self !== 'undefined' ? self : this);
