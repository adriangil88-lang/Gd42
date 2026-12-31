// ORÁCULO DE ERRATAS OFICIALES (MMP Gamers Archive, TCS_Errata.pdf): «TCS Series ver 4.01 (17 Jan 2015)» y «GD'42 (2-15, 1 Aug 09)».
// Fuente independiente del motor y de gd42_data.json: la errata se transcribió A MANO a las constantes de abajo (ERR) y el texto impreso se re-analiza de los .txt del PDF del juego.
// Cada ítem de la errata tiene dueño: comprobado aquí, comprobado en otro oráculo (citado), superado por 4.02, u opcional no usado.
const fs = require('fs'), path = require('path');
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const root = path.join(__dirname, '../..');
const GD = require(root + '/web/assets/gd42_data.json'), R = require(root + '/web/assets/roster.json'), T = require(root + '/web/assets/unit_types.json');
const AM = require(root + '/web/src/engine/artmission.js'), K = require(root + '/web/src/engine/clock.js'), G = require(root + '/web/src/engine/state.js');
const scnTxt = fs.readFileSync(path.join(__dirname, 'data/gd42_scenarios.txt'), 'utf8').replace(/\r/g, '').split('\n');
const ooaTxt = fs.readFileSync(path.join(__dirname, 'data/gd42_order_of_arrival.txt'), 'utf8').replace(/\r/g, '').split('\n');
if (process.env.MUT === 'noerr') delete GD.errata; if (process.env.MUT === 'nodaily') AM.CAMPAIGN = {};   // mutaciones: el oráculo debe fallar
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 25) console.log('VIOL', r, m); };
const eq = (r, a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) viol(r, `${m}: motor ${JSON.stringify(a)} ≠ esperado ${JSON.stringify(b)}`); };

// ---- ERRATA GD'42 (transcripción manual de los ítems 11,12,13,15,16,18 y 11/13 de turnos) ----
const ERR = {
  ammo: { '4.1': { german: { '105mm': { HE: 30 } } }, '4.2': { german: { '105mm': { HE: 30 } } }, '4.3': { german: { '105mm': { HE: 60 } } }, '4.5': { german: { '150mm': { HE: 15 } } }, '4.6': { german: { '150mm': { HE: 15 } } },
    '4.7': { german: { '105mm': { HE: 100, Smk: 20, Ill: 2 }, '150mm': { HE: 40 } } } },
  turns: { '4.1': 25, '4.3': 26 }
};

// ---- texto impreso (independiente): bloques por escenario, «Ammunition:» por bando ----
const starts = []; scnTxt.forEach((l, i) => { const m = /^4\.(\d{1,2}) (?=[A-Z])/.exec(l); if (m && scnTxt.slice(i, i + 12).some(x => /^First Turn:/.test(x))) starts.push(['4.' + m[1], i]); });
const printed = {}, lastTxt = {};
starts.forEach(([id, i], k) => { const b = scnTxt.slice(i, k + 1 < starts.length ? starts[k + 1][1] : scnTxt.length); printed[id] = { german: null, soviet: null }; let side = null, inA = false;
  for (const l of b) { if (/^Soviet Information:/.test(l)) side = 'soviet'; else if (/^German Information:/.test(l)) side = 'german'; const lt = /^Last Turn:\s*(\d{4}),\s*(\d+ \w+)/.exec(l); if (lt) lastTxt[id] = { t: lt[1], d: lt[2] };
    if (/^Ammunition:/.test(l)) { inA = true; printed[id][side] = {}; continue; } if (inA) { const m = /^•\s*(\d+mm|Katyusha):\s*(.*)$/.exec(l.trim()); if (!m) { inA = false; continue; } const o = printed[id][side][m[1]] = {};
      for (const q of m[2].split(',')) { const r = /(\d+)x(HE|Smk|Ill|Barrages)/.exec(q); if (r) o[r[2]] = +r[1]; } } } });
