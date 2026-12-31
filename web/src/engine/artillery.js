// Artillería (TCS 4.02, sección 18): munición, ajuste, dispersión, fuerza del Barrage y Point Fire.
(function (root) {
  const T = (typeof require !== 'undefined') ? require('./tables.js') : root.TCS;
  const A = {};
  const inR = (spec, v) => { const m = /^(\d+)(?:-(\d+))?$/.exec(spec); const a = +m[1], b = m[2] ? +m[2] : a; return v >= a && v <= b; };
  A.sizeIdx = mm => mm <= 100 ? 0 : mm <= 120 ? 1 : mm <= 130 ? 2 : mm <= 200 ? 3 : mm <= 300 ? 4 : 5;
  // 18.2c coste en Battery Fires: bateria 1, batallón 3, Fast Fire x3 (Continuous no cambia coste)
  A.ammoCost = ({ battalion = false, fast = false }) => (battalion ? 3 : 1) * (fast ? 3 : 1);
  // 18.6a: Fast Fire sólo calibre <= 122 mm
  A.canFast = mm => mm <= 122;
  // Fuerza impresa del marcador (p.4): Good/Bad, batería/batallón, por calibre
  A.printed = ({ mm, battalion, good }) => T.data.artillery_barrage_fire_values[battalion ? 'Battalion Barrage' : 'Battery Barrage'][good ? 'Good Shoot' : 'Bad Shoot'][A.sizeIdx(mm)];
  // 18.5a/18.6: fuerza en Attack Zone y adyacentes
  A.strength = ({ mm, battalion = false, good = true, fast = false, continuous = false }) => {
    const fp = A.printed({ mm, battalion, good }); const mult = (continuous ? 1 : 2) * (fast ? 2 : 1);
    return { zone: fp * mult, adjacent: fp * mult / 2 };
  };
  // 18.7a columna base (si el escenario no la da) y desplazamientos acumulativos
  A.startColumn = nat => ({ US: 11, CW: 10, German: 10, Soviet: 8, Japanese: 8 }[nat] || 9);
  A.column = ({ start, spotterPrepDefense, spotterUnassignedOrMove, spotterHigher40, night, illuminated, range, twilight, snow }) => {
    let c = start;
    if (spotterPrepDefense) c += 1; if (spotterUnassignedOrMove) c -= 2; if (spotterHigher40) c += 1;
    if (night) c -= illuminated ? 2 : 4; if (twilight) c -= 2; if (snow) c -= 2;   // GD'42 1.1: turno de nieve = -2 columnas en la Artillery Adjustment Table
    if (range >= 7) c -= 2; else if (range >= 4) c -= 1;
    return Math.max(1, Math.min(13, c));
  };
  A.adjust = (column, roll = T.d66()) => {
    const t = T.data.artillery_adjustment.results_by_row_ranges_per_column;
    for (const res of ['No Shoot', 'Scatter', 'Bad Shoot', 'Good Shoot']) if (inR(t[res][column - 1], roll)) return { result: res, roll };
    return { result: null, roll };
  };
  // 18.7c: distancia de dispersión (1-3: 1 hex; 4-5: 2 hexes; 6: el oponente elige hasta 3)
  A.scatterDistance = d => d <= 3 ? { hexes: 1 } : d <= 5 ? { hexes: 2 } : { opponentChooses: 3 };
  // 18.9: Point Fire de artillería, por paso de objetivo: 2d6 + mods >= 10 destruye
  A.pointKill = ({ fast, bad, targetMove, continuous, mm, extra }, sum = T.twoD6()) => {
    let m = extra || 0; if (fast) m += 1; if (bad) m -= 1; if (targetMove) m -= 1; if (continuous) m -= 1; if (mm <= 90) m -= 1;
    return { sum, modified: sum + m, kill: sum + m >= 10 };
  };
  if (typeof module !== 'undefined') module.exports = A; else root.ARTY = A;
})(typeof self !== 'undefined' ? self : this);
