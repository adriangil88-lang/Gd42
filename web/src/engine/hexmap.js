// Adaptador del mapa: centros, adyacencia, elevación, carreteras y lados para los módulos de LOS y movimiento.
(function (root) {
  const H = {};
  // hexes: assets/hexes.json {id:[x,y,terrain,hexsides,road_dirs,adjacent,features]}, elev: assets/elev.json {id:[elev,contour_sides,steep_sides,conf]}
  H.build = (hexes, elev, trees) => {
    const CELL = 110, grid = new Map(); const key = (cx, cy) => cx + ',' + cy;
    for (const id in hexes) { const h = hexes[id]; const k = key(Math.floor(h[0] / CELL), Math.floor(h[1] / CELL)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(id); }
    const map = {
      hexes, elev, elevData: elev,
      center: id => [hexes[id][0], hexes[id][1]],
      terrain: id => hexes[id][2],
      elevOf: id => (elev[id] ? elev[id][0] : 215),
      at(x, y) { // hex más cercano al punto (R hex = 54.25 px)
        const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); let best = null, bd = 1e12;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const id of grid.get(key(cx + i, cy + j)) || []) { const h = hexes[id], d = (h[0] - x) ** 2 + (h[1] - y) ** 2; if (d < bd) { bd = d; best = id; } }
        return bd <= 54.3 * 54.3 ? best : null;
      },
      // 8.1h: ¿hay un símbolo (árbol/edificio) del hex `id` en el punto (x,y)? null = sin datos de símbolos (se usa el hex entero)
      symbolMask(id) { const m = trees && trees.masks && trees.masks[id]; if (m === undefined || m === null) return null; if (!trees._dec) trees._dec = {}; let d = trees._dec[id]; if (d === undefined) { const b = BigInt('0x' + m), n = trees.nx * trees.ny; if (b === 0n) d = null; else { d = new Uint8Array(n); for (let k = 0; k < n; k++) d[k] = Number((b >> BigInt(k)) & 1n); } trees._dec[id] = d; } return d; },
      symbolAt(id, x, y) { const d = this.symbolMask(id); if (!d) return null; const h = hexes[id], C = trees.cell, i = Math.floor((x - (h[0] - trees.nx * C / 2)) / C), j = Math.floor((y - (h[1] - trees.ny * C / 2)) / C); if (i < 0 || j < 0 || i >= trees.nx || j >= trees.ny) return false; return d[j * trees.nx + i] === 1; },
      adjacent: (a, b) => !!hexes[a] && Object.values(hexes[a][5]).includes(b),
      neighbors(id) {
        const h = hexes[id], out = [];
        for (const [dir, nid] of Object.entries(h[5])) {
          if (!hexes[nid]) continue; const feats = h[3][dir] || [];
          const roadType = feats.includes('primary_road') ? 'primary' : feats.includes('secondary_road') ? 'secondary' : feats.includes('trail') ? 'trail' : feats.includes('jtrail') ? 'jtrail' : null;
          const sideFeatures = feats.filter(f => f === 'stream' || f === 'river');
          const e = elev[id], steep = e && e[2].includes(dir), contour = e && e[1].includes(dir);
          if (steep) sideFeatures.push('steep');
          out.push({ id: nid, dir, sideFeatures, roadType, solidContours: contour ? 1 : 0 });
        }
        return out;
      }
    };
    map.elev = id => map.elevOf(id); // alias para los.js (elev(id) -> metros)
    map.elevData = elev;
    return map;
  };
  if (typeof module !== 'undefined') module.exports = H; else root.HEXMAP = H;
})(typeof self !== 'undefined' ? self : this);