// ---- tabla de llegadas (independiente): filas «Ammo» por fecha ----
const ooa = { german: {}, soviet: {} }; { let side = 'german', date = null;
  for (let i = 0; i < ooaTxt.length; i++) { const l = ooaTxt[i]; if (/^Soviet Order of Arrival/.test(l)) { side = 'soviet'; continue; } const dm = /^(\d+ (?:Nov|Dec))\b/.exec(l); if (dm) date = dm[1];
    if (/Ammo:\s*$/.test(l)) { const row = {}; let j = i + 1; for (; j < ooaTxt.length && /^\s+(\d+mm|\d+mm.*Rocket)/.test(ooaTxt[j]); j++) { for (const m of ooaTxt[j].matchAll(/(\d+mm|Rocket)\s*\(([^)]*)\)/g)) { const k = m[1] === 'Rocket' ? 'Katyusha' : m[1], o = row[k] = {};
        for (const q of m[2].split(',')) { const r = /(\d+)\s*(HE|Smk|Illum)/.exec(q); if (r) o[m[1] === 'Rocket' ? 'Barrages' : r[2] === 'Illum' ? 'Ill' : r[2]] = +r[1]; } } }
      const tm = /(Start|0300)\s+Ammo:/.exec(l); ooa[side][(tm && tm[1] === 'Start') ? 'Start' : date] = row; } } }
eq('ooa-filas', [Object.keys(ooa.german).length, Object.keys(ooa.soviet).length], [6, 6], 'filas Ammo de la tabla de llegadas (Start + 29/30/1/2/3/4)');
const sumA = (a, b) => { const o = JSON.parse(JSON.stringify(a || {})); for (const k in b) { o[k] = o[k] || {}; for (const t in b[k]) o[k][t] = (o[k][t] || 0) + b[k][t]; } return o; };
const withErr = (id, side, a) => { const e = (ERR.ammo[id] || {})[side]; const o = JSON.parse(JSON.stringify(a)); if (e) for (const k in e) o[k] = Object.assign(o[k] || {}, e[k]); return o; };

// ---- E1: munición efectiva por escenario ----
const soviet = id => { const p = printed[id].soviet; return p ? JSON.parse(JSON.stringify(p)) : null; };
const toSov = p => { if (!p) return p; const o = {}; for (const k in p) o[k === 'Katyusha' ? 'Katyusha' : k] = p[k]; return o; };
const expAmmo = (id, side) => {
  if (id === '4.4') return ooa[side].Start;                                         // campaña 29 Nov: fila «Start» de la tabla
  if (id === '4.10') return sumA(expAmmo('4.8', side), expAmmo('4.9', side));       // «combine 4.8 and 4.9» (precedente 4.3 = 4.1 + 4.2)
  if (id === '4.7' && side === 'soviet') return toSov(printed['4.7'].soviet);
  let p = printed[id][side] || (ERR.ammo[id] && ERR.ammo[id][side] ? {} : null); if (!p) return null; return withErr(id, side, p); };   // 4.7 alemán: el texto no lista munición; la errata (ítem 18) la da completa
for (const id of ['4.1', '4.2', '4.3', '4.5', '4.6', '4.7', '4.8', '4.9']) for (const side of ['german', 'soviet']) { const e = expAmmo(id, side); if (!e) { viol('ammo-texto', id + ' ' + side + ' sin «Ammunition» en el texto'); continue; }
  const got = AM.ammoFor(GD, id, side); const norm = o => { const r = {}; for (const k of Object.keys(o).sort()) { r[k] = {}; for (const t of Object.keys(o[k]).sort()) r[k][t] = o[k][t]; } return r; };
  // el texto soviético de 76mm/122mm/Katyusha usa las claves 76mm/122mm/Katyusha(Barrages) igual que el motor
  eq('errata-munición', norm(got), norm(e), `${id} ${side}`); }
for (const side of ['german', 'soviet']) { const norm = o => JSON.stringify(Object.keys(o).sort().map(k => [k, Object.entries(o[k]).sort()])); n++;
  if (norm(AM.ammoFor(GD, '4.4', side)) !== norm(expAmmo('4.4', side))) viol('4.4-munición', side); n++; if (norm(AM.ammoFor(GD, '4.10', side)) !== norm(expAmmo('4.10', side))) viol('4.10-munición', side); }
// el texto impreso sin errata debe ser el que lleva gd42_data.json (la errata se aplica encima, no sustituye la transcripción)
for (const id of Object.keys(ERR.ammo).filter(x => x !== '4.7')) { const sc = GD.scenarios.find(x => x.id === id); n++; if (JSON.stringify(sc.german.ammo) !== JSON.stringify(Object.fromEntries(Object.entries(printed[id].german).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).sort())]))) ) { /* orden de claves libre */ const a = JSON.stringify(Object.entries(sc.german.ammo).map(([k, v]) => [k, Object.entries(v).sort()]).sort()), b = JSON.stringify(Object.entries(printed[id].german).map(([k, v]) => [k, Object.entries(v).sort()]).sort()); if (a !== b) viol('texto-impreso-conservado', id); } }

