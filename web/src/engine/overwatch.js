// Overwatch (TCS 4.02, 15.0): elegibilidad y ciclos. La resolución del fuego usa fire.js.
(function (root) {
  const O = {};
  // trigger: 'move'|'fire'|'recovery'|'final' ; u: {mode,state,fired,type,cat,mounted,range (al hex del trigger)}
  O.canRespond = (u, trigger) => {
    if (u.state === 'suppressed' || u.state === 'paralyzed') return false;                 // 15.3a
    if (u.mounted) return false;                                                           // 9.1e
    if (u.mode !== 'fire' && !(u.vehicleSyrOnly)) return false;                            // 9.1c (excepción 15.2h Vehicle SYR)
    if (u.fired && (trigger === 'move' || trigger === 'fire') && u.range > 1 && u.type !== 'mg') return false; // 15.3b/15.3c
    if (u.type === 'mortar' && u.fired) return false;                                      // 15.2e: sólo las unidades NO mortero marcadas Fired disparan a Triggers de Recovery; un Mortar Fired nunca dispara OW (24.3b/17.7a)
    return true;                                                                           // recovery/final: Fired no importa para el resto (15.3b)
  };
  // 15.2f: Final OW solo desde el hex objetivo, alcance 1; 22.0 paso 2: Fired no importa; Mortars sí cuentan Fired (15.2e)
  O.canFinalOW = u => !(u.state === 'suppressed' || u.state === 'paralyzed') && !(u.type === 'mortar' && u.fired) && !u.mounted;
  // 15.3i: un stack no-phasing solo dispara una vez por Impulse a un stack de Vehicles en movimiento
  O.vehicleImpulseKey = (stackId, impulse, targetStackId) => `${stackId}|${impulse}|${targetStackId}`;
  O.canFireImpulse = (used, key) => !used.has(key);
  // 15.2c: respuesta a Trigger no adyacente desde terreno Protective/Partly Protective requiere LOS también al hex que deja
  O.needsLeavingHexLOS = (responderTerrain, distanceToTrigger) => distanceToTrigger > 1 && (responderTerrain === 'Protective' || responderTerrain === 'Partly Protective');
  // 15.1: ciclos
  O.CYCLES = { move: ['Trigger(A)', 'OWFire(B)', 'OWReturnFire(A)'], fire: ['OWFire(B)'], recovery: ['Recovery(A)', 'OWFire(B)'], final: ['Final(A)', 'OWFire(B)'] };
  if (typeof module !== 'undefined') module.exports = O; else root.OW = O;
})(typeof self !== 'undefined' ? self : this);
