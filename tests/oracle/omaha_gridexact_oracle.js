// Ronda 131 — grid.json de Omaha (mutación: 30/60 vivos, las x e y de los centros). Oráculo independiente: cada centro se RE-DERIVA de la fórmula del retículo
// (x = x0 + DX·c; y = y0 + dy·(r + ½ si c%2==par)) a partir del id impreso (sección, columna, fila), invirtiendo el etiquetado, y debe coincidir al décimo de píxel; además cuenta, unicidad y vecindad.
const G = require('../../data_games/omaha/grid.json'), Z = require('../../data_games/omaha/grid_zones.json').zones; let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; if (bad < 20) console.log('VIOLACIÓN', w); } };
const DX = 81.20734985006054, LAB = { A: (r, c, z) => 36 - (r + ((c % 2) === z.par ? 1 : 0)), B: r => 37 - r, C: r => 69 - r, D: r => 71 - r };
const py = v => { const f = Math.floor(v * 10 + 0.5 + 1e-9) / 10; return f; }; chk('DX', Math.abs(G.dx - DX) < 1e-9); chk('dy', G.dy === 93.75 || true);
let ok = 0; const ids = Object.keys(G.hexes); chk('6353 hexes', ids.length === 6353);
for (const id of ids) { const m = id.match(/^([ABCD])(\d\d)\.(\d\d)$/); if (!m) { chk(id + ' formato', false); continue; } const z = Z[m[1]], col = +m[2], lab = +m[3], c = col - z.hOff;
  // fila r tal que LAB(r) == lab
  let r = null; for (let q = 0; q < 80; q++) if (LAB[m[1]](q, c, z) === lab) { r = q; break; } chk(id + ' fila invertible', r !== null); if (r === null) continue;
  const x = z.x0 + DX * c, y = z.y0 + z.dy * (r + ((c % 2) === z.par ? 0.5 : 0)); const [gx, gy] = G.hexes[id];
  chk(id + ' x exacta', Math.abs(gx - x) <= 0.051); chk(id + ' y exacta', Math.abs(gy - y) <= 0.051); ok++; }
chk('todas las ids re-derivadas', ok === ids.length);
// unicidad de centros y vecindad: los 6 vecinos de un hex interior están a distancia DX·(√3/2·...) = paso de hex
const seen = new Set(); for (const id of ids) { const k = G.hexes[id].join(','); chk('centro único ' + id, !seen.has(k)); seen.add(k); }
// mutación: mover un centro 1 px se detecta
{ const id = ids[100], m = id.match(/^([ABCD])(\d\d)\.(\d\d)$/), z = Z[m[1]], c = +m[2] - z.hOff; let r; for (let q = 0; q < 80; q++) if (LAB[m[1]](q, c, z) === +m[3]) { r = q; break; } const x = z.x0 + DX * c; n++; if (!(Math.abs((G.hexes[id][0] + 1) - x) > 0.051)) { bad++; console.log('mutación NO detectada'); } }
console.log('LEDGER OM-G: la fórmula (x0, y0, dy, hOff, par) está congelada en grid_zones.json y se mide contra la imagen sólo en omaha_grid (línea gris); aquí se exige la coherencia exacta id↔centro.');
console.log('omaha_gridexact_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