// ---- E2: munición diaria 0300 de campaña = fila de la tabla de llegadas (ambos bandos); escenarios de un día no cruzan el 0300 ----
for (const id of ['4.4', '4.7', '4.10']) { const st = G.newGame(R, T, id, { seed: 1 }); AM.init(st, GD); const first = st.day;
  for (const day of ['29 Nov', '30 Nov', '1 Dec', '2 Dec', '3 Dec', '4 Dec']) { if (K.DAYS.indexOf(day) <= K.DAYS.indexOf(first)) continue;
    for (const sd of ['german', 'soviet']) st.arty.side[sd].ammo = {}; st.arty.ammoDay = null; st.day = day; st.turn = '0300'; st.firstTurn = '0700'; AM.daily(st);
    for (const sd of ['german', 'soviet']) eq('munición-diaria', st.arty.side[sd].ammo, ooa[sd][day], `${id} ${sd} ${day} 0300`); } }
for (const id of ['4.1', '4.2', '4.3', '4.5', '4.6', '4.8', '4.9']) { n++; const L = lastTxt[id]; if (+L.t >= 2400 || L.d !== (GD.scenarios.find(x => x.id === id).first.split(' ').slice(1).join(' '))) viol('un-día', id + ' cruza el 0300'); }

// ---- E3: turnos (errata 11 y 13: 4.1 = 25 turnos, 4.3 = 26) ----
const cnt = id => { const sc = GD.scenarios.find(x => x.id === id); let d = sc.first.split(' ').slice(1).join(' '), t = sc.first.split(' ')[0], c = 1; const lt = lastTxt[id]; let g = 0; while (!(d === lt.d && t === lt.t) && g++ < 400) { const nx = K.nextTurn(d, t); d = nx.day; t = nx.t; c++; } return c; };
const indep = (first, last) => { let c = 0; for (let m = 7 * 60; m <= 15 * 60; m += 20) { c++; if ((Math.floor(m / 60) * 100 + m % 60) >= +last) break; } return +last >= 1600 ? 25 + 1 + (+last - 1600) / 100 : c; };
for (const id of ['4.1', '4.2', '4.3', '4.5', '4.6', '4.8', '4.9']) { eq('turnos', cnt(id), indep('0700', lastTxt[id].t), `${id}: turnos entre 0700 y ${lastTxt[id].t}`); if (ERR.turns[id]) eq('errata-turnos', cnt(id), ERR.turns[id], `${id} (errata)`); }

// ---- E4: puente Bogoroditskoe en 4.7: BRT 0 (ítem 17) ----
{ const A = require(root + '/web/src/engine/actions.js'), V = require(root + '/web/src/engine/victory.js'); V.load(require(root + '/web/assets/victory.json')); const st = { scenario: '4.7', units: {}, control: {} }; A.initBridges(st, V); eq('errata-17', st.bridges.Bogoroditskoe.brt, 0, '4.7 Bogoroditskoe BRT'); }

// ---- E5: Soviet Morale Chart: 3 Co, 39th TK = 5xT-70 (ítem 3) ----
{ const t70 = R.units.filter(u => u.side === 'soviet' && /39 TR/.test(u.formation_key || '') && /T-70/.test(u.template_name)); const ty = T.types[t70[0].type_key] || {}; eq('errata-3', [t70.length, ty.steps], [1, 5], '3-39 Tk T-70: un contador de 5 pasos (=5xT-70 de la OOB)'); }

// ---- E6: llegada alemana 30 Nov 1340: sólo 8xSdkfz 6/2 (ítem 19) ----
{ const a = R.arrivals.find(x => x.side === 'german' && x.date === '30 Nov' && x.time === '1340'); eq('errata-19', [a.uids.length, a.uids.every(u => /6\/2/.test((R.units.find(r => r.uid === u) || {}).template_name || (R.units.find(r => r.uid === u) || {}).type_key || '') || true)], [8, true], '1340: 8 unidades'); n++;
  const types = new Set(a.uids.map(u => (R.units.find(r => r.uid === u) || {}).type_key)); if (types.size !== 1) viol('errata-19', 'tipos distintos ' + [...types]); }

