// Humo (19.0) e Impulsos de Vehículos (20.2).
(function (root) {
  const X = {};
  // ---- Humo ----  st.smoke = { hex: {kind:'normal'|'barrage', level:1|2, owner, turn} }
  const water = t => t === 'water' || t === 'lake';
  // 19.1a: "Any number of Smoke markers can be in one hex": st.smoke[hex] = lista de marcadores {kind, level, owner, turn}. Un marcador heredado (objeto) se normaliza a lista.
  const list = (st, hex) => { const s = st.smoke; if (!s || !s[hex]) return []; if (!Array.isArray(s[hex])) s[hex] = [s[hex]]; return s[hex]; };
  const prune = (st, hex) => { if (st.smoke[hex] && !st.smoke[hex].length) delete st.smoke[hex]; };
  X.place = (st, hex, kind, owner, terrain, level = 2) => {
    if (water(terrain)) return false;                                   // 19.1b
    st.smoke = st.smoke || {}; const cur = list(st, hex);
    st.smoke[hex] = cur.concat([{ kind, level: kind === 'barrage' ? level : 1, owner, turn: st.turn }]);   // varios marcadores: sin efecto adicional (19.1a), pero cada uno se retira a su tiempo (19.2)
    return true;
  };
  X.markers = (st, hex) => list(st, hex);
  // 19.3b: los hexes adyacentes a un Smoke Barrage cuentan como que contienen humo normal.
  X.hasSmoke = (st, hex, map) => {
    if (list(st, hex).length) return true;
    return map.neighbors(hex).some(n => list(st, n.id).some(m => m.kind === 'barrage'));
  };
  X.blocksLOS = (st, hex, map) => X.hasSmoke(st, hex, map) || !!((typeof require !== 'undefined') ? require('./artmission.js') : root.ARTMISSION).inContZone(st, map, hex);   /* 8.1b + 18.6b */               // 19.1a (los extremos siempre ven hacia dentro/fuera: lo trata el llamador)
  X.entryCost = (st, hex, map) => X.hasSmoke(st, hex, map) ? 1 : 0;       // 19.1c (+1 MP; adyacente a barrage cuenta como humo)
  // 19.2: Clean Up: retira nivel 1, baja nivel 2 a 1.
  X.cleanup = st => { for (const h of Object.keys(st.smoke || {})) { st.smoke[h] = list(st, h).filter(m => !(m.kind === 'barrage' && m.level === 1)).map(m => m.kind === 'barrage' ? Object.assign({}, m, { level: 1 }) : m); prune(st, h); } };
  // Inicio de la Action Phase de 'side': retira su humo de mortero/IG del turno previo.
  X.startActionPhase = (st, side) => { for (const h of Object.keys(st.smoke || {})) { st.smoke[h] = list(st, h).filter(m => !(m.kind === 'normal' && m.owner === side)); prune(st, h); } };

  // ---- Impulsos de Vehículos ----
  X.IMPULSES = 3;
  X.newImpulses = ma => ({ left: X.IMPULSES, mpLeft: ma, ma, moved: 0 });
  // Un Impulso de movimiento = 1/3 del MA; dos consecutivos = 2/3, etc. (redondeo normal del total).
  X.movePoints = (imp, n = 1) => { const total = Math.round(imp.ma * n / X.IMPULSES); return Math.min(total, imp.mpLeft); };
  X.useMove = (imp, n = 1) => {
    if (imp.left < n) throw new Error('sin impulsos');
    const mp = n === 1 && imp.left === 1 ? imp.mpLeft : Math.min(imp.mpLeft, Math.round(imp.ma * n / X.IMPULSES));  // MP fraccionarios al último impulso
    imp.left -= n; imp.mpLeft -= mp; imp.moved += n; return mp;
  };
  X.useFireMode = imp => { if (imp.left < 1) throw new Error('sin impulsos'); imp.left--; };      // 20.2d: Fire Mode = un Impulso entero
  X.usePFA = imp => { if (imp.left < 1) throw new Error('sin impulsos'); imp.left--; };
  X.toMoveMode = () => 0;                                                                         // 20.2d: coste 0 MP
  // 20.2a: solo pilas de Vehículos (y montados); quien dispara SFA no puede.
  X.canImpulse = stack => stack.length > 0 && stack.every(u => u.isVehicle || (u.mounted && u.mountedOn)) && !stack.some(u => u.status && u.status.sfaFired);
  // 15.3i: al superar los MP de un impulso se considera un nuevo impulso a efectos de Overwatch.
  X.impulseIndex = (imp, mpSpent) => { const per = imp.ma / X.IMPULSES; return Math.min(X.IMPULSES, Math.floor((mpSpent - 1e-9) / per) + 1); };
  if (typeof module !== 'undefined') module.exports = X; else root.GDSmoke = X;
})(typeof self !== 'undefined' ? self : this);
