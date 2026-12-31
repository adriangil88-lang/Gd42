// ORÁCULO Ronda 106: GD'42 bloque 25 «On-Map Artillery» (cajas NE/SE) + 2.1 Battalion Fire on-map (radio 5 hexes). Independiente: hexes esperados leídos de victory.json (entry_areas) y del texto de reglas.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const fs = require('fs'), A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js'), AM = require('../../web/src/engine/artmission.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types, VJ = require('../../web/assets/victory.json');
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, ok = (r, c, m) => { n++; if (!c) viol(r, m); };
const rules = JSON.stringify(JSON.parse(fs.readFileSync(__dirname + '/../../web/assets/rules.json', 'utf8')).docs[0]);
ok('T0', /may exit the map into the appropriate box/.test(rules) && /entry hex of the appropriate map edge/.test(rules) && /5 hex radius/.test(rules), 'el texto de reglas contiene las tres frases que se auditan');
const NE = VJ.entry_areas.NE, SE = VJ.entry_areas.SE; const art = 'de_art105_3';
const mk = (uid, hex, bat) => ({ uid, side: 'german', hex, steps: 3, stepsMax: 3, mode: 'fire', ty: UT[art], category: 'artillery_onmap', battery: bat, status: {}, ma: 4 });
const mkSt = us => ({ turn: '1000', day: 1, phase: 'action1', active: 'german', units: Object.fromEntries(us.map(u => [u.uid, u])), arty: { side: { german: { bats: [{ used: false }, { used: true }] }, soviet: { bats: [] } }, illum: {}, cont: [], missions: [] }, log: [] });
// E1: toda pieza en un hex NE puede salir a la caja NE; en SE a la SE; nunca a la otra
for (const [area, list, other] of [['NE', NE, 'SE'], ['SE', SE, 'NE']]) for (const h of list) { const st = mkSt([mk('a', h, 0)]); const r = A.exitArtillery(st, map, 'a'); ok('E1', r.ok && st.units.a.box === area && st.units.a.hex === null, `${h} debe salir a la caja ${area}: ${JSON.stringify(r)} ${st.units.a.box}`); }
// E2: hexes de borde que NO son zona NE/SE no pueden salir (todos los hexes del mapa)
const allowed = new Set([...NE, ...SE]); let rej = 0; for (const h of Object.keys(hx)) if (!allowed.has(h)) { const st = mkSt([mk('a', h, 0)]); if (!A.exitArtillery(st, map, 'a').ok) rej++; else viol('E2', h + ' no está en NE/SE y sale'); } n += Object.keys(hx).length - allowed.size; 
// E3: reentrada sólo por hexes de la MISMA caja
for (const [area, list, other] of [['NE', NE, SE], ['SE', SE, NE]]) { const h0 = list[0]; for (const h of list) { const st = mkSt([mk('a', h0, 0)]); A.exitArtillery(st, map, 'a'); const r = A.enterArtillery(st, map, 'a', h); ok('E3', r.ok && st.units.a.hex === h && st.units.a.box == null && st.units.a.mode === 'move' && st.units.a.status.moved, `reentrada ${area} por ${h}`); }
  for (const h of other) { const st = mkSt([mk('a', h0, 0)]); A.exitArtillery(st, map, 'a'); const r = A.enterArtillery(st, map, 'a', h); ok('E4', !r.ok && st.units.a.box === area && !st.units.a.hex, `caja ${area} no puede entrar por ${h} (otra zona)`); } }
