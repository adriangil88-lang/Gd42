// Oráculo R165 — CC 5.7, 12 SS Flak Bn opcional: texto del escenario ↔ motor (traer por Zonas 3–6 con hoja implementada, sin misiones el turno de entrada, salir por hoja/fallo, espera de 1 hora).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..'); let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/cc/' + f), 'utf8'));
const TXT = '/home/claude/games_src/pdf/CC_Rules_SP_columns.txt';
if (fs.existsSync(TXT)) { const T = fs.readFileSync(TXT, 'utf8').replace(/-\n\s*/g, '').replace(/\s+/g, ' ');
  for (const q of ['Cuando esté disponible, el jugador alemán puede elegir traer al 12 SS Flak Bn en le mapa', 'Puede entrar a través de las Zonas 3–6 y no puede ejecutar misiones de artillería el turno en el que entra', 'Deben estar incluidas en una hoja de operaciones implementada para entrar al mapa', 'El jugador alemán puede elegir enviarlas de vuelta fuera del mapa mediante una hoja de operaciones o bien ejecutar instrucciones de fallo', 'Después de que salgan del mapa deben esperar una hora (del juego) antes de que puedan efectuar misiones de artillería otra vez']) chk(T.replace(/- /g, '').includes(q), 'texto: «' + q.slice(0, 60) + '…»');
  chk((T.match(/12 SS Flak Bn: Cuando esté disponible/g) || []).length === 1, 'la regla opcional aparece una sola vez (5.7)'); }
const T0 = require(path.join(ROOT, 'web/src/engine/tables.js')); T0.load(J('tables.json'));
const G = require(path.join(ROOT, 'web/src/engine/state.js')), A = require(path.join(ROOT, 'web/src/engine/actions.js')), Cl = require(path.join(ROOT, 'web/src/engine/clock.js')), H = require(path.join(ROOT, 'web/src/engine/hexmap.js')), AM = require(path.join(ROOT, 'web/src/engine/artmission.js')), OP = require(path.join(ROOT, 'web/src/engine/opsheet.js'));
const V = require(path.join(ROOT, 'web/src/engine/victory.js'));
Cl.config('cc'); const R = J('roster.json'), UT = J('unit_types.json'), D = J('gd42_data.json'), VD = J('victory.json'), map = H.build(J('hexes.json'), J('elev.json')); V.load(VD); G.entryAreas = VD.entry_areas;
const before = JSON.stringify(R.scenarios['5.7'].german.artillery);
const mk = (id = '5.7') => { const st = G.newGame(R, UT.types, id, { seed: 1 }); A.bind(st); AM.init(st, D); st.active = 'german'; st.phase = 'command'; A.ccAILevel = () => 0; return st; };
// 1 preparación
{ const st = mk(); const ps = A.ccFlakPieces(st); chk(ps.length === 8 && ps.every(u => !u.hex && !u.pending && u.steps === 1), 'las 8 piezas del 12 SS Flak existen fuera del mapa, 1 paso, sin llegada'); chk(ps.filter(u => /^2-12Flak/.test(u.name)).length === 4 && ps.filter(u => /^3-12Flak/.test(u.name)).length === 4, '4 piezas de 2/12 y 4 de 3/12');
  const b = st.arty.side.german.bats['2/12 SS Flak (88mm)']; chk(b && b.opt === true && b.onmap.length === 4, 'batería 2/12: opcional con sus 4 piezas'); chk(JSON.stringify(R.scenarios['5.7'].german.artillery) === before, 'el roster compartido no se muta');
  mk(); chk(JSON.stringify(R.scenarios['5.7'].german.artillery) === before, 'ni con una segunda partida');
  chk(JSON.stringify(VD.entry_areas.Z3456) === JSON.stringify([...new Set(['Z3', 'Z4', 'Z5', 'Z6'].flatMap(k => VD.entry_areas[k]))]), 'zona de entrada Z3456 = Z3∪Z4∪Z5∪Z6');
  const o = AM.place(st, map, { side: 'german', type: 'HE', bats: ['2/12 SS Flak (88mm)'], hex: '36.20', preplanned: true }); chk(o.ok, 'fuera del mapa la batería dispara (artillería de mapa exterior): ' + (o.why || '')); }
