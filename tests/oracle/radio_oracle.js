// ORÁCULO Ronda 109: GD'42 2.5 «German Radio Interception» + 1.4g(4) (Attack soviético = captura de UN pueblo VP alemán). Independiente: textos de rules.json, pueblos de victory.json, control fijado a mano.
const root = require('path').join(__dirname, '../..'); const fs = require('fs');
require(root + '/web/src/engine/tables.js').load(require(root + '/web/assets/tables.json'));
const OP = require(root + '/web/src/engine/opsheet.js'), H = require(root + '/web/src/engine/hexmap.js'), V = require(root + '/web/src/engine/victory.js'), AI = require(root + '/web/src/ai/ai.js'), L = require(root + '/web/src/ai/learn.js');
const vd = require(root + '/web/assets/victory.json'); V.load(vd); L.attach(AI, null);
const hx = require(root + '/web/assets/hexes.json'), el = require(root + '/web/assets/elev.json'); const map = H.build(hx, el); OP.map = map;
let n = 0, bad = 0; const seen = {}; const viol = (r, m) => { bad++; seen[r] = (seen[r] || 0) + 1; if (seen[r] <= 3) console.log('VIOL', r, m); }, ok = (r, c, m) => { n++; if (!c) viol(r, m); };
const rules = JSON.stringify(JSON.parse(fs.readFileSync(root + '/web/assets/rules.json', 'utf8')).docs[0]);
ok('T0', /must inform the German player of the name of the German controlled VP Village that is the objective/.test(rules) && /must entail the capture of ONE \(and only one\) German controlled VP Village/.test(rules) && /\(including pre-game\)/.test(rules), 'frases de reglas');
const ids = Object.keys(hx), towns = vd.towns, vpT = towns.filter(t => t.vp > 0);
const owners = t => V.villageHexes(map, t.hex);
const mkSt = (ctl, pregame) => { const st = { turn: '0900', day: 1, opsheets: {}, units: {}, command: true, mines: {}, control: ctl || {}, pregame: !!pregame }; const b = ids[300]; for (let i = 0; i < 2; i++) st.units['i' + i] = { uid: 'i' + i, side: 'soviet', hex: b, steps: 3, stepsMax: 5, category: 'infantry', mode: 'move', status: {}, moraleGroup: 'B' }; return st; };
const ctlOf = (t, who) => Object.fromEntries(owners(t).map(h => [h, who]));
const allGerman = () => Object.assign({}, ...vpT.map(t => ctlOf(t, 'german')));
// R1/R2: objetivo explícito, para CADA pueblo del mapa y cada estado de control
for (const t of towns) for (const who of ['german', 'soviet', null]) {
  const ctl = Object.assign(allGerman(), who ? ctlOf(t, who) : Object.fromEntries(owners(t).map(h => [h, undefined])));
  const st = mkSt(ctl); const r = OP.create(st, 'soviet', { type: 'Attack', uids: ['i0', 'i1'], objectives: [t.hex] }); if (!r.ok) { viol('R0-create', t.name + ' ' + r.why); continue; }
  const im = OP.implement(st, r.sheet); const valid = t.vp > 0 && V.townOwner(st, map, t.name) === 'german';
  const tag = `${t.name} vp${t.vp} control=${who}`;
  if (valid) { ok('R1-acepta', r.sheet.implemented === true && !(im && im.ok === false), tag + ': Attack válido no implementado'); ok('R1-anuncio', st.radio && st.radio.length === 1 && st.radio[0].village === t.name && st.radio[0].hex === t.hex, tag + ': anuncio ' + JSON.stringify(st.radio)); ok('R1-pend', (st.pendingRadio || []).length === 1, tag + ': sin pendiente para el popup'); }
  else { ok('R2-rechaza', r.sheet.implemented !== true && im && im.ok === false, tag + ': implementado con un objetivo que no es pueblo VP alemán'); ok('R2-sin-anuncio', !(st.radio && st.radio.length), tag + ': anuncio de un objetivo inválido'); ok('R2-sin-asignar', !st.units.i0.assigned, tag + ': unidades asignadas'); } }
