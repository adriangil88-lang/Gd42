// Oráculo 4.0 «Holding Terrain Features»: control del pueblo entero (despejado de enemigos + ocupado/atravesado)
const V = require('../../web/src/engine/victory.js'), H = require('../../web/src/engine/hexmap.js'); const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), vd = require('../../web/assets/victory.json'); V.load(vd); const map = H.build(hx, el);
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
const towns = vd.towns.filter(t => V.villageHexes(map, t.hex).length >= 2);
for (const t of towns) { const g = V.villageHexes(map, t.hex); const tr = V.trackedHexes(map, vd, '4.1');
  for (const [pre, units, trail, expect] of [
    ['german', { s: ['soviet', g[0]] }, null, 'soviet'],                 // soviético ocupa un hex y no hay enemigos en el pueblo → todo el pueblo
    ['german', { s: ['soviet', g[0]], g: ['german', g[g.length - 1]] }, null, 'german'],     // ambos dentro → sin cambio
    ['german', {}, { soviet: [g[0]] }, 'soviet'],                        // lo atraviesa estando vacío
    ['soviet', { g: ['german', g[0]] }, { soviet: [g[g.length - 1]] }, 'soviet'],  // enemigo dentro: no cambia aunque pase
  ]) { if (g.length < 2 && expect === 'german') continue; const st = { units: {}, control: {}, trail: trail ? JSON.parse(JSON.stringify(trail)) : {} }; for (const h of g) st.control[h] = pre;
    for (const [k, [sd, h]] of Object.entries(units)) st.units[k] = { uid: k, side: sd, hex: h, steps: 2 }; V.updateControl(st, tr, map); n++;
    const want = (units.g && units.s) ? pre : (units.g && trail) ? 'german' : expect; const got = g.map(h => st.control[h]);
    if (got.some(x => x !== want)) viol('4.0-control', `${t.name}: esperado ${want} en todos los hexes, obtenido ${got.join(',')}`); } }
