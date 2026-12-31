// Op Sheets (TCS 6.0 + GD'42 1.4): creación, Command Prep, implementación, éxito/fallo, Unassigned.
(function (root) {
  const R = typeof require !== 'undefined';
  const T = R ? require('./tables.js') : root.TCS, C = R ? require('./command.js') : root.CMD, K = R ? require('./clock.js') : root.CLOCK;
  const OP = {};
  // Canadian Crucible (TCS 4.01): ambos bandos usan el Command Prep estándar; las reglas «soviéticas» de GD'42 1.4 no aplican (el canadiense es 'soviet' internamente).
  const isCC = () => !!(K && K.configId && K.configId() !== 'gd42'), SOV = side => side === 'soviet' && !isCC();
  // CC (reglas especiales canadiense y alemana, apartado b de preparación): calificación de preparación. Canadiense 5 hasta las 1300 del 8 Jun (inclusive), después 4. Alemana 6 hasta las 1200 del 8 Jun (inclusive), después 5; el 25º SS PzGren Regt tiene 3 toda la partida (hoja sólo con sus unidades).
  OP.ccRating = (st, side, units) => { const pre = st.day === '8 Jun' && +st.turn <= (side === 'german' ? 1200 : 1300) && +st.turn >= 300; if (side === 'soviet') return pre ? 5 : 4;
    const us = (units || []).map(id => st.units[id]).filter(Boolean); if (us.length && us.every(u => /-25PG\b/.test(u.name || ''))) return 3; return pre ? 6 : 5; };
  // BR 2.1b/3.1b: Prep Rating de EE.UU. ('soviet') 4 (1st Raider Bn: 1; una hoja con alguna unidad del 1st Raider Bn usa 1: LÍMITE) y de los japoneses ('german') 6.
  OP.brRating = (st, side, units) => side === 'german' ? 6 : (units || []).some(id => (st.units[id] || {}).battalion === '1st Raider Bn') ? 1 : 4;
  OP.CPR = { german: 2, soviet: { attackMove: 7, mixed: 5, defense: 3 } };
  OP.TYPES = ['Prep.Defense', 'Attack', 'Hasty Defense', 'Move'];
  const isDef = t => t === 'Prep.Defense' || t === 'Hasty Defense';
  // Vista de unidades para command.js
  const view = (st, uid) => { const u = st.units[uid]; if (!u) return null; return { id: uid, element: u.moraleGroup || ('solo:' + (u.formation || uid)), alive: u.steps > 0, assigned: !!u.assigned, prelim: !!u.prelim, firedOrFiredUpon: !!u.firedLast, cat: u.category === 'vehicle' && !u.carrier ? 'veh' : 'other', bn: u.moraleGroup }; };
  const views = (st, uids) => { const U = {}; for (const id of uids) { const v = view(st, id); if (v) U[id] = v; } return U; };
  OP.bnFull = (st, side) => { const m = {}; for (const u of Object.values(st.units)) if (u.side === side && u.steps > 0 && u.moraleGroup && u.moraleKind !== 'vehicle') (m[u.moraleGroup] = m[u.moraleGroup] || []).push(u.uid); return m; };
  OP.sheets = (st, side) => (st.opsheets[side] = st.opsheets[side] || []);
  // Prep para soviéticos según 1.4b: Attack/Move 7 (1319 y 114 Rifle) o 5 (resto); defensivas 3.
  OP.cprFor = (st, side, sheet) => {
    if (K && K.configId && K.configId() === 'br') return OP.brRating(st, side, sheet.units);
    if (isCC()) return OP.ccRating(st, side, sheet.units);
    if (side === 'german') return OP.CPR.german;
    if (isDef(sheet.type)) return OP.CPR.soviet.defense;
    const inRifle = sheet.units.some(id => /185 RD|114 RB/.test((st.units[id] || {}).formation || ''));
    return inRifle ? OP.CPR.soviet.attackMove : OP.CPR.soviet.mixed;
  };
  // 6.12a: un Rally Point por batallón (sheet.rallyBy[moraleGroup]); si no se indica, el primero de la hoja
  OP.rpFor = (sheet, u) => ((sheet.rallyBy || {})[u && u.moraleGroup]) || (sheet.rally || [])[0] || null;
  // GD'42 1.4g(1) + errata ítem 4 (MMP, 1 Aug 09): máx. seis Op Sheets soviéticas implementadas y seis sin implementar, organizadas por formación:
  // 1319 Rifle, 114 Rifle, 1 Gd Tk/49 Tk (a la que pueden unirse UN Mot Bn y UN batallón de tanques de 1, 3 o 10 Mech), 1 Mech, 3 Mech y 10 Mech. 39 Tk y 35 AT se unen libremente a cualquiera.
  OP.sovKey = u => { const f = (u && u.formation) || ''; if (/\/185 RD\/1319 RR/.test(f)) return 'R1319'; if (/\/114 RB\b/.test(f)) return 'R114'; if (/\/(1 Gd Tank Bde|49 Tank Bde)\b/.test(f)) return 'GT49';
    const m = /\/(1|3|10) Mech Bde\b/.exec(f); if (m) return 'M' + m[1]; if (/\/39 TR$|\/35 AT Rgt\b/.test(f)) return 'free'; return null; };
  OP.sovOrg = (st, uids) => { const keys = new Set(), mot = new Set(), tr = new Set(); let known = 0;
    for (const id of uids) { const u = st.units[id], k = OP.sovKey(u); if (k == null) continue; known++; if (k === 'free') continue; keys.add(k); if (/^M\d+$/.test(k)) (/\/\d+ TR$/.test(u.formation) ? tr : mot).add(u.formation); }
    if (!known) return { ok: true, key: null };
    if (!keys.size) return { ok: false, why: 'GD\'42 1.4g(1): una Op Sheet soviética se organiza por formación; 39 Tk y 35 AT sólo se unen a otra hoja' };
    if (keys.size === 1) return { ok: true, key: [...keys][0] };
    if (keys.has('GT49') && [...keys].every(k => k === 'GT49' || /^M\d+$/.test(k)) && mot.size <= 1 && tr.size <= 1) return { ok: true, key: 'GT49' };
    return { ok: false, why: 'GD\'42 1.4g(1): una Op Sheet soviética sólo reúne UNA formación (1 Gd Tk/49 Tk admite UN Mot Bn y UN batallón de tanques de 1, 3 o 10 Mech)' }; };
  // Reparte unidades soviéticas en los grupos legales (una hoja por formación); 39 Tk/35 AT van a la hoja de la unidad más cercana.
  OP.sovGroups = (st, uids) => { const g = {}, free = []; for (const id of uids) { const k = OP.sovKey(st.units[id]); if (k === 'free') free.push(id); else (g[k || '?'] = g[k || '?'] || []).push(id); }
    const ks = Object.keys(g); if (!ks.length) return free.length ? { free } : g;
    const pos = id => { const h = st.units[id] && st.units[id].hex, c = OP.map && OP.map.hexes && OP.map.hexes[h]; return c ? [c[0], c[1]] : null; };
    for (const id of free) { const p = pos(id); let best = ks[0], bd = Infinity; if (p) for (const k of ks) for (const o of g[k]) { const q = pos(o); if (q) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < bd) { bd = d; best = k; } } } g[best].push(id); }
    return g; };
  // Crea una hoja por grupo legal (bando soviético) o una sola (alemán); devuelve {ok, sheets}.
  OP.createMany = (st, side, o) => { if (!SOV(side)) { const r = OP.create(st, side, o); return { ok: r.ok, why: r.why, sheets: r.ok ? [r.sheet] : [] }; }
    const g = OP.sovGroups(st, o.uids || []), out = []; let why = null; for (const k in g) { const r = OP.create(st, side, Object.assign({}, o, { uids: g[k], name: o.name ? o.name + (Object.keys(g).length > 1 ? ' ' + k : '') : undefined })); if (r.ok) out.push(r.sheet); else why = r.why; }
    return { ok: out.length > 0, why, sheets: out }; };
  // CC (reglas alemanas, hojas de operaciones, apartado c): «unidades de batallones de infantería diferentes no pueden estar en la misma hoja de operaciones (excepción: las unidades del III/26 SS PzGren Regt pueden añadirse a cualquier hoja). Estas restricciones se mantienen hasta que Putot sea capturada por el jugador alemán, el general Witt muera o sean las 2400 del 8 de Junio, lo que ocurra antes.»
  // LEDGER: la parte «no pueden solaparse en el gráfico» de esa regla NO está implementada; la muerte de Witt es un suceso variable (VET): st.ccWittDead lo admite pero nada lo pone.
  OP.ccBnKey = u => { if (!u || u.side !== 'german' || u.category !== 'infantry') return null; const m = /^\d+-(I|II|III)-(26PG|25PG|12Pz)\b/.exec(String(u.name || '')); return m ? m[1] + '-' + m[2] : null; };
  OP.ccGerSheetActive = st => { if (!isCC() || K.configId() !== 'cc' || st.ccWittDead || st.optCDB) return false; const V = R ? require('./victory.js') : root.GDVictory, data = (V && V.data) || (typeof window !== 'undefined' && window.__victory) || {}, t = (data.towns || []).find(x => x.name === 'Putot'), c = ((t && t.hexes) || []).map(h => (st.control || {})[h]);
    if (c.length && c.every(x => x === 'german')) st.ccPutotTaken = true; if (st.ccPutotTaken) return false; return (parseInt(String(st.day), 10) || 0) <= 8; };
  // CC (regla de las unidades de la 716ª): las MG están atrincheradas, sin órdenes y no pueden colocarse en una hoja hasta que una unidad de la 12ª SS mueva adyacente (u.cc716Woken)
  OP.cc716Dormant = u => !!(isCC() && u && /^716\b/.test(u.name || '') && !u.cc716Woken);
  OP.ccBnOK = (st, cur, id) => { const u = st.units[id], k = OP.ccBnKey(u); if (!k || k === 'III-26PG' || !OP.ccGerSheetActive(st)) return true; return cur.every(x => { const k2 = OP.ccBnKey(st.units[x]); return !k2 || k2 === 'III-26PG' || k2 === k; }); };
  OP.create = (st, side, o) => {
    const sheets = OP.sheets(st, side);
    if (!OP.TYPES.includes(o.type)) return { ok: false, why: 'tipo desconocido' };
    if (SOV(side)) { const open = sheets.filter(s => s.state === 'open'); if (open.filter(s => s.implemented).length >= 6 && o.implemented) return { ok: false, why: 'máx. 6 Op Sheets soviéticas implementadas' }; if (open.filter(s => !s.implemented).length >= 6) return { ok: false, why: 'máx. 6 Op Sheets soviéticas sin implementar' }; }
    if (SOV(side) && o.type === 'Attack' && (o.objectives || []).length > 1) return { ok: false, why: 'GD\'42 1.4g(4): un Attack soviético implica la captura de UN solo pueblo VP alemán' };
    const sheet = { id: (st.opSeq = (st.opSeq || 0) + 1), side, name: o.name || o.type + ' ' + (st.opSeq), type: o.type, units: [], objectives: o.objectives || [], rally: o.rally || [], rallyBy: o.rallyBy || {}, notes: o.notes || '', weighted: 0, implemented: false, state: 'open', size: 0, created: st.turn };
    for (const id of o.uids || []) if (sheet.units.includes(id)) continue; else if (!C.canAdd(id, sheet, sheets) ) continue; else if (!OP.ccBnOK(st, sheet.units, id)) continue; else if (OP.cc716Dormant(st.units[id])) continue; else if (st.units[id] && st.units[id].side === side && !st.units[id].isMarker) sheet.units.push(id);
    if (!sheet.units.length) return { ok: false, why: 'sin unidades válidas (6.7c)' };
    if (SOV(side)) { const g = OP.sovOrg(st, sheet.units); if (!g.ok) return { ok: false, why: g.why }; sheet.sovKey = g.key; const imp = !!(o.implemented || st.pregame);
      if (g.key && sheets.some(x => x.state === 'open' && x.sovKey === g.key && !!x.implemented === imp)) return { ok: false, why: 'GD\'42 1.4g(1): ya existe una Op Sheet soviética ' + (imp ? 'implementada' : 'sin implementar') + ' de esa formación' }; }
    if (!sheet.rally.length) for (const id of sheet.units) { const u = st.units[id]; if (u && u.hex && u.moraleGroup && !sheet.rallyBy[u.moraleGroup]) sheet.rallyBy[u.moraleGroup] = u.hex; }   // 6.12a: todo batallón tiene RP (por defecto, donde está al escribir la hoja: lugar seguro 6.12c)
    OP.resize(st, sheet); sheets.push(sheet); return { ok: true, sheet };
  };
  OP.resize = (st, sheet) => { if (sheet.sizeLock != null) return sheet.size = sheet.sizeLock;   // 6.13b: quitar unidades de una hoja sin implementar no cambia el Size
    sheet.size = C.size(sheet, views(st, sheet.units), OP.bnFull(st, sheet.side), { ignoreSizeStaff: SOV(sheet.side) }); return sheet.size; };
  // Implementa (sin tirada): crea hoja pre-juego (27.1f) o resultado de Command Prep.
  // GD'42 2.5 (interceptación de radio) + 1.4g(4): al implementarse una Attack soviética (también antes de la partida) debe nombrarse al alemán UN pueblo VP controlado por el alemán como objetivo.
  // «At the time they are implemented, Soviet Attack Op Sheets must entail the capture of ONE (and only one) German controlled VP Village» (1.4g(4)).
  // Un objetivo explícito que ya no lo cumple (sin VP, ya soviético, no es pueblo) hace rechazar la implementación; sin objetivo, lo elige el jugador (OP.chooseObjective: popup/IA) o, sin hook, el más cercano.
  OP.radioCands = (st) => { const V = R ? require('./victory.js') : root.GDVictory; if (!V || !V.data || !OP.map) return []; return V.data.towns.filter(x => x.vp > 0 && V.townOwner(st, OP.map, x.name) === 'german'); };
  OP.radio = (st, sheet) => {
    const V = R ? require('./victory.js') : root.GDVictory, A = R ? require('./actions.js') : root.GDActions; if (!V || !V.data || !OP.map) return null;
    const cands = OP.radioCands(st); let t = null;
    if ((sheet.objectives || []).length) { t = cands.find(x => x.hex === sheet.objectives[0] || x.name === sheet.objectives[0]) || null; if (!t && !sheet.objAuto) return { ok: false, why: "GD'42 1.4g(4): el objetivo de un Attack soviético debe ser UN pueblo VP controlado por el alemán al implementarse" }; }
    if (!t) { if (!cands.length) return null; const us = sheet.units.map(id => st.units[id]).filter(u => u && u.hex), dd = x => us.length ? Math.min(...us.map(u => A.dist(OP.map, u.hex, x.hex, 60))) : 0;
      const near = cands.slice().sort((a, b) => dd(a) - dd(b)); t = (OP.chooseObjective && cands.length > 1 ? OP.chooseObjective(st, sheet, near.map(x => Object.assign({}, x, { dist: dd(x) }))) : null) || near[0]; t = cands.find(x => x.name === t.name) || near[0]; sheet.objectives = [t.hex]; sheet.objAuto = true; }
    const e = { turn: st.turn, day: st.day, sheet: sheet.id, name: sheet.name, village: t.name, hex: t.hex }; (st.radio = st.radio || []).push(e); (st.pendingRadio = st.pendingRadio || []).push(e); return e; };
  OP.implement = (st, sheet) => { const r0 = OP.implement0(st, sheet); OP.brTrack(st); return r0; };
  OP.implement0 = (st, sheet) => {
    if (SOV(sheet.side) && !sheet.implemented) { const keep = OP.sheets(st, 'soviet').filter(s => s !== sheet && s.implemented && s.state === 'open' && s.units.some(id => !sheet.units.includes(id))); if (keep.length >= 6) return { ok: false, why: 'GD\'42 1.4g(1): máximo seis Op Sheets soviéticas implementadas' }; }   // las que se quedan sin unidades por 6.10a desaparecen y no cuentan
    if (SOV(sheet.side) && sheet.type === 'Attack') { const rr = OP.radio(st, sheet); if (rr && rr.ok === false) return rr; }
    sheet.implemented = true; const sheets = OP.sheets(st, sheet.side);
    for (const s of sheets) if (s !== sheet && s.implemented && s.state === 'open') { s.units = s.units.filter(id => !sheet.units.includes(id)); if (s.reserve) s.reserve = s.reserve.filter(id => s.units.includes(id)); if (s.committing) s.committing = s.committing.filter(id => s.units.includes(id)); if (!s.units.length) s.state = 'replaced'; }   // 6.10a/6.10: sin unidades la hoja desaparece («removes that sheet by … unit reassignment»)
    for (const id of sheet.units) { const u = st.units[id]; if (u) { u.assigned = true; u.prelim = false; u.failing = false; u.rpHex = OP.rpFor(sheet, u) || u.rpHex || u.hex; u.rally = u.rpHex;   /* 6.12a: el RP vale al implementarse */
      if (sheet.type === 'Prep.Defense' && u.hex && u.mode === 'fire' && !u.isMarker && !OP.ccCdbBlocked(st, u)) u.status.dugIn = true; else delete u.status.dugIn; } }   // 6.16/6.16a/6.16d
    return sheet;
  };
  // 21.1: al implementarse una Prepared Defense en juego, 1 Minefield por cada 2 pelotones de Infantería de la hoja (redondeo abajo),
  // a <=4 hexes de los dos pelotones que lo generan y a >=5 hexes de la unidad enemiga más cercana.
  OP.minesAllowed = (st, sheet) => Math.floor(sheet.units.filter(id => { const u = st.units[id]; return u && u.steps > 0 && u.hex && u.category === 'infantry' && !u.isMarker; }).length / 2);
  // Hexes legales para un Minefield generado por la pareja (a,b): <=4 hexes de ambos pelotones, >=5 de todo enemigo visible en mapa, sin otra mina.
  OP.mineCands = (st, map, side, a, b) => {
    const A = R ? require('./actions.js') : root.GDActions; st.mines = st.mines || {};
    if (side !== 'german' || Object.keys(st.mines).length >= 15) return [];   // GD'42 1.5e: solo el alemán usa minefields; máx. 15 marcadores en el mapa
    const foe = Object.values(st.units).filter(e => e.side !== side && e.hex && e.steps > 0 && !e.isMarker); const d = (x, y) => A.dist(map, x, y, 30), out = [];
    for (const h of Object.keys(map.hexes)) { if (st.mines[h] || d(a.hex, h) > 4 || d(b.hex, h) > 4 || A.isBridgeHex(h)) continue;
      const nf = foe.length ? Math.min(...foe.map(f => d(f.hex, h))) : 99; if (nf >= 5) out.push({ h, nf }); }
    return out;
  };
  // Colocación decidida por el jugador humano (21.1): valida el hex contra los candidatos y retira la petición pendiente.
  OP.placeMine = (st, map, entry, hex) => {
    const a = st.units[entry.a], b = st.units[entry.b]; if (!a || !b || !a.hex || !b.hex) { st.pendingMines = (st.pendingMines || []).filter(e => e !== entry); return { ok: false, why: 'pelotón ya no en mapa', dropped: true }; }
    if (!OP.mineCands(st, map, entry.side, a, b).some(c => c.h === hex)) return { ok: false, why: 'Hex no válido: ≤4 hexes de los dos pelotones, ≥5 hexes de todo enemigo y sin otro Minefield (21.1)' };
    st.mines[hex] = { owner: entry.side, breach: false }; st.pendingMines = (st.pendingMines || []).filter(e => e !== entry); return { ok: true, hex };
  };
  OP.deferMines = null;   // la interfaz lo fija: side => true si ese bando lo juega un humano en este dispositivo (elige él los hexes)
  OP.layMines = (st, map, sheet) => {
    if (!map || sheet.type !== 'Prep.Defense' || sheet.minesLaid || sheet.side !== 'german') return [];   // GD'42 1.5e: solo el alemán usa minefields
    st.mines = st.mines || {}; sheet.minesLaid = [];
    const inf = sheet.units.map(id => st.units[id]).filter(u => u && u.steps > 0 && u.hex && u.category === 'infantry' && !u.isMarker);
    const defer = !!(OP.deferMines && OP.deferMines(sheet.side));
    for (let i = 0; i + 1 < inf.length; i += 2) {
      const a = inf[i], b = inf[i + 1];
      if (defer) { (st.pendingMines = st.pendingMines || []).push({ side: sheet.side, sheet: sheet.id, a: a.uid, b: b.uid }); continue; }
      const c = OP.mineCands(st, map, sheet.side, a, b); let best = null, bs = 1e9;
      for (const x of c) if (x.nf < bs) { bs = x.nf; best = x.h; }   // IA: lo más cerca posible del enemigo respetando 5 hexes
      if (best) { st.mines[best] = { owner: sheet.side, breach: false }; sheet.minesLaid.push(best); } }
    return sheet.minesLaid;
  };
  // Hojas de inicio (27.1f): se juegan implementadas. Un Attack por formación mayor (soviético) o una Prepared Defense (alemán).
  // 1.4e / 27.1f: cada jugador puede preparar las Op Sheets de su elección (de cualquier tipo) antes de empezar; todas juegan implementadas. Las órdenes históricas del escenario sólo
  // informan (27.1f). Aquí se calculan las Op Sheets «históricas» como propuesta por defecto: o.orders = textos de «Orders:» del escenario para ese bando (gd42_data.json).
  OP.historicalTypes = (orders, side) => { const out = []; for (const o of orders || []) { const m = /^(?:(.+?)\s+-\s+)?(.*)$/.exec(String(o).trim()); const t = /hasty/i.test(m[2]) ? 'Hasty Defense' : /prepared/i.test(m[2]) ? 'Prep.Defense' : 'Attack'; out.push({ form: m[1] ? m[1].split('/').map(x => x.toLowerCase().replace(/\btb\b/, 'tank bde').replace(/\bmb\b/, 'mech bde').replace(/\brifle\b/, 'rd').replace(/[^a-z0-9]/g, '')) : null, type: t }); } if (!out.length) out.push({ form: null, type: side === 'german' ? 'Prep.Defense' : 'Attack' }); return out; };
  // o.types: salida de historicalTypes (o la elegida por la IA); o.pick(unit-group-key) opcional.
  OP.initialSheets = (st, side, o = {}) => {
    const on = Object.values(st.units).filter(u => u.side === side && u.hex && u.steps > 0 && !u.isMarker && !u.battery);
    if (!on.length) return [];
    const out = [], types = o.types || OP.historicalTypes(null, side), generic = (types.find(t => !t.form) || { type: side === 'german' ? 'Prep.Defense' : 'Attack' }).type;   // sin orden general: se hereda el tipo habitual (Attack soviético / Prepared Defense alemán)
    const typeFor = u => { const k = (u.formation || '').split('/').slice(0, 3).map(x => x.toLowerCase().replace(/[^a-z0-9]/g, '')); const t = types.find(t => t.form && t.form.some(f => k.includes(f))); return t ? t.type : generic; };
    if (side === 'german') { const g = {}; for (const u of on) (g[typeFor(u)] = g[typeFor(u)] || []).push(u.uid); for (const ty in g) { const r = OP.create(st, side, { type: ty, uids: g[ty], name: ty === 'Prep.Defense' ? 'Defensa preparada' : ty === 'Hasty Defense' ? 'Defensa improvisada' : 'Ataque' }); if (r.ok) out.push(OP.implement(st, r.sheet)); } }
    else { const KN = { R1319: '1319 Rifle', R114: '114 Rifle', GT49: '1 Gd Tk/49 Tk', M1: '1 Mech', M3: '3 Mech', M10: '10 Mech' }, gs = OP.sovGroups(st, on.map(u => u.uid));   // 1.4g(1): una hoja por formación
      for (const k in gs) { const lead = st.units[gs[k].find(id => OP.sovKey(st.units[id]) !== 'free') || gs[k][0]], ty = typeFor(lead); const r = OP.create(st, side, { type: ty, uids: gs[k], name: (ty === 'Attack' ? 'Ataque ' : 'Defensa ') + (KN[k] || k) }); if (r.ok) out.push(OP.implement(st, r.sheet)); } }
    return out;
  };
  // Fase de Mando (2.0-CMD pasos 1-3): acumula WT y tira implementación de las hojas elegidas (want = ids o 'all').
  // GD'42 1.4g(3): para acumular WT o tirar implementación, cada unidad de un Attack soviético no implementado debe estar fuera de mapa o
  // trazar una línea <=5 hexes hasta una carretera primaria/secundaria que lleve al borde oeste, libre de enemigos en o a 1 hex de la línea.
  OP.westRoad = map => { if (map._westRoad) return map._westRoad; const ids = Object.keys(map.hexes), minX = Math.min(...ids.map(i => map.hexes[i][0]));
    const adj = {}; for (const id of ids) for (const n of map.neighbors(id)) if (n.roadType === 'primary' || n.roadType === 'secondary') { (adj[id] = adj[id] || []).push(n.id); (adj[n.id] = adj[n.id] || []).push(id); }   // simétrico
    const seen = new Set(), q = []; for (const id of ids) if (adj[id] && map.hexes[id][0] <= minX + 120) { seen.add(id); q.push(id); }
    while (q.length) { const a = q.pop(); for (const b of adj[a] || []) if (!seen.has(b)) { seen.add(b); q.push(b); } }
    // Los datos de carreteras del mapa están fragmentados (componente oeste mínimo): si no llega a un tramo razonable, se acepta cualquier carretera
    if (seen.size < 150) { const all = new Set(Object.keys(adj)); return (map._westRoad = all); }
    return (map._westRoad = seen); };
  OP.traceWest = (st, map, u) => { if (!u.hex || !map) return true; const road = OP.westRoad(map), blocked = new Set();
    for (const e of Object.values(st.units)) if (e.side !== u.side && e.hex && e.steps > 0) { blocked.add(e.hex); for (const n of map.neighbors(e.hex)) blocked.add(n.id); }
    if (blocked.has(u.hex)) return false; const seen = new Set([u.hex]); let fr = [u.hex];
    for (let d = 0; d <= 5; d++) { if (fr.some(h => road.has(h))) return true; const nx = []; for (const h of fr) for (const n of map.neighbors(h)) if (!seen.has(n.id) && !blocked.has(n.id)) { seen.add(n.id); nx.push(n.id); } fr = nx; }
    return false; };
  OP.commandPhase = (st, side, want = 'all', rng) => {
    const night = K.kind(st.turn) === 'Night', rep = [];
    for (const s of OP.sheets(st, side)) { if (s.state !== 'open' || s.implemented) continue;
      const U = views(st, s.units), ctx = { night };
      if (SOV(side) && s.type === 'Attack' && OP.sheets(st, side).some(o => o !== s && o.implemented && o.state === 'open' && o.type === 'Attack' && o.units.some(id => s.units.includes(id)))) { rep.push({ sheet: s.id, skipped: 'unidad en otro Attack implementado' }); continue; }
      if (SOV(side) && s.type === 'Attack' && OP.map && !s.units.every(id => OP.traceWest(st, OP.map, st.units[id]))) { rep.push({ sheet: s.id, skipped: 'GD\'42 1.4g(3): alguna unidad sin línea de ≤5 hexes a carretera hacia el oeste' }); continue; }
      s.weighted += C.marks(s, U, ctx); OP.resize(st, s);
      if (s.type === 'Attack' && OP.brNoImpl(st, side, s)) { rep.push({ sheet: s.id, weighted: s.weighted, skipped: 'BR 2.6: de noche el EE.UU. no implementa Attack sin objetivo de recuperar terreno perdido' }); continue; }
      if (s.type === 'Attack' && K.noAttackImpl(st.turn)) { rep.push({ sheet: s.id, weighted: s.weighted, skipped: 'GD\'42 1.4f: no se tira para implementar un Attack entre las 1700 y el turno 0300' }); continue; }
      if (want !== 'all' && !want.includes(s.id)) continue;
      const cpr = OP.cprFor(st, side, s); const r = C.tryImplement(s, cpr, s.size, rng ? ((1 + Math.floor(rng() * 6)) * 10 + 1 + Math.floor(rng() * 6)) : undefined);
      rep.push({ sheet: s.id, weighted: s.weighted, cpr, size: s.size, ok: !!(r && r.ok), roll: r && r.roll, need: r && r.need });
      if (r && r.ok) { const im = OP.implement(st, s); if (im && im.ok === false) { rep[rep.length - 1].ok = false; rep[rep.length - 1].skipped = im.why; continue; } if (OP.map) { const m = OP.layMines(st, OP.map, s); if (m.length) rep[rep.length - 1].mines = m; } }
      else if (s.preliminary && !SOV(side)) { const pr = C.tryImplement(Object.assign({}, s, { type: 'Move' }), cpr, s.size, r && r.roll); if (pr && pr.ok) { OP.prelim(st, s); rep[rep.length - 1].prelim = true; } } }   // 6.14a: tirada contra la fila Move
    OP.joinPhase(st, side, rng, rep);   // 6.13c
    for (const s of OP.sheets(st, side)) if (s.implemented && s.state === 'open') OP.reserveCheck(st, s, rep, rng);
    return rep;
  };
  // 6.14a: Preliminary Instructions: Unassigned, usan las Failure Instructions (RP) de la hoja nueva y pueden alejarse de su RP
  OP.prelim = (st, sheet) => { if (SOV(sheet.side)) return { ok: false, why: 'GD\'42 1.4g(2): el soviético no usa Preliminary Instructions' }; for (const id of sheet.units) { const u = st.units[id]; if (u) { u.assigned = false; u.prelim = true; u.rally = OP.rpFor(sheet, u) || u.rally || u.hex; delete u.status.dugIn; } } sheet.prelimActive = true; };
  // 6.14b: Reserves (hasta 1/2 de las unidades de la hoja; Unassigned ejecutando Preliminary hasta comprometerse)
  OP.setReserve = (st, sheet, ids) => { const ok = ids.filter(id => sheet.units.includes(id)); if (ok.length * 2 > sheet.units.length) return { ok: false, why: 'máx. 1/2 de la hoja (6.14b)' }; sheet.reserve = ok; sheet.committing = sheet.committing || [];
    if (sheet.implemented) for (const id of ok) { const u = st.units[id]; u.assigned = false; u.prelim = true; delete u.status.dugIn; } return { ok: true }; };
  // Comprometer un grupo de reserva: deja de contar como reserva; es Unassigned hasta superar el Die Roll Check 6.14d en cada Command Phase
  OP.commitReserve = (st, sheet, ids) => { sheet.reserve = (sheet.reserve || []).filter(id => !ids.includes(id)); sheet.committing = (sheet.committing || []).concat(ids.filter(id => !sheet.committing || !sheet.committing.includes(id))); };
  OP.dieRollCheck = (st, side, sheet, d) => { const cpr = SOV(side) ? 5 : OP.cprFor(st, side, sheet);   /* GD'42 1.4b: «Los soviéticos usan siempre un rating de 5 para la activación de Reservas» */ if (cpr >= 7) return { ok: false, cpr, roll: d, never: true }; const roll = d != null ? d : T.d6();   /* generador central (T.rng): reproducible y contado en T.rolls */ return { ok: roll >= cpr, cpr, roll }; };   // 6.14d (sin sumar Size)
  OP.reserveCheck = (st, sheet, rep, rng) => {
    if (sheet.reserve && sheet.reserve.length * 2 > sheet.units.length) { const extra = sheet.reserve.slice(Math.floor(sheet.units.length / 2)); OP.commitReserve(st, sheet, extra); }      // 6.14b: forzar compromiso si > 50%
    if (sheet.committing && sheet.committing.length) { const r = OP.dieRollCheck(st, sheet.side, sheet, rng ? 1 + Math.floor(rng() * 6) : undefined);
      if (r.ok) { for (const id of sheet.committing) { const u = st.units[id]; if (u) { u.assigned = true; u.prelim = false; } } sheet.committing = []; }
      if (rep) rep.push({ sheet: sheet.id, reserveCheck: r }); }
  };
  // 6.14c: cambio a ruta/objetivo alternativo (irreversible), mismo Die Roll Check
  OP.switchAlternate = (st, sheet, rng) => { if (SOV(sheet.side)) return { ok: false, why: 'GD\'42 1.4g(2): el soviético no usa Alternates' }; if (!sheet.alternate || sheet.usedAlt) return { ok: false }; const r = OP.dieRollCheck(st, sheet.side, sheet, rng ? 1 + Math.floor(rng() * 6) : undefined); if (r.ok) { sheet.usedAlt = true; sheet.objectives = sheet.alternate.objectives || sheet.objectives; sheet.rally = sheet.alternate.rally || sheet.rally; } return Object.assign({ ok: r.ok }, r); };
  // 1.4f: desde las 1700 se tira contra el número de parada; si falla, las hojas Attack implementadas fallan.
  // GD'42 1.4f: si la tirada falla, todas las Attack Op Sheets activas fallan; los vehículos quedan Unassigned (instrucciones de fallo normales);
  // el resto de unidades, a elección del dueño: implementar de inmediato una Hasty Defense (creándola si hace falta) o ejecutar las instrucciones de fallo.
  // GD'42 1.5e: en su Command Phase el alemán puede retirar los Minefields que quiera (humano: popup; IA: OP.mineKeep decide cuáles retira)
  OP.mineKeep = null;   // la IA lo fija: (st, map, hexes) => hexes a retirar
  OP.commandMines = st => { const hs = Object.keys(st.mines || {}); if (!hs.length) return []; const side = 'german';
    if (OP.deferMines && OP.deferMines(side)) { st.pendingMineRm = { side, turn: st.turn }; return []; }
    const out = OP.mineKeep ? OP.mineKeep(st, OP.map, hs) : []; for (const h of out) delete st.mines[h]; return out; };
  OP.deferNight = null;   // la interfaz lo fija: side => true si lo juega un humano en este dispositivo (decide con popup)
  OP.nightChoice = null;  // la IA lo fija: (st, side, sheet, ids) => 'hasty' | 'failure'
  const isVeh = u => u.category === 'vehicle' || u.category === 'carrier';
  OP.resolveNight = (st, entry, choice) => { st.pendingNight = (st.pendingNight || []).filter(e => e !== entry);
    if (choice !== 'hasty') return { ok: true, hasty: null };
    const ids = entry.ids.filter(id => { const u = st.units[id]; return u && u.hex && u.steps > 0 && !isVeh(u); }); if (!ids.length) return { ok: true, hasty: null };
    const r = OP.createMany(st, entry.side, { type: 'Hasty Defense', uids: ids, name: 'Hasty 1.4f ' + st.turn }); if (!r.ok) return { ok: false, why: r.why, hasty: null };
    for (const sh of r.sheets) OP.implement(st, sh); return { ok: true, hasty: r.sheets[0].id }; };
  // BR 2.6: en el primer turno nocturno de cada día (1800) las Attack Op Sheets de EE.UU. cuyo objetivo no sea recuperar terreno perdido (s.recapture) fallan automáticamente; de noche no pueden implementarse (las ya implementadas con recapture siguen).
  // «Recuperar terreno perdido» = el objetivo de la hoja es un hex que unidades de EE.UU. ocuparon en una hoja Hasty/Prep Defense y que ya no ocupa ninguna (el motor lo deduce; s.recapture lo fuerza)
  OP.brTrack = st => { if (!(K && K.configId && K.configId() === 'br') || !st.units) return; const held = st.brHeld = st.brHeld || {};
    for (const s of OP.sheets(st, 'soviet')) if (s.implemented && s.state === 'open' && isDef(s.type)) for (const id of s.units) { const u = st.units[id]; if (u && u.hex && u.steps > 0 && !u.isMarker) held[u.hex] = true; } };
  OP.brRecapture = (st, s) => { if (s.recapture) return true; const held = st.brHeld || {}, tg = (s.objectives || []).concat(s.target ? [s.target.hex || s.target] : []);
    return tg.some(o => { const hx = typeof o === 'string' ? o : (o && o.hex); return hx && held[hx] && !Object.values(st.units).some(u => u.side === 'soviet' && u.hex === hx && u.steps > 0 && !u.isMarker); }); };
  OP.brLost = st => Object.keys(st.brHeld || {}).filter(h => !Object.values(st.units).some(u => u.side === 'soviet' && u.hex === h && u.steps > 0 && !u.isMarker));
  // El objetivo «recuperar terreno» lo declara el dueño de la hoja (popup/IA): una vez por turno y hoja, sólo si hay terreno perdido
  OP.brAsk = (st, s) => { const key = st.day + ' ' + st.turn; if (s.brAsked === key || s.type !== 'Attack' || OP.brRecapture(st, s)) return; s.brAsked = key; const lost = OP.brLost(st); if (!lost.length || !OP.brChooseRecapture) return;
    const pick = OP.brChooseRecapture(st, s, lost); if (pick && lost.includes(pick)) s.objectives = [pick]; };
  OP.brNoImpl = (st, side, s) => { const br = !!(K && K.configId && K.configId() === 'br' && side === 'soviet' && K.kind(st.turn) === 'Night'); if (br) OP.brAsk(st, s); return br && !OP.brRecapture(st, s); };
  OP.nightHalt = (st, side, d) => {
    const br = K && K.configId && K.configId() === 'br'; if (br && side !== 'soviet') return { failed: [], applies: false };
    const h = br ? { applies: st.turn === '1800', fail: st.turn === '1800' } : K.nightAttackHalt(st.turn, side, d); if (!h.applies || !h.fail) return Object.assign({ failed: [] }, h);
    const failed = []; for (const s of OP.sheets(st, side)) if (s.implemented && s.state === 'open' && s.type === 'Attack' && !(br && (OP.brAsk(st, s), OP.brRecapture(st, s)))) { OP.fail(st, s); failed.push(s.id);
      const ids = s.units.filter(id => { const u = st.units[id]; return u && u.hex && u.steps > 0 && !isVeh(u) && !u.isMarker; });
      if (ids.length) { const e = { side, sheet: s.id, name: s.name, ids }; if (OP.deferNight && OP.deferNight(side)) (st.pendingNight = st.pendingNight || []).push(e); else OP.resolveNight(st, e, OP.nightChoice ? OP.nightChoice(st, side, s, ids) : 'failure'); } }
    return Object.assign({ failed }, h);
  };
  // ---- 6.13 Cambios en una Op Sheet ----
  // 6.13b: quitar unidades de una hoja SIN implementar en cualquier Command Phase; el Size no se ajusta.
  OP.scratch = (st, sheet, ids) => { if (sheet.state !== 'open' || sheet.implemented) return { ok: false, why: '6.13b: sólo en una hoja sin implementar' };
    const keep = sheet.units.filter(id => !ids.includes(id)); if (!keep.length) return { ok: false, why: 'la hoja quedaría sin unidades' };
    if (keep.length === sheet.units.length) return { ok: false, why: 'ninguna unidad de la hoja' };
    sheet.sizeLock = sheet.size; sheet.units = keep; if (sheet.reserve) sheet.reserve = sheet.reserve.filter(id => keep.includes(id)); if (sheet.committing) sheet.committing = sheet.committing.filter(id => keep.includes(id)); return { ok: true }; };   // 6.14b: una reserva ya no está en la Task Organization
  // 6.13c/6.13d: añadir unidades. Sin implementar: Weighted Turns × (Size sin Staff antiguo / nuevo), redondeo normal. Implementada: las nuevas unidades hacen su propia tirada (OP.commandPhase) y no funcionan hasta superarla.
  // BR 2.7: el 1st Pioneer Bn sólo puede asignarse a una NUEVA Op Sheet si la unidad ha sufrido al menos una pérdida de paso, y la hoja debe ser defensiva (Hasty Defense o Prep Defense). La hoja inicial (creada en el primer turno) queda exenta.
  OP.brPioneerOK = (st, sheet, u) => !(K && K.configId && K.configId() === 'br' && u && u.battalion === '1st Pioneer Bn' && sheet.created !== st.firstTurn && !(isDef(sheet.type) && u.steps < u.stepsMax));
  // BR 2.1c: a la artillería 5/11 sólo se le asigna una Op Sheet nueva si ha fallado su Op Sheet inicial (hoja suya en estado 'failed').
  OP.br511OK = (st, sheet, u) => !(K && K.configId && K.configId() === 'br' && u && u.battalion === '5/11 Marines' && sheet.created !== st.firstTurn && !OP.sheets(st, sheet.side).some(x => x !== sheet && x.state === 'failed' && x.units.includes(u.uid)));
  OP.addUnits = (st, sheet, ids) => { if (sheet.state !== 'open') return { ok: false, why: 'hoja cerrada' };
    const sheets = OP.sheets(st, sheet.side), us = [...new Set(ids)].filter(id => st.units[id] && st.units[id].side === sheet.side && !st.units[id].isMarker && st.units[id].steps > 0 && !sheet.units.includes(id) && !OP.cc716Dormant(st.units[id]));
    const allVeh = sheet.units.length > 0 && sheet.units.every(id => st.units[id] && st.units[id].category === 'vehicle');
    const ok = us.filter(id => { if (!OP.brPioneerOK(st, sheet, st.units[id]) || !OP.br511OK(st, sheet, st.units[id])) return false; const open = sheets.filter(x => x !== sheet && x.state === 'open' && x.units.includes(id)); if (open.length >= 2) return false;   // 6.7c
      if (!sheet.implemented && open.some(x => !x.implemented && x.type === sheet.type)) return false;
      if (sheet.implemented && !allVeh) return true; if (sheet.implemented && allVeh) return st.units[id].category === 'vehicle';   // 6.13c nota / 6.9e: a una hoja de Vehicles sólo Vehicles
      return true; });
    if (isCC() && sheet.side === 'german') { const cur = sheet.units.slice(), keep = []; for (const id of ok) if (OP.ccBnOK(st, cur, id)) { cur.push(id); keep.push(id); } if (keep.length < ok.length) { ok.length = 0; ok.push(...keep); if (!ok.length) return { ok: false, why: 'CC (hojas alemanas): unidades de batallones de infantería diferentes no comparten hoja (excepción III/26)' }; } }
    if (SOV(sheet.side)) { const cur = sheet.units.slice(), keep = []; for (const id of ok) if (OP.sovOrg(st, cur.concat(id)).ok) { cur.push(id); keep.push(id); } if (keep.length < ok.length) { ok.length = 0; ok.push(...keep); if (!ok.length) return { ok: false, why: 'GD\'42 1.4g(1): una Op Sheet soviética sólo reúne UNA formación (1 Gd Tk/49 Tk admite UN Mot Bn y UN batallón de tanques de 1, 3 o 10 Mech)' }; } }   // 1.4g(1)
    if (sheet.implemented && sheet.type !== 'Move' && allVeh && ok.length < us.length && !ok.length) return { ok: false, why: '6.9e: sólo Vehicles en una hoja de Vehicles' };
    if (!ok.length) return { ok: false, why: 'ninguna unidad válida (6.7c)' };
    if (sheet.implemented) { sheet.joining = (sheet.joining || []).concat(ok); sheet.joinWeighted = sheet.joinWeighted || 0; sheet.units = sheet.units.concat(ok); for (const id of ok) { const u = st.units[id]; u.joinSheet = sheet.id; } return { ok: true, joining: ok }; }   // 6.13c: la unidad sigue como estaba (Assigned a su hoja anterior o Unassigned) hasta superar la tirada; 6.10a la saca de la anterior al lograrlo
    const el0 = C.elements(sheet, views(st, sheet.units)).size; sheet.units = sheet.units.concat(ok); const el1 = C.elements(sheet, views(st, sheet.units)).size;
    if (!SOV(sheet.side) && el0 > 0 && el1 > 0) sheet.weighted = Math.floor(sheet.weighted * el0 / el1 + 0.5);   // 6.13d
    delete sheet.sizeLock; OP.resize(st, sheet); return { ok: true, added: ok }; };
  // Tirada de implementación de las unidades que se unen a una hoja implementada (6.13c): Staff y tipo de la hoja, Size sólo de la fuerza añadida.
  OP.joinPhase = (st, side, rng, rep) => { for (const s of OP.sheets(st, side)) { if (s.state !== 'open' || !s.implemented || !(s.joining || []).length) continue;
      const grp = s.joining.filter(id => st.units[id] && st.units[id].steps > 0 && s.units.includes(id)); s.joining = grp; if (!grp.length) continue;
      const night = K.kind(st.turn) === 'Night', G = { units: grp, type: s.type }, UG = views(st, grp), UA = views(st, s.units);
      s.joinWeighted = (s.joinWeighted || 0) + C.marks(G, UG, { night });
      const staff = C.hasWholeBn(s, UA, OP.bnFull(st, side)) ? 1 : 0, size = SOV(side) ? 0 : Math.max(0, C.elements(G, UG).size - staff), cpr = OP.cprFor(st, side, s);
      const r = C.tryImplement({ type: s.type, weighted: s.joinWeighted }, cpr, size, rng ? ((1 + Math.floor(rng() * 6)) * 10 + 1 + Math.floor(rng() * 6)) : undefined);
      if (rep) rep.push({ sheet: s.id, join: grp.length, weighted: s.joinWeighted, size, ok: !!(r && r.ok) });
      if (r && r.ok) { for (const o of OP.sheets(st, side)) if (o !== s && o.implemented && o.state === 'open') o.units = o.units.filter(id => !grp.includes(id));   // 6.10a
        for (const id of grp) { const u = st.units[id]; u.assigned = true; u.prelim = false; u.failing = false; delete u.joinSheet; u.rpHex = OP.rpFor(s, u) || u.rpHex || u.hex; u.rally = u.rpHex; if (s.type === 'Prep.Defense' && u.hex && u.mode === 'fire') u.status.dugIn = true; }
        s.joining = []; s.joinWeighted = 0; } } };
  OP.succeed = (st, sheet, ids) => { if (ids && ids.length) { const part = ids.filter(id => sheet.units.includes(id)); sheet.units = sheet.units.filter(id => !part.includes(id)); sheet.joining = (sheet.joining || []).filter(id => !part.includes(id)); if (sheet.reserve) sheet.reserve = sheet.reserve.filter(id => sheet.units.includes(id)); if (sheet.committing) sheet.committing = sheet.committing.filter(id => sheet.units.includes(id));   // 6.13a: éxito de sólo parte de las unidades
      if (!sheet.units.length && sheet.state === 'open') sheet.state = 'success'; for (const id of part) if (st.units[id]) { const u = st.units[id]; u.assigned = false; delete u.status.dugIn; u.rally = u.rally || u.rpHex || null; } return; }
    OP._succeedAll(st, sheet); };
  OP._succeedAll = (st, sheet) => { sheet.state = 'success'; for (const id of sheet.units) if (st.units[id]) { st.units[id].assigned = false; delete st.units[id].status.dugIn; st.units[id].rally = st.units[id].rally || st.units[id].rpHex || null; } };           // 6.11a
  OP.fail = (st, sheet, ids) => { const part = ids || sheet.units; if (!ids) sheet.state = 'failed'; else { sheet.units = sheet.units.filter(id => !ids.includes(id)); sheet.joining = (sheet.joining || []).filter(id => sheet.units.includes(id)); if (sheet.reserve) sheet.reserve = sheet.reserve.filter(id => sheet.units.includes(id)); if (sheet.committing) sheet.committing = sheet.committing.filter(id => sheet.units.includes(id)); if (!sheet.units.length && sheet.state === 'open') sheet.state = 'failed'; } for (const id of part) { const u = st.units[id]; if (u) { u.assigned = false; delete u.status.dugIn; u.failing = true; u.rally = OP.rpFor(sheet, u) || u.rpHex || null; } } };   // 6.11b
  // Unidades en mapa sin hoja: se crea una hoja por defecto (Attack soviético / Hasty Defense alemán) que sigue la Command Prep normal.
  OP.autoAssign = (st, side) => {
    const sheets = OP.sheets(st, side).filter(s => s.state === 'open');
    const free = Object.values(st.units).filter(u => u.side === side && u.hex && u.steps > 0 && !u.isMarker && !u.battery && !u.assigned && !sheets.some(s => ((s.joining || []).includes(u.uid)) || ((!s.implemented && s.units.includes(u.uid)) || (s.reserve || []).includes(u.uid) || (s.committing || []).includes(u.uid))));
    if (!free.length) return null;
    const r = OP.createMany(st, side, { type: (OP.typeHook && OP.typeHook(st, side, free)) || (SOV(side) ? 'Attack' : 'Hasty Defense'), uids: free.map(u => u.uid), name: 'Refuerzos ' + st.turn });
    if (r.ok) for (const sh of r.sheets) if (!sh.implemented && sh.units.length && sh.units.every(id => st.units[id] && st.units[id].reinf && !st.units[id].reinfDone) && !(SOV(side) && OP.sheets(st, side).filter(x => x.state === 'open' && x.implemented).length >= 6)) { OP.implement(st, sh); for (const id of sh.units) st.units[id].reinfDone = true; }   // 27.2b/d + 6.13e: Op Sheets de refuerzos (escritas antes de la partida) se implementan automáticamente (sin superar las 6 soviéticas, 1.4g(1))
    return r.ok ? r.sheets[0] : null;
  };
  // Mando de ambos bandos en la Command Phase (pasos 2-3 de 2.0-CMD) + parada nocturna.
  OP.turnCommand = (st, rng) => { OP.brTrack(st);
    const out = {};
    for (const side of ['german', 'soviet']) { OP.autoAssign(st, side); out[side] = { sheets: OP.commandPhase(st, side, 'all', rng), halt: OP.nightHalt(st, side, rng ? 1 + Math.floor(rng() * 6) : undefined) }; }
    return out;
  };
  OP.unassigned = u => !u.assigned;
  OP.limits = side => SOV(side) ? { maxImpl: 6, maxUnimpl: 6 } : { maxImpl: Infinity, maxUnimpl: Infinity };
  // Restricciones de Unassigned (6.3a) aplicables a acciones: command activo en st.command !== false.
  // CC (reglas canadienses, Límites de Defensa) : «Las unidades canadienses deben estar dentro de un CDB para efectuar una SFA o atrincherarse. Estas restricciones se acaban a las 1700 del 9 de Junio ó cuando el jugador canadiense solicite las reservas de emergencia» (5.7: la reserva de emergencia suprime las restricciones del CDB; la regla opcional de CDBs las ignora).
  OP.ccCdbActive = st => { if (!isCC() || K.configId() !== 'cc' || st.ccEmergencyReserve || st.optCDB) return false; const d = parseInt(String(st.day), 10) || 0; return !(d > 9 || (d === 9 && +st.turn >= 1700)); };
  OP.ccInCDB = (st, u) => { const V = R ? require('./victory.js') : root.GDVictory, data = (V && V.data) || (typeof window !== 'undefined' && window.__victory) || {}; return !!u.hex && Object.values(data.cdb || {}).some(hs => hs.includes(u.hex)); };
  OP.ccCdbBlocked = (st, u) => !!u && u.side === 'soviet' && u.category !== 'artillery_onmap' && OP.ccCdbActive(st) && !OP.ccInCDB(st, u);
  OP.canSFA = (st, u) => (st.command === false || !!u.assigned || u.category === 'artillery_onmap') && !OP.ccCdbBlocked(st, u);   // 6.3a: Unassigned On-Map Artillery sí puede disparar SFAs
  OP.canPFA = (st, u) => st.command === false || !!u.assigned;       // 6.3a: Unassigned no dispara PFAs (ni la artillería)       // no pueden disparar SFA/PFA
  OP.canInitiateAssault = (st, u) => st.command === false || !!u.assigned;
  OP.canDigIn = (st, u) => st.command === false || !!u.assigned;
  OP.moraleFlag = (st, u) => st.command !== false && !u.assigned && u.category !== 'vehicle';   // +2 (6.3b)
  if (typeof module !== 'undefined') module.exports = OP; else root.GDOpSheet = OP;
})(typeof self !== 'undefined' ? self : this);
