// Ronda 126 — ORÁCULO DE COBERTURA TOTAL del mapa BR (surgido de la mutación de datos de hexes.json: cambiar «woods»→«buildings» en hexes de borde SOBREVIVÍA a los 142 oráculos).
// Recalcula, para TODOS los hexes y lados, desde las fuentes crudas de data_games/br (grid, terrain_feat, rivers, roads, elev, airfield) con un método propio (vecinos por distancia euclídea, no por tabla redondeada)
// y exige igualdad exacta con web/assets/games/br/hexes.json y elev.json.
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..', '..'); const J = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const grid = J('data_games/br/grid.json').hexes, F = J('data_games/br/terrain_feat.json'), Rv = J('data_games/br/terrain_rivers.json'), Rd = J('data_games/br/terrain_roads.json'), El = J('data_games/br/terrain_elev.json'), AFd = J('data_games/br/terrain_airfield.json');
const HX = J('web/assets/games/br/hexes.json'), EV = J('web/assets/games/br/elev.json');
let n = 0, bad = 0; const seen = {}; const viol = (r, m) => { bad++; seen[r] = (seen[r] || 0) + 1; if (seen[r] <= 4) console.log('VIOLACIÓN', r, m); }; const chk = (r, m, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) viol(r, m + ' motor=' + JSON.stringify(g) + ' fuente=' + JSON.stringify(e)); };
const keys = Object.keys(grid).filter(k => !(grid[k][0] > 1960 && grid[k][1] < 700));   // fuera de juego: logo/leyenda
chk('H0', 'mismo conjunto de hexes', Object.keys(HX).sort(), keys.slice().sort()); chk('H0', 'elev.json mismo conjunto', Object.keys(EV).sort(), keys.slice().sort());
const edge = (a, b) => [a, b].sort().join('|'), RIV = new Set(Rv.river_edge), STR = new Set(Rv.stream_edge), ROAD = new Set(Rd.road_edges), JT = new Set(Rd.jtrail_edges), AF = new Set(AFd.airfield), HG = new Set(AFd.hangars);
const dx = 81.406, dy = 94.0, DIRS = { N: [0, -dy], S: [0, dy], NE: [dx, -dy / 2], SE: [dx, dy / 2], SW: [-dx, dy / 2], NW: [-dx, -dy / 2] };
const nbr = (k, d) => { const [x, y] = grid[k]; let best = null, bd = 1e9; for (const q of keys) { const e = Math.hypot(grid[q][0] - (x + DIRS[d][0]), grid[q][1] - (y + DIRS[d][1])); if (e < bd) { bd = e; best = q; } } return bd <= 2.5 ? best : null; };
const cls = k => { const v = F[k]; if (v.tan > 0.4) return 'ridge'; if (v.std < 14 && v.mean > 185) return 'clear'; return 'jungle'; };
for (const k of keys) { const h = HX[k], e = EV[k], c = cls(k);
  chk('H1', k + ' coordenadas', [h[0], h[1]], [+grid[k][0].toFixed(1), +grid[k][1].toFixed(1)]);
  const tt = AF.has(k) ? 'airfield' : HG.has(k) ? 'hangars' : c === 'jungle' ? 'woods' : 'clear'; chk('H2', k + ' tipo de terreno', h[2], tt);
  chk('H3', k + ' rasgos jungle/ridge', h[6], c === 'jungle' ? ['jungle'] : c === 'ridge' ? ['ridge'] : []);
  const adj = {}, sides = {}, roads = [], cont = [];
  for (const d of Object.keys(DIRS)) { const q = nbr(k, d); if (!q) continue; adj[d] = q; const ed = edge(k, q), f = []; if (RIV.has(ed)) f.push('river'); if (STR.has(ed)) f.push('stream'); if (ROAD.has(ed)) { f.push(JT.has(ed) ? 'jtrail' : 'trail'); roads.push(d); } if (f.length) sides[d] = f; if ((El[q] || 0) !== (El[k] || 0)) cont.push(d); }
  if (k === '16.09') sides.NE = ['jtrail']; if (k === '17.10') sides.SW = ['jtrail'];   // Log Bridge (BR 1.1a): anula el río en ese lado, queda sendero
  const fixSides = o => Object.fromEntries(Object.keys(o).sort().map(d => [d, o[d]])); chk('H4', k + ' vecinos', fixSides(h[5]), fixSides(adj)); chk('H5', k + ' rasgos de lado', fixSides(h[3]), fixSides(sides)); chk('H6', k + ' lados con camino', h[4].slice().sort(), roads.sort());
  chk('E1', k + ' altura = nivel×10 m', e[0], 10 * (El[k] || 0)); chk('E2', k + ' lados de curva de nivel', e[1].slice().sort(), cont.sort()); chk('E3', k + ' resto de campos elev', [e[2], e[3]], [[], 'l']); }
