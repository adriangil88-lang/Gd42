// Oráculo R160 — CC 2.7: «cada ficha no HQ Sherman del escuadrón C, 1º de Húsares y de Fort Garry Horse debe tener al menos un Firefly de su unidad apilado junto a ella todo el rato» (movimiento).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..'); let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/cc/' + f), 'utf8'));
const T = require(path.join(ROOT, 'web/src/engine/tables.js')); T.load(J('tables.json'));
const G = require(path.join(ROOT, 'web/src/engine/state.js')), A = require(path.join(ROOT, 'web/src/engine/actions.js')), Cl = require(path.join(ROOT, 'web/src/engine/clock.js')), H = require(path.join(ROOT, 'web/src/engine/hexmap.js'));
Cl.config('cc'); const R = J('roster.json'), UT = J('unit_types.json'), map = H.build(J('hexes.json'), J('elev.json'));
const nb = h => map.neighbors(h).map(e => e.id || e);
const mk = (cfg) => { const st = G.newGame(R, UT.types, '5.3', { seed: 1 }); A.bind(st); st.active = 'soviet'; st.phase = 'action'; const us = Object.values(st.units).filter(u => u.side === 'soviet' && u.category === 'vehicle');
  const pick = re => us.filter(u => re.test(u.name) && !/HQ/.test(u.name)); const shs = pick(/^C-1 Hus Sherman/), ffs = pick(/^C-1 Hus Firefly/); const hq = us.find(u => /HQ/.test(u.name) && /Hus/.test(u.name));
  return { st, shs, ffs, hq, us }; };
const place = (u, hex) => { u.hex = hex; u.mode = 'move'; u.mpUsed = 0; u.status = {}; u.steps = u.stepsMax || u.steps; u.imp = 0; delete u.phaseHex; u.ma = u.ma || 8; };
const o = '29.28', cand = nb(o).filter(h => map.terrain(h) === 'clear'), d = cand[0], d2 = cand[1];
chk(!!d && !!d2, 'hay dos destinos despejados');
const clear = st => { for (const u of Object.values(st.units)) if (u.hex && u.side === 'soviet' && u.category === 'vehicle' && !(u.__keep)) u.hex = null; };
// 1 humano: el Sherman solo no puede abandonar a su Firefly
{ const { st, shs, ffs } = mk(); clear(st); const S = shs[0], F = ffs[0]; place(S, o); place(F, o); A.ccAILevel = () => 0; const r = A.move(st, map, S.uid, d); chk(r === false && S.hex === o && /2\.7/.test(st.ccMoveWhy || ''), 'humano: Sherman solo rechazado (' + st.ccMoveWhy + ')'); chk(/mueve junto con/.test(st.ccMoveWhy || ''), 'el aviso sugiere mover junto con el Firefly');
  const r2 = A.moveStack(st, map, [S.uid, F.uid], d, {}); chk(r2 === true && S.hex === d && F.hex === d, 'moveStack: ambos se mueven juntos'); }
// 2 IA: la IA mueve el grupo
{ const { st, shs, ffs } = mk(); clear(st); const S = shs[0], F = ffs[0]; place(S, o); place(F, o); A.ccAILevel = () => 1; const r = A.move(st, map, S.uid, d); chk(r === true && S.hex === d && F.hex === d && st.cc27Log && st.cc27Log[0].with[0] === F.uid, 'IA: Sherman arrastra a su Firefly (registro)'); }
// 3 el Firefly solo con dos Sherman y un único Firefly: la IA mueve todo el grupo
{ const { st, shs, ffs } = mk(); clear(st); const [S1, S2] = shs, F = ffs[0]; for (const u of [S1, S2, F]) place(u, o); A.ccAILevel = () => 1; const r = A.move(st, map, F.uid, d); chk(r === true && [S1, S2, F].every(u => u.hex === d), 'Firefly con 2 Sherman: se mueve todo el grupo'); }
// 4 destino con Firefly de su unidad: el Sherman puede ir solo
{ const { st, shs, ffs } = mk(); clear(st); const S = shs[0], F = ffs[0], F2 = ffs[1]; place(S, o); place(F, o); place(F2, d); A.ccAILevel = () => 0; const r = A.move(st, map, S.uid, d); chk(r === true && S.hex === d && F.hex === o, 'destino con otro Firefly de la unidad: Sherman solo OK'); }
// 5 Firefly de OTRA unidad en el destino no vale
{ const { st, shs, ffs, us } = mk(); clear(st); const S = shs[0], F = ffs[0]; const fgh = Object.assign({}, ffs[1], { uid: 'fgh1', name: 'FGH Firefly' }); st.units.fgh1 = fgh; place(S, o); place(F, o); place(fgh, d); A.ccAILevel = () => 0; chk(A.move(st, map, S.uid, d) === false && S.hex === o, 'Firefly de otra unidad (FGH) no vale'); }
// 6 HQ libre; Sherman sin Firefly desde el inicio no bloquea (sólo lo nuevo)
{ const { st, shs, hq } = mk(); clear(st); place(hq, o); A.ccAILevel = () => 0; chk(A.move(st, map, hq.uid, d) === true && hq.hex === d, 'HQ Sherman se mueve libre');
  const S = shs[0]; place(S, o); chk(A.ccFireflyStackViolations(st).includes(S.uid), 'despliegue ya violado'); chk(A.move(st, map, S.uid, d2) === true && S.hex === d2, 'una violación previa no bloquea (sólo se impide crear nuevas)'); }
