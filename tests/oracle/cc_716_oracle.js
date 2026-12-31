// Oráculo R154 — CC 3.4 Unidades de 716th Inf.: texto del libro ↔ motor (A.cc716Init, OP.cc716Dormant, A.move, OP.addUnits/create).
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '../..'); let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const PDF = '/home/claude/games_src/pdf/216dd0d9-CC_Rules_SP.pdf';
if (fs.existsSync(PDF)) { const T = cp.execFileSync('pdftotext', [PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).replace(/- /g, '').replace(/\s+/g, '');
  for (const q of ['cuatroescuadrasMG', 'atrincherada,sinórdenes', 'nopuedemoverseocolocarseenunahojadeoperaciones', 'adyacenteaella', 'seañadeinmediatamente']) chk(T.includes(q), 'texto 3.4 no contiene ' + q); }
const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/cc/' + f), 'utf8'));
const T = require(path.join(ROOT, 'web/src/engine/tables.js')); T.load(J('tables.json'));
const G = require(path.join(ROOT, 'web/src/engine/state.js')), A = require(path.join(ROOT, 'web/src/engine/actions.js')), Cl = require(path.join(ROOT, 'web/src/engine/clock.js')), H = require(path.join(ROOT, 'web/src/engine/hexmap.js')), OP = require(path.join(ROOT, 'web/src/engine/opsheet.js'));
Cl.config('cc'); const R = J('roster.json'), UT = J('unit_types.json'), map = H.build(J('hexes.json'), J('elev.json'));
const c = '29.28', nb = h => map.neighbors(h).map(e => e.id || e);
const mk = () => { const st = G.newGame(R, UT.types, '5.2', { seed: 1 }); A.bind(st); const us = Object.values(st.units), mgs = us.filter(u => /^716/.test(u.name)), gs = us.filter(u => u.side === 'german' && /^12SS/.test(u.formation || '') && u.category === 'infantry' && !/MG/.test(u.name));
  const far = nb(c)[0], two = nb(far).find(h => A.dist(map, h, c) === 2), g = gs[0], m = mgs[0]; m.hex = c; m.steps = 1; g.hex = two; g.mode = 'move'; g.mpUsed = 0; g.status = {}; g.assigned = true;
  st.opsheets = { german: [{ id: 's1', side: 'german', implemented: true, state: 'open', type: 'Attack', units: [g.uid] }], soviet: [] }; A.bind(st); return { st, g, m, far, mgs, gs }; };
{ const { st, g, m, far, mgs } = mk();
  chk(mgs.length === 4, 'escenario 5.2: cuatro MG de la 716 (' + mgs.length + ')');
  chk(m.status.dugIn === true && m.assigned === false, 'atrincherada y sin órdenes al empezar');
  m.mode = 'move'; m.mpUsed = 0; m.ma = 6; m.status = Object.assign({}, m.status); chk(A.move(st, map, m.uid, nb(c)[1]) === false && m.hex === c, 'no puede moverse mientras duerme'); m.mode = 'fire';
  chk(OP.cc716Dormant(m), 'dormida');
  const rr = OP.addUnits(st, st.opsheets.german[0], [m.uid]); chk(!rr.ok && !st.opsheets.german[0].units.includes(m.uid), 'no se puede colocar en una hoja mientras duerme');
  chk(A.move(st, map, g.uid, far) === true, 'la unidad 12ª SS mueve'); chk(m.cc716Woken === true && !OP.cc716Dormant(m), 'despierta al mover una 12ª SS adyacente');
  const sh = st.opsheets.german[0]; chk(sh.units.includes(m.uid) && (sh.joining || []).includes(m.uid), 'se añade inmediatamente a la hoja implementada de esa unidad'); chk(st.cc716Log && st.cc716Log[0].uid === m.uid && st.cc716Log[0].by === g.uid, 'registro del despertar'); }
{ const { st, g, m } = mk(); const to2 = nb(g.hex).find(h => h !== g.hex && A.dist(map, h, c) === 2); chk(!!to2, 'hay hex a dist 2'); chk(A.move(st, map, g.uid, to2) === true && g.hex === to2 && !m.cc716Woken, 'terminar a 2 hexes (no adyacente) no despierta'); }
{ const { st, g, m, far } = mk(); g.formation = '25PG'; g.name = 'x Inf'; chk(A.move(st, map, g.uid, far) === true && !m.cc716Woken, 'una unidad que no es de la 12ª SS no despierta'); }
{ const { st, g, m, far } = mk(); st.opsheets.german[0].implemented = false; A.move(st, map, g.uid, far); chk(m.cc716Woken === true && !st.opsheets.german[0].units.includes(m.uid), 'sin hoja implementada: despierta pero no hay hoja a la que añadirla'); }
{ const { st, mgs } = mk(); const u = mgs[0]; u.cc716Woken = true; chk(!OP.cc716Dormant(u), 'despierta es definitivo'); }
{ let ok = true; try { A.bind(null); A.bind({ units: null }); } catch (e) { ok = false; } chk(ok, 'A.bind(null) no lanza en CC (la interfaz llama a bind sin estado al cargar)'); }
Cl.config('gd42'); chk(!OP.cc716Dormant({ name: '716 MG' }), 'sólo en CC'); Cl.config('cc');
console.log('LEDGER 716: (1) «movido adyacente»: posición FINAL adyacente (no pasos intermedios); (2) «unidad de la 12ª SS» = formación 12SS*; (3) la unidad despierta sin hoja implementada queda sin órdenes hasta que se le asigne una hoja; (4) 5.2 tiene 4 MG, 5.3/5.7 4 MG en el CDB de Putot.');
console.log('cc_716_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