// R2b: objetivo que no es pueblo
{ const st = mkSt(allGerman()); const r = OP.create(st, 'soviet', { type: 'Attack', uids: ['i0', 'i1'], objectives: [ids[5]] }); const im = OP.implement(st, r.sheet); ok('R2b', im && im.ok === false && !r.sheet.implemented, 'hex que no es pueblo'); }
// R3: sin objetivo: elige el jugador/IA entre candidatos alemanes VP; hook y valores por defecto
{ const ctl = allGerman(); const keep = vpT.slice(0, 5); for (const t of vpT) if (!keep.includes(t)) Object.assign(ctl, ctlOf(t, 'soviet'));
  let seenC = null; OP.chooseObjective = (st, sh, c) => { seenC = c; return c[c.length - 1]; };
  const st = mkSt(ctl); const r = OP.create(st, 'soviet', { type: 'Attack', uids: ['i0', 'i1'] }); OP.implement(st, r.sheet);
  ok('R3-cands', seenC && seenC.length === keep.length && seenC.every(c => keep.some(k => k.name === c.name && c.vp > 0)), 'candidatos = pueblos VP alemanes: ' + JSON.stringify((seenC || []).map(c => c.name)));
  ok('R3-orden', seenC && seenC.every((c, i) => i === 0 || seenC[i - 1].dist <= c.dist), 'candidatos por cercanía');
  ok('R3-elige', st.radio && seenC && st.radio[0].village === seenC[seenC.length - 1].name && r.sheet.objectives.length === 1 && r.sheet.objectives[0] === st.radio[0].hex, 'se anuncia lo elegido: ' + JSON.stringify(st.radio));
  OP.chooseObjective = () => ({ name: 'Inventado', hex: ids[7], vp: 9 }); const st2 = mkSt(ctl); const r2 = OP.create(st2, 'soviet', { type: 'Attack', uids: ['i0', 'i1'] }); OP.implement(st2, r2.sheet); ok('R3-no-inventa', keep.some(k => k.name === st2.radio[0].village), 'un hook no puede nombrar un pueblo que no sea candidato: ' + st2.radio[0].village);
  OP.chooseObjective = null; const st3 = mkSt(ctl); const r3 = OP.create(st3, 'soviet', { type: 'Attack', uids: ['i0', 'i1'] }); OP.implement(st3, r3.sheet); ok('R3-defecto', keep.some(k => k.name === st3.radio[0].village), 'sin hook: un candidato válido'); }
// R4: no anuncia para alemanes ni Hasty/Prepared; pre-game también anuncia
{ for (const [side, typ, exp] of [['german', 'Attack', 0], ['soviet', 'Hasty Defense', 0], ['soviet', 'Attack', 1]]) for (const pre of [false, true]) { const st = mkSt(allGerman(), pre); for (const u of Object.values(st.units)) u.side = side; const r = OP.create(st, side, { type: typ, uids: ['i0', 'i1'] }); if (!r.ok) continue; OP.implement(st, r.sheet); ok('R4', (st.radio || []).length === exp, `${side} ${typ} pre=${pre}: ${(st.radio || []).length}`); } }
// R5: cada implementación = un anuncio; el objetivo es único
{ const st = mkSt(allGerman()); const r = OP.create(st, 'soviet', { type: 'Attack', uids: ['i0', 'i1'] }); OP.implement(st, r.sheet); ok('R5', st.radio.length === 1 && r.sheet.objectives.length === 1, 'un anuncio y un objetivo'); const mm = OP.create(st, 'soviet', { type: 'Attack', uids: ['i0'], objectives: [vpT[0].hex, vpT[1].hex] }); ok('R5-dos', !mm.ok, '1.4g(4): ONE (and only one) village'); }
// R6: IA: objPick modula la elección (0 = más cercano, 1 = más VP) y está dentro de los candidatos
{ const c = [{ name: 'a', vp: 1, dist: 2 }, { name: 'b', vp: 3, dist: 15 }, { name: 'c', vp: 2, dist: 8 }]; const pick = w => { AI.sideW['soviet:2'] = Object.assign({}, AI.DEFAULT_W, { objPick: w }); return AI.pickObjective({}, 'soviet', 2, {}, c).name; };
  ok('R6-cerca', pick(0.05) === 'a', 'objPick bajo = más cercano: ' + pick(0.05)); ok('R6-vp', pick(1) === 'b', 'objPick alto = más VP: ' + pick(1)); AI.sideW = {}; ok('R6-aprende', 'objPick' in AI.DEFAULT_W && L.LIMITS.objPick, 'objPick en DEFAULT_W y LIMITS'); }
console.log(`radio_oracle: ${n} comprobaciones, ${bad} violaciones`, JSON.stringify(seen)); process.exit(bad ? 1 : 0);
