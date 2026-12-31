// Geometría de hexágonos GD'42: flat-top, dx=81.358, dy=93.96 en píxeles de allmaps.png (8349x6476).
const HEX = {
  DX: 81.358, DY: 93.96, W: 108.5, // ancho de vértice a vértice
  R: 54.25,                         // radio (vértice-centro)
  dirs: ['N', 'NE', 'SE', 'S', 'SW', 'NW'],
  data: null,
  async load(url) {
    const r = await fetch(url); this.data = await r.json(); return this.data;
  },
  // h = [x, y, terreno, hexsides, road_dirs, adjacent, features]
  px(id) { const h = this.data[id]; return h ? [h[0], h[1]] : null; },
  terrain(id) { const h = this.data[id]; return h ? h[2] : null; },
  neighbors(id) { const h = this.data[id]; return h ? Object.values(h[5]) : []; },
  neighborDir(id, dir) { const h = this.data[id]; return h ? h[5][dir] || null : null; },
  // Distancia en hexes entre dos ids usando coordenadas cúbicas derivadas de píxeles.
  cube(id) {
    const p = this.px(id); if (!p) return null;
    const q = Math.round(p[0] / this.DX);
    const r = Math.round((p[1] - (q % 2 ? 0 : 0)) / this.DY - q / 2);
    return { q, r, s: -q - r };
  },
  // Distancia exacta recorriendo la adyacencia (BFS). Más lento pero robusto en las costuras.
  dist(a, b, max = 80) {
    if (a === b) return 0;
    let seen = new Set([a]), fr = [a], d = 0;
    while (fr.length && d < max) {
      d++; const nx = [];
      for (const id of fr) for (const n of this.neighbors(id)) {
        if (seen.has(n)) continue;
        if (n === b) return d;
        seen.add(n); nx.push(n);
      }
      fr = nx;
    }
    return Infinity;
  },
  corners(x, y) {
    const out = []; for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; out.push([x + this.R * Math.cos(a), y + this.R * Math.sin(a)]); }
    return out;
  }
};
if (typeof module !== 'undefined') module.exports = HEX;
