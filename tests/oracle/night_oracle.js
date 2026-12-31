// Oráculo GD'42 1.4f (ataque nocturno): sin tirada de implementación de Attack entre 1700 y 0300; fallo de parada: vehículos Unassigned, resto elige Hasty Defense o fallo.
const OP = require('../../web/src/engine/opsheet.js'), K = require('../../web/src/engine/clock.js'), H = require('../../web/src/engine/hexmap.js');
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'); const map = H.build(hx, el); OP.map = map; const ids = Object.keys(hx);
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
const all = []; for (let h = 0; h <= 24; h++) for (const m of ['00', '20', '40']) all.push(('0' + h).slice(-2) + m);
for (const t of all) { const hh = +t.slice(0, 2), exp = hh >= 17 || hh <= 2; n++; if (K.noAttackImpl(t) !== exp) viol('1.4f-ventana', `${t}: motor ${K.noAttackImpl(t)} esperado ${exp}`); }
const mk = (side, turn, nInf, nVeh) => { const st = { turn, day: 1, opsheets: {}, units: {}, command: true, mines: {} }; const base = ids[300];
  for (let i = 0; i < nInf; i++) st.units['i' + i] = { uid: 'i' + i, side, hex: base, steps: 3, stepsMax: 5, category: 'infantry', mode: 'move', status: {}, moraleGroup: 'B' };
  for (let i = 0; i < nVeh; i++) st.units['v' + i] = { uid: 'v' + i, side, hex: base, steps: 3, stepsMax: 3, category: 'vehicle', mode: 'move', status: {}, moraleGroup: 'B' }; return st; };
for (const turn of ['1700', '2000', '2400', '0100', '0200', '0300', '0500', '0900']) for (const side of ['german', 'soviet']) {
  const st = mk(side, turn, 3, 0); const r = OP.create(st, side, { type: 'Attack', uids: ['i0', 'i1', 'i2'] }); if (!r.ok) continue; const sh = r.sheet; sh.weighted = 40;
  OP.map = null; const rep = OP.commandPhase(st, side, 'all', () => 0.99); OP.map = map; n++; const blocked = +turn.slice(0, 2) >= 17 || +turn.slice(0, 2) <= 2;
  if (blocked && sh.implemented) viol('1.4f-sin-tirada', `Attack implementada en ${turn} (${side})`);
  if (!blocked && side === 'german' && !sh.implemented) viol('1.4f-0300-ok', `Attack con tirada máxima no implementada en ${turn}`); }
// fallo de parada y opción de las unidades no blindadas
for (const choice of ['hasty', 'failure', 'humano-hasty', 'humano-failure']) for (const side of ['german', 'soviet']) for (let it = 0; it < 20; it++) {
  const st = mk(side, '1900', 2 + (it % 3), 1 + (it % 2)); const uids = Object.keys(st.units); const r = OP.create(st, side, { type: 'Attack', uids }); if (!r.ok) continue; OP.implement(st, r.sheet);
  const hum = choice.startsWith('humano'); OP.deferNight = hum ? s => s === side : null; OP.nightChoice = hum ? null : () => choice;
  const hn = K.haltNumber('1900', side); const res = OP.nightHalt(st, side, 1);   // d=1 <= halt siempre falla
  n++; if (hn == null || !res.failed.includes(r.sheet.id)) { viol('1.4f-fallo', 'no falló la hoja con d=1'); continue; }
  n++; for (const id of uids.filter(u => u[0] === 'v')) if (st.units[id].assigned) viol('1.4f-vehiculo', 'vehículo sigue asignado');
  if (hum) { n++; if (!(st.pendingNight || []).length) viol('1.4f-humano-pend', 'no se pidió decisión al humano'); const e = st.pendingNight[0]; OP.resolveNight(st, e, choice === 'humano-hasty' ? 'hasty' : 'failure'); n++; if ((st.pendingNight || []).length) viol('1.4f-humano-resuelto', 'pendiente sin retirar'); }
  const want = choice.endsWith('hasty'); for (const id of uids.filter(u => u[0] === 'i')) { n++; const u = st.units[id]; if (want && !(u.assigned && !u.failing)) viol('1.4f-hasty', `${id} no quedó en Hasty Defense`); if (!want && !(u.failing && !u.assigned)) viol('1.4f-fallo-unit', `${id} no ejecuta instrucciones de fallo`); }
  if (want) { n++; const hs = OP.sheets(st, side).filter(s => s.type === 'Hasty Defense' && s.implemented); if (!hs.length) viol('1.4f-hoja', 'no se creó la Hasty Defense'); } }
// GD'42 2.5 + 1.4g(4): al implementarse una Attack soviética se nombra UN pueblo VP controlado por el alemán; el alemán no tiene tal anuncio
{ const V = require('../../web/src/engine/victory.js'), vd = require('../../web/assets/victory.json'); V.load(vd);
  for (let it = 0; it < 60; it++) { const side = it % 3 ? 'soviet' : 'german', typ = it % 5 ? 'Attack' : 'Hasty Defense'; const st = mk(side, '0900', 2, 0); const t = vd.towns.filter(x => x.vp > 0)[it % vd.towns.filter(x => x.vp > 0).length]; st.units.i0.hex = t.hex; st.units.i1.hex = t.hex; st.control = {};
    const r = OP.create(st, side, { type: typ, uids: ['i0', 'i1'] }); if (!r.ok) continue; OP.implement(st, r.sheet); n++;
    const expect = side === 'soviet' && typ === 'Attack';
    if (expect && !(st.radio && st.radio.length === 1)) { if (vd.towns.some(x => x.vp > 0 && V.townOwner(st, map, x.name) === 'german')) viol('2.5-anuncio', 'no se anunció el objetivo de la Attack soviética'); }
    if (expect && st.radio && st.radio.length) { const e = st.radio[0], tw = vd.towns.find(x => x.name === e.village); n++; if (!tw || !(tw.vp > 0) || V.townOwner(st, map, tw.name) !== 'german') viol('2.5-pueblo', `objetivo ${e.village} no es un pueblo VP alemán`); if (r.sheet.objectives.length !== 1) viol('1.4g4-uno', 'el Attack no tiene exactamente un objetivo'); }
    if (!expect && st.radio && st.radio.length) viol('2.5-falso', 'anuncio para hoja que no es Attack soviética'); } }
OP.deferNight = null; OP.nightChoice = null;
console.log(`night_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