// 2 traer: hoja implementada, pendientes en Z3–6
let st = mk(); const r = A.ccFlakBring(st); chk(r.ok && r.n === 8, 'traer: ok con 8 piezas ' + (r.why || ''));
{ const sh = OP.sheets(st, 'german').find(s => s.id === r.sheet); chk(sh && sh.implemented && sh.state === 'open' && sh.units.length === 8, 'hoja de operaciones implementada con las 8 piezas'); chk(A.ccFlakPieces(st).every(u => u.pending === 'Z3456'), 'las 8 pendientes en la entrada Z3–6'); chk(!A.ccFlakBring(st).ok, 'no se puede traer dos veces'); chk(G.entryHexes(map.hexes, 'Z3456').length === VD.entry_areas.Z3456.length, 'hexes de entrada de Z3456'); chk(!mk('5.3') || !A.ccFlakBring(mk('5.3')).ok, 'sólo la campaña 5.7'); }
// 3 colocarlas: sin misiones el turno de entrada
{ const e = G.entryHexes(map.hexes, 'Z3456'); const p = A.ccFlakPieces(st).filter(u => /^2-12/.test(u.name)); const h0 = e[0], nb = map.neighbors(h0).map(x => x.id || x).filter(x => e.includes(x)); st.day = '8 Jun'; st.turn = '1000';
  G.place(st, p[0].uid, h0); G.place(st, p[1].uid, nb[0] || h0); for (const u of p.slice(0, 2)) { u.pending = null; u.mode = 'fire'; }
  const place = () => AM.place(st, map, { side: 'german', type: 'HE', bats: ['2/12 SS Flak (88mm)'], hex: '36.20', preplanned: true });
  const rst = () => { st.arty.side.german.bats['2/12 SS Flak (88mm)'].used = false; }; const bb = st.arty.side.german.bats['2/12 SS Flak (88mm)']; chk(AM.firingOnmap(st, bb).length === 0, 'el turno de entrada ninguna pieza cuenta como batería que dispara'); rst(); let o = place(); chk(!o.ok && /sin unidades/.test(o.why), 'el turno de entrada la batería NO ejecuta misiones: ' + (o.why || 'ok'));
  st.turn = '1020'; chk(AM.firingOnmap(st, bb).length === 2, 'el turno siguiente las 2 piezas cuentan'); rst(); o = place(); chk(o.ok, 'el turno siguiente (2 piezas en el mapa) sí: ' + (o.why || ''));
  p[1].hex = null; st.turn = '1040'; rst(); o = place(); chk(!o.ok && /sin unidades/.test(o.why), 'con una sola pieza en el mapa (<2 pasos activos, 24.6e) no hay misión'); p[1].hex = nb[0] || h0;
  // 4 salir: sólo por hoja implementada abierta o hoja fallida
  const sh = OP.sheets(st, 'german').find(s => s.id === r.sheet); const outsider = Object.assign({}, p[0]);
  sh.units = sh.units.filter(i => i !== p[0].uid); let x = A.ccFlakExit(st, [p[0].uid]); chk(!x.ok && /hoja de operaciones/.test(x.why), 'sin hoja no puede salir'); sh.units.push(p[0].uid);
  st.turn = '1100'; x = A.ccFlakExit(st, p.slice(0, 2).map(u => u.uid)); chk(x.ok && x.n === 2 && p[0].hex === null && p[1].hex === null, 'salen del mapa por su hoja: ' + (x.why || '')); chk(!sh.units.includes(p[0].uid), 'dejan la hoja');
  // 5 espera de una hora
  let hxi = 20; const HX = () => '36.' + (++hxi); const w = t => { st.turn = t; st.arty.side.german.bats['2/12 SS Flak (88mm)'].used = false; const q = AM.place(st, map, { side: 'german', type: 'HE', bats: ['2/12 SS Flak (88mm)'], hex: HX(), preplanned: true }); return q; };
  let q = w('1100'); chk(!q.ok && /sin unidades/.test(q.why), 'recién salidas: espera'); q = w('1140'); chk(!q.ok && /sin unidades/.test(q.why), 'a los 40 min todavía espera'); q = w('1159'); chk(!q.ok && /sin unidades/.test(q.why), 'a los 59 min todavía espera');
  q = w('1200'); chk(q.ok, 'a los 60 min (una hora) vuelve a poder: ' + (q.why || '')); }
// 6 salir por instrucciones de fallo
{ const s2 = mk(); A.ccFlakBring(s2); const ps = A.ccFlakPieces(s2).filter(u => /^2-12/.test(u.name)); const e = G.entryHexes(map.hexes, 'Z3456'); ps.forEach((u, i) => { G.place(s2, u.uid, e[i]); u.pending = null; }); const sh = OP.sheets(s2, 'german').find(z => z.units.includes(ps[0].uid)); sh.state = 'failed'; s2.day = '8 Jun'; s2.turn = '1300'; const x = A.ccFlakExit(s2, ps.map(u => u.uid)); chk(x.ok && ps.every(u => !u.hex), 'salen tras instrucciones de fallo'); }
// 7 decisión: IA por peso, humano por popup en hora completa
{ const s3 = mk(); s3.turn = '1000'; A.ccAILevel = () => 2; A.ccFlakDecide = () => false; chk(A.ccFlakTurn(s3).length === 0 && A.ccFlakOffPieces(s3).length === 8, 'IA con decisión «no»: no entra'); A.ccFlakDecide = (st_, lv, w) => w === 'in'; chk(A.ccFlakTurn(s3).length === 1 && A.ccFlakOffPieces(s3).length === 0, 'IA con decisión «sí»: entra');
  const s4 = mk(); s4.turn = '1000'; A.ccAILevel = () => 0; A.ccFlakTurn(s4); chk(s4.pendingCCFlak && s4.pendingCCFlak.off === 8, 'humano: aviso en hora completa'); const s5 = mk(); s5.turn = '1020'; A.ccFlakTurn(s5); chk(!s5.pendingCCFlak, 'humano: sin aviso fuera de hora completa'); A.ccAILevel = () => 0; delete A.ccFlakDecide; }
console.log('LEDGER FLAK: (1) «Cuando esté disponible» se interpreta como disponible desde el comienzo (2/12 SS Flak figura en la artillería inicial de 5.7; la German Reinforcement Chart no da hora del Flak); (2) las 4 piezas de 3/12 entran como armas AA/AT sin batería de artillería (en 5.7 sólo hay marcador de 2/12); (3) salir exige hoja implementada abierta o fallida; la hoja de salida no obliga a ir a un borde del mapa; (4) la espera se mide en minutos de juego (una hora); (5) la IA decide por el peso aprendido ccFlak (sin entrenar); al humano se le pregunta en cada hora completa.');
console.log('cc_flak_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
