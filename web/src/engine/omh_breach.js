// Omaha: obstáculos de playa (OMH 2.4) y brechas del Shingle (OMH 2.5). Funciones puras.
(function (root) {
  const B = {};
  // 2.4a: un dado: 1-4 minas y alambre, 5 solo alambre, 6 sin obstáculo.
  B.testObstacle = d => d <= 4 ? 'mines+wire' : d === 5 ? 'wire' : 'clear';
  // 2.4c: limpiar alambre cuesta la mitad de la MA de la primera unidad que cruza (solo infantería). MA entera → redondeo hacia arriba (LEDGER: el libro no lo dice).
  B.wireClearCost = ma => Math.ceil(ma / 2);
  // 2.5a: las 4 condiciones simultáneas para abrir una brecha impresa.
  // s = { pbInRangeLOS: n, securityHexesOccupied: [bool...], usTankDist: n|null, germanMinDist: n|null }
  B.canOpenBreach = s => {
    const c = {
      noPillBox: s.pbInRangeLOS === 0,
      securityHexes: s.securityHexesOccupied.length > 0 ? s.securityHexesOccupied.every(Boolean) : null, // null: sin círculos amarillos localizados (LEDGER)
      usTankWithin3: s.usTankDist != null && s.usTankDist <= 3,
      noGermanWithin5: s.germanMinDist == null || s.germanMinDist > 5
    };
    const known = Object.values(c).filter(v => v !== null);
    return { ok: known.every(Boolean) && c.securityHexes !== null, conds: c };
  };
  // 2.5: una brecha deja pasar un contador de vehículo/carrier por turno.
  B.vehiclePassAllowed = (passedThisTurn) => passedThisTurn < 1;
  // Efecto de la brecha sobre el coste: las demás unidades cruzan sin el +2 MP del shingle.
  B.shingleCrossCost = (isVehicleOrCarrier, hasBreach) => isVehicleOrCarrier ? (hasBreach ? 0 : Infinity) : (hasBreach ? 0 : 2);
  // Variable Reinforcement Tablas 1/2: 1 dado, rangos por escenario (scenarios_main.json table1_d6/table2_d6).
  B.d6Table = (t, d) => { for (const k of Object.keys(t)) { const p = k.split('-').map(Number), a = p[0], b = p[p.length - 1]; if (d >= a && d <= b) return t[k]; } return null; };
  if (typeof module !== 'undefined') module.exports = B; else root.OMHBREACH = B;
})(typeof self !== 'undefined' ? self : this);
