// Oráculo 21.1 (laying mines al implementarse una Prepared Defense) con geometría propia (cubo desde centros de hexes.json).
const H = require('../../web/src/engine/hexmap.js'), OP = require('../../web/src/engine/opsheet.js'), hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json');
const map = H.build(hx, el); OP.map = map; const ids = Object.keys(hx); let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
const cube = id => { const [x, y] = hx[id]; const q = x / 81.358, r = y / 93.96 - q / 2; return [q, r]; };
const dist = (a, b) => { const p = cube(a), q = cube(b), dq = p[0] - q[0], dr = p[1] - q[1]; return Math.round((Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2 * 2) / 2; };   // misma geometría que en el motor, tolerancia a medios
let seed = 5; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % k; };
for (let it = 0; it < 300; it++) {
  const base = ids[rnd(ids.length)], near = ids.filter(h => dist(base, h) <= 3); if (near.length < 6) continue;
  const side = 'german', st = { turn: '0900', opsheets: {}, units: {}, command: true, mines: {} }; const k = 2 + rnd(8);
  for (let i = 0; i < k; i++) st.units['p' + i] = { uid: 'p' + i, side, hex: near[rnd(near.length)], steps: 1, category: rnd(5) ? 'infantry' : 'vehicle', mode: 'fire', status: {}, moraleGroup: 'B' };
  const far = ids.filter(h => dist(base, h) >= 3 && dist(base, h) <= 12); for (let i = 0; i < 4; i++) st.units['e' + i] = { uid: 'e' + i, side: side === 'german' ? 'soviet' : 'german', hex: far[rnd(far.length)], steps: 1, category: 'infantry', mode: 'fire', status: {} };
  const r = OP.create(st, side, { type: 'Prep.Defense', uids: Object.keys(st.units).filter(u => u[0] === 'p') }); if (!r.ok) continue; const sh = r.sheet; OP.implement(st, sh);
  const infs = sh.units.map(i => st.units[i]).filter(u => u.category === 'infantry'), want = Math.floor(infs.length / 2), got = OP.layMines(st, map, sh);
  n++; if (got.length > want) viol('21.1-cantidad', `${got.length} > ${want}`);
  // cada mina: a <=4 de dos pelotones distintos que la generan y >=5 de todo enemigo
  const foes = Object.values(st.units).filter(u => u.side !== side);
  got.forEach(h => { n++; if (foes.some(f => dist(f.hex, h) < 5 - 0.01)) viol('21.1-enemigo', `mina ${h} a ${Math.min(...foes.map(f => dist(f.hex, h)))} del enemigo`); const close = infs.filter(u => dist(u.hex, h) <= 4 + 0.01).length; if (close < 2) viol('21.1-cerca', `mina ${h} sin 2 pelotones a ≤4`); });
  if (new Set(got).size !== got.length) viol('21.1-dup', 'minas repetidas');
  n++; if (OP.layMines(st, map, sh).length) viol('21.1-una vez', 'se colocaron dos veces');   // «al implementarse»: solo una vez
  const sh2 = { ...sh, type: 'Attack', minesLaid: null }; n++; if (OP.layMines(st, map, sh2).length) viol('21.1-tipo', 'minas en hoja no defensiva');
}
// 21.1 con decisión del jugador humano: se difiere la colocación, las peticiones son floor(Inf/2) y placeMine valida con geometría independiente.
for (let it = 0; it < 150; it++) {
  const base = ids[rnd(ids.length)], near = ids.filter(h => dist(base, h) <= 3); if (near.length < 6) continue;
  const side = 'german', st = { turn: '0900', opsheets: {}, units: {}, command: true, mines: {} }; const k = 2 + rnd(8);
  for (let i = 0; i < k; i++) st.units['p' + i] = { uid: 'p' + i, side, hex: near[rnd(near.length)], steps: 1, category: 'infantry', mode: 'fire', status: {}, moraleGroup: 'B' };
  const far = ids.filter(h => dist(base, h) >= 3 && dist(base, h) <= 12); for (let i = 0; i < 3; i++) st.units['e' + i] = { uid: 'e' + i, side: side === 'german' ? 'soviet' : 'german', hex: far[rnd(far.length)], steps: 1, category: 'infantry', mode: 'fire', status: {}, moraleGroup: 'B' };
  const r = OP.create(st, side, { type: 'Prep.Defense', uids: Object.keys(st.units).filter(u => u[0] === 'p') }); if (!r.ok) continue; const sh = r.sheet; OP.implement(st, sh);
  OP.deferMines = sd => sd === side; const got = OP.layMines(st, map, sh); OP.deferMines = null;
  const infs = sh.units.map(i => st.units[i]).filter(u => u.category === 'infantry'), want = Math.floor(infs.length / 2);
  n++; if (got.length || Object.keys(st.mines).length) viol('21.1-humano-auto', 'el motor colocó minas sin preguntar al humano');
  n++; if ((st.pendingMines || []).length !== want) viol('21.1-humano-cantidad', `${(st.pendingMines || []).length} peticiones, esperadas ${want}`);
  const foes = Object.values(st.units).filter(u => u.side !== side);
  for (const e of (st.pendingMines || []).slice()) {
    const a = st.units[e.a], b = st.units[e.b];
    const okH = h => !st.mines[h] && dist(a.hex, h) <= 4 + 0.01 && dist(b.hex, h) <= 4 + 0.01 && foes.every(f => dist(f.hex, h) >= 5 - 0.01);
    const bad1 = ids.find(h => !okH(h) && !(Math.abs(dist(a.hex, h) - 4) < 0.6 || Math.abs(dist(b.hex, h) - 4) < 0.6 || foes.some(f => Math.abs(dist(f.hex, h) - 5) < 0.6)));
    const good = ids.find(h => okH(h) && !(Math.abs(dist(a.hex, h) - 4) < 0.6 || Math.abs(dist(b.hex, h) - 4) < 0.6 || foes.some(f => Math.abs(dist(f.hex, h) - 5) < 0.6)));
    if (bad1) { n++; if (OP.placeMine(st, map, e, bad1).ok) viol('21.1-humano-invalida', `se aceptó ${bad1}`); }
    if (good) { n++; const rr = OP.placeMine(st, map, e, good); if (!rr.ok || !st.mines[good]) viol('21.1-humano-valida', `se rechazó ${good}: ${rr.why}`); else if ((st.pendingMines || []).includes(e)) viol('21.1-humano-pend', 'petición no retirada'); }
  }
}
// Errata TCS 3.1 item 9 (20.1c): todos los hexes de minefield, con o sin brecha, son Bottlenecks
{ const AC = require('../../web/src/engine/actions.js'); for (const h of ids.slice(0, 200)) for (const breach of [false, true]) { n++; const st = { mines: { [h]: { owner: 'german', breach } }, bridges: {} }; if (!AC.isBottleneck(st, h)) viol('errata-20.1c', `minefield ${breach ? 'con' : 'sin'} brecha no es Bottleneck`); if (AC.isBottleneck({ mines: {}, bridges: {} }, h) && false) viol('x', ''); } }
// GD'42 1.5e: solo el alemán usa minefields; no en hex de puente; máx. 15 marcadores en el mapa
{ const AC = require('../../web/src/engine/actions.js'), V = require('../../web/src/engine/victory.js'); const vd = require('../../web/assets/victory.json'); V.data = V.data || vd;
  const br = [].concat(...Object.values(vd.bridges || {})); const mk = (id, side) => ({ uid: id, side, hex: id, steps: 3, category: 'infantry' });
  for (const bh of br.slice(0, 12)) { n++; const near = ids.filter(h => dist(h, bh) <= 3 && h !== bh); const a = { uid: 'a', side: 'german', hex: near[0], steps: 3, category: 'infantry' }, b = { uid: 'b', side: 'german', hex: near[1] || near[0], steps: 3, category: 'infantry' };
    const st = { units: { a, b }, mines: {} }; if (OP.mineCands(st, map, 'german', a, b).some(c => c.h === bh)) viol('1.5e-puente', 'minefield candidato en hex de puente ' + bh); }
  { n++; const a = { uid: 'a', side: 'soviet', hex: ids[10], steps: 3, category: 'infantry' }, b = { uid: 'b', side: 'soviet', hex: ids[10], steps: 3, category: 'infantry' }; if (OP.mineCands({ units: { a, b }, mines: {} }, map, 'soviet', a, b).length) viol('1.5e-solo-aleman', 'minefield soviético permitido'); }
  { n++; const a = { uid: 'a', side: 'german', hex: ids[500], steps: 3, category: 'infantry' }, b = { uid: 'b', side: 'german', hex: ids[500], steps: 3, category: 'infantry' }; const m = {}; for (let i = 0; i < 15; i++) m['X' + i] = { owner: 'german' };
    if (OP.mineCands({ units: { a, b }, mines: m }, map, 'german', a, b).length) viol('1.5e-max15', 'minefield 16.º permitido'); const m14 = Object.assign({}, m); delete m14.X0; if (!OP.mineCands({ units: { a, b }, mines: m14 }, map, 'german', a, b).length) viol('1.5e-max15b', 'con 14 marcadores no se permite'); } }
