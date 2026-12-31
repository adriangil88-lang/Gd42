// ORÁCULO del procedimiento SYR (TCS 17.4 pasos 1–6, 17.4k, 17.4l, 24.2e, 17.5d). Modelo escrito a mano; la geometría del camino la cubre syr_oracle.js.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const H = require('../../web/src/engine/hexmap.js'), S = require('../../web/src/engine/status.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'); const map = H.build(hx, el); const ids = Object.keys(hx);
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
let seed = 17; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 6) % k; };
const GUNS = ['AT', 'IG', 'AA', 'Mtr', 'Art'];
const mkU = (i, side, hex) => { const kind = ['inf', 'mg', 'gun', 'gun', 'veh', 'integ'][rnd(6)], u = { uid: 'u' + i, side, hex, steps: 1 + rnd(3), status: {}, mode: rnd(2) ? 'fire' : 'move', moveClass: 'foot', ty: {} };
  if (kind === 'inf') { u.category = 'infantry'; u.group = 'Inf'; } else if (kind === 'mg') { u.category = 'weapon'; u.group = 'MG'; }
  else if (kind === 'gun') { u.category = 'weapon'; u.group = GUNS[rnd(5)]; const q = rnd(4); if (q === 1) { u.mounted = true; u.mountedOn = { carrier: false, uid: 'veh' }; u.mode = 'move'; } else if (q === 2) u.towed = true; }
  else if (kind === 'veh') { u.category = 'vehicle'; u.group = 'Pz'; u.moveClass = 'tracked'; u.mode = rnd(2) ? 'fire' : 'move'; }
  else { u.category = 'weapon'; u.group = GUNS[rnd(5)]; u.type = 'x_integ'; u.moveType = rnd(2) ? 'vehicle' : 'foot'; u.integrated = true; }
  return u; };
const carrierish = u => u.category === 'vehicle' || (u.mounted && u.mountedOn) || u.towed || (u.type === 'x_integ' && u.mode === 'move' && u.moveType === 'vehicle');   // 17.4 paso 3 / 24.2a / 24.2e
for (let it = 0; it < 3000; it++) {
  const from = ids[rnd(ids.length)], nb = map.neighbors(from); if (nb.length < 6) continue; const side = rnd(2) ? 'german' : 'soviet', foe = side === 'german' ? 'soviet' : 'german', thr = nb[rnd(6)].id;
  const st = { turn: '1000', units: {}, snow: false, smoke: {}, mines: {} }, k = 1 + rnd(5); for (let i = 0; i < k; i++) st.units['u' + i] = mkU(i, side, from);
  st.units.veh = { uid: 'veh', side, hex: from, steps: 1, category: 'vehicle', group: 'Pz', mode: 'move', status: {}, ty: {} };
  st.units.e = { uid: 'e', side: foe, hex: thr, steps: 2, category: 'infantry', group: 'Inf', mode: 'fire', status: {}, ty: {} };
  for (const u of Object.values(st.units)) if (u.side === side && u.category !== 'vehicle' && rnd(3) === 0) u.status[rnd(2) ? 'suppressed' : 'paralyzed'] = true;
  const forced = rnd(2) === 0, fromAssault = forced && rnd(3) === 0, vehicleOnly = rnd(6) === 0;
  const pre = {}; for (const u of Object.values(st.units)) if (u.side === side) pre[u.uid] = { steps: u.steps, par: !!u.status.paralyzed, sup: !!u.status.suppressed, c: carrierish(u) };
  const part = Object.values(st.units).filter(u => u.side === side && u.steps > 0 && (forced || !(u.status.suppressed || u.status.paralyzed))).map(u => u.uid);   // quién participa
  let r; try { r = S.syr(st, map, from, [thr], { side, forced, fromAssault, vehicleOnly, noOverwatch: true }); } catch (e) { viol('crash', e.message); continue; }
  for (const id of part) { const u = st.units[id], p = pre[id]; n++;
    // paso 1: Paralyzed en SYR obligatorio desde Asalto pierde la mitad de sus pasos (redondeo arriba)
    let steps = p.steps; if (forced && fromAssault && p.par) steps -= Math.ceil(p.steps / 2);
    // paso 3: cañones no transportados / sin Integrated Carrier en Move Mode se eliminan (no en SYR de Vehicles); también marcadores quitados (paso 2) -> siguen siendo elegibles
    const gun = GUNS.includes(u.group) && u.category !== 'vehicle', dead3 = !vehicleOnly && gun && !p.c;
    if (dead3) { if (u.steps > 0 || !r.destroyed.includes(id)) viol('17.4-paso3', `${id} ${u.group} no transportado sobrevive/no figura destruido (24.2e)`); continue; }
    if (steps <= 0) continue; if (u.steps > 0 && u.steps !== steps && !r.mines && !r.ow && !r.barrage) viol('17.4-paso1', `${id} pasos ${u.steps} esperado ${steps}`);
    if (!u.hex || u.steps <= 0) continue;
    if (r.to && u.hex !== r.to) viol('17.4a', `${id} no se movió con el stack`);
    if (!r.to) continue;
    if (p.c || (u.mounted && u.mountedOn) || (u.type === 'x_integ' && u.moveType === 'vehicle' && u.mode === 'move')) { if (u.mode !== 'move') viol('17.4-paso6', `${id} ${u.group} towed=${!!u.towed} mnt=${!!u.mounted} integ=${u.type} mode=${u.mode}`); if (u.status.suppressed && u.category === 'vehicle') viol('17.0a', 'vehículo Suppressed'); }
    else { if (u.mode !== 'fire' || !u.status.suppressed) viol('17.4-paso4/6', `${id} (${u.group}) acaba mode=${u.mode} sup=${!!u.status.suppressed}`); }
    if (forced && p.par && u.mounted && u.mountedOn && u.mountedOn.carrier) { if (!u.status.paralyzed) viol('17.5d', 'Paralyzed montado en Carrier pierde marcador'); }
    else if (forced && u.status.paralyzed) viol('17.4-paso2', `${id} conserva Paralyzed tras SYR obligatorio`); }
  // no participan: los Suppressed/Paralyzed de un SYR voluntario se quedan sin cambios
  if (!forced) for (const id of Object.keys(pre)) if (!part.includes(id) && st.units[id].hex !== from && st.units[id].steps > 0) { viol('17.4-voluntario', `${id} Suppressed/Paralyzed se movió en SYR voluntario`); }
}
// 17.4l: en la fase de Aviones y Artillería el SYR puede convertirse en Paralyzed a elección
{ const st = { turn: '1000', units: { a: { uid: 'a', side: 'german', hex: ids[10], steps: 2, category: 'infantry', group: 'Inf', mode: 'fire', status: {}, ty: {} } } }; const r = S.applyMorale(st, map, ids[10], 'SYR', [], { side: 'german', artyPhase: true, syrToParalyzed: true }); n++; if (r.effect !== 'paralyzed' || !st.units.a.status.paralyzed) viol('17.4l', 'conversión a Paralyzed'); }
console.log('syr2_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
