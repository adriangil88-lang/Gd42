// Campos de minas (21.0), aviación (25.0) y noche/iluminación (26.0).
(function (root) {
  const T = (typeof require !== 'undefined') ? require('./tables.js') : root.TCS;
  const F = (typeof require !== 'undefined') ? require('./fire.js') : root.FIRE;
  const X = {};
  // ---- Minas ----
  X.MINE_AREA = 18; X.BREACH_AREA = 9; X.MINE_COST = 2; X.VEH_KILL = 8;
  // 21.0b: infantería a pie que entra -> Area Fire fuerza 18 (solo stacking). Devuelve {col, roll, result}.
  X.attackFoot = (stackMod = 0, roll = T.d66()) => X._area(X.MINE_AREA, stackMod, roll);
  X.attackBreach = (stackMod = 0, roll = T.d66()) => X._area(X.BREACH_AREA, stackMod, roll);  // 21.3c: columna 9
  X._area = (str, stackMod, roll) => { const col = T.areaColumn(str) + stackMod; return { col, roll, result: T.fireResult(col, roll) }; };
  // 21.0b: por cada paso con movimiento de vehículo: 2d6 >= 8 destruye.
  X.attackVehicleStep = (raw = T.twoD6()) => ({ raw, kill: raw >= X.VEH_KILL });
  // 21.1: Prepared Defense -> 1 mina por cada 2 pelotones de Infantería (abajo).
  X.minesFromPlatoons = n => Math.floor(n / 2);
  // 21.3a: solo infantería desmontada, ni Suppressed ni Paralyzed.
  X.canBreach = u => u.category === 'infantry' && !u.mounted && !u.status.suppressed && !u.status.paralyzed;
  // 21.2/21.3d: entrar cuesta +2 MP siempre; ataca solo al entrar, salvo hex con brecha (y nunca en SYR).
  X.entry = (hasBreach, isSYR) => ({ extraMP: X.MINE_COST, attacks: !hasBreach || !!isSYR, bottleneck: true });
  // ---- Aviación ----
  // 25.2 paso 5: número base según el objetivo; modificadores de la tabla.
  X.sortieBase = terr => terr === 'fullWoods' ? 7 : (terr === 'protective' || terr === 'partly') ? 5 : 3;
  X.sortieMods = f => (f.vehicle ? 1 : 0) + (f.moveMode ? 1 : 0) + (f.aa ? -1 : 0) + (f.noSpotter ? -1 : 0);
  X.sortieSuccess = (terr, f, raw = T.d6()) => {
    if (f.smoke || f.artyZone) return { raw, ok: false, auto: 'fail' };   // fallo automático en humo/Attack Zone
    const need = X.sortieBase(terr), mod = X.sortieMods(f);
    return { raw, mod, need, ok: raw + mod >= need };
  };
  // 25.1c: Point Kill 2d6 con modificadores.
  X.sortiePointMods = f => (f.protective ? -2 : 0) + (f.vehMove ? -1 : 0) + (f.def <= 2 ? 2 : 0) + (f.dugIn ? -1 : 0);
  X.sortiePoint = (killNumber, f, raw = T.twoD6()) => ({ raw, mod: X.sortiePointMods(f), kill: raw + X.sortiePointMods(f) >= killNumber });
  X.canSortie = turnKind => turnKind === 'Day';                     // 26: ni Dawn/Dusk/Twilight ni Noche
  X.sortiesFromOOA = (n, rng = T.d6) => n === '1D6' ? rng() : Number(n);  // llegadas "1D6 x Ju-87"
  X.canAAEngage = u => u.group === 'AA' && u.mode === 'fire' && !u.status.fired && !u.status.suppressed && !u.status.paralyzed;
  // ---- Noche / Illum ----
  X.ILLUM_R = { artillery: 5, mortar: 3 };
  X.illumPlace = (st, hex, kind, owner) => { (st.illum = st.illum || []).push({ hex, kind, owner, r: X.ILLUM_R[kind] }); };
  X.illumCleanupArty = st => { st.illum = (st.illum || []).filter(i => i.kind !== 'artillery'); };
  X.illumStartAction = (st, side) => { st.illum = (st.illum || []).filter(i => !(i.kind === 'mortar' && i.owner === side)); };
  // dist(a,b) -> hexes. 26.2d: hex iluminado si algún Illum lo cubre.
  X.isLit = (st, hex, dist) => (st.illum || []).some(i => dist(i.hex, hex) <= i.r);
  X.nightCanSee = (st, from, to, dist, kind) => {
    if (kind === 'Day' || kind === 'Dawn' || kind === 'Dusk' || kind === 'Twilight') return true;
    const d = dist(from, to);
    if (X.isLit(st, from, dist) && X.isLit(st, to, dist)) return true;   // ambos iluminados: cualquier rango
    return d <= 1;                                                          // 26.2d: no iluminado -> solo adyacente (la visibilidad base se aplica aparte)
  };
  X.nightMoraleRecoveryTurn = t => ['2000', '2200', '2400', '0200', '0400', '0600'].includes(t);  // 26.1d: turnos nocturnos PARES
  if (typeof module !== 'undefined') module.exports = X; else root.GDMines = X;
})(typeof self !== 'undefined' ? self : this);
