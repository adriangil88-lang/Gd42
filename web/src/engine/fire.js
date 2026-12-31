// Fuego Area y Point (TCS 4.02, secciones 9-12). Devuelve desglose completo para la interfaz.
(function (root) {
  const T = (typeof require !== 'undefined') ? require('./tables.js') : root.TCS;
  const F = {};
  const rangeIdx = r => r <= 5 ? r : (r <= 8 ? 6 : 7);               // columnas 0,1,2,3,4,5,6-8,9+
  const stackMod = n => { const rows = T.data.area_target_stacking.rows; for (const row of rows) { const m = /^(\d+)(?:-(\d+))?(\+)?$/.exec(row.steps); const lo = +m[1], hi = m[3] ? Infinity : (m[2] ? +m[2] : lo); if (n >= lo && n <= hi) return row; } return { mod: -3, star: true }; };
  const round = x => Math.floor(x + 0.5);                              // 1.4

  // firer: {cls:'inf'|'low'|'high'|'mortar', strength (ya con 9.1f/10.0b/11.1f aplicados), steps (Inf), range (hexes al objetivo)}
  // target: {terrain:'Billiard Table'|'Open'|'Partly Protective'|'Protective', posture:'Move'|'Fire'|'Dug In', steps, spotted, artyOrMortar, unspottedLT}
  // mods: {night,twilight,illuminated,roadMoving,smoke,artyZone,crossFire,firerSuppressed,allSuppressed,p2plus,artillery}
  F.area = (firers, target, mods = {}, roll) => {
    const log = []; let strength = 0, half = 0;
    for (const f of firers) {
      strength += f.strength;
      if (f.cls === 'inf') { if (f.range === 0) strength += f.steps * (f.pio ? 2 : 1); else if (f.range === 1) half += f.steps / 2; }  // 11.3d: rango 0 = +pasos; rango 1 = +½ de TODOS los pasos
    }
    strength = round(strength + half);   // 1.4: se redondea una sola vez, tras todas las modificaciones
    const base = T.areaColumn(strength);
    // 11.3a/9.3c terreno x postura (negrita si objetivo no spotted y algún firer LT)
    const useBold = !target.spotted && firers.some(f => f.cls !== 'mortar' && f.cls !== 'high');
    const cell = T.data.target_terrain_posture.rows[target.terrain][target.posture];
    const terr = mods.terrainOverride !== undefined ? mods.terrainOverride : (useBold ? cell[1] : cell[0]);
    // 11.3c alcance: el que MÁS favorece al defensor (menor)
    const rt = T.data.area_fire_range.rows, rkey = { inf: 'Inf', low: 'Low', high: 'High', mortar: 'Mortar' };
    const rng = Math.min(...firers.map(f => rt[rkey[f.cls]][rangeIdx(f.range)]));
    // 11.3e stacking (asterisco: solo Mortar/Artillería o ningún objetivo spotted)
    const st = stackMod(target.steps), unspottedOrIndirect = !target.spotted || target.artyOrMortar || firers.every(f => f.cls === 'mortar');
    const stackApplied = st.star && !unspottedOrIndirect ? 0 : st.mod;
    // otros modificadores
    let oth = 0; const art = mods.artillery;
    if (!art) { if (mods.night) oth -= 2; if (mods.illuminated || mods.twilight) oth -= 1; if (mods.smoke) oth -= 1; if (mods.artyZone) oth -= 2; }
    if (mods.roadMoving) oth += 2;
    if (mods.allSuppressed && !firers.every(f => f.range === 0)) oth -= 2;
    if (mods.p2plus && firers.some(f => f.cls !== 'mortar' && f.cls !== 'high')) oth -= 2;
    if (mods.firerSuppressed) oth -= 2;
    if (mods.crossFire) oth += 4;
    const net = terr + rng + stackApplied + oth;
    // 11.0: «Attacks adjusted to the left of the zero column have no effect»; a la derecha de 101+ se tira en 101+
    if (base + net < 0) return { kind: 'area', strength, baseCol: base, shifts: { terrain: terr, range: rng, stacking: stackApplied, other: oth, net }, col: 0, colLabel: '<0', roll: roll == null ? null : roll, result: 'No Effect', steps: 0, morale: false, offTable: true };
    const col = Math.max(0, Math.min(19, base + net));
    const r = roll == null ? T.d66() : roll;
    const result = T.fireResult(col, r);
    return { kind: 'area', strength, baseCol: base, shifts: { terrain: terr, range: rng, stacking: stackApplied, other: oth, net }, col, colLabel: T.data.fire_table.columns[col], roll: r, result, steps: stepsOf(result), morale: result !== 'No Effect' };
  };
  const stepsOf = res => { const m = /^-(\d+) step/.exec(res || ''); return m ? +m[1] : 0; };

  // Point Fire (12.0): pSteps = nº de PASOS que disparan; pStrengthMin = menor fuerza P entre firers; pDefBest = mejor P-defensa atacada
  F.pointColumnForSteps = n => {
    const lab = T.data.fire_table.headers.p_fire_steps_label_by_column, cols = T.data.fire_table.columns;
    let best = -1; // columna más baja cuya etiqueta contenga n
    cols.forEach((c, i) => { const l = lab[c]; if (!l) return; const m = /^(\d+)(?:-(\d+))?(\+)?$/.exec(l); const lo = +m[1], hi = m[3] ? Infinity : (m[2] ? +m[2] : lo); if (n >= lo && n <= hi) best = i; });
    return best;
  };
  const diffMod = d => d >= 3 ? 3 : d === 2 ? 2 : d === 1 ? 1 : d === 0 ? 0 : d === -1 ? -2 : d === -2 ? -4 : d === -3 ? -8 : d === -4 ? -12 : null; // null = no permitido
  F.point = (pSteps, pStrengthMin, pDefBest, target, rangeCat, mods = {}, roll) => {
    const base = F.pointColumnForSteps(pSteps); if (base < 0) throw new Error('pasos P-fire inválidos: ' + pSteps);
    const dm = diffMod(pStrengthMin - pDefBest); if (dm === null) return { kind: 'point', allowed: false };
    const cell = T.data.target_terrain_posture.rows[target.terrain][target.posture];
    const terr = (!target.spotted ? cell[1] : cell[0]);                // 12.1a (PFA exige spotted: 14.1a)
    const rng = T.data.point_fire_range.rows[rangeCat];
    let oth = 0; if (mods.night) oth -= 2; if (mods.illuminated || mods.twilight) oth -= 1; if (mods.smoke) oth -= 1; if (mods.artyZone) oth -= 2;
    if (mods.roadMoving) oth += 2; if (mods.allSuppressed) oth -= 2; if (mods.firerSuppressed) oth -= 2; if (mods.crossFire) oth += 4;
    const net = dm + terr + rng + oth; if (base + net < 0) return { kind: 'point', allowed: true, baseCol: base, shifts: { differential: dm, terrain: terr, range: rng, other: oth, net }, col: 0, colLabel: '<0', roll: roll == null ? null : roll, result: 'No Effect', kills: 0, offTable: true };   // 11.0 (misma Fire Table): a la izquierda de la columna 0 no hay efecto
    const col = Math.max(0, Math.min(19, base + net));
    const r = roll == null ? T.d66() : roll, result = T.fireResult(col, r);
    return { kind: 'point', allowed: true, baseCol: base, shifts: { differential: dm, terrain: terr, range: rng, other: oth, net }, col, colLabel: T.data.fire_table.columns[col], roll: r, result, kills: stepsOf(result) };
  };
  // 10.0f: asignación de pasos en Area Fire. units: [{id, steps, mounted}]; devuelve {first, defender, attacker}
  F.areaLossSplit = (n) => { if (n <= 0) return { first: 0, defender: 0, attacker: 0 }; const rest = n - 1; const d = round(rest / 2); return { first: 1, defender: d, attacker: rest - d }; };
  if (typeof module !== 'undefined') module.exports = F; else root.FIRE = F;
})(typeof self !== 'undefined' ? self : this);