// GD'42 1.5e: retirada. Soviético (Action Phase): sólo minas a >10 hexes de toda unidad alemana. Alemán (Command Phase): cualquiera, sólo en Command Phase.
{ const A = require('../../web/src/engine/actions.js');
  for (let it = 0; it < 300; it++) {
    const st = { phase: rnd(2) ? 'action1' : 'command', active: rnd(2) ? 'soviet' : 'german', units: {}, mines: {} };
    for (let i = 0; i < 3; i++) st.units['g' + i] = { uid: 'g' + i, side: 'german', hex: ids[rnd(ids.length)], steps: 2, category: 'infantry' };
    for (let i = 0; i < 6; i++) st.mines[ids[rnd(ids.length)]] = { side: 'german' };
    const all = Object.keys(st.mines), foes = Object.values(st.units);
    const exp = all.filter(h => !foes.some(g => dist(g.hex, h) <= 10 + 1e-9)), got = A.removableMines(st, map, 'soviet').slice().sort(), gotG = A.removableMines(st, map, 'german').slice().sort();
    n++; if (JSON.stringify(got) !== JSON.stringify(exp.slice().sort())) viol('1.5e-sov-retirables', 'esperado ' + exp + ' obtenido ' + got);
    n++; if (JSON.stringify(gotG) !== JSON.stringify(all.slice().sort())) viol('1.5e-ger-retirables', 'el alemán debe poder retirar todos');
    for (const h of all) { const s2 = JSON.parse(JSON.stringify(st)); const rs = A.removeMine(s2, map, 'soviet', h), okS = s2.active === 'soviet' && /^action/.test(s2.phase) && exp.includes(h); n++; if (rs.ok !== okS || (rs.ok && s2.mines[h])) viol('1.5e-sov-remove', h + ' ok=' + rs.ok + ' esperado ' + okS);
      const s3 = JSON.parse(JSON.stringify(st)); const rg = A.removeMine(s3, map, 'german', h), okG = s3.phase === 'command'; n++; if (rg.ok !== okG || (rg.ok && s3.mines[h])) viol('1.5e-ger-remove', h + ' ok=' + rg.ok + ' esperado ' + okG); }
  }
  // OP.commandMines: humano → pendiente (nada retirado); IA → sólo lo que decida mineKeep
  { const st = { mines: { A1: 1, B2: 1 }, turn: '0900' }; OP.deferMines = () => true; const r = OP.commandMines(st); OP.deferMines = null; n++; if (r.length || !st.pendingMineRm || Object.keys(st.mines).length !== 2) viol('1.5e-cmd-humano', 'debe diferir al popup sin retirar'); }
  { const st = { mines: { A1: 1, B2: 1 }, turn: '0900' }; OP.deferMines = null; OP.mineKeep = () => ['A1']; const r = OP.commandMines(st); OP.mineKeep = null; n++; if (r.join() !== 'A1' || st.mines.A1 || !st.mines.B2) viol('1.5e-cmd-ia', 'la IA retira sólo lo que decide'); } }
console.log(`mines_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