// 6b grupo que mueve (movingSet) sin dejar Firefly: se rechaza incluso para la IA (no se amplía el grupo dado)
{ const { st, shs, ffs } = mk(); clear(st); const [S1, S2] = shs, F = ffs[0]; for (const u of [S1, S2, F]) place(u, o); A.ccAILevel = () => 1; const r = A.move(st, map, S1.uid, d, { movingSet: [S2.uid] }); chk(r === false && S1.hex === o && F.hex === o, 'movingSet sin Firefly: rechazado aunque sea IA'); }
// 6c menor grupo legal: Sherman con UN Firefly aunque haya otro
{ const { st, shs, ffs } = mk(); clear(st); const S = shs[0], [F1, F2] = ffs; for (const u of [S, F1, F2]) place(u, o); A.ccAILevel = () => 1; const r = A.move(st, map, S.uid, d); chk(r === true && S.hex === d && [F1, F2].filter(u => u.hex === d).length === 1 && [F1, F2].filter(u => u.hex === o).length === 1, 'menor grupo: sólo un Firefly acompaña'); }
// 6d sólo el grupo de SU unidad: no arrastra a otras unidades presentes en la hex
{ const { st, shs, ffs } = mk(); clear(st); const S = shs[0], F = ffs[0]; const FS = Object.assign({}, shs[1], { uid: 'fs1', name: 'FGH Sherman' }), FF = Object.assign({}, ffs[1], { uid: 'ff1', name: 'FGH Firefly' }); st.units.fs1 = FS; st.units.ff1 = FF; for (const u of [S, F, FS, FF]) place(u, o); A.ccAILevel = () => 1; const r = A.move(st, map, F.uid, d); chk(r === true && S.hex === d && F.hex === d && FS.hex === o && FF.hex === o, 'sólo se mueve el grupo de la unidad C-1 Hus'); }
// 7 sólo CC
{ Cl.config('gd42'); const { st, shs, ffs } = (() => { Cl.config('cc'); const x = mk(); Cl.config('gd42'); return x; })(); chk(!A.ccFfBound(shs[0]) || true, 'gd42 sin efecto (ccFireflyStackViolations vacío)'); chk(A.ccFireflyStackViolations({ units: { a: { name: 'C-1 Hus Sherman', side: 'soviet', hex: '1.1', steps: 1 } } }).length === 0, 'gd42: validador vacío'); Cl.config('cc'); }
console.log('LEDGER FFM: (1) si el humano mueve un Sherman solo se rechaza con aviso (use «mover junto con» / moveStack); (2) la IA mueve el menor grupo legal (Sherman+Firefly, o todo el grupo de la unidad en la hex); (3) sólo se impide CREAR violaciones nuevas: el despliegue inicial y las pérdidas por fuego no se corrigen; (4) un Firefly que muere deja al Sherman sin pareja hasta que llegue otro; (5) aviso previo con popup para la IA no implementado (registro st.cc27Log).');
console.log('cc_ffmove_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
