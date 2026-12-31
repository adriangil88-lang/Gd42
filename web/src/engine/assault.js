// Asalto y Overrun (TCS 4.02, 22.0 y 23.0): reglas puras reutilizables por el motor de estado.
(function (root) {
  const S = {};
  // 22.0g: si ambos bandos tienen modificadores de terreno negativos, se cancelan hasta dejar el MENOR en 0
  S.cancelTerrain = (tA, tD) => { if (tA < 0 && tD < 0) { const m = Math.min(-tA, -tD); return { attacker: tA + m, defender: tD + m }; } return { attacker: tA, defender: tD }; };
  // 22.0 paso 6: orden de fuego
  // aSupp / dSupp: algún Suppressed/Paralyzed en el bando; devuelve 'attacker'|'defender'|'simultaneous'
  S.fireOrder = (aAnySupp, dAnySupp) => (!aAnySupp && dAnySupp) ? 'attacker' : (!dAnySupp && aAnySupp) ? 'defender' : 'simultaneous';
  // 22.0f: ignorar desplazamientos negativos que apliquen a ambos por igual (noche, ambos suppressed, humo, ...)
  S.dropCommonShifts = (a, d) => { const o = {}; for (const k of Object.keys(a)) { if (k in d && a[k] < 0 && a[k] === d[k]) continue; o[k] = a[k]; } return o; };
  // 22.0c: efecto de un nuevo resultado de moral durante rondas posteriores del mismo Asalto
  // state: 'normal'|'suppressed'|'paralyzed'; res: 'Suppressed'|'Paralyzed'|'SYR'|'Surrender'|'No Effect'
  S.roundMoraleOutcome = (state, res) => {
    if (res === 'Surrender') return { action: 'surrender' };
    if (res === 'SYR') return { action: 'syr', halfStepsIfParalyzed: state === 'paralyzed' };
    if (res === 'Suppressed') {
      if (state === 'normal') return { action: 'suppressed' };
      if (state === 'suppressed') return { action: 'syr_or_lose_step' };                 // a elección del propietario
      if (state === 'paralyzed') return { action: 'syr', halfSteps: true };              // SYR perdiendo la mitad de pasos (17.4)
    }
    if (res === 'Paralyzed') {
      if (state === 'paralyzed') return { action: 'surrender' };                         // 22.0c: otro Paralyzed => se rinde
      return { action: 'paralyzed' };
    }
    return { action: 'none' };
  };
  // 17.4 paso 1: mitad de pasos restantes (redondeo arriba) que pierde una unidad Paralyzed que hace SYR desde Assault
  S.paralyzedSyrLoss = steps => Math.ceil(steps / 2);
  // 22.0b / 23.0e / 17.5: quién puede disparar en Asalto/Overrun
  S.canFire = (u, kind) => {
    if (u.mounted === 'towed' || (u.cat === 'wpn' && u.mounted)) return false;
    if (u.type === 'mortar') return false;                                                // 22.0b: morteros nunca
    if (kind === 'overrun' && u.state === 'paralyzed') return false;                      // 23.0e
    if (u.cat === 'wpn' && u.mode !== 'fire') return false;                               // 22.0b: Weapons en Fire Mode (4.2: Weapons en Move Mode no disparan)
    return true;
  };
  // 23.0b: un hex que cuesta >3 MP no puede ser overrun
  S.canOverrun = (entryCost, exitCost, ma) => entryCost <= 3 && entryCost + exitCost <= ma;
  if (typeof module !== 'undefined') module.exports = S; else root.ASSAULT = S;
})(typeof self !== 'undefined' ? self : this);
