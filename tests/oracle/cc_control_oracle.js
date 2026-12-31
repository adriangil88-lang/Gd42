// Oráculo R143 (CC 4.1.h / 4.2.b / 4.2.c): control inicial de poblaciones por escenario y declaración de población perdida, contra el TEXTO y el motor.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '../..'); const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const PDF = '/home/claude/games_src/pdf/216dd0d9-CC_Rules_SP.pdf';
if (fs.existsSync(PDF)) { const T = cp.execFileSync('pdftotext', ['-f', '5', '-l', '15', PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).replace(/\s+/g, ' ');
  for (const q of ['controla inicialmente Norrey, Putot-en-Be', 'ssin, Rots y Bretteville. Los alemanes con', 'trolan Le Mesnil-Patry y Saint-Manvieu', 'Control. Los alemanes controlan Putot', 'Control: El jugador alemán controla todos', 'los pueblos', 'Un jugador puede declarar durante', 'cualquier Fase de Mando que una pobla', 'tiene al menos una ficha en un hex de la', 'sin asignar']) chk(T.includes(q) || T.includes(q.replace('Putot', 'Putot-')), 'cita no hallada «' + q + '»');
  chk((T.match(/Control\. Los alemanes controlan Putot/g) || []).length === 1, 'exactamente 1 excepción impresa «Control. Los alemanes controlan Putot» (5.3)'); }
const V = require(path.join(ROOT, 'web/src/engine/victory.js')), Cl = require(path.join(ROOT, 'web/src/engine/clock.js')), Hm = require(path.join(ROOT, 'web/src/engine/hexmap.js'));
const VD = J('web/assets/games/cc/victory.json'), map = Hm.build(J('web/assets/games/cc/hexes.json'), J('web/assets/games/cc/elev.json')); Cl.config('cc'); V.load(VD);
const own = (st, t) => V.townOwner(st, map, t, VD);
const EXP = { '5.1': 'soviet', '5.2': 'soviet', '5.3': 'x', '5.4': 'soviet', '5.5': 'soviet', '5.6': 'soviet', '5.7': 'soviet', '5.8': 'soviet', '5.9': 'german' };
for (const [sc, e] of Object.entries(EXP)) { const st = { scenario: sc, units: {}, control: {}, day: '8 Jun', turn: '0300' }; V.initControl(st, map, VD);
  const got = ['Norrey', 'Putot', 'Bretteville'].map(t => own(st, t)), want = e === 'x' ? ['soviet', 'german', 'soviet'] : [e, e, e]; chk(JSON.stringify(got) === JSON.stringify(want), 'control inicial ' + sc + ': ' + got + ' ≠ ' + want); }
{ const st = { scenario: '5.2 (Hist.)', units: {}, control: {} }; V.initControl(st, map, VD); chk(own(st, 'Putot') === 'soviet', '5.2 (Hist.) usa el valor por defecto'); }
// 4.2.c
const T = VD.towns.find(t => t.name === 'Putot'), hs = T.hexes, mkU = (uid, side, hex, o = {}) => Object.assign({ uid, side, hex, steps: 2, category: 'infantry', status: {} }, o);
const mk = (o = {}) => { const st = { scenario: '5.1', phase: 'command', units: {}, control: {}, log: [] }; for (const h of hs) st.control[h] = o.owner || 'soviet'; st.units.f = mkU('f', 'german', hs[0]); if (o.friend) st.units.s = mkU('s', 'soviet', hs[1], { assigned: !!o.assigned }); if (o.noFoe) delete st.units.f; return st; };
{ let st = mk(); chk(V.canDeclareLoss(st, map, 'Putot', 'soviet', VD).ok, '4.2.c: enemigo en la población, sin amigos → puede'); const r = V.declareLoss(st, map, 'Putot', 'soviet', VD); chk(r.ok && hs.every(h => st.control[h] === 'german') && own(st, 'Putot') === 'german', '4.2.c: todos los hexes pasan al enemigo'); chk(!V.canDeclareLoss(st, map, 'Putot', 'soviet', VD).ok, 'ya no es suya');
  st = mk({ friend: true, assigned: false }); chk(V.canDeclareLoss(st, map, 'Putot', 'soviet', VD).ok, '4.2.c: amigos SIN asignar → puede');
  st = mk({ friend: true, assigned: true }); chk(!V.canDeclareLoss(st, map, 'Putot', 'soviet', VD).ok, '4.2.c: amigos asignados → no puede');
  st = mk({ noFoe: true }); chk(!V.canDeclareLoss(st, map, 'Putot', 'soviet', VD).ok, '4.2.c: sin ficha enemiga → no puede');
  st = mk(); st.phase = 'action1'; chk(!V.canDeclareLoss(st, map, 'Putot', 'soviet', VD).ok, '4.2.c: solo en la Fase de Mando');
  st = mk(); st.control[hs[2]] = 'german'; chk(!V.canDeclareLoss(st, map, 'Putot', 'soviet', VD).ok, '4.2.c / 4.2.b: población solo parcialmente controlada → no la controla');
  st = mk({ owner: 'german' }); st.units.f = mkU('f', 'soviet', hs[0]); chk(V.canDeclareLoss(st, map, 'Putot', 'german', VD).ok, '4.2.c: vale también para el alemán');
  st = mk(); st.units.f.steps = 0; chk(!V.canDeclareLoss(st, map, 'Putot', 'soviet', VD).ok, 'ficha enemiga eliminada no cuenta');
  Cl.config('gd42'); st = mk(); chk(!V.canDeclareLoss(st, map, 'Putot', 'soviet', VD).ok, 'solo CC'); Cl.config('cc'); }
console.log('LEDGER CT: (1) Rots, Le Mesnil-Patry y Saint-Manvieu (4.1.h) no intervienen en ninguna condición de victoria del libro y no se siguen. (2) La IA nunca declara una población perdida (conceder control no mejora su posición; sin gancho en la Fase de Mando de la IA y sin peso aprendido). (3) 5.9 solo está en los datos de control, el escenario no está integrado. (4) 4.2.c exige la Fase de Mando de cualquier bando: se acepta st.phase===command sin distinguir de qué jugador.');
console.log('cc_control_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
