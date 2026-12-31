// Línea de visión estándar (TCS 4.02, 8.0-8.3). Aproximación documentada: elevaciones extraídas del mapa (elev_*.json).
(function (root) {
  const L = {};
  const TREE_HEIGHT = 20; // 8.1h: el bosque suma 20 m
  const BLDG_HEIGHT = 5, VILL_HEIGHT = 10;   // Errata GD'42 (1 Aug 09), Terrain Chart: «Buildings are 5m high and Villages are 10m high»
  const ORCH_HEIGHT = 10;   // CC TEC: Orchard 10 m
  const H = t => t === 'woods' ? TREE_HEIGHT : t === 'orchard' ? ORCH_HEIGHT : t === 'buildings' ? BLDG_HEIGHT : t === 'village' ? VILL_HEIGHT : 0;
  // map: {center(id)->[x,y], elev(id)->m, terrain(id), at(x,y)->id (hex que contiene el punto), radius (px hex), smoke(id)->bool}
  L.heightOf = (terrain) => H(terrain);
  // Hexes cruzados por el segmento a->b (sin extremos), ordenados desde a, con su proyección t en [0,1]
  L.poc = (a, b, map, stepPx = 8) => {
    const A = map.center(a), B = map.center(b); const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy);
    const n = Math.max(2, Math.ceil(len / stepPx)), seen = new Set([a, b]), out = [];
    for (let i = 1; i < n; i++) {
      const x = A[0] + dx * i / n, y = A[1] + dy * i / n, id = map.at(x, y);
      if (!id || seen.has(id)) continue; seen.add(id);
      const C = map.center(id); const t = ((C[0] - A[0]) * dx + (C[1] - A[1]) * dy) / (len * len);
      out.push({ id, t });
    }
    return out;
  };
  // Distancia en hexes entre dos hexes (geometría del mapa: centros en cubo)
  L.hexDist = (a, b, map) => { const A = map.center(a), B = map.center(b), qa = A[0] / 81.358, qb = B[0] / 81.358, ra = A[1] / 93.96 - qa / 2, rb = B[1] / 93.96 - qb / 2, dq = qa - qb, dr = ra - rb; return Math.round((Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2); };
  // 8.1h/8.3b paso 3: altura que suma el PoC = la del elemento más alto que la LOS cruza o toca dentro del hex. Pueblos/ciudades: el hex entero; bosque y edificios sueltos: solo si la LOS toca un símbolo.
  L.featureHeight = (id, a, b, map) => {
    const t = map.terrain(id), TH = H(t); if (t === 'village') return TH; if (!(t === 'woods' || t === 'orchard' || t === 'buildings')) return 0; if (!map.symbolAt) return TH;
    if (!map.symbolMask || map.symbolMask(id) === null) return TH;   // sin datos de símbolos: el hex entero
    const A = map.center(a), B = map.center(b), C = map.center(id), dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy), R = 54.24;
    // tramo del segmento dentro del círculo circunscrito del hex y muestreo fino (0,5 px) con test exacto de punto-en-hexágono
    const fx = A[0] - C[0], fy = A[1] - C[1], qa = len * len, qb = 2 * (fx * dx + fy * dy), qc = fx * fx + fy * fy - (R + 0.5) * (R + 0.5), disc = qb * qb - 4 * qa * qc; if (disc < 0) return 0;
    const t0 = Math.max(0, (-qb - Math.sqrt(disc)) / (2 * qa)), t1 = Math.min(1, (-qb + Math.sqrt(disc)) / (2 * qa)), n = Math.max(1, Math.ceil((t1 - t0) * len / 0.5));
    for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, x = A[0] + dx * t, y = A[1] + dy * t, ax = Math.abs(x - C[0]), ay = Math.abs(y - C[1]); if (ay > R * 0.8660254 || ax * 0.8660254 + ay * 0.5 > R * 0.8660254) continue; if (map.symbolAt(id, x, y)) return TH; }
    return 0; };
  // 8.3b: retorna {clear, blocker}
  L.check = (a, b, map, opts = {}) => {
    if (a === b) return { clear: true };
    if (map.adjacent && map.adjacent(a, b)) return { clear: true, adjacent: true };           // 8.1d
    const ea = map.elev(a), eb = map.elev(b);
    const lowIsA = ea <= eb, eLow = lowIsA ? ea : eb, eHigh = lowIsA ? eb : ea;
    for (const p of L.poc(a, b, map)) {
      if (map.smoke && map.smoke(p.id)) return { clear: false, blocker: p.id, why: 'smoke' };   // 8.1b
      const lowHex = lowIsA ? a : b, tot = L.hexDist(a, b, map) || 1, tt = Math.min(1, L.hexDist(lowHex, p.id, map) / tot);   // 8.3b paso 4: columna de la LOS Grid = distancia en hexes desde el hex más bajo
      const lineElev = eLow + (eHigh - eLow) * tt;
      const ePoc = map.elev(p.id) + L.featureHeight(p.id, a, b, map) + (opts.extraHeight ? (opts.extraHeight(p.id) || 0) : 0);
      if (ePoc > lineElev) return { clear: false, blocker: p.id, ePoc, lineElev };
    }
    return { clear: true };
  };
  // 7.1: spotting básico por visibilidad (hexes) + LOS
  L.canSee = (a, b, map, visibility, dist, opts) => dist <= visibility && L.check(a, b, map, opts).clear;
  if (typeof module !== 'undefined') module.exports = L; else root.LOS = L;
})(typeof self !== 'undefined' ? self : this);
