// AT Rolls (TCS 4.02, 16.0). Tirada 2d6 (suma); los modificadores se suman a la tirada; éxito si >= número base.
(function (root) {
  const T = (typeof require !== 'undefined') ? require('./tables.js') : root.TCS;
  const A = {};
  A.maxRolls = (attackerInfSteps, targetSteps) => Math.min(attackerInfSteps, targetSteps);           // 16.0
  A.base = (terrainClass, oneHexRange) => {
    const key = (terrainClass === 'Billiard Table' || terrainClass === 'Open') ? 'Billiard or Open' : terrainClass;
    const b = T.data.at_roll.base_number_2d6[key]; if (!b) throw new Error('terreno AT desconocido: ' + terrainClass);
    return oneHexRange ? b.one_hex_range : b.in_hex;
  };
  A.modifier = f => (f.smoke ? 1 : 0) + (f.stackedWithInfantry ? -3 : 0) + (f.firerSuppressed ? -2 : 0) + (f.artyZone ? -2 : 0) + (f.ccGerAT ? -2 : 0) + (f.ccPio ? 1 : 0)
    + (f.lowVisibility && !f.illuminated ? 1 : 0) + (f.roadMoving ? 1 : 0) + (f.targetBOrP1P2 ? 1 : 0);
  // Devuelve {raw, modified, need, kill, attackerStepLost}
  A.roll = (terrainClass, oneHexRange, flags, raw = T.twoD6()) => {
    const need = A.base(terrainClass, oneHexRange), modified = raw + A.modifier(flags || {});
    return { raw, modified, need, kill: modified >= need, attackerStepLost: raw <= 3 };                  // 16.1e: tirada original <= 3
  };
  if (typeof module !== 'undefined') module.exports = A; else root.ATROLL = A;
})(typeof self !== 'undefined' ? self : this);
