// Moral (TCS 4.02, sección 17): Morale Check, Battalion Morale y Vehicle Morale.
(function (root) {
  const T = (typeof require !== 'undefined') ? require('./tables.js') : root.TCS;
  const M = {};
  // 17.2 Modificadores de la Morale Table (tabla p.3)
  M.MODS = { artyZone: 1, paralyzed: 1, night: 1, dugIn: -2, p2plus: -1, crossFire: 2, protectiveOrPartly: -1, sortie: 1, unassigned: 2 };
  M.modTotal = flags => Object.entries(flags || {}).reduce((s, [k, on]) => s + (on && k in M.MODS ? M.MODS[k] : 0), 0) + ((flags && flags.extra) || 0) - ((flags && flags.nightOff && flags.night) ? M.MODS.night : 0);   // BR 3.3a/3.3b: modificador de pila japonés y sin modificador nocturno
  // 17.2a: quien chequea = la unidad con PEOR morale (mayor total). units: [{printed, stepsLost}]
  M.checker = (units, bm) => units.reduce((w, u) => (u.printed + u.stepsLost + bm > w.printed + w.stepsLost + bm) ? u : w, units[0]);
  M.check = (units, bm, flags, roll) => {
    const w = M.checker(units, bm); let value = w.printed + w.stepsLost + bm + M.modTotal(flags); if (flags && flags.clamp0 && value < 0) value = 0;   // BR 3.3a: nivel final < 0 se trata como 0
    const r = roll == null ? T.d66() : roll;
    return { value, roll: r, result: T.moraleResult(value, r), checker: { uid: w.uid, name: w.name, printed: w.printed, stepsLost: w.stepsLost } };   /* instantánea, NO la unidad viva: el informe se guarda en st.lastMove y una referencia viva se desdoblaba al guardar/cargar (la copia conservaba brtHit y demás estados) */
  };
  // 17.1 Battalion Morale: estado por batallón {inf, other}. BM = inf + floor(other/3)
  M.bnNew = () => ({ inf: 0, other: 0, counted: 0 });
  M.bnValue = s => s.inf + Math.floor(s.other / 3);
  M.bnCasualty = (s, unit) => { if (unit.cat === 'inf') s.inf++; else s.other++; return M.bnValue(s); }; // 17.1a: Vehicles no cuentan (17.1c); el llamador no debe pasarlos
  // 17.1d: tirada horaria; d <= BM => BM-1 (quita 1 platoon o 3 otras)
  M.bnRecover = (s, d = T.d6()) => {
    const bm = M.bnValue(s); if (bm < 1 || d > bm) return { ok: false, bm };
    if (s.inf > 0) s.inf--; else s.other -= 3; return { ok: true, bm: M.bnValue(s) };
  };
  // 17.8 Vehicle Morale. f: {track:['circle'|'box1'|'box2'|'box3',...], used:0, vm:0, steps, stepsLost}
  M.vmNew = (track, steps) => ({ track: track.slice(), used: 0, vm: 0, steps, stepsLost: 0 });
  // Pierde un paso: coloca marcador en la primera casilla libre. rolls: dados para los tests. Devuelve {gained, tests:[{d,vm,fail}], failed}
  M.vmLoss = (f, dice = []) => {
    const slot = f.track[f.used]; if (slot === undefined) { f.stepsLost++; return { gained: 0, tests: [], failed: false, ignored: true }; } // 17.8f
    f.used++; let gained = 0;
    const m = /^box(\d)$/.exec(slot);
    if (m) { gained = +m[1]; if (f.stepsLost * 2 >= f.steps) gained *= 2; } // 17.8e: duplica si ya había perdido >= mitad de sus pasos
    f.stepsLost++; f.vm += gained; if (f.used >= f.track.length) f.used = 0;                    // 17.8a: pista llena -> se limpia, VM se conserva
    const tests = []; let failed = false;
    for (let i = 0; i < gained; i++) { const d = dice.length ? dice.shift() : T.d6(); const fail = d <= f.vm; tests.push({ d, vm: f.vm, fail }); if (fail) failed = true; } // 17.8b
    return { gained, tests, failed };
  };
  // 17.8d: recuperación horaria
  M.vmRecover = (f, d = T.d6()) => { if (f.vm > 0 && d <= f.vm) { f.vm--; return true; } return false; };
  if (typeof module !== 'undefined') module.exports = M; else root.MORALE = M;
})(typeof self !== 'undefined' ? self : this);