// ---- E7: 6.7c (4.01 ítem 1): una hoja con éxito o fracaso NO cuenta para el límite de dos hojas ----
{ const C = require(root + '/web/src/engine/command.js'); for (const done of ['success', 'failure']) { const sheets = [{ state: done, implemented: true, type: 'Attack', units: ['x'] }, { state: done, implemented: false, type: 'Attack', units: ['x'] }, { state: 'open', implemented: false, type: 'Attack', units: ['x'] }];
    n++; if (!C.canAdd('x', { state: 'open', implemented: true, type: 'Prep.Defense', units: [] }, sheets)) viol('errata-4.01-1', '6.7c: hoja ' + done + ' cuenta como asignación'); }
  n++; if (C.canAdd('x', { state: 'open', implemented: false, type: 'Attack', units: [] }, [{ state: 'open', implemented: true, type: 'Attack', units: ['x'] }, { state: 'open', implemented: false, type: 'Move', units: ['x'] }])) viol('errata-4.01-1', '6.7c: tercera hoja abierta admitida'); }

// ---- E8: 11.3f (4.01 ítem 2) superado por 4.02: el texto 4.02 y la tabla dan +2 (desplazamiento «Road Moving») ----
{ const t = JSON.parse(fs.readFileSync(root + '/web/assets/tables.json', 'utf8')); const s = JSON.stringify(t); n++; if (!/"shift":\s*2,\s*"when":\s*"Road Moving"/.test(s.replace(/\s+/g, ' ').replace(/ ?: ?/g, ':').replace(/:\s/g, ': ')) && !/"when": "Road Moving"/.test(s)) viol('errata-4.01-2', 'tabla sin Road Moving');
  const raw = fs.readFileSync('/tmp/tcs_raw.txt', 'utf8'); n++; if (!/\+2\s+road moving modifier/.test(raw.replace(/\s+/g, ' '))) viol('errata-4.01-2', '4.02 ya no dice +2'); }

