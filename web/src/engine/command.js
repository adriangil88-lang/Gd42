// Mando y Op Sheets (TCS 4.02, sección 6). Funciones puras sobre objetos simples.
// unit: {id, element: id de formación sujeta a Bn/Vehicle Morale o null, cat:'inf'|'wpn'|'veh'|'car', alive, fullBn:id|null}
// sheet: {type:'Prep.Defense'|'Attack'|'Hasty Defense'|'Move', units:[ids], weighted, implemented, state:'open'|'success'|'failure', prelim, reserves:[ids]}
(function (root) {
  const T = (typeof require !== 'undefined') ? require('./tables.js') : root.TCS;
  const C = {};
  const round = x => Math.floor(x + 0.5); // 1.4: .50 sube

  // 6.9b/6.9c Size: nº de Elements (formaciones distintas con moral) menos 1 si hay al menos un batallón entero.
  C.elements = (sheet, U) => new Set(sheet.units.map(id => U[id]).filter(u => u && u.alive !== false && u.element).map(u => u.element));
  C.hasWholeBn = (sheet, U, bnFull) => { // bnFull: {bnId: [unitIds vivos y ya eliminados]}; entero = todas las unidades del batallón no eliminadas están en la hoja
    const on = new Set(sheet.units);
    return Object.values(bnFull).some(ids => ids.length && ids.every(id => on.has(id)));
  };
  C.size = (sheet, U, bnFull, opts = {}) => {
    if (opts.ignoreSizeStaff) return 0; // GD'42 1.4b: el soviético ignora Size y Staff
    const n = C.elements(sheet, U).size, staff = C.hasWholeBn(sheet, U, bnFull) ? 1 : 0;
    return Math.max(0, n - staff);
  };
  // 6.9d marcas por turno (peor condición); 6.9e vehículos x3 (no Prep.Defense, solo Vehicles, no Carriers)
  C.marks = (sheet, U, ctx) => {
    const us = sheet.units.map(id => U[id]).filter(Boolean);
    let m = 3;
    if (us.some(u => u.assigned) || us.some(u => u.prelim) || ctx.night) m = Math.min(m, 2);
    if (us.some(u => u.firedOrFiredUpon)) m = Math.min(m, 1);
    const allVeh = us.length > 0 && us.every(u => u.cat === 'veh');
    if (allVeh && sheet.type !== 'Prep.Defense') m *= 3;
    return m;
  };
  // 6.9f: intento de implementación. rating = CPR + size.
  C.tryImplement = (sheet, cpr, size, roll) => T.commandPrepRoll(sheet.type, sheet.weighted, cpr + size, roll);
  // 6.14a Preliminary Instructions: se comprueba contra la fila Move
  C.tryPrelim = (sheet, cpr, size, roll) => T.commandPrepRoll('Move', sheet.weighted, cpr + size, roll);
  // 6.14d Die Roll Check (reservas/alternates): d6 >= CPR (sin Size); CPR >= 7 nunca
  C.dieRollCheck = (cpr, d = T.d6()) => cpr <= 6 && d >= cpr;
  // 6.7c límite de asignaciones: <=2 hojas (no cerradas), <=1 implementada, y no dos no implementadas del mismo tipo
  C.canAdd = (unitId, newSheet, sheets) => {
    const open = sheets.filter(s => s !== newSheet && s.state === 'open' && s.units.includes(unitId));
    if (open.length >= 2) return false;
    if (!newSheet.implemented && open.some(s => !s.implemented && s.type === newSheet.type)) return false;
    if (newSheet.implemented && open.some(s => s.implemented)) return false;
    return true;
  };
  // 6.13d: añadir unidades a una hoja NO implementada reduce proporcionalmente los Weighted Turns
  C.rescaleWeighted = (wt, oldSizeNoStaff, newSizeNoStaff) => round(wt * oldSizeNoStaff / newSizeNoStaff);
  // 6.14b: reservas no comprometidas <= 50 % de las unidades de la hoja
  C.reservesOverLimit = (sheet, uncommitted) => uncommitted.length / Math.max(1, sheet.units.length) > 0.5;
  // 6.11a/6.13a: una hoja implementada con unidades reasignadas pierde esas unidades
  C.implement = (sheet, sheets) => {
    sheet.implemented = true;
    for (const s of sheets) if (s !== sheet && s.implemented && s.state === 'open') s.units = s.units.filter(id => !sheet.units.includes(id));
  };
  if (typeof module !== 'undefined') module.exports = C; else root.CMD = C;
})(typeof self !== 'undefined' ? self : this);