// ---- 4.0 «Para el control soviético debe existir además una conexión por carretera (primaria/secundaria) con una zona de entrada soviética libre de enemigos sobre la carretera o a 1 hex» ----
// Oráculo independiente: grafo de carreteras leído directamente de las hexsides crudas de hexes.json (sin hexmap.js); zonas NW/SW de victory.json.
{
  const A_ = require('../../web/src/engine/actions.js');
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const adj = {}; for (const id in hx) { adj[id] = []; for (const [d, nb] of Object.entries(hx[id][5])) { const f = hx[id][3][d] || []; if (f.includes('primary_road') || f.includes('secondary_road')) adj[id].push(nb); } }
  const village = h => hx[h][2] === 'village';
  const vgrp = h => { if (!village(h)) return [h]; const o = new Set([h]), q = [h]; while (q.length) { const c = q.pop(); for (const nb of Object.values(hx[c][5])) if (!o.has(nb) && village(nb)) { o.add(nb); q.push(nb); } } return [...o]; };
  const refConn = (units) => { const bad = new Set(); for (const u of units) if (u.side === 'german') { bad.add(u.hex); for (const nb of Object.values(hx[u.hex][5])) bad.add(nb); }
    const seen = new Set(), q = []; for (const a of ['NW', 'SW']) for (const h of vd.entry_areas[a]) if (!bad.has(h) && !seen.has(h)) { seen.add(h); q.push(h); }
    while (q.length) { const c = q.pop(); for (const nb of adj[c]) if (!seen.has(nb) && !bad.has(nb)) { seen.add(nb); q.push(nb); } } return seen; };
  const allT = vd.towns.filter(t => t.vp >= 0); const hexIds = Object.keys(hx);
  for (let it = 0; it < 150; it++) {
    const units = []; const nG = Math.floor(rnd() * 25); for (let i = 0; i < nG; i++) units.push({ side: 'german', hex: hexIds[Math.floor(rnd() * hexIds.length)] });
    const t = allT[Math.floor(rnd() * allT.length)], g = V.villageHexes(map, t.hex); const sv = g[Math.floor(rnd() * g.length)];
    // el soviético ocupa un hex del pueblo; ningún alemán dentro del pueblo (despejado)
    const us = units.filter(u => !g.includes(u.hex)); us.push({ side: 'soviet', hex: sv });
    const st = { units: {}, control: {}, trail: {} }; us.forEach((u, i) => st.units['u' + i] = { uid: 'u' + i, side: u.side, hex: u.hex, steps: 2 });
    for (const h of g) st.control[h] = 'german';
    V.updateControl(st, V.trackedHexes(map, vd, '4.1'), map); n++;
    const conn = refConn(us), linked = g.some(h => conn.has(h)) || !g.some(h => adj[h].length), want = linked ? 'soviet' : 'german', got = g.map(h => st.control[h]);
    if (got.some(x => x !== want)) viol('4.0-road', `${t.name}: conectado=${linked} esperado ${want}, obtenido ${got.join(',')}`);
    // pérdida de la conexión: si estaba en manos soviéticas y se corta, deja de controlarlo (ni alemán ni soviético)
    const st2 = { units: JSON.parse(JSON.stringify(st.units)), control: {}, trail: {} }; for (const h of g) st2.control[h] = 'soviet';
    V.updateControl(st2, V.trackedHexes(map, vd, '4.1'), map); n++;
    const got2 = g.map(h => st2.control[h]); const w2 = linked ? 'soviet' : undefined; if (got2.some(x => x !== w2)) viol('4.0-road-loss', `${t.name}: conectado=${linked}, control tras revisar ${got2.join(',')}`);
  }
  // exhaustivo: un alemán en cada hex vecino/a distancia 2 del pueblo (la carretera dentro del pueblo es la dibujada, sin saltos)
  for (const t of allT) { const g = V.villageHexes(map, t.hex); if (g.length < 2) continue; const ring = new Set(); for (const h of g) for (const nb of Object.values(hx[h][5])) { ring.add(nb); for (const n2 of Object.values(hx[nb][5])) ring.add(n2); }
    for (const e of ring) { if (g.includes(e)) continue; const us = [{ side: 'german', hex: e }, { side: 'soviet', hex: g[0] }];
      const st = { units: {}, control: {}, trail: {} }; us.forEach((u, i) => st.units['u' + i] = { uid: 'u' + i, side: u.side, hex: u.hex, steps: 2 }); for (const h of g) st.control[h] = 'german';
      V.updateControl(st, V.trackedHexes(map, vd, '4.1'), map); n++;
      const conn = refConn(us), linked = g.some(h => conn.has(h)) || !g.some(h => adj[h].length), want = linked ? 'soviet' : 'german';
      if (g.map(h => st.control[h]).some(x => x !== want)) viol('4.0-road-ring', `${t.name} con alemán en ${e}: esperado ${want}`); } }
  // «despejar y luego mover»: pasar por el pueblo con un enemigo dentro no cuenta; con el pueblo despejado, sí
  for (const t of towns.slice(0, 10)) { const g = V.villageHexes(map, t.hex); const st = { units: { e: { uid: 'e', side: 'german', hex: g[g.length - 1], steps: 2 } }, trail: {} }, u = { side: 'soviet' };
    A_.trailStep(st, map, u, g[0]); n++; if ((st.trail.soviet || []).length) viol('4.0-clear-then-move', `${t.name}: contó el paso con enemigos dentro`);
    st.units.e.steps = 0; A_.trailStep(st, map, u, g[0]); n++; if (!(st.trail.soviet || []).includes(g[0])) viol('4.0-clear-then-move', `${t.name}: no contó el paso con el pueblo despejado`); }
  // zonas de entrada: contra el borde del mapa por adyacencia (independiente de la imagen)
  const S_ = require('../../web/src/engine/state.js'); for (const a of ['NW', 'SW', 'NE', 'SE', 'N']) for (const h of S_.entryHexes(hx, a)) { n++; if (!vd.entry_areas[a].includes(h)) viol('27-entry', a + ' ' + h); const hs = hx[h][5]; const edge = Object.keys(hs).length < 6; if (!edge) viol('27-entry-borde', `${a} ${h} no está en el borde`); }
}
{ // el bosque de 4.8 (sin carreteras) se mantiene por ocupación (interpretación documentada)
  const f = V.extraHexes(map, '4.8'); const st = { units: { s: { uid: 's', side: 'soviet', hex: f[0], steps: 2 } }, control: {}, trail: {} }; V.updateControl(st, V.trackedHexes(map, vd, '4.8'), map);
  if (st.control[f[0]] !== 'soviet') { console.log('VIOL 4.8 bosque por ocupación'); process.exit(1); } console.log('control_oracle: bosque 4.8 por ocupación OK'); }
console.log(`control_oracle (4.0 carreteras): ${n} comprobaciones totales, ${bad} violaciones`); process.exit(bad ? 1 : 0);