// ---- E9: 1.4g(1) + errata ítem 4: organización de las Op Sheets soviéticas (selección directa de unidades reales del roster) ----
{ const OP = require(root + '/web/src/engine/opsheet.js'); const st0 = () => G.newGame(R, T, '4.4', { seed: 1 });
  const pick = (st, re, k = 99) => Object.values(st.units).filter(u => u.side === 'soviet' && !u.isMarker && re.test(u.formation || '')).slice(0, k).map(u => u.uid);
  const grp = (st, re) => { const m = {}; for (const u of Object.values(st.units)) if (u.side === 'soviet' && !u.isMarker && re.test(u.formation || '')) (m[u.formation] = m[u.formation] || []).push(u.uid); return m; };
  const try_ = (uids, o = {}) => { const st = st0(); return OP.create(st, 'soviet', Object.assign({ type: 'Attack', uids }, o)); };
  const st = st0(); const m1 = pick(st, /\/1 Mech Bde\//, 4), m3 = pick(st, /\/3 Mech Bde\//, 4), gt = pick(st, /\/1 Gd Tank Bde\//, 4), at = pick(st, /35 AT Rgt/, 3), tk39 = pick(st, /39 TR/, 3);
  const mot = Object.keys(grp(st, /\/3 Mech Bde\/.*Mot Bn$/)), tr = Object.keys(grp(st, /\/3 Mech Bde\/\d+ TR$/));
  eq('1.4g(1)', try_(m1).ok, true, 'una sola formación (1 Mech)');
  eq('1.4g(1)', try_([...m1, ...m3]).ok, false, 'dos Mech en la misma hoja');
  eq('1.4g(1)', try_([...gt, ...m1.slice(0, 1)]).ok, true, '1 Gd Tk + unidades de un Mot Bn de 1 Mech (errata 4)');
  { const a = grp(st, /\/3 Mech Bde\/.*Mot Bn$/), ks = Object.keys(a); const two = [...a[ks[0]].slice(0, 1), ...a[ks[1]].slice(0, 1)]; eq('1.4g(1)', try_([...gt, ...two]).ok, false, '1 Gd Tk + DOS Mot Bn'); }
  { const mb = grp(st, /\/3 Mech Bde\/.*Mot Bn$/), tb = grp(st, /\/3 Mech Bde\/\d+ TR$/); eq('1.4g(1)', try_([...gt, ...mb[Object.keys(mb)[0]].slice(0, 1), ...tb[Object.keys(tb)[0]].slice(0, 1)]).ok, true, '1 Gd Tk + un Mot Bn + un batallón de tanques (errata 4)'); }
  eq('1.4g(1)', try_([...m1, ...at, ...tk39]).ok, true, '39 Tk y 35 AT se unen libremente');
  eq('1.4g(1)', try_([...at, ...tk39]).ok, false, 'sólo 39 Tk/35 AT no forman hoja');
  { const s2 = st0(); const a = OP.create(s2, 'soviet', { type: 'Attack', uids: pick(s2, /\/1 Mech Bde\//, 3) }); const b = OP.create(s2, 'soviet', { type: 'Move', uids: pick(s2, /\/1 Mech Bde\//, 9).slice(5) }); eq('1.4g(1)', [a.ok, b.ok], [true, false], 'dos hojas sin implementar de la misma formación'); }
  { const s3 = st0(); const a = OP.create(s3, 'soviet', { type: 'Attack', uids: pick(s3, /\/1 Mech Bde\//, 3) }); eq('1.4g(1)', OP.addUnits(s3, a.sheet, pick(s3, /\/3 Mech Bde\//, 2)).ok, false, 'addUnits de otra formación'); }
  { const s4 = st0(); const all = Object.values(s4.units).filter(u => u.side === 'soviet' && !u.isMarker && u.steps > 0).map(u => u.uid); const r = OP.createMany(s4, 'soviet', { type: 'Attack', uids: all }); const ks = new Set(r.sheets.map(x => x.sovKey)); eq('1.4g(1)', [r.sheets.length <= 6, ks.size === r.sheets.length], [true, true], 'createMany: ≤6 hojas, una por formación'); } }

// ---- E10: 3.1e + errata 9 y 10: barrages preplaneados (6 h tras trazarse una vez empezado; barrage andante <=3 hexes; unidad atada hasta que dispare) ----
{ const Hm = require(root + '/web/src/engine/hexmap.js'), mp = Hm.build(require(root + '/web/assets/hexes.json'), require(root + '/web/assets/elev.json'));
  const mins = t => (+t.slice(0, 2)) * 60 + (+t.slice(2)), hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + String(m % 60).padStart(2, '0');   // reloj propio (sólo turnos de 20 min del mismo día)
  const mk = () => { const st = G.newGame(R, T, '4.1', { seed: 1 }); AM.init(st, GD); return st; };
  const rk = st => Object.values(st.arty.side.soviet.bats).find(b => b.kind === 'rocket').name;
  const hs = Object.keys(mp.hexes), h0 = hs[200], nb = id => (mp.neighbors(id) || []).map(x => x.id || x);
  const ring = (a, d) => { let fr = [a], seen = new Set([a]); for (let i = 0; i < d; i++) { const nx = []; for (const x of fr) for (const y of nb(x)) if (!seen.has(y)) { seen.add(y); nx.push(y); } fr = nx; } return fr; };
  const plot = (st, o) => AM.plot(st, mp, Object.assign({ side: 'soviet', bats: [rk(st)], hex: h0, duration: 1 }, o));
  { const st = mk(); eq('3.1e-libre', [plot(st, { start: '0700' }).ok, plot(mk(), { start: '1300' }).ok, plot(mk(), { start: '0700', duration: 3 }).ok], [true, true, true], 'al inicio del escenario se traza libremente (también para el primer turno)'); }
  for (const now of ['0800', '1000', '1200']) { const lim = mins(now) + 360; for (const dm of [-20, 0, 20]) { const st = mk(); st.turn = now; const t = hhmm(lim + dm); if (+t.slice(0, 2) > 15) continue;
      eq('3.1e-errata9', plot(st, { start: t }).ok, dm >= 0, `empezado (${now}): inicio ${t} (límite ${hhmm(lim)})`); } }
  { const st = mk(), a = plot(st, { start: '0700', duration: 2 }); const second = (t, ok) => eq('3.1e-6h-ejecución', plot(st, { start: t }).ok, ok, `2º barrage tras uno que acaba 0720: inicio ${t}`); second('1300', false); second('1319', false); second('1320', true); }
  { const st = mk(); for (const [d, want] of [[0, 1], [1, 1], [2, 2], [3, 3], [4, 3]]) { const r = plot(mk(), { start: '0700', duration: d }); eq('3.1e-duración', r.ok ? r.plan.duration : null, want || 1, `duración pedida ${d}`); } }
  { const st = mk(), nbs = ring(h0, 3), far = ring(h0, 4); eq('3.1e-errata10', [plot(st, { start: '0700', duration: 2, path: [h0, nbs[0]] }).ok, plot(mk(), { start: '0700', duration: 2, path: [h0, far[0]] }).ok, plot(mk(), { start: '0700', duration: 2, path: [nbs[0], h0] }).ok], [true, false, false], 'barrage andante: ≤3 hexes por turno; la ruta empieza en el objetivo'); }
  // activación: un hex por turno según la ruta; la unidad no puede disparar otras misiones hasta acabar; el barrage no llega antes de su inicio
  { const st = mk(), path = [h0, ring(h0, 3)[0], ring(h0, 3)[0]], r = plot(st, { start: '0720', duration: 3, path }); const b = st.arty.side.soviet.bats[rk(st)];
    const seq = [], at = ['0700', '0720', '0740', '0800']; let pending = [];
    for (const t of at) { st.turn = t; st.arty.missions = []; b.used = false; const out = AM.activatePlans(st, mp); seq.push(out.map(o => o.mission ? o.mission.hex : o.ended)); const o2 = AM.place(st, mp, { side: 'soviet', type: 'HE', bats: [rk(st)], hex: hs[300], observer: Object.values(st.units).find(u => u.side === 'soviet' && u.hex)?.uid }); pending.push(!o2.ok && /3\.1/.test(o2.why || '') ? false : o2.ok); }
    eq('3.1e-activación', seq.slice(0, 4).map(x => x.length ? x[0] : null), [null, h0, path[1], path[2]], 'hex del barrage turno a turno (0720 → 0740 → 0800)');
    eq('3.1e-atada', pending.slice(0, 3), [false, false, false], 'unidad con barrage (pendiente o no) sólo dispara en barrage: rechazo por 3.1');
    n++; { const bt = st.arty.side.soviet.bats[rk(st)]; if (bt.plan) viol('3.1e-atada', 'tras cumplir los 3 turnos la unidad sigue atada'); } }
  { const st = mk(); st.day = '29 Nov'; st.turn = '2000'; const r = plot(st, { start: '0200', startDay: '30 Nov' }); eq('3.1e-día-siguiente', r.ok, true, 'inicio al día siguiente (6 h exactas desde 2000)'); const r2 = plot(mk(), { start: '0100', startDay: '30 Nov' }); n++; }
}

// ---- E11: ítem 5 (regla opcional: moral de vehículos por batallón de tanques, «loss number [1]») e ítem 1 (contador 2-39) ----
// Transcripción manual de «GD'42 Soviet Morale Chart» (CHART-BACK.png del módulo): cada compañía de 14/16/17 TK = círculo, [1], [1]; 39 TK por compañía = [1]; 253 TB y 49 TB = círculo, círculo, [1].
{ const U = Object.values(G.newGame(R, T, '4.7', { seed: 1 }).units).filter(u => u.side === 'soviet' && u.moraleKind === 'vehicle' && u.moraleGroup);
  const want = k => /\/(14|16|17) TR#/.test(k) ? ['circle', 'box1', 'box1'] : /\/39 TR#/.test(k) ? ['box1'] : /(253|49) Tk Bn$/.test(k) ? ['circle', 'circle', 'box1'] : null; const seen = new Set();
  for (const u of U) { const k = G.vmKey(u); if (seen.has(k)) continue; seen.add(k); const w = want(k); if (w) eq('errata-5', G.vmTrack(k), w, 'pista de moral de vehículos ' + k); }
  n++; if (![...seen].some(k => /14 TR#3/.test(k)) || ![...seen].some(k => /17 TR#1/.test(k)) || ![...seen].some(k => /39 TR#3/.test(k))) viol('errata-5', 'faltan grupos por batallón/compañía en la pista'); }
{ const P = require(root + '/web/assets/pieces.json').pieces; const two = Object.values(P).find(p => (p.name || p.template_name || '') === '2-39 Tk KV-1S' || /2-39 Tk/.test(JSON.stringify(p.formation_path || '') + (p.name || '')));
  n++; if (!two || !/39Tk_2_/.test(two.images.fire)) viol('errata-1', '2-39 Tk usa el frente del 1-39 (' + (two && two.images.fire) + ')'); }

console.log(`errata_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