// simetría: si A tiene a B por la dirección d, B tiene a A por la opuesta, y el lado comparte rasgos de río/arroyo
const OPP = { N: 'S', S: 'N', NE: 'SW', SW: 'NE', SE: 'NW', NW: 'SE' };
for (const k of keys) for (const [d, q] of Object.entries(HX[k][5])) { n++; if (HX[q][5][OPP[d]] !== k) viol('S1', k + ' ' + d + ' no es simétrico'); const a = (HX[k][3][d] || []).filter(x => x === 'river' || x === 'stream').join(), b = (HX[q][3][OPP[d]] || []).filter(x => x === 'river' || x === 'stream').join(); if (a !== b) viol('S2', k + ' ' + d + ' río/arroyo asimétrico'); }
// dominios
const OK = new Set(['woods', 'clear', 'airfield', 'hangars']); for (const k of keys) { n++; if (!OK.has(HX[k][2])) viol('D1', k + ' tipo ' + HX[k][2]); }
// MUTACIONES: cada una debe producir violaciones; se aplican sobre copias en memoria re-ejecutando las mismas comparaciones mínimas
const mut = (name, f) => { const sv = JSON.stringify([HX, EV]); f(); let hit = 0; for (const k of keys) { const h = HX[k]; if (!OK.has(h[2])) hit++; } const H2 = h => h; const before = bad; const c = cls; let found = false;
  for (const k of keys) { const e = EV[k]; if (e[0] !== 10 * (El[k] || 0)) found = true; const tt = AF.has(k) ? 'airfield' : HG.has(k) ? 'hangars' : c(k) === 'jungle' ? 'woods' : 'clear'; if (HX[k][2] !== tt) found = true; if (JSON.stringify(Object.keys(HX[k][3]).sort()) !== JSON.stringify(Object.keys((() => { const s = {}; for (const d of Object.keys(DIRS)) { const q = HX[k][5][d]; if (!q) continue; const ed = edge(k, q); if (RIV.has(ed) || STR.has(ed) || ROAD.has(ed)) s[d] = 1; } if (k === '16.09') s.NE = 1; if (k === '17.10') s.SW = 1; return s; })()).sort())) found = true; }
  const [a, b] = JSON.parse(sv); for (const k of Object.keys(HX)) HX[k] = a[k]; for (const k of Object.keys(EV)) EV[k] = b[k]; n++; if (!found) viol('MUT', name + ' NO detectada'); };
mut('woods→buildings en 1.35', () => { HX['1.35'][2] = 'buildings'; }); mut('terreno clear↔woods', () => { const k = keys.find(q => HX[q][2] === 'clear' && !AF.has(q)); HX[k][2] = 'woods'; }); mut('altura +10', () => { EV[keys[50]][0] += 10; }); mut('río quitado', () => { const k = keys.find(q => Object.values(HX[q][3]).some(s => s.includes('river'))); const d = Object.keys(HX[k][3]).find(x => HX[k][3][x].includes('river')); delete HX[k][3][d]; });
console.log('LEDGER HX: la clasificación jungle/clear sale de umbrales sobre terrain_feat.json (tan>0.4 ridge; std<14 y media>185 claro) heredados de la extracción; este oráculo comprueba que hexes.json los refleja EXACTAMENTE, no la verdad del mapa (cubierta por br_terrain/br_elev/br_airfield con medición independiente).');
console.log('br_hexmap_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