// E5: batería que disparó (used) no reentra; hex interior tampoco
{ const st = mkSt([mk('a', NE[0], 1)]); A.exitArtillery(st, map, 'a'); ok('E5', !A.enterArtillery(st, map, 'a', NE[0]).ok, 'batería used no reentra'); const st2 = mkSt([mk('a', NE[0], 0)]); A.exitArtillery(st2, map, 'a'); ok('E5b', !A.enterArtillery(st2, map, 'a', Object.keys(hx).find(h => !allowed.has(h))).ok, 'hex interior no vale'); }
// E6: soviética no usa caja; unidad muerta/sin caja
{ const u = mk('s', NE[0], 0); u.side = 'soviet'; ok('E6', !A.exitArtillery(mkSt([u]), map, 's').ok, 'soviética no sale'); ok('E6b', !A.enterArtillery(mkSt([mk('a', NE[0], 0)]), map, 'a', NE[0]).ok, 'sin caja no entra'); }
// E7: disponibilidad: la pieza en caja se cuenta como activa a partir del turno siguiente (boxTurn)
{ const st = mkSt([mk('a', NE[0], 0)]); A.exitArtillery(st, map, 'a'); const b = { onmap: ['a'] }; ok('E7a', AM.firingOnmap(st, b).length === 0, 'el turno de salida no dispara'); st.turn = '1010'; ok('E7b', AM.firingOnmap(st, b).length === 1, 'turno siguiente disponible'); }
// R: 5-hex radius: independiente: cálculo de distancia por BFS sobre vecinos del mapa
const bfs = (a, r) => { const d = { [a]: 0 }, q = [a]; while (q.length) { const c = q.shift(); if (d[c] >= r) continue; for (const k of Object.values(hx[c][5])) if (hx[k] && d[k] === undefined) { d[k] = d[c] + 1; q.push(k); } } return d; };
const c0 = Object.keys(hx).find(h => h[0] === 'W' && Object.values(hx[h][5]).filter(q => hx[q]).length === 6); const d5 = bfs(c0, 5), d10 = bfs(c0, 10);
{ const near = Object.keys(d5), far = Object.keys(d10).filter(h => d10[h] === 10);
  ok('R1', AM.commonHex(map, [c0, near[3], near[9]], 5) === true, 'piezas a <=5 del centro: común existe');
  const e1 = far[0], e2 = far.find(h => bfs(e1, 10)[h] === undefined || bfs(e1, 10)[h] > 10) || null;
  const ax = Object.keys(d10).find(h => d10[h] === 10), bx = Object.keys(bfs(ax, 12)).find(h => bfs(ax, 12)[h] === 12);
  ok('R2', bx && AM.commonHex(map, [ax, bx], 5) === false, 'dos piezas a 12 hexes no tienen hex común a <=5 (máx 10 entre ambas)');
  const p = Object.keys(bfs(ax, 10)).find(h => bfs(ax, 10)[h] === 10); ok('R3', AM.commonHex(map, [ax, p], 5) === true, 'a 10 hexes: punto medio a 5 de ambos');
  const q = Object.keys(bfs(ax, 11)).find(h => bfs(ax, 11)[h] === 11); ok('R4', AM.commonHex(map, [ax, q], 5) === false, 'a 11 hexes: ninguno'); }
// P: colocación (AM.place) de Battalion Fire alemán con piezas on-map: radio 5 desde un hex común
{ const c = c0, far = Object.keys(bfs(c0, 12)).find(h => bfs(c0, 12)[h] === 12), near = Object.keys(d5).find(h => d5[h] === 4);
  const run = (h2, mm) => { const u1 = mk('p1', c, 'A'), u2 = mk('p2', h2, 'B'), st = mkSt([u1, u2]); const mkb = (nm, on) => ({ name: nm, kind: 'battery', mm, bn: 'I./Art', onmap: [on], marker: null });
    st.arty = { side: { german: { bats: { A: mkb('A', 'p1'), B: mkb('B', 'p2') }, ammo: { '105mm': { HE: 50, Smoke: 5, Illum: 5 } } }, soviet: { bats: {}, ammo: {} } }, illum: {}, cont: [], missions: [] };
    return AM.place(st, map, { side: 'german', type: 'HE', bats: ['A', 'B'], hex: c, preplanned: true }); };
  const rNear = run(near, 105), rFar = run(far, 105);
  ok('P1', rNear.ok === true || !/GD'42 2\.1/.test(rNear.why || ''), 'piezas a 4 hexes: no se rechaza por el radio: ' + JSON.stringify(rNear));
  ok('P2', rFar.ok === false && /2\.1/.test(rFar.why || ''), 'piezas a 12 hexes: se rechaza por el radio de 5: ' + JSON.stringify(rFar)); }
console.log(`art_box_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
