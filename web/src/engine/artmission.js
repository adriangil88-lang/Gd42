// Misiones de artillería sobre el estado (TCS 4.02, 18.0): munición BF, colocación, ajuste, dispersión,
// Fire For Effect combinado (Area + Point), Smoke, Illum, Continuous y cohetes.
(function (root) {
  const R = typeof require !== 'undefined';
  const T = R ? require('./tables.js') : root.TCS, AR = R ? require('./artillery.js') : root.ARTY, F = R ? require('./fire.js') : root.FIRE;
  const A = R ? require('./actions.js') : root.GDActions, S = R ? require('./status.js') : root.GDStatus, L = R ? require('./los.js') : root.LOS;
  const Cl = R ? require('./clock.js') : root.CLOCK, M = R ? require('./morale.js') : root.MORALE, X = R ? require('./smoke.js') : root.GDSmoke;
  const GS = R ? require('./state.js') : root.GDState, OP = R ? require('./opsheet.js') : root.GDOpSheet;
  const AM = {};
  AM.MM_DEFAULT = 105;   // calibre supuesto si la batería no declara mm (sin penalización de ≤90 mm)
  const other = s => s === 'german' ? 'soviet' : 'german';
  // Canadian Crucible (TCS 4.01): ambos bandos usan las reglas TCS estándar (columna 10, Battery/Battalion Fire); las reglas «soviéticas» de GD'42 3.1 no aplican.
  const isBR = () => !!(Cl && Cl.configId && Cl.configId() === 'br');
  const isCC = () => !!(Cl && Cl.configId && Cl.configId() !== 'gd42'), SOV = side => side === 'soviet' && !isCC(), isCCg = () => !!(Cl && Cl.configId && Cl.configId() === 'cc');   // isCCg: SOLO Canadian Crucible (CC 1.2.b); isCC: toda config TCS no-GD'42
  const SOV_ROWS = { '4.1': '4.1, 4.2', '4.2': '4.1, 4.2', '4.3': '4.3, 4.4, 4.7', '4.4': '4.3, 4.4, 4.7', '4.7': '4.3, 4.4, 4.7', '4.5': '4.5', '4.6': '4.6, 4.9', '4.9': '4.6, 4.9', '4.8': '4.8' };

  // ---- munición: {'105mm':{HE,Smk,Ill}, 'Katyusha':{Barrages}} (BF por calibre) ----
  // Fila «Ammo:» de la tabla de llegadas (Order of Arrival) -> {'105mm':{HE,Smk,Ill},'Katyusha':{Barrages}}
  AM.parseOoA = txt => { const out = {}; for (const m of String(txt).replace(/^Ammo:\s*/, '').matchAll(/(\d+mm|Rocket)\s*\(([^)]*)\)/g)) { const k = m[1] === 'Rocket' ? 'Katyusha' : m[1], o = out[k] = {};
      for (const q of m[2].split(',')) { const r = /(\d+)\s*(HE|Smk|Illum)/.exec(q); if (r) o[m[1] === 'Rocket' ? 'Barrages' : r[2] === 'Illum' ? 'Ill' : r[2]] = +r[1]; } } return out; };
  AM.ooaAmmo = (data, side, day) => { const t = (side === 'german' ? data.germanOrderOfArrival : data.sovietOrderOfArrival) || []; const e = t.find(x => /^Ammo:/.test(x.unit) && (day === 'Start' ? x.time === 'Start' : x.date === day && x.time === '0300')); return e ? AM.parseOoA(e.unit) : null; };
  AM.CAMPAIGN = { '4.4': 'Start', '4.7': null, '4.10': null };
  AM.addAmmo = (a, b) => { const o = JSON.parse(JSON.stringify(a || {})); for (const k in b) { o[k] = o[k] || {}; for (const t in b[k]) o[k][t] = (o[k][t] || 0) + b[k][t]; } return o; };
  AM.applyErr = (data, scnId, side, a) => { const er = ((data.errata || {}).ammo || {})[scnId]; if (!er || !er[side]) return a; a = JSON.parse(JSON.stringify(a || {})); for (const k in er[side]) a[k] = Object.assign(a[k] || {}, er[side][k]); return a; };   // erratas oficiales MMP (GD'42, 1 Aug 09)
  AM.ammoFor = (data, scnId, side) => {
    if (scnId === '4.4') { const o = AM.ooaAmmo(data, side, 'Start'); if (o) return o; }   // campaña 29 Nov: la fila «Start» de la tabla de llegadas
    const sc = (Array.isArray(data.scenarios) ? data.scenarios.find(x => x.id === scnId) : (data.scenarios || {})[scnId]) || {}; let a = (sc[side] || {}).ammo;
    a = AM.applyErr(data, scnId, side, a);
    if (!a && SOV(side)) {
      const t = data.sovietArtilleryAmmoTable; let row = t && t.rows[SOV_ROWS[scnId] || '4.3, 4.4, 4.7'];
      if (scnId === '4.10' && t) row = t.rows['4.8'].map((x, i) => x + t.rows['4.6, 4.9'][i]);       // 4.10 combina 4.8 y 4.9: suma de ambas filas (igual que 4.3 = 4.1+4.2)
      if (row) a = { '76mm': { HE: row[0], Smk: row[1], Ill: row[2] }, '122mm': { HE: row[3] }, Katyusha: { Barrages: row[4] } };
    }
    if (!a && side === 'german') { const gm = id => { const x = (Array.isArray(data.scenarios) ? data.scenarios.find(y => y.id === id) : (data.scenarios || {})[id]) || {}; return x.german && x.german.ammo; };
      a = scnId === '4.10' ? AM.addAmmo(AM.applyErr(data, '4.8', 'german', gm('4.8')), AM.applyErr(data, '4.9', 'german', gm('4.9'))) : gm('4.3'); }
    return JSON.parse(JSON.stringify(a || {}));
  };
  const markerOf = (st, ids) => ids.map(i => st.units[i]).find(u => u && /^offmap/.test(u.category));
  const mmOf = u => { const c = (u.ty && u.ty.caliber) || ''; const n = c.split('/').map(x => parseInt(x, 10)).filter(Boolean); return n.length ? Math.min(...n) : 0; };

  const mkBat = (st, b) => { const mk = markerOf(st, b.uids); if (!mk) return null; const on = b.uids.map(i => st.units[i]).filter(u => u && !/^offmap/.test(u.category)); const rocket = mk.category === 'offmap_rocket_marker';
    return { name: b.battery, marker: mk.uid, onmap: on.map(u => u.uid), opt: on.length > 0 && on.every(u => u.ccFlakOpt), mm: rocket ? 0 : mmOf(mk), bn: (on[0] && on[0].battalion) || null,
      kind: rocket ? 'rocket' : mk.category === 'offmap_artillery_battalion_marker' ? 'battalion' : 'battery', preplot: b.preplot || null, used: false, illUsed: false }; };
  // Artillería de refuerzo (campaña). Alemana: «Reinforcement Table» (Order of Arrival: «II-GD Arty», «7-II-253 Art»…): la batería queda disponible cuando llega su pieza.
  // Soviética (GD'42 2.? Artillery): «reinforcement Artillery Battalions become available when any battalion of the formation they are attached to enters play»: al llegar una unidad de la misma formación (brigada/división).
  // Los escenarios sueltos listan sus baterías en el Set up: no se añade nada. `st.artillery` también se amplía (panel y guardado).
  AM.registerArrivals = (st, uids) => { if (!st.arty || AM.CAMPAIGN[st.scenario] === undefined) return [];
    const added = [], all = Object.values(st.units), have = side => st.arty.side[side].bats;
    const reg = (side, name) => { if (have(side)[name]) return; const ids = all.filter(u => u.side === side && u.battery === name).map(u => u.uid); const b = mkBat(st, { battery: name, uids: ids, preplot: null }); if (!b) return;
      have(side)[name] = b; st.artillery[side].push({ battery: name, uids: ids, preplot: null }); added.push(side + ':' + name); };
    for (const id of uids) { const u = st.units[id]; if (!u) continue;
      if (u.side === 'german' && u.battery) reg('german', u.battery);
      if (u.side === 'soviet') for (const m of all) if (m.side === 'soviet' && m.battery && /^offmap/.test(m.category)) { const par = String(m.formation).split('/').slice(0, -1).join('/'); if (par.includes('/') && String(u.formation).startsWith(par + '/')) reg('soviet', m.battery); } }
    return added; };
  // Inicializa st.arty a partir de st.artillery (roster) y de la tabla de munición.
  AM.init = (st, data) => { DATA = data;
    const arty = { missions: [], illum: {}, cont: [], side: {} };
    for (const side of ['german', 'soviet']) {
      const bats = {}; for (const b of (st.artillery && st.artillery[side]) || []) { const x = mkBat(st, b); if (x) bats[b.battery] = x; }
      arty.side[side] = { ammo: AM.ammoFor(data, st.scenario, side), bats, start: null };
    }
    // CC 5.8: «Refuerzos: 1640 disponibles: 13th Field Regiment RCA, 105mm: 55 HE, 15 Humo». El canadiense NO tiene artillería ni munición al comienzo: sólo el 13th llega a las 1640 (las demás baterías del .vsav no existen en el libro).
    { const sc = (Array.isArray(data.scenarios) ? data.scenarios.find(x => x.id === st.scenario) : (data.scenarios || {})[st.scenario]) || {}, ar = isCC() && sc.soviet && sc.soviet.arrival;
      if (ar) { const keep = ((st.artillery && st.artillery.soviet) || []).find(b => b.battery === ar.battery); arty.side.soviet.bats = {}; arty.pending = { side: 'soviet', entry: keep || null, turn: ar.turn, ammo: ar.ammo, done: false }; if (st.artillery) st.artillery.soviet = []; } }
    st.arty = arty;
    // CC 5.8 regla opcional: «Si ambos jugadores están de acuerdo, el jugador canadiense recibe el 13th Field Regiment RCA al comienzo del escenario»: el 13th y su munición entran en el primer turno
    if (isCC() && arty.pending && st.opt13th) { arty.pending.turn = st.turn; AM.ccArrival(st); }
    return arty;
  };
  let DATA = null;
  // GD'42 1.5d: ambos bandos reciben munición al inicio del turno 0300 de cada día (la dotación inicial del escenario)
  AM.daily = st => { if (isCC() && AM.CAMPAIGN[st.scenario] === undefined) return; if (!st.arty || !DATA || st.turn !== '0300' || st.turn === st.firstTurn || st.arty.ammoDay === st.day) return; st.arty.ammoDay = st.day;
    for (const sd of ['german', 'soviet']) { const camp = AM.CAMPAIGN[st.scenario] !== undefined; const add = camp ? (AM.ooaAmmo(DATA, sd, st.day) || {}) : AM.ammoFor(DATA, st.scenario, sd), cur = st.arty.side[sd].ammo;   // campaña: fila «Ammo» del 0300 de la tabla de llegadas
      for (const k in add) { cur[k] = cur[k] || {}; for (const t in add[k]) cur[k][t] = (cur[k][t] || 0) + add[k][t]; } } };
  // CC 3.2.a (Control de fuego alemán, interferencias de radio): en vigor en 5.1, 5.2, 5.3 y 5.8; en 5.4 sólo de 2200 a 2400. Al comienzo de la Fase de Aviación y Artillería el alemán tira 1d6:
  // 0300–1000 del 8 Jun: 1–3 no dispara (y todo pre-anotado que entre es No Shoot), 4–6 dispara pero sin Fast Fire ni Battalion Fire. Después de las 1000 del 8 Jun: necesita 3–6 (Fast/Battalion permitidos). Se levanta a las 0100 del 9 Jun (salvo lo que diga el escenario).
  AM.ccFireControl = st => { if (!isCC() || !st.arty) return null; const sc = String(st.scenario).split(' ')[0]; if (!['5.1', '5.2', '5.3', '5.4', '5.7', '5.8'].includes(sc)) return null;
    const t = st.turn, hh = +t.slice(0, 2) * 60 + +t.slice(2), day8 = st.day === '8 Jun';
    if (sc === '5.4' && !(day8 && hh >= 22 * 60)) return null; if (sc !== '5.8' && sc !== '5.4' && !day8) return null;
    const stage1 = day8 && hh >= 180 && hh <= 600 && sc !== '5.4' && sc !== '5.8';
    const roll = T.d6(); return { roll, stage1, canFire: stage1 ? roll >= 4 : roll >= 3, noFast: stage1 }; };
  AM.ccArrival = st => { const p = st.arty && st.arty.pending; if (!p || p.done || st.turn !== p.turn) return false; p.done = true; const sd = st.arty.side[p.side];
    if (p.entry) { const b = mkBat(st, p.entry); if (b) { sd.bats[p.entry.battery] = b; if (st.artillery) st.artillery[p.side].push(p.entry); } }
    for (const k in p.ammo) { sd.ammo[k] = sd.ammo[k] || { HE: 0, Smk: 0, Ill: 0 }; for (const t in p.ammo[k]) sd.ammo[k][t] = (sd.ammo[k][t] || 0) + p.ammo[k][t]; }
    if (st.log) st.log.push({ t: 'ccarrival', battery: p.entry && p.entry.battery, turn: p.turn }); return true; };
  AM.newTurn = st => { if (!st.arty) return; AM.daily(st); AM.ccArrival(st); AM.brAmmo(st); st.arty.ccFC = AM.ccFireControl(st); if (st.arty.ccFC && st.log) st.log.push({ t: 'ccfc', roll: st.arty.ccFC.roll, ok: st.arty.ccFC.canFire }); for (const s of ['german', 'soviet']) for (const b of Object.values(st.arty.side[s].bats)) { b.used = false; b.illUsed = false; } st.arty.missions = []; for (const h of Object.keys(st.arty.illum || {})) if (typeof st.arty.illum[h] !== 'object' || !st.arty.illum[h].owner) delete st.arty.illum[h]; };   // Clean Up 2.0/26.2c: sólo el Illum de ARTILLERÍA; el de Mortero/IG (con dueño) se retira al empezar la Action Phase de su dueño

  const poolKey = (b, type) => b.kind === 'rocket' ? 'Katyusha' : b.mm + 'mm';
  const slot = type => type === 'Smoke' ? 'Smk' : type === 'Illum' ? 'Ill' : type === 'Rocket' ? 'Barrages' : 'HE';
  // Piezas on-map de una batería que pueden disparar (misma condición que `alive`)
  // BR 5.5: a las 1400 del 13 Sep el EE.UU. recibe 100 HE, 2 Smoke y 5 Illum de 105mm (una vez).
  AM.brAmmo = st => { if (!isBR() || !st.arty || String(st.scenario).slice(0, 3) !== '5.5' || st.day !== '13 Sep') return; const a = () => (st.arty.side.soviet.ammo['105mm'] = st.arty.side.soviet.ammo['105mm'] || { HE: 0, Smk: 0, Ill: 0 });   // BR 5.5: 0900 13 Sep «Artillery Ammunition: 5 HE» (O-5-11); 1400 13 Sep «100 HE, 2 Smoke, 5 Illum»
    if (st.turn === '0900' && !st.arty.brAmmo0900) { st.arty.brAmmo0900 = true; a().HE += 5; return true; }
    if (st.turn === '1400' && !st.arty.brAmmo) { st.arty.brAmmo = true; const m = a(); m.HE += 100; m.Smk += 2; m.Ill += 5; return true; } };
  AM.brWait = (st, u) => { if (!isBR() || u.brMovedAt == null) return false; const AC = R ? require('./actions.js') : root.GDActions; return AC.ccTimeKey(st.day, st.turn) - u.brMovedAt < 60; };   // BR (artillería en mapa): tras moverse, una hora de espera antes del fuego indirecto
  const flakNew = (st, u) => !!u.ccFlakOpt && u.ccFlakEnter === st.day + '|' + st.turn;   // CC 5.7: el 12 SS Flak no ejecuta misiones el turno en el que entra
  AM.firingOnmap = (st, b) => b.onmap.map(i => st.units[i]).filter(u => u && u.steps > 0 && !(b.opt && !u.hex) && !flakNew(st, u) && !AM.brWait(st, u) && !(isBR() && !u.hex) && !(u.pending && !u.hex) && u.mode === 'fire' && !(u.box && u.boxTurn === st.turn) && !u.status.fired && !u.status.suppressed && !u.status.paralyzed);
  // GD'42 2.1: «all firing units must be within a 5 hex radius of a common hex chosen by the German player»: existe un hex a <= r de todos
  AM.commonHex = (map, hexes, r) => { const u = [...new Set(hexes)]; if (u.length < 2) return true; return Object.keys(map.hexes).some(c => A.dist(map, c, u[0]) <= r && u.every(h => A.dist(map, c, h) <= r)); };
  const alive = (st, b) => !b.onmap.length || (b.opt && !b.onmap.some(i => st.units[i] && st.units[i].hex && st.units[i].steps > 0) && !A.ccFlakWaiting(st, b.onmap)) || b.onmap.map(i => st.units[i]).filter(u => u && u.steps > 0 && !(b.opt && !u.hex) && !flakNew(st, u) && !AM.brWait(st, u) && !(isBR() && !u.hex) && !(u.pending && !u.hex) && u.mode === 'fire' && !(u.box && u.boxTurn === st.turn) && !u.status.fired && !u.status.suppressed && !u.status.paralyzed).reduce((a, u) => a + u.steps, 0) >= 2;   // 24.6e: mín. 2 pasos activos, Fire Mode, sin Fired
  const strengthOf = (st, side, bats, good, m) => {
    const mk = st.units[bats[0].marker]; let fp;
    if (bats[0].kind === 'rocket') fp = mk.ty.strength_rocket;
    else if (bats.length > 1) {                                            // 18.5b: batallón alemán; marcador de batallón si existe, si no tabla (calibre menor)
      const bn = Object.values(st.units).find(u => u.ty && u.ty.category === 'offmap_artillery_battalion_marker' && u.side === side && new RegExp('^de_bn_' + bats[0].bn + '_').test(u.type_key || ''));
      fp = bn ? (good ? bn.ty.strength_good_side : bn.ty.strength_bad_side) : AR.printed({ mm: Math.min(...bats.map(b => b.mm)), battalion: true, good });
    } else fp = good ? mk.ty.strength_good_side : mk.ty.strength_bad_side;
    const mult = (m.continuous ? 1 : 2) * (m.fast ? 2 : 1) ;
    return bats[0].kind === 'rocket' ? fp : fp * mult;   // cohete: valor ya doblado en el marcador (18.6c)
  };

  // 18.4: observador válido
  // BR 1.2a: salvo hojas Prepared Defense, sólo los pelotones de Infantería observan (mortero y artillería)
  AM.brSpotterOk = (st, u) => { if (!isBR()) return true; if (u.category === 'infantry') return true;
    const sh = OP.sheets ? OP.sheets(st, u.side) : []; return sh.some(s => s.state !== 'failed' && /Prep/i.test(s.type || '') && s.units.includes(u.uid)); };
  // BR 1.5a: de día EE.UU. tiene siempre buena LOS (3 hexes o menos) a cualquier hex despejado para el fuego de artillería (observación aérea)
  AM.brAirSpot = (st, map, side, hex) => isBR() && side === 'soviet' && Cl.kind(st.turn) === 'Day' && map.terrain(hex) === 'clear';
  AM.observerOk = (st, map, uid, hex) => { const u = st.units[uid]; if (!u || !u.hex || u.offmap || u.steps <= 0 || u.mode !== 'fire' || u.status.suppressed || u.status.paralyzed) return false; if (!AM.brSpotterOk(st, u)) return false;
    if (AM.brAirSpot(st, map, u.side, hex)) return true;   // BR 1.5a
    if (!A.los(u.hex, hex, map, {}).clear) return false; return A.canSee(st, map, u.hex, hex); };
  AM.observers = (st, map, side, hex) => Object.values(st.units).filter(u => u.side === side && AM.observerOk(st, map, u.uid, hex)).map(u => u.uid);

  // 18.3(1): retirar Continuous propios del turno anterior
  AM.removeContinuous = (st, side) => { const a = st.arty; a.cont = a.cont.filter(c => c.side !== side); };

  // GD'42 3.1d(1): artillería de brigada/regimiento sólo con observadores de su formación (1st Gd Tk y 49 Tk pueden observar para 461/463/464)
  const ATTACH = { '1-695': '1319', '461': '1 Mech Bde', '463': '3 Mech Bde', '464': '10 Mech Bde' };
  AM.sovSpotterOk = (st, bats, obsUid) => { const o = st.units[obsUid]; if (!o) return null; const fk = o.formation || '';
    for (const b of bats) { const key = Object.keys(ATTACH).find(k => (b.name || '').indexOf(k) >= 0 || (b.bn || '').indexOf(k) >= 0); if (!key) continue;
      if (fk.indexOf(ATTACH[key]) >= 0) continue; if (key !== '1-695' && /1 Gd Tank Bde|49 Tank|49 Tk|1 Gd Tk/.test(fk)) continue; return 'GD\'42 3.1d: el observador debe ser de la formación a la que está agregada la artillería'; }
    return null; };
  // Minutos absolutos de un turno (HHMM; 0100..0600 son del día siguiente)
  // GD'42 3.1e + errata ítems 9 y 10 (MMP, 1 Aug 09): barrages preplaneados. plan = {side, bats, hex, path?, start:'HHMM', startDay?, duration(1-3), fast, continuous}.
  // Antes de empezar el escenario se trazan libremente para cualquier turno (también el primero); ya empezado, llegan >=6 h DESPUÉS de trazarse y >=6 h tras el último turno de ejecución de la misma unidad.
  // Duran 1-3 turnos; tras el primero, el objetivo puede pasar a cualquier hex a <=3 hexes del anterior (barrage andante): path[i] es el hex del turno i+1.
  const absT = (day, t) => Math.max(0, Cl.DAYS.indexOf(day)) * 1440 + (+t.slice(0, 2)) * 60 + (+t.slice(2));
  AM.absTime = absT;
  AM.turnAfter = (day, t, k) => { let d = day, x = t; for (let i = 0; i < k; i++) { const nx = Cl.nextTurn(d, x); if (!nx) break; d = nx.day; x = nx.t; } return { day: d, t: x }; };
  AM.plotStarted = st => st.pregame ? false : (st.scnFirst ? !(st.day === st.scnFirst.day && st.turn === st.scnFirst.turn) : st.phase !== 'setup');   // «al inicio del escenario» = antes de la primera Air & Artillery Phase y durante el primer turno
  AM.syncPlans = st => { const a = st.arty; if (!a) return; for (const side of ['soviet', 'german']) if (a.side[side]) for (const b of Object.values(a.side[side].bats)) b.plan = (a.plans || []).find(p => !p.done && p.bats.includes(b.name)) || null; };
  // Primer inicio legal y lista de inicios admisibles para trazar ahora (hasta 'max' turnos).
  AM.startOptions = (st, bats, max = 60) => { const a = st.arty, out = [], now = absT(st.day, st.turn), lastEnd = Math.max(-1, ...(a.plans || []).filter(p => (bats || []).some(n => p.bats.includes(n))).map(p => p.endAbs));
    let d = st.day, t = st.turn; for (let i = 0; i < 400 && out.length < max; i++) { const x = absT(d, t); if (x >= (AM.plotStarted(st) ? now + 360 : now) && (lastEnd < 0 || x >= lastEnd + 360)) out.push({ day: d, t }); const nx = Cl.nextTurn(d, t); if (!nx) break; d = nx.day; t = nx.t; } return out; };
  // CC 1.2.b: AMBOS jugadores pueden asignar artillería a fuego pre-anotado; solo al comienzo si el escenario lo permite (CC_PREREG_START: 5.3 canadiense, 5.6 alemán; los demás «Ninguno»).
  AM.CC_PREREG_START = { '5.3': 'soviet', '5.6': 'german' };
  AM.plot = (st, map, plan) => { const a = st.arty; if (!a || (plan.side !== 'soviet' && !(isCCg() && plan.side === 'german'))) return { ok: false, why: 'sólo soviético' }; a.plans = a.plans || [];
    const sd = a.side[plan.side], bats = (plan.bats || []).map(n => sd.bats[n]); if (!bats.length || bats.some(b => !b)) return { ok: false, why: 'batería desconocida' };
    if (isCCg() && !AM.plotStarted(st) && AM.CC_PREREG_START[String(st.scenario).split(' ')[0]] !== plan.side) return { ok: false, why: 'CC 1.2.b / escenario: «Fuego de barrera pre-anotado: Ninguno» al comienzo (trázalo con al menos 6 h de antelación una vez empezada la partida)' };
    if (isCCg() && plan.type && !['HE', 'Smoke'].includes(plan.type)) return { ok: false, why: 'CC 1.2.b: tipo HE o humo' };
    if (!AM.plotStarted(st) && bats.some(b => /^no pre-plot/i.test(b.preplot || ''))) return { ok: false, why: 'Set up del escenario: «no pre-plot» (la batería no traza barrage antes de empezar)' };
    const ccReg = isCCg() && plan.side === 'soviet' && bats.some(b => /^(14th|19th)/.test(b.name || ''));
    if (ccReg) { for (const b of bats) if (/^(14th|19th)/.test(b.name || '') && a.plans.filter(p => p.bats.includes(b.name) && p.ccReg).length >= 2) return { ok: false, why: 'CC 2.4.a: ' + b.name + ' sólo puede disparar 2 veces en el escenario de campaña (cada misión pre-anotada cuenta, aunque sea No Shoot)' }; plan = Object.assign({}, plan, { duration: 3, fast: true, continuous: false, type: 'HE' }); }
    const dur = Math.max(1, Math.min(3, plan.duration | 0 || 1)); if (plan.fast && bats.some(b => !AR.canFast(b.mm))) return { ok: false, why: 'Fast Fire sólo <=122mm' };
    const sDay = plan.startDay || st.day, sAbs = absT(sDay, plan.start), now = absT(st.day, st.turn);
    if (sAbs < now) return { ok: false, why: 'el inicio no puede estar en el pasado' };
    if (AM.plotStarted(st) && sAbs < now + 360) return { ok: false, why: 'GD\'42 3.1e (errata 9): empezado el escenario, el barrage llega al menos 6 h después de trazarse' };
    if (!isCCg()) for (const b of bats) { const last = a.plans.filter(p => p.bats.includes(b.name)).reduce((x, p) => Math.max(x, p.endAbs), -1); if (last >= 0 && sAbs < last + 360) return { ok: false, why: 'GD\'42 3.1e: 6 horas desde el último turno de ejecución' }; }
    let path = (plan.path && plan.path.length ? plan.path : [plan.hex]).slice(0, dur); if (ccReg) while (path.length < dur) path.push(path[path.length - 1]); if (path[0] !== plan.hex) return { ok: false, why: 'la ruta debe empezar en el hex objetivo' };
    for (let i = 1; i < path.length; i++) if (A.dist(map, path[i - 1], path[i]) > 3) return { ok: false, why: 'GD\'42 3.1e (errata 10): el objetivo se desplaza como mucho 3 hexes por turno' };
    if (isCCg() && plan.side === 'soviet' && bats.some(b => /^(14th|19th)/.test(b.name || ''))) { const V = R ? require('./victory.js') : root.GDVictory, cd = Object.values(((V && V.data) || (typeof window !== 'undefined' && window.__victory) || {}).cdb || {}).flat(); const bad = path.find(h => !cd.includes(h)); if (bad) return { ok: false, why: 'CC 2.4.a: la 14th/19th sólo tira a hexes de los CDBs de Putot, Norrey o Bretteville (' + bad + ' no lo es)' }; }
    const e = AM.turnAfter(sDay, plan.start, dur - 1);
    const rec = { id: (a.planSeq = (a.planSeq || 0) + 1), bats: plan.bats.slice(), hex: plan.hex, path, start: plan.start, startDay: sDay, startAbs: sAbs, duration: dur, fast: !!plan.fast, continuous: !!plan.continuous, ccReg: !!ccReg, type: bats[0].kind === 'rocket' ? 'Rocket' : (isCCg() && plan.type === 'Smoke' ? 'Smoke' : 'HE'), side: plan.side, fired: 0, done: false, plotted: now, endAbs: absT(e.day, e.t) };
    a.plans.push(rec); AM.syncPlans(st); return { ok: true, plan: rec }; };
  // En la Air & Artillery Phase: genera la misión de cada plan activo (sin observador; no ajustable ni cancelable)
  // CC 2.4.a: «si en el momento de la ejecución no hay una hoja de operaciones de ataque canadiense dirigida a recuperar el CDB donde se ha planificado el fuego, se convierte automáticamente en un No Shoot»
  // Interpretación (LEDGER): hoja Canadiense (soviet) implementada, abierta, de tipo Attack, con algún objetivo dentro del CDB del hex o con el nombre de su población.
  AM.ccAttackOnCDB = (st, hex) => { const V = R ? require('./victory.js') : root.GDVictory, data = (V && V.data) || (typeof window !== 'undefined' && window.__victory) || {}, cdb = data.cdb || {}, nm = Object.keys(cdb).find(k => cdb[k].includes(hex)); if (!nm) return false;
    return ((st.opsheets && st.opsheets.soviet) || []).some(sh => sh.type === 'Attack' && sh.implemented && sh.state === 'open' && (sh.objectives || []).some(o => cdb[nm].includes(o) || String(o).toLowerCase() === nm.toLowerCase())); };
  AM.activatePlans = (st, map) => { const a = st.arty, out = []; if (!a || !a.plans) return out;
    for (const p of a.plans) { if (p.done || absT(st.day, st.turn) < p.startAbs) continue; if (p.lastAbs === absT(st.day, st.turn)) continue; /* 3.1e: un plan dispara a lo sumo una vez por turno (idempotente) */ p.lastAbs = absT(st.day, st.turn); const sd = a.side[p.side || 'soviet'];
      if (p.bats.some(n => sd.bats[n] && sd.bats[n].used)) { p.lastAbs = undefined; continue; }   // la batería ya disparó este turno (18.x una misión por batería y turno): el plan espera, no se libera la batería
      const hex = p.path[Math.min(p.fired, p.path.length - 1)];
      if (p.ccReg && p.fired === 0 && !AM.ccAttackOnCDB(st, hex)) { p.done = true; out.push({ plan: p.id, ended: 'CC 2.4.a: sin hoja de operaciones de ataque canadiense dirigida a recuperar el CDB: No Shoot (cuenta como una de las dos misiones)', noshoot: true }); continue; }
      const r = AM.place(st, map, { side: p.side || 'soviet', type: p.type, bats: p.bats, hex, fast: p.fast, continuous: p.continuous, preplanned: true, noAmmo: !!p.ccReg });
      if (!r.ok) { p.done = true; out.push({ plan: p.id, ended: r.why }); continue; }
      p.fired++; out.push({ plan: p.id, mission: r.mission }); if (p.fired >= p.duration) p.done = true; }
    AM.syncPlans(st); return out; };
  // Colocar misión. m = {side, type:'HE'|'Smoke'|'Illum'|'Rocket', bats:[nombres], hex, observer, fast, continuous}
  AM.place = (st, map, m) => {
    const a = st.arty, sd = a.side[m.side]; if (!sd) return { ok: false, why: 'sin artillería' };
    const bats = (m.bats || []).map(n => sd.bats[n]); if (!bats.length || bats.some(b => !b)) return { ok: false, why: 'batería desconocida' };
    const type = m.type || 'HE'; const rocket = bats[0].kind === 'rocket';
    if (SOV(m.side)) {   // GD'42 3.1: sólo Battalion Fire; Katyusha/376 Howitzer/Fast Fire sólo en barrages preplaneados
      if (!m.preplanned && (rocket || bats.some(b => /376/.test(b.name || '') || /376/.test(b.bn || '')) || m.fast)) return { ok: false, why: 'GD\'42 3.1b/3.1d: sólo en barrage preplaneado' };
      if (!m.preplanned && bats.some(b => b.plan && !b.plan.done)) return { ok: false, why: 'GD\'42 3.1e: batería con barrage preplaneado pendiente' };
      if (!m.preplanned && type !== 'Illum') { const rr = AM.sovSpotterOk(st, bats, m.observer); if (rr) return { ok: false, why: rr }; } }
    if (isCCg() && !m.preplanned && bats.some(b => b.plan && !b.plan.done)) return { ok: false, why: 'CC 1.2.b: la artillería asignada a fuego pre-anotado no puede efectuar otra misión hasta que se resuelva' };
    if (rocket !== (type === 'Rocket')) return { ok: false, why: 'tipo incompatible' };
    if (bats.some(b => !alive(st, b))) return { ok: false, why: 'batería sin unidades en mapa' };
    if (isCC() && m.side === 'soviet' && bats.some(b => /^(14th|19th)/.test(b.name || '')) && !m.preplanned) return { ok: false, why: 'CC 2.4.a: 14th/19th Regt sólo disparan fuego de barrera pre-anotado (CC 1.2.b)' };
    if (m.side === 'german' && st.arty.ccFC) { const fc = st.arty.ccFC; if (!fc.canFire) return { ok: false, why: 'CC 3.2.a: control de fuego (tirada ' + fc.roll + ')' }; if (fc.noFast && (m.fast || bats.length > 1 || bats[0].kind === 'battalion')) return { ok: false, why: 'CC 3.2.a: sin fuego rápido ni de batallón (tirada ' + fc.roll + ')' }; }
    { const bf = (((DATA || {}).batteryFrom || {})[String(st.scenario).split(' ')[0]] || {}); const late = bats.find(b => bf[b.name] && (/ /.test(bf[b.name]) ? A.ccTimeKey(st.day, st.turn) < A.ccTimeKey(bf[b.name].split(' ').slice(0, 2).join(' '), bf[b.name].split(' ')[2]) : (st.turn < bf[b.name] && st.turn >= '0300'))); if (late) return { ok: false, why: late.name + ': disponible desde ' + bf[late.name] }; }
    if (type === 'Illum') { if (bats.length !== 1 || bats[0].illUsed || Cl.kind(st.turn) !== 'Night') return { ok: false, why: 'Illum no disponible (sólo de noche)' }; }
    else if (bats.some(b => b.used)) return { ok: false, why: 'batería ya usada este turno' };
    if (bats.length > 1) { if (type !== 'HE' || !bats[0].bn || bats.some(b => b.bn !== bats[0].bn || b.kind !== 'battery')) return { ok: false, why: 'Battalion Fire sólo HE del mismo batallón' }; }
    // CC 3.2.c (artillería de tablero alemana): «todas las unidades de una batería dada deben estar a 1 hex de un único hex común para poder efectuar misiones de artillería» (por batería; la regla de radio 5 es del GD'42 y no aplica a CC)
    if (isCCg() && m.side === 'german') for (const b of bats) { const fu = AM.firingOnmap(st, b).filter(u => u.hex); if (fu.length > 1 && !AM.commonHex(map, fu.map(u => u.hex), 1)) return { ok: false, why: 'CC 3.2.c: todas las unidades de la batería ' + b.name + ' deben estar a 1 hex de un hex común' }; }
    if (bats.length > 1 && m.side === 'german' && !isCCg()) { const fu = bats.flatMap(b => AM.firingOnmap(st, b)).filter(u => u.hex); if (fu.length > 1 && !AM.commonHex(map, fu.map(u => u.hex), 5)) return { ok: false, why: 'GD\'42 2.1: Battalion Fire con artillería on-map: todas las piezas a <=5 hexes de un hex común' }; }
    if (m.fast && (type !== 'HE' || bats.some(b => !AR.canFast(b.mm)))) return { ok: false, why: 'Fast Fire sólo HE <=122mm' };
    if (m.continuous && type !== 'HE') return { ok: false, why: 'Continuous sólo HE' };
    if (a.missions.some(x => x.type !== 'Illum' && type !== 'Illum' && x.hex === m.hex)) return { ok: false, why: 'un Barrage por hex' };
    if (type !== 'Illum' && !m.preplanned && !m.naval) { if (!m.observer || !AM.observerOk(st, map, m.observer, m.hex) || st.units[m.observer].side !== m.side) return { ok: false, why: 'sin observador válido' }; }
    // coste (18.2c): batería 1 / marcador de batallón 3 / Battalion Fire 3 total; Fast x3 (18.6a «triple the Battery Fires you normally would»). Soviético (3.1a: cada punto de munición = un Battalion Fire): 1; con Fast Fire 3
    const cost = m.noAmmo ? 0 : type === 'Rocket' || type === 'Illum' ? 1 : SOV(m.side) ? (m.fast ? 3 : 1) : AR.ammoCost({ battalion: bats.length > 1 || bats[0].kind === 'battalion', fast: !!m.fast });
    const key = poolKey(bats[0], type); if (bats.length > 1) { /* calibre menor */ }
    const kmm = bats.length > 1 ? Math.min(...bats.map(b => b.mm)) + 'mm' : key; const pool = sd.ammo[kmm]; const sl = slot(type);
    if (!m.noAmmo && (!pool || (pool[sl] || 0) < cost)) return { ok: false, why: 'sin munición ' + kmm + ' ' + sl };
    if (pool) pool[sl] -= cost;   // CC regimientos canadienses: «Estos fuegos de barrera no consumen munición» (noAmmo: coste 0)
    if (type === 'Illum') { bats[0].illUsed = true; a.illum[m.hex] = st.turn; return { ok: true, auto: true, cost }; }
    for (const b of bats) b.used = true;
    const mission = Object.assign({}, m, { type, cost, pool: kmm, slotKey: sl, state: 'placed', origHex: m.hex });
    a.missions.push(mission); return { ok: true, mission, cost };
  };

  // direcciones de dispersión (1..6): vecinos ordenados por ángulo
  /* Scatter Diagram del mapa (GD'42): 1 = N, 2 = NE, 3 = SE, 4 = S, 5 = SW, 6 = NW (lectura del diagrama impreso). 1.1c: si la dispersión sale del mapa (vecino inexistente) => null: «have no effect» */
  AM.SCAT_DIR = ['N', 'NE', 'SE', 'S', 'SW', 'NW'];
  AM.stepDir = (map, hex, k) => { const d = AM.SCAT_DIR[(((k | 0) - 1) % 6 + 6) % 6]; const nn = map.neighbors(hex).find(n => n.dir === d); return nn ? nn.id : null; };
  const scatterTo = (map, hex, dir, n) => { let h = hex; for (let i = 0; i < n && h; i++) h = AM.stepDir(map, h, dir); return h; };

  // 18.7: columna de ajuste
  // GD'42 2.1a: el alemán puede designar TRPs; la distancia spotter-objetivo del ajuste puede sustituirse por la del TRP más cercano (sigue haciendo falta un spotter con LOS)
  AM.setTRP = (st, side, hex) => { if (side !== 'german') return false; st.trp = st.trp || []; if (!st.trp.includes(hex)) st.trp.push(hex); return true; };
  // GD'42 2.1a: el TRP sustituye al observador en la distancia del Adjustment Table, pero «still need a regular spotter with a clear LOS to the target and TRP hexes»: sólo cuenta un TRP que el observador ve (LOS libre y visibilidad, 7.0)
  AM.trpSeen = (st, map, o, t) => t === o.hex || (A.los(o.hex, t, map, {}).clear && A.canSee(st, map, o.hex, t));
  AM.rangeFor = (st, map, m, o) => { let r = A.dist(map, o.hex, m.hex); if (AM.brAirSpot(st, map, m.side, m.hex)) r = Math.min(r, 3); if (m.side === 'german' && st.trp) for (const t of st.trp) if (AM.trpSeen(st, map, o, t)) r = Math.min(r, A.dist(map, t, m.hex)); return r; };
  AM.columnFor = (st, map, m) => {
    if (m.naval) { const sd0 = st.arty.side[m.side], kind0 = Cl.kind(st.turn);   // BR, bombardeo naval: se supone a la distancia mínima de la última columna de la Adjustment Table; sin observador
      return AR.column({ start: sd0.start != null ? sd0.start : AR.startColumn('German'), spotterPrepDefense: false, spotterUnassignedOrMove: false, spotterHigher40: false, night: kind0 === 'Night', illuminated: A.isIllum(st, map, m.hex), twilight: kind0 === 'Twilight', snow: !!st.snow, range: 7 }); }
    const sd = st.arty.side[m.side], start = sd.start != null ? sd.start : AR.startColumn(SOV(m.side) ? 'Soviet' : 'German');
    const o = st.units[m.observer], sheet = OP.sheets ? OP.sheets(st, m.side).find(s => s.state !== 'failed' && s.units.includes(o.uid)) : null;
    const kind = Cl.kind(st.turn);
    return AR.column({ start, spotterPrepDefense: !!(sheet && sheet.type === 'Prep.Defense'), spotterUnassignedOrMove: st.command !== false && (!o.assigned || (sheet && sheet.type === 'Move')),
      spotterHigher40: (map.elev(o.hex) - map.elev(m.hex)) >= 40, night: kind === 'Night', illuminated: A.isIllum(st, map, m.hex), twilight: kind === 'Twilight', snow: !!st.snow, range: AM.rangeFor(st, map, m, o) });
  };

  // Ajuste de una misión (18.7). rolls: {adj, scat, dir, dist}
  AM.adjust = (st, map, m, rolls = {}) => {
    const sd = st.arty.side[m.side], bats = m.bats.map(n => sd.bats[n]);
    if (m.type === 'Rocket') { const rad = st.units[bats[0].marker].ty.radius || 5, dir = rolls.dir || T.d6(), dist = rolls.dist || T.d6();   /* 18.6c: distancia = tirada del dado blanco (sin tope) */
      { const nh = scatterTo(map, m.hex, dir, Math.max(1, dist)); if (!nh) { m.state = 'offmap'; m.good = false; m.scattered = true; m.offMap = true; return { result: 'Rocket', offMap: true, hex: m.hex, preplanned: !!m.preplanned, good: false, dirRoll: dir, distRoll: dist }; } m.hex = nh; } const adjD = m.preplanned ? (rolls.adj || T.d6()) : null; m.good = m.preplanned ? adjD <= 3 : true; m.scattered = true; m.state = 'adjusted'; return { result: 'Rocket', hex: m.hex, preplanned: !!m.preplanned, good: m.good, dirRoll: dir, distRoll: dist, adjDie: adjD }; }   // dados informados: dirRoll/distRoll/adjDie (la UI/oráculo ven TODOS los dados)   // 3.1e: cohetes dispersan según 18.6c; Good/Bad Shoot 1d6
    if (m.preplanned && !m.naval) {   // GD'42 3.1e: sin observador; dispersión 1d6 dirección + 1d6 distancia (1:0, 2-3:1, 4-5:2, 6:3); Good Shoot 1-3, Bad Shoot 4-6
      const dir = rolls.dir || T.d6(), d = rolls.dist || T.d6(), n = isCCg() ? (d <= 3 ? 0 : d <= 5 ? 1 : 2) : (d === 1 ? 0 : d <= 3 ? 1 : d <= 5 ? 2 : 3), g = rolls.adj || T.d6();   // CC (fuego pre-anotado): tabla propia; ver cc_prereg_oracle
      if (n) { const nh = scatterTo(map, m.hex, dir, n); if (!nh) { m.state = 'offmap'; m.good = false; m.scattered = true; m.offMap = true; return { result: 'Bad Shoot', offMap: true, hex: m.hex, preplanned: true, dirRoll: dir, distRoll: d, adjDie: g }; } m.hex = nh; } m.good = g <= 3; m.scattered = n > 0; m.state = 'adjusted'; return { result: m.good ? 'Good Shoot' : 'Bad Shoot', hex: m.hex, preplanned: true, dirRoll: dir, distRoll: d, adjDie: g }; }
    const blocked = !m.naval && !AM.observerOk(st, map, m.observer, m.hex);
    if (blocked) { m.state = 'noshoot'; m.good = false; sd.ammo[m.pool][m.slotKey] += m.cost; for (const b of bats) b.used = false; return { result: 'No Shoot', why: 'sin LOS del observador', refunded: true }; }   // 18.3(2) + 18.7b: automático No Shoot = «nothing happened», munición devuelta
    const col = AM.columnFor(st, map, m), r = AR.adjust(col, rolls.adj); m.column = col; m.adjRoll = r.roll; let res = r.result;
    if (res === 'No Shoot') { m.state = 'noshoot'; sd.ammo[m.pool][m.slotKey] += m.cost; for (const b of bats) b.used = false; return { result: res, column: col, roll: r.roll, refunded: true }; }   // 18.7b
    if (res === 'Scatter') {
      const d = rolls.scat != null ? rolls.scat : T.d6(), sc = AR.scatterDistance(d), dir = rolls.dir || T.d6();
      if (sc.opponentChooses) m.opponentChooses = 3; else { const nh = scatterTo(map, m.hex, dir, sc.hexes); if (!nh) { m.state = 'offmap'; m.good = false; m.scattered = true; m.offMap = true; return { result: res, column: col, roll: r.roll, hex: m.hex, scatterDie: d, dirRoll: dir, offMap: true }; } m.hex = nh; }
      m.good = false; m.scattered = true; m.state = 'adjusted'; return { result: res, column: col, roll: r.roll, hex: m.hex, scatterDie: d, dirRoll: dir, opponentChooses: !!sc.opponentChooses };
    }
    m.good = res === 'Good Shoot'; m.state = 'adjusted'; return { result: res, column: col, roll: r.roll };
  };
  AM.chooseScatter = (st, map, m, hex) => { if (!m.opponentChooses || A.dist(map, m.origHex, hex) > m.opponentChooses) return false; m.hex = hex; m.opponentChooses = 0; return true; };

  const zoneOf = (map, m) => (m.bats.length > 1 || m.battalion || (m.bn)) ? [m.hex].concat(map.neighbors(m.hex).map(n => n.id || n)) : [m.hex];
  // marcadores activos (misiones ajustadas + Continuous previos): lista de barrages
  const barrageList = (st, map) => {
    const out = [];
    for (const m of st.arty.missions) { if (m.state !== 'adjusted' || m.type === 'Smoke' || m.type === 'Illum') continue; out.push(m); }
    for (const c of st.arty.cont) out.push(c);
    return out;
  };
  const isBnMission = (st, m) => { const sd = st.arty.side[m.side]; const bats = m.bats.map(n => sd.bats[n]); return bats.length > 1 || bats[0].kind === 'battalion'; };
  /* 18.6c + GD'42 3.1c: Attack Zone del Rocket = «radius of 5 hexes» alrededor del Barrage marker (marcador «Radius 5»): todos los hexes a distancia <= radio (radio 1 = zona de batallón) */
  const rocketZone = (st, map, m) => { const sd = st.arty.side[m.side], b0 = sd && sd.bats[m.bats[0]], mk = b0 && st.units[b0.marker], rad = (mk && mk.ty && mk.ty.radius) || 5; const seen = new Set([m.hex]); let ring = [m.hex]; for (let r = 0; r < rad; r++) { const nx = []; for (const h of ring) for (const n of map.neighbors(h)) { const id = n.id || n; if (!seen.has(id)) { seen.add(id); nx.push(id); } } ring = nx; } return [...seen]; };
  const zoneHexes = (st, map, m) => { m._bn = m._bn !== undefined ? m._bn : isBnMission(st, m); return m.type === 'Rocket' ? rocketZone(st, map, m) : m._bn ? [m.hex].concat(map.neighbors(m.hex).map(n => n.id || n)) : [m.hex]; };
  const zoneStr = (st, m) => { const sd = st.arty.side[m.side], bats = m.bats.map(n => sd.bats[n]); return strengthOf(st, m.side, bats, !!m.good, m); };
  const adjHexes = (st, map, m) => { if (m.type === 'Rocket') return []; const z = new Set(zoneHexes(st, map, m)), adj = new Set(); for (const h of z) for (const n of map.neighbors(h)) { const id = n.id || n; if (!z.has(id)) adj.add(id); } return [...adj]; };

  // Ataque de Area Fire indirecto (artillería/Sortie) de fuerza total 'strength' sobre la pila de 'side' en el hex.
  AM.areaHit = (st, map, h, side, strength, opts = {}) => {
    const us = S.stackAt(st, h, side).filter(u => u.steps > 0), kind = Cl.kind(st.turn); const vul = us.filter(u => A.areaVulnerable(u, ['high'])); if (!vul.length) return null;
    if (us.some(x => ['Pio.632', 'Bau.22'].includes(x.battalion))) st.pioFree = true;   // GD'42 2.3: «until any of them is attacked on the Fire Table»
    const tgt = A.targetInfo(st, map, h, side, ['high']); if (!tgt.steps) return null; tgt.artyOrMortar = true; tgt.spotted = true;
    const rf = F.area([{ cls: 'high', strength, steps: 0, range: 3 }], tgt, { artillery: true, smoke: false }, opts.rollF);
    A.brtMark(us, rf); if (rf.steps > 0) { const d = A.removeArea(vul, rf.steps); rf.lost = d.lost.map(u => u.uid); }
    const alive = S.stackAt(st, h, side).filter(u => u.category !== 'vehicle' && !(u.ty && u.ty.defense && u.ty.defense.target_class === 'Point'));
    if (rf.morale && alive.length) { const ck = alive.map(u => ({ printed: A.printedMorale(u) + GS.bmOf(st, u) + (OP.moraleFlag(st, u) ? 2 : 0), stepsLost: u.stepsMax - u.steps }));
      const mc = M.check(ck, 0, { night: kind === 'Night', protectiveOrPartly: tgt.terrain !== 'Open' && tgt.terrain !== 'Billiard Table', dugIn: tgt.posture === 'Dug In' }, opts.rollM);
      rf.moraleCheck = mc; rf.moraleEffect = S.applyMorale(st, map, h, mc.result, [h], { side, artyPhase: true }); }   // 17.4l: Artillery Mission en la Aircraft & Artillery Phase
    return rf;
  };
  // Fire For Effect de todas las misiones ajustadas (+ Continuous): resuelve cada hex una vez
  AM.fireForEffect = (st, map, opts = {}) => {
    const a = st.arty, rep = { smoke: [], hexes: [] };
    for (const m of a.missions) if (m.state === 'adjusted' && m.type === 'Smoke') { X.place(st, m.hex, 'barrage', m.side, map.terrain(m.hex), 2); rep.smoke.push(m.hex); m.state = 'done'; }   // 19: Smoke Nivel 2
    const bl = barrageList(st, map), total = {}, point = {};
    for (const m of bl) { const s = zoneStr(st, m); const z = new Set(zoneHexes(st, map, m));
      for (const h of z) { total[h] = (total[h] || 0) + s; (point[h] = point[h] || []).push(m); }
      for (const h of adjHexes(st, map, m)) total[h] = (total[h] || 0) + s / 2; }
    const kind = Cl.kind(st.turn); const results = [];
    const order = [st.firstArt || st.first, other(st.firstArt || st.first)];
    for (const h of Object.keys(total)) {
      for (const side of order) {
        const us = S.stackAt(st, h, side).filter(u => u.steps > 0); if (!us.length) continue;
        const r = { hex: h, side, strength: total[h], area: null, points: [] };
        r.area = AM.areaHit(st, map, h, side, total[h], opts);
        // Point (18.9): cada paso Point en la Attack Zone, por cada Barrage que le ataca (GD'42 3.1c: el Rocket también tira en la tabla Point con −1)
        for (const m of point[h] || []) {
          const pts = S.stackAt(st, h, side).filter(u => u.steps > 0 && u.ty && u.ty.defense && u.ty.defense.target_class === 'Point');
          // 18.9b «Roll two dice for each Point target step … for each Barrage marker attacking it»: UNA tirada independiente por paso (los destruidos se retiran uno a uno), no «hasta fallar»
          for (const u of pts) { const n0 = u.steps; for (let i = 0; i < n0 && u.steps > 0; i++) { const sd = st.arty.side[m.side]; const mm = Math.min(...m.bats.map(n => sd.bats[n].mm).filter(Boolean)) || AM.MM_DEFAULT;
              const k = AR.pointKill({ fast: !!m.fast, bad: !m.good, targetMove: u.mode === 'move', continuous: !!m.continuous, mm, extra: m.type === 'Rocket' ? -1 : 0 }, opts.rollP);   /* GD'42 3.1c: Rocket vs Point −1 */
              r.points.push({ uid: u.uid, battery: m.bats.join('+'), sum: k.sum, modified: k.modified, kill: k.kill }); if (k.kill) A.removeSteps([u], 1); } }
        }
        if (r.area || r.points.length) results.push(r);
      }
    }
    rep.hexes = results;
    // 18.8b/18.6b: retirar Barrage; Continuous permanecen
    for (const m of a.missions) { if (m.state === 'adjusted') { if (m.continuous) a.cont.push({ side: m.side, type: m.type, bats: m.bats, hex: m.hex, good: m.good, fast: m.fast, continuous: true, state: 'adjusted' }); m.state = 'done'; } }
    A.resolveVMFails && A.resolveVMFails(st, map, [], { syr: false });
    return rep;
  };
  // 17.7b: hex dentro de una Attack Zone vigente (Barrages continuos o misiones ajustadas)
  /* 18.6b: «Continuous Fire Attack Zones (but not adjacent hexes) block LOS like Smoke» */
  AM.inContZone = (st, map, hex) => !!st.arty && (st.arty.cont || []).some(m => m.bats && zoneHexes(st, map, m).includes(hex));
  AM.inAttackZone = (st, map, hex) => { if (!st.arty) return false; for (const m of (st.arty.cont || []).concat((st.arty.missions || []).filter(x => x.state === 'adjusted' && x.type !== 'Smoke' && x.type !== 'Illum'))) if (zoneHexes(st, map, m).includes(hex)) return true; return false; };
  // 18.8c: Barrage vigente ataca a unidades que ENTRAN en zona o adyacente
  AM.entering = (st, map, uid, hex, opts = {}) => {
    const u = st.units[uid]; if (!u || !st.arty) return null; let tot = 0;
    for (const m of st.arty.cont) { const z = new Set(zoneHexes(st, map, m)); const s = zoneStr(st, m); if (z.has(hex)) tot += s; else if (adjHexes(st, map, m).includes(hex)) tot += s / 2; }
    if (!tot) return null;
    if (u.ty && u.ty.defense && u.ty.defense.target_class === 'Point') { let hit = null; const rolls = [];   // 18.9b: «Make this same attack roll (once per target step per hex) whenever a moving Point target enters a Barrage marker's Attack Zone»: una tirada por paso y por Barrage (con el calibre real de la batería)
      for (const m of st.arty.cont) if (zoneHexes(st, map, m).includes(hex)) { const sd = st.arty.side[m.side], mm = Math.min(...m.bats.map(n => sd && sd.bats[n] && sd.bats[n].mm).filter(Boolean)) || AM.MM_DEFAULT, n0 = u.steps;
        for (let i = 0; i < n0 && u.steps > 0; i++) { const k = AR.pointKill({ fast: !!m.fast, bad: !m.good, targetMove: true, continuous: true, mm, extra: m.type === 'Rocket' ? -1 : 0 }, opts.rollP); rolls.push(k); if (k.kill) { A.removeSteps([u], 1); hit = hit || k; } } }
      return { point: true, hit, rolls }; }
    const tgt = { terrain: A.terrainClass(map.terrain(hex)), posture: 'Move', steps: u.steps, spotted: true, artyOrMortar: true };
    const rf = F.area([{ cls: 'high', strength: tot, steps: 0, range: 3 }], tgt, { artillery: true }, opts.rollF);
    A.brtMark([u], rf); if (rf.steps > 0) { const d = A.removeSteps([u], rf.steps); rf.lost = d.lost.map(x => x.uid); } return rf;
  };
  // 17.4g / 22.0 paso 4: el Barrage ataca a la PILA que entra (Area Fire con los pasos de todo el stack; los Point targets se atacan uno a uno). Devuelve la lista de resultados.
  AM.enteringStack = (st, map, units, hex, opts = {}) => {
    if (!st.arty || !st.arty.cont || !st.arty.cont.length) return null; const live = units.filter(u => u && u.steps > 0), out = [];
    const isPt = u => u.ty && u.ty.defense && u.ty.defense.target_class === 'Point';
    for (const u of live.filter(isPt)) { const r = AM.entering(st, map, u.uid, hex, opts); if (r) out.push(r); }
    const area = live.filter(u => !isPt(u) && u.steps > 0); if (!area.length) return out.length ? out : null;
    let tot = 0; for (const m of st.arty.cont) { const z = new Set(zoneHexes(st, map, m)); const str = zoneStr(st, m); if (z.has(hex)) tot += str; else if (adjHexes(st, map, m).includes(hex)) tot += str / 2; }
    if (!tot) return out.length ? out : null;
    const tgt = { terrain: A.terrainClass(map.terrain(hex)), posture: 'Move', steps: area.reduce((a2, u) => a2 + u.steps, 0), spotted: true, artyOrMortar: true };
    const rf = F.area([{ cls: 'high', strength: tot, steps: 0, range: 3 }], tgt, { artillery: true }, opts.rollF);
    A.brtMark(area, rf); if (rf.steps > 0) { const d = A.removeSteps(area, rf.steps); rf.lost = d.lost.map(x => x.uid); } out.push(rf); return out;
  };
  // 18.8a: hexes propios con objetivos A / B no-vehículo en Fire Mode en o adyacentes a una Attack Zone (misiones ajustadas)
  AM.suppressCandidates = (st, map, side) => { const hs = new Set(); for (const m of st.arty.missions) { if (m.state !== 'adjusted' || m.type === 'Smoke') continue; for (const h of zoneHexes(st, map, m).concat(adjHexes(st, map, m)))
      if (S.stackAt(st, h, side).some(u => u.steps > 0 && u.mode === 'fire' && !u.status.suppressed && u.ty && u.ty.defense && (u.ty.defense.target_class === 'Area' || (u.ty.defense.target_class === 'B' && u.category !== 'vehicle')))) hs.add(h); } return [...hs]; };
  // 18.9d: justo tras el Ajuste, los Vehicles (Point targets) en Fire Mode que estén en la Attack Zone de un Barrage pueden cambiar a Move Mode (en orden de iniciativa). 4.1c: Suppressed/Paralyzed/Fired sólo cambian de modo para un SYR.
  AM.vehMoveCandidates = (st, map, side) => { const zs = new Set(); for (const m of st.arty.missions.filter(x => x.state === 'adjusted' && x.type !== 'Smoke').concat(st.arty.cont || [])) for (const h of zoneHexes(st, map, m)) zs.add(h);
    return Object.values(st.units).filter(u => u.side === side && u.hex && zs.has(u.hex) && u.steps > 0 && u.category === 'vehicle' && u.mode === 'fire' && !u.status.suppressed && !u.status.paralyzed && !u.status.fired && !u.mounted).map(u => u.uid); };
  // 24.6c: si cualquier cañón de la batería dispara directo en una fase, se gasta 1 BF en total
  AM.directBF = (st, u) => { if (isBR()) return true;   // BR 1.3: el EE.UU. no gasta munición al disparar directo con la artillería en mapa
    if (!st.arty || !u.battery) return true; const sd = st.arty.side[u.side], b = sd && sd.bats[u.battery]; if (!b || !b.mm) return true; const key = st.turn + '|' + (st.active || ''); b.direct = b.direct || {};
    if (b.direct[key]) return true; const pool = sd.ammo[b.mm + 'mm']; if (!pool || (pool.HE || 0) < 1) return false; pool.HE--; b.direct[key] = true; return true; };
  // Procedimiento completo de resolución tras colocar las misiones de ambos bandos
  // BR, bombardeo naval preplaneado. Objetivo elegible: hex despejado a 10 m o más con LOS desde el borde oeste del mapa (observador nocional de 10 m de altura).
  AM.brNavalEligible = (map, hex) => { if (map.terrain(hex) !== 'clear' || (map.elev(hex) || 0) < 10) return false; const cols = Object.keys(map.hexes).map(h => parseInt(h, 10)), w = Math.min(...cols);
    for (const e of Object.keys(map.hexes)) { if (parseInt(e, 10) !== w) continue; const nm = Object.create(map); nm.elev = h => h === e ? Math.max(10, map.elev(h) || 0) : map.elev(h); if (A.los(e, hex, nm, {}).clear) return true; } return false; };
  AM.brShips = st => ((st.artillery && st.artillery.german) || []).map(b => b.battery).filter(n => /^(CL|DD) /.test(n));
  AM.brNavalTurn = st => st.brNavalTurn || '2100';
  AM.brNavalPlot = (st, map, ship, hex) => { if (!isBR() || !AM.brShips(st).includes(ship)) return { ok: false, why: 'no es un buque' }; if (st.phase && st.phase !== 'setup' && !st.pregame && st.naval && st.naval.locked) return { ok: false, why: 'el bombardeo se anota ANTES de que EE.UU. despliegue (3.2a)' };
    if (!AM.brNavalEligible(map, hex)) return { ok: false, why: 'hex no elegible (despejado, ≥10 m y con LOS desde el borde oeste; 3.2a)' }; st.naval = st.naval || { plots: {} }; st.naval.plots[ship] = hex; return { ok: true }; };
  AM.brNavalActivate = (st, map) => { const out = []; if (!isBR() || !st.naval || !st.arty || st.turn !== AM.brNavalTurn(st) || st.naval.fired) return out; st.naval.fired = true;
    for (const [ship, hex] of Object.entries(st.naval.plots)) { const r = AM.place(st, map, { side: 'german', type: 'HE', bats: [ship], hex, naval: true }); out.push(r.ok ? { ship, hex, mission: r.mission } : { ship, hex, why: r.why }); } return out; };
  AM.resolve = (st, map, opts = {}) => {
    const rep = { adjust: [] }; rep.naval = AM.brNavalActivate(st, map);
    for (const side of [st.firstArt || st.first, other(st.firstArt || st.first)]) for (const m of st.arty.missions.filter(x => x.side === side && x.state === 'placed')) {
      const r = AM.adjust(st, map, m, opts.rolls && opts.rolls[rep.adjust.length]); if (m.opponentChooses) AM.chooseScatter(st, map, m, opts.choose ? opts.choose(m) : m.origHex); rep.adjust.push(Object.assign({ mission: m }, r)); }
    // 18.8a: auto-supresión voluntaria (decide el callback del jugador/IA), tras el ajuste y antes de los ataques
    rep.suppressed = []; if (opts.autoSuppress) for (const side of [st.firstArt || st.first, other(st.firstArt || st.first)]) { const c = AM.suppressCandidates(st, map, side); const pick = c.length ? opts.autoSuppress(side, c) : []; for (const h of pick || []) if (c.includes(h)) { S.suppress(st, h, side); rep.suppressed.push(h); } }
    rep.vehMoved = []; if (opts.vehToMove) for (const side of [st.firstArt || st.first, other(st.firstArt || st.first)]) { const c = AM.vehMoveCandidates(st, map, side); const pick = c.length ? opts.vehToMove(side, c) : []; for (const id of pick || []) if (c.includes(id)) { st.units[id].mode = 'move'; st.units[id].status.modeChg = true; rep.vehMoved.push(id); } }   // 18.9d
    const ms = st.arty.missions.slice(); rep.ffe = AM.fireForEffect(st, map, opts);
    // 18.10b: la artillería On-Map que dispara (incluso No Shoot) ofrece UN Trigger de OW Fire-based
    // «at one hex containing an On-Map Artillery unit that participated in the Mission»: sólo las piezas que PARTICIPARON (las que cumplían 24.6e al colocar: Fire Mode, sin Fired/Suppressed/Paralyzed, no recién llegadas); el hex lo elige el jugador que dispara (A.owTrigPicker; sin hook = el primero)
    rep.ow = []; for (const m of ms) { if (m.state === 'placed') continue; const sd = st.arty.side[m.side]; const bats = m.bats.map(n => sd.bats[n]);
      const on = [].concat(...bats.map(b => AM.firingOnmap(st, b))).filter(u => u && u.hex && u.steps > 0); if (!on.length || st.overwatch === false) continue;
      on.forEach(u => { u.status.fired = true; }); const hexes = [...new Set(on.map(u => u.hex))]; let th = hexes[0]; if (hexes.length > 1 && A.owTrigPicker) { const c = A.owTrigPicker(st, m.side, hexes.slice(), m); if (hexes.includes(c)) th = c; }
      const r = A.owCycle(st, map, m.side, th, 'fire'); if (r) rep.ow.push({ mission: m.bats.join('+'), from: r.from, hex: th });
      const live = on.filter(u => u.steps > 0 && !u.status.suppressed && !u.status.paralyzed).reduce((a, u) => a + u.steps, 0);
      if (live < 2) st.arty.cont = st.arty.cont.filter(c => !(c.side === m.side && c.bats.some(n => m.bats.includes(n)))); }
    return rep;
  };
  GS.onRelease = (st, rel) => AM.registerArrivals(st, rel);
  if (typeof module !== 'undefined') module.exports = AM; else root.ARTMISSION = AM;
})(typeof self !== 'undefined' ? self : this);
