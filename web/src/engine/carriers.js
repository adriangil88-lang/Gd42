// Portadores, remolques, morteros, cañones (TCS 24.0).
(function (root) {
  const T = (typeof require !== 'undefined') ? require('./tables.js') : root.TCS;
  const C = {};
  // 24.1a: capacidad de un Carrier (pasos Area o unidades remolcables).
  C.capacity = c => c.steps >= 2 ? { areaSteps: 5, tow: 2 } : { areaSteps: 3, tow: 1 };
  C.canCarry = (carrier, passengers) => {
    const cap = C.capacity(carrier);
    const tow = passengers.filter(p => p.towable), area = passengers.filter(p => !p.towable);
    if (tow.length && area.length) return false;                                  // no ambos a la vez
    if (tow.some(p => p.integratedCarrier) || area.some(p => p.integratedCarrier)) return false;
    return tow.length ? tow.length <= cap.tow : area.reduce((s, p) => s + p.steps, 0) <= cap.areaSteps;
  };
  // 24.1e: Vehículos como Carriers: por paso, P-def>=3 lleva 2 pasos Area; P-def 2 lleva 1; 1 no puede. No remolcan.
  C.vehicleCapacity = vehs => vehs.reduce((s, v) => s + v.steps * (v.pDef >= 3 ? 2 : v.pDef === 2 ? 1 : 0), 0);
  // 24.1b: montar = 3 MP al Carrier y 1 MP al pasajero; tow-only MA 2 para esto.
  C.mountCost = () => ({ carrier: 3, passenger: 1 });
  C.canMount = u => u.mode === 'move' && !u.status.suppressed && !u.status.paralyzed;
  // 24.1: el pasajero gasta MP proporcionalmente al MA del Carrier (MA 18 gasta 6 -> pasajero MA 6 gasta 2).
  C.passengerMP = (carrierMA, carrierSpent, passengerMA) => passengerMA * carrierSpent / carrierMA;
  C.canFireInAssault = u => !!u.mounted && u.category === 'infantry';              // 24.1c
  // 24.1d: pérdida de pasos del Carrier -> elimina pasos llevados (sin Morale Check).
  C.carrierLoss = (carrier, passengers, stepsLost) => {   // 10.0g: se elimina la MISMA PROPORCIÓN de pasos transportados (redondeo arriba); destruido ⇒ todos
    const n0 = carrier.steps + stepsLost, P = passengers.reduce((s, p) => s + p.steps, 0);
    return { passengerStepsLost: carrier.steps <= 0 ? P : Math.min(P, Math.ceil(P * stepsLost / n0)), towLost: carrier.steps <= 0 ? passengers.length : Math.max(0, C.capacity({ steps: n0 }).tow - C.capacity(carrier).tow) };
  };
  // 24.2b: tipo de objetivo de unidades con Carrier integrado.
  C.integratedTarget = (printed, moveMode, vehicleMove, tracked) => !moveMode || !vehicleMove ? printed : (tracked ? 'B-1' : 'B-0');
  C.integratedChangeModeCost = ma => ma / 2;                                         // 24.2d
  // 24.3a: observador de morteros según escalón.
  C.mortarObserver = (m, o) => !o.status.suppressed && !o.status.paralyzed && o.uid !== m.uid && (
    m.level === 'company' ? o.company === m.company && o.battalion === m.battalion && o.formation === m.formation :
    m.level === 'battalion' ? o.battalion === m.battalion && o.formation === m.formation :
    o.formation && m.formation && o.formation.split('/').slice(0, 3).join('/') === m.formation.split('/').slice(0, 3).join('/'));
  C.canFireSmoke = u => (u.group === 'Mtr' && u.caliberMm >= 80) || (u.group === 'IG' && u.caliberMm >= 100);   // 24.3c/24.5a
  // 24.4: AT en Area Fire: mitad del Point Fire (redondeo arriba), sumado primero.
  C.atAreaStrength = pf => Math.ceil(pf.reduce((a, b) => a + b, 0) / 2);
  // 24.5b: IG >=100 vs Point: rango máx 14; 8-14 mod -1.
  C.igPointMod = r => r > 14 ? null : (r >= 8 ? -1 : 0);
  // 24.6b: artillería on-map multi-paso: pasos × fuerza; sin ratings: <100 -> 4 (r14), 100-130 -> 6 (r24), 131+ -> 8 (r40).
  C.onMapStrength = (steps, printed) => steps * printed;
  C.defaultGun = mm => mm < 100 ? { fs: 4, range: 14 } : mm <= 130 ? { fs: 6, range: 24 } : { fs: 8, range: 40 };
  C.canBatteryMission = b => b.steps >= 2 && b.mode === 'fire' && !b.status.fired && !b.status.suppressed && !b.status.paralyzed;   // 24.6e
  if (typeof module !== 'undefined') module.exports = C; else root.GDCarriers = C;
})(typeof self !== 'undefined' ? self : this);
