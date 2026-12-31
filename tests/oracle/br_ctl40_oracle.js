// Oráculo R163 — BR 4.0: «The Japanese player gains control of map locations by being the last player to completely occupy (both hexes if there are two) the feature». Independiente del motor: texto del reglamento + escenarios dinámicos.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '../..'); let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/br/' + f), 'utf8'));
const PDF = '/home/claude/games_src/pdf/523f738e-BR_Rules.pdf';
if (fs.existsSync(PDF)) { const T = cp.execFileSync('pdftotext', ['-raw', PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).replace(/\s+/g, ' ').replace(/ﬁ/g, 'fi');
  for (const q of ['by being the last player to completely occupy', '(both hexes if there are two) the feature', 'Hill 123 (15). (18.16 and 17.17)', '1st Mar Div HQ (10). (15.23)', 'The Log Bridge (5). (16.09 and 17.10)', 'Hill 80 (8). (20.11 and 21.12)']) chk(T.includes(q), 'texto del reglamento: «' + q + '»'); }
const T = require(path.join(ROOT, 'web/src/engine/tables.js')); T.load(J('tables.json'));
const G = require(path.join(ROOT, 'web/src/engine/state.js')), A = require(path.join(ROOT, 'web/src/engine/actions.js')), Cl = require(path.join(ROOT, 'web/src/engine/clock.js')), H = require(path.join(ROOT, 'web/src/engine/hexmap.js')), V = require(path.join(ROOT, 'web/src/engine/victory.js')); require(path.join(ROOT, 'web/src/engine/victory_br.js'));
Cl.config('br'); const R = J('roster.json'), UT = J('unit_types.json'), map = H.build(J('hexes.json'), J('elev.json')), VD = J('victory.json'); V.load ? V.load(VD) : (V.data = VD);
const F = { 'Hill 123': ['18.16', '17.17'], '1st Mar Div HQ': ['15.23'], 'The Log Bridge': ['16.09', '17.10'], 'Hill 80': ['20.11', '21.12'] }, VPn = { 'Hill 123': 15, '1st Mar Div HQ': 10, 'The Log Bridge': 5, 'Hill 80': 8 };
for (const t of VD.towns) { chk(JSON.stringify(t.hexes) === JSON.stringify(F[t.name]), 'datos del rasgo ' + t.name); chk(t.vp === VPn[t.name], 'PV de ' + t.name); }
const mk = () => { const st = G.newGame(R, UT.types, '5.2', { seed: 1 }); A.bind(st); for (const u of Object.values(st.units)) u.hex = null; st.control = {}; st.trail = {}; st.brOwner = {}; const us = Object.values(st.units).filter(u => !u.isMarker && u.steps > 0); return { st, ge: us.filter(u => u.side === 'german'), so: us.filter(u => u.side === 'soviet') }; };
const hx = st => V.trackedHexes(map, VD, st.scenario), upd = st => V.updateControl(st, hx(st), map), own = (st, name) => V.brFeatureOwner(st, VD.towns.find(t => t.name === name));
// 1 ocupación parcial de un rasgo de dos hexes: ni control ni PV
{ const { st, ge } = mk(); ge[0].hex = '18.16'; upd(st); chk(own(st, 'Hill 123') !== 'german', 'un solo hex de dos NO da el control'); chk(V.brVP(st, VD).vp === 0, 'sin PV con ocupación parcial'); chk(st.control['17.17'] !== 'german', 'el otro hex no pasa al control japonés'); }
// 2 ocupación completa
{ const { st, ge } = mk(); ge[0].hex = '18.16'; ge[1].hex = '17.17'; upd(st); chk(own(st, 'Hill 123') === 'german' && V.brVP(st, VD).vp === 15, 'ambos hexes ocupados: control y 15 PV'); }
// 3 rasgo de un solo hex
{ const { st, ge } = mk(); ge[0].hex = '15.23'; upd(st); chk(own(st, '1st Mar Div HQ') === 'german' && V.brVP(st, VD).vp === 10, 'rasgo de un hex: 10 PV'); }
// 4 mantiene el control tras marcharse, y el EE.UU. sólo lo recupera ocupando POR COMPLETO
{ const { st, ge, so } = mk(); ge[0].hex = '18.16'; ge[1].hex = '17.17'; upd(st); ge[0].hex = null; ge[1].hex = null; upd(st); chk(own(st, 'Hill 123') === 'german', 'sin nadie dentro permanece japonés');
  so[0].hex = '18.16'; upd(st); chk(own(st, 'Hill 123') === 'german', 'EE.UU. en un solo hex NO lo recupera'); so[1].hex = '17.17'; upd(st); chk(own(st, 'Hill 123') === 'soviet', 'EE.UU. ocupando ambos lo recupera'); so[0].hex = null; so[1].hex = null; ge[0].hex = '18.16'; ge[1].hex = '17.17'; upd(st); chk(own(st, 'Hill 123') === 'german', 'el último en ocupar por completo (japonés) lo gana de nuevo'); }
// 5 pasar por encima no cuenta
{ const { st } = mk(); st.trail = { german: ['18.16', '17.17'] }; upd(st); chk(own(st, 'Hill 123') !== 'german', 'pasar sobre los hexes sin ocuparlos no da control'); }
// 6 un hex por bando; ambos bandos en el mismo hex
{ const { st, ge, so } = mk(); ge[0].hex = '18.16'; so[0].hex = '17.17'; upd(st); chk(own(st, 'Hill 123') !== 'german', 'cada bando en un hex: nadie lo completa');
  const m = mk(); m.ge[0].hex = '18.16'; m.ge[1].hex = '17.17'; m.so[0].hex = '17.17'; upd(m.st); chk(own(m.st, 'Hill 123') !== 'german', 'un hex compartido con el enemigo no está «completamente ocupado»'); }
// 7 los cuatro rasgos suman 38
{ const { st, ge } = mk(); const all = Object.values(F).flat(); all.forEach((h, i) => { ge[i].hex = h; }); upd(st); chk(V.brVP(st, VD).vp === 38, 'los cuatro rasgos = 38 PV (15+10+5+8)'); }
// 8 control inicial (BR 5.4: «The Japanese already control the Log Bridge and Hill 80 for 13 VPs.»)
const TXT = '/home/claude/games_src/pdf/523f738e-BR_Rules.txt'; if (fs.existsSync(TXT)) { const L = fs.readFileSync(TXT, 'utf8').split('\n'), k = L.map((l, i) => /The Japanese already control the Log Bridge/.test(l) ? i : -1).filter(i => i >= 0); chk(k.length === 1, 'exactamente 1 frase de control inicial japonés'); const i = k[0]; chk(/^\s*and Hill 80 for 13 VPs\./.test(L[i + 1].trim() ? L[i + 1] : ''), 'la frase sigue «and Hill 80 for 13 VPs.»'); chk(L.slice(i - 10, i).some(l => /Major Japanese Victory: 38\+/.test(l)) && L.slice(i - 10, i).some(l => /Minor Japanese\. Victory: 28-37/.test(l)), 'pertenece al bloque 38+/28-37 (5.4)'); chk(L.filter(l => /already control/.test(l)).length === 1, 'sólo 1 escenario con control inicial'); }
for (const sc of ['5.2', '5.3', '5.4', '5.5']) { const st = G.newGame(R, UT.types, sc, { seed: 1 }); A.bind(st); st.control = {}; st.brOwner = {}; V.initControl(st, map, VD); const jp = VD.towns.filter(t => V.brFeatureOwner(st, t) === 'german').map(t => t.name).sort(); chk(JSON.stringify(jp) === JSON.stringify(sc === '5.4' ? ['Hill 80', 'The Log Bridge'] : []), 'control inicial japonés en ' + sc + ': ' + jp); chk(V.brVP(st, VD).vp === (sc === '5.4' ? 13 : 0), 'PV iniciales en ' + sc + ' = ' + V.brVP(st, VD).vp); }
console.log('LEDGER BR40: (1) «último en ocupar por completo» = ocupación simultánea de todos los hexes del rasgo por un solo bando en la actualización de control (fin de fase); (2) un rasgo que nadie ha ocupado por completo mantiene su dueño (inicial: EE.UU.); (3) las ocupaciones intermedias dentro de una fase no se registran.');
console.log('br_ctl40_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
