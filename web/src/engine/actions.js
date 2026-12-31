// Acciones de juego sobre el estado: modo, alcance, movimiento, fuego de área con moral y efectos.
(function (root) {
  const R = typeof require !== 'undefined';
  const T = R ? require('./tables.js') : root.TCS, F = R ? require('./fire.js') : root.FIRE, M = R ? require('./morale.js') : root.MORALE;
  const MV = R ? require('./movement.js') : root.MOVE, S = R ? require('./status.js') : root.GDStatus, L = R ? require('./los.js') : root.LOS;
  const Cl = R ? require('./clock.js') : root.CLOCK, XS = R ? require('./smoke.js') : root.GDSmoke;
  const A = {};
  const TERR = { clear: 'Open', obscured: 'Partly Protective', woods: 'Partly Protective', orchard: 'Partly Protective', buildings: 'Partly Protective', village: 'Protective', airfield: 'Billiard Table', hangars: 'Partly Protective' };
  A.terrainClass = t => TERR[t] || 'Open';
  // 15.2c/15.2f: terreno EFECTIVO del hex objetivo de un fuego Overwatch: el del hex, salvo que el jugador haya elegido el terreno del centro del lado de hex cruzado (st.owTerr = {hex, cls}, sólo durante ese fuego)
  A.terrOf = (st, map, hex) => (st && st.owTerr && st.owTerr.hex === hex) ? st.owTerr.cls : A.terrainClass(map.terrain(hex));
  // Terreno del lado de hex entre a y b (TEC GD'42: Stream = Open, River = Billiard Table; 9.3a: el más protector si hay varios) o null si el lado no tiene accidente
  const PROT = { 'Billiard Table': 0, 'Open': 1, 'Partly Protective': 2, 'Protective': 3 }; A.PROT = PROT;
  A.hexsideTerrain = (map, a, b) => { let best = null; const add = f => { const c = f === 'river' ? 'Billiard Table' : f === 'stream' ? 'Open' : null; if (c && (best === null || PROT[c] > PROT[best])) best = c; };
    for (const e of map.neighbors(a)) if (e.id === b) e.sideFeatures.forEach(add); for (const e of map.neighbors(b)) if (e.id === a) e.sideFeatures.forEach(add); return best; };
  // Distancia en hexes por coordenadas cúbicas derivadas de los centros (verificada contra BFS de adyacencia).
  const DXc = 81.358, DYc = 93.96, cube = (map, id) => { const c = map.center(id), q = Math.round(c[0] / DXc); return [q, Math.round(c[1] / DYc - q * 0.5)]; };
  A.dist = (map, a, b) => { GS.mapRef = map; if (a === b) return 0; if (!map.hexes[a] || !map.hexes[b]) return Infinity; const p = cube(map, a), q = cube(map, b), dq = p[0] - q[0], dr = p[1] - q[1]; return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2; };
  // 4.1: cambio de modo (coste en MP, 4.1a/b). Suppressed, Paralyzed o Fired solo cambian por SYR (4.1c).
  // 24.2b/c: unidades con Integrated Carrier (dos MA). moveType declarado al entrar en Move Mode; sólo un tipo por fase.
  A.isDual = u => !!(u.ty && u.ty.move && u.ty.move.ma_vehicle);
  A.syncMoveType = u => { if (!A.isDual(u)) return; const base = u.tyBase || u.ty; u.tyBase = base; const veh = u.moveType === 'vehicle';
    u.ma = veh ? base.move.ma_vehicle : base.move.ma_foot || base.move.ma; u.moveClass = veh ? base.move.vehicle_move_class : base.move.move_class; u.integrated = true;
    // 24.2b: en Move Mode con MA de vehículo es un objetivo B-0 (Wheeled) o B-1 (Tracked)
    if (veh && u.mode === 'move') { if (!base.__veh) base.__veh = Object.assign({}, base, { defense: Object.assign({}, base.defense, { target_class: 'B', value: base.move.vehicle_move_class === 'tracked' ? 1 : 0, label: base.move.vehicle_move_class === 'tracked' ? 'B-1' : 'B-0' }) }); u.ty = base.__veh; } else u.ty = base; };
  A.syncAll = st => { for (const u of Object.values(st.units)) A.syncMoveType(u); };
  A.declareMove = (st, uid, type) => { const u = st.units[uid]; if (!u || !A.isDual(u) || !['foot', 'vehicle'].includes(type)) return false;
    if (u.status.moved || (u.mpUsed || 0) > 0 && u.moveType !== type) return false;              // 24.2c: sólo un tipo por fase
    if (u.mode === 'move' && u.moveType !== type) { /* cambiar el tipo declarado en una Action Phase posterior: no cuesta MP */ }
    u.moveType = type; A.syncMoveType(u); return true; };
  A.modeCost = (u, to) => {
    if (u.mode === to) return 0; const ma = (u.ty && u.ty.tow_only) ? 2 : (u.ma || 0),   // 4.1a: tow-only → MA supuesta de 2 MP
      foot = (u.moveClass || 'foot') === 'foot', veh = u.category === 'vehicle' || u.category === 'carrier';
    if (A.isDual(u)) return (u.moveType === 'vehicle') ? Math.round(ma / 2) : (to === 'move' ? Math.round(ma / 2) : 0);   // 4.1a/24.2d: integrated carrier — Vehicle Movement: 1/2 MA en ambos sentidos; Foot: sólo a Move Mode
    if (veh) return to === 'fire' ? Math.round(ma / 3) : 0;
    return to === 'move' ? Math.round(ma / 2) : 0;
  };
  // Las reglas de Impulsos de los vehículos soviéticos (3.4a/3.4b) son de GD'42: Canadian Crucible y Bloody Ridge (bando interno 'soviet' = canadiense / EE.UU.) usan las reglas TCS estándar
  A.sovGD = () => !(Cl.configId && Cl.configId() !== 'gd42');
  A.setMode = (st, uid, mode, mvType) => { const u = st.units[uid]; if (u.mounted && mode === 'fire') return false; if (u.status.suppressed || u.status.paralyzed || u.status.fired || u.status.atSFA) return false; if (u.mode === mode) return true;
    if (mode === 'move' && (u.status.pfa || 0) > 0 && u.category !== 'vehicle' && u.category !== 'carrier') return false;   // 14.1c: quien ha hecho una PFA no puede mover (salvo Vehicle Impulses, 20.2)   // 4.1c: sólo Suppressed/Paralyzed/Fired lo impiden (mover y luego pasar a Fire Mode es legal)
    if (mode === 'fire' && u.category === 'vehicle' && !u.status.moved) { if (A.impUsed(u) >= 3) return false; if (u.side === 'soviet' && A.sovGD()) { if (u.status.impKind === 'move') return false; u.status.impKind = 'fire'; }   // GD'42 3.4b: cambiar a Fire Mode es un Impulse de fuego; los soviéticos no mezclan Impulses de fuego y de movimiento en un turno
      u.imp = (u.imp || 0) + 1; u.status.modeChg = true; u.status.modeChgImp = true; u.mode = 'fire'; return true; }   // 20.2d: cambiar a Fire Mode consume un Impulse entero
    const prevType = u.moveType; if (A.isDual(u) && mode === 'move') { u.moveType = mvType || u.moveType || 'foot'; A.syncMoveType(u); }   // 24.2c: se declara el tipo al entrar en Move Mode
    u.status.modeChg = true;   // 13.1f: debe empezar la fase en Fire Mode
    const c = A.modeCost(u, mode); if (c > (u.ma || 0) - (u.mpUsed || 0) && c > 0) { if (A.isDual(u)) { u.moveType = prevType; A.syncMoveType(u); } return false; } u.mpUsed = (u.mpUsed || 0) + c; u.mode = mode; if (A.isDual(u)) { if (mode === 'fire') delete u.moveType; A.syncMoveType(u); } if (mode === 'move') delete u.status.dugIn; return true; };   // 6.16c
  const cls = u => u.moveClass || 'foot';
  const DP = R ? require('./deploy.js') : root.GDDeploy;
  // GD'42 3.7: 3ª Brigada Mecanizada siempre al sur del Luchessa; 10ª no cruza el río al oeste de N33.01
  A.riverBlock = (map, u) => {
    const fk = u.formation || ''; const b3 = /\/3 Mech Bde/.test(fk), b10 = /\/10 Mech Bde/.test(fk); if (!b3 && !b10 || u.side !== 'soviet') return null;
    const refX = map.hexes['N33.01'] ? map.hexes['N33.01'][0] : 0, DIRS = ['N', 'NE', 'NW'];
    return (a, b) => { const ea = map.hexes[a]; if (!ea) return false; const d = Object.entries(ea[5] || {}).find(([k, v]) => v === b); if (!d) return false;
      const f = ea[3] && ea[3][d[0]]; if (!(f && f.includes('river'))) return false;
      if (b10) return (ea[0] + map.hexes[b][0]) / 2 < refX - 1;   // cruzar el río al oeste de N33.01: la posición del cruce es el punto medio del lado (simétrico en ambos sentidos; tolerancia 1 por ruido de coordenadas)
      return DIRS.includes(d[0]); };                      // 3ª Bde: no cruzar hacia el norte
  };
  // 20.2: Vehicle Impulses. k = nº de Impulses de movimiento (1, 2 o 'rest' = el último, con los MP fraccionarios sobrantes).
  A.impUsed = u => (u.imp || 0) + (u.status.pfa || 0);                                           // impulsos consumidos (movimiento, cambio a Fire Mode, PFAs 14.1f)
  A.impCan = (st, u, k) => u.category === 'vehicle' && !u.status.fired && !u.status.moved && !u.status.assaulted && A.impUsed(u) + (k === 'rest' ? 1 : k) <= 3;   // 20.2a: quien dispara SFA no usa Impulses
  A.impCum = (ma, j) => j <= 0 ? 0 : j === 1 ? ma / 3 : j === 2 ? Math.round(2 * ma / 3) : ma;   // 20.2b/c: 1/3 MA por Impulse; dos juntos = total redondeado; el último recibe lo fraccionario
  A.impBudget = (u, k) => { const ma = u.ma || 0, i = A.impUsed(u), n = k === 'rest' ? 3 - i : k; const rem = ma - (u.mpUsed || 0);
    // 20.2b: un Impulse suelto de movimiento = 1/3 del MA (sin redondear); 20.2c: dos Impulses a la vez = total 2/3 redondeado; el último Impulse recibe todo lo que resta (incl. fraccionarios)
    const b = i + n >= 3 ? ma - i * ma / 3 : n === 1 ? ma / 3 : A.impCum(ma, i + n) - A.impCum(ma, i); return Math.max(0, Math.min(rem, b)); };
  A.areaBlock = (st, V) => { const ma = V && V.data && V.data.map_area && V.data.map_area[String(st.scenario || '').split(' ')[0]]; if (!ma) return null;
    return (a, b) => !A.inArea(ma, b); };
  // BR 2.1c: la artillería 5/11 nunca se mueve más al sur de la fila xx.30 (fila < 30); BR 2.7: ninguna unidad Pioneer entra en un hex al este de la columna 08.xx (columna > 8).
  A.brUnitBlock = u => { if (!(Cl.configId && Cl.configId() === 'br')) return null; const rc = h => h.split('.').map(Number);
    if (u.battalion === '5/11 Marines') return (a, b) => rc(b)[1] < 30; if (u.battalion === '1st Pioneer Bn') return (a, b) => rc(b)[0] > 8; return null; };
  A.inArea = (ma, hex) => { const [c, r] = hex.split('.').map(Number); if (ma.minCol && c < ma.minCol) return false; if (ma.maxCol && c > ma.maxCol) return false;
    if (ma.rail) { const even = c % 2 === 0; const north = r > 17 || (r === 17 && !even), south = r < 17 || (r === 17 && !even && false); const onRail = r === 17 && even; if (!onRail && (ma.rail === 'north' ? !north : !(r < 17))) return false; } return true; };
  A.reach = (st, map, uid, prev, impK) => {
    const u = st.units[uid]; if (!u || u.mounted || u.mode !== 'move' || !u.ma || u.status.moved || u.status.atSFA || ((u.status.pfa || 0) > 0 && u.category !== 'vehicle' && u.category !== 'carrier') || u.status.syrMoved || (u.side === 'soviet' && u.category === 'vehicle' && u.status.impKind === 'fire') || u.ma - (u.mpUsed || 0) <= 0 || ((impK || A.impUsed(u) > 0) && !A.impCan(st, u, impK || 'rest'))) return {};
    const enemy = new Set(Object.values(st.units).filter(x => x.side !== u.side && x.hex && x.steps > 0).map(x => x.hex));
    const m2 = { terrain: map.terrain, neighbors: map.neighbors, enemyOccupied: h => enemy.has(h), extraCost: h => A.entryExtra(st, map, u, h), blockStep: (() => { const r1 = A.riverBlock(map, u), V = R ? require('./victory.js') : root.GDVictory, r2 = A.bridgeBlock(st, V, u), r3 = A.areaBlock(st, V), r4 = A.brUnitBlock(u); return r1 || r2 || r3 || r4 ? (a, b) => (r1 && r1(a, b)) || (r2 && r2(a, b)) || (r3 && r3(a, b)) || (r4 && r4(a, b)) : null; })() };
    const allow = (impK || A.impUsed(u) > 0) ? A.impBudget(u, impK || 'rest') : Math.max(0, u.ma - (u.mpUsed || 0)); const r0 = MV.reach(u.hex, allow, { cls: cls(u), infantry: u.category === 'infantry', fullMA: (u.mpUsed || 0) === 0 && A.impUsed(u) === 0 }, m2, st.snow, prev);
    const pio = u.side === 'german' && ['Pio.632', 'Bau.22'].includes(u.battalion) && !st.pioFree; const seHexes = pio ? (R ? require('./state.js') : root.GDState).entryHexes(map.hexes, 'SE') : [];   // GD'42 2.3
    const out = {}; const stay = u.hex; (u.lastHex = u.hex, u.hex = null); for (const h in r0) { if (pio && seHexes.length && Math.min(...seHexes.map(e => A.dist(map, h, e))) > 20) continue;   // GD'42 2.3: dentro de 20 hexes de la zona de entrada SE
 if (h === stay || DP.stackOk(st, h, u)) out[h] = r0[h]; } u.hex = stay;
    return A.rallyFilter(st, map, u, out, prev);
  };
  // 6.3c: movimiento de Unassigned respecto a su Rally Point (envelope de 5 hexes)
  A.rallyFilter = (st, map, u, reach, prev) => {
    // 6.3 / 6.3c [Excepción]: Preliminary Instructions y unidades en Op Sheets Move (6.6d) o Defensivas (6.6e) implementadas se tratan como Unassigned en Preliminary: sólo rige la restricción de acercarse al enemigo spotted, pueden acabar más lejos del RP
    const sheetTreated = !!u.assigned && (st.opsheets && st.opsheets[u.side] || []).some(sh => sh.implemented && sh.state === 'open' && ['Move', 'Prep.Defense', 'Hasty Defense'].includes(sh.type) && sh.units.includes(u.uid));
    const exempt = !!u.prelim || sheetTreated;
    if (st.command === false || (u.assigned && !sheetTreated) || !u.rally || !map.hexes[u.rally] || OP.canDigIn === undefined) return reach;
    const d0 = A.dist(map, u.hex, u.rally); const out = {};
    // 6.3c: «enemy units that they can spot at any point during their move»: unión de los enemigos detectados (visibilidad + LOS + Spotting Range 7.1) desde CADA hex del camino
    const foes = d0 > 5 ? Object.values(st.units).filter(e => e.side !== u.side && e.hex && e.steps > 0 && !e.isMarker && A.dist(map, u.hex, e.hex) <= 12 + (u.ma || 0)) : [];
    const memo = {}, spottedFrom = h => memo[h] || (memo[h] = foes.filter(e => { const d = A.dist(map, h, e.hex); if (d > 12 || !A.canSee(st, map, h, e.hex) || !A.los(h, e.hex, map, {}).clear) return false; const obs = Object.create(u); obs.hex = h; return d <= A.spotRange(st, map, e.side, e.hex, obs); }));
    const pathHexes = h => { const ps = []; for (let x = h, g = 0; x && x !== u.hex && g < 200; x = prev && prev[x], g++) ps.push(x); ps.push(u.hex); return ps; };
    const dmin = (h, es) => es.length ? Math.min(...es.map(e => A.dist(map, h, e.hex))) : Infinity;
    for (const h in reach) { if (h === u.hex) { out[h] = reach[h]; continue; } const dh = A.dist(map, h, u.rally);
      if (d0 > 5) { if (!exempt && dh > d0) continue;
        const E = new Set(); for (const ph of pathHexes(h)) for (const e of spottedFrom(ph)) E.add(e); const es = [...E];
        if (es.length && dmin(h, es) < dmin(u.hex, es)) continue; }   // no puede acabar más cerca de ellos que donde empezó
      else if (dh > 5 && !exempt) continue;
      out[h] = reach[h]; }
    return out;
  };
  // ---- Overwatch (15.0): un solo stack responde a cada Trigger; no marca Fired (15.3k) ----
  A.owEligible = (st, map, u, trigHex, kind, opts = {}) => {
    if (u.mode !== 'fire' || u.steps <= 0 || !u.hex || u.status.suppressed || u.status.paralyzed || !u.ty || !u.ty.fire) return false;   // 15.3a
    const d = A.dist(map, u.hex, trigHex, 20); if (d > u.ty.fire.range) return false;
    if (u.status.fired && d > 1 && !(u.group === 'MG') && kind !== 'recovery' && kind !== 'final') return false;                          // 15.3b/c
    if (u.group === 'Mtr' && u.status.fired) return false;                                                                             // 24.3b/17.7a: un Mortar con Fired no dispara Overwatch (tampoco en Recovery)
    if (u.group === 'Mtr') return A.mortarObservers(st, map, u, trigHex).length > 0 && d >= 1 && !!A.spotsHex(st, map, u, trigHex, other(u.side));   // 15.2b / 7.1c: el observador debe detectar el Trigger                                           // 24.3a/b: sin LOS propia, con observador
    if (!A.canSee(st, map, u.hex, trigHex)) return false;                                                                             // 15.2b Spotting Range / 26.2d
    if (!A.los(u.hex, trigHex, map, {}).clear) return false;
    if (!A.spotsHex(st, map, u, trigHex, other(u.side))) return false;                                                                 // 15.2b / 7.1b: dentro del Spotting Range
    if (kind === 'move' && opts.from && d > 1 && A.terrainClass(map.terrain(u.hex)) !== 'Open' && !A.los(u.hex, opts.from, map, {}).clear) return false;   // 15.2c (A-8: terreno del respondedor)
    return true;
  };
  A.owCycle = (st, map, trigSide, trigHex, kind, opts = {}) => {
    const oside = other(trigSide); let cands = {};
    // 15.2h Vehicle SYR: ante un Trigger de Point Fire, los Vehicles que podrían responder (también en Move Mode) pueden hacer una SYR en lugar de disparar. Los pasajeros se van con ellos; el resto del stack conserva su Overwatch.
    if (kind === 'fire' && opts.pfa && A.owVehSYR && !opts.noVehSYR) {
      const byHex = {}; for (const u of Object.values(st.units)) if (u.side === oside && u.hex && u.category === 'vehicle' && u.steps > 0 && !u.status.paralyzed && !u.mounted) { const m0 = u.mode; u.mode = 'fire'; const okE = A.owEligible(st, map, u, trigHex, 'fire', opts); u.mode = m0; if (okE) (byHex[u.hex] = byHex[u.hex] || []).push(u); }
      for (const h of Object.keys(byHex)) { const vs0 = byHex[h]; if (!A.owVehSYR(st, map, oside, vs0, trigHex)) continue;
        const go = new Set(vs0.map(v => v.uid)); for (const x of Object.values(st.units)) if (x.mounted && x.mountedOn && go.has(x.mountedOn.uid)) go.add(x.uid);
        const stay = S.stackAt(st, h, oside).filter(x => !go.has(x.uid)); for (const x of stay) x.hex = '__ow:' + h;
        let r; try { r = S.syr(st, map, h, [trigHex], { side: oside, forced: false, vehicleOnly: true }); } finally { for (const x of stay) if (x.hex === '__ow:' + h) x.hex = h; }
        (opts.vehSyrLog = opts.vehSyrLog || []).push({ hex: h, uids: [...go], r }); }
    }
    const usedH = (opts.impKey && st.owImp && st.owImp[opts.impKey]) || [];
    for (const u of Object.values(st.units)) if (u.side === oside && u.hex && !usedH.includes(u.hex) && !(opts.exclude && opts.exclude.includes(u.uid)) && A.owEligible(st, map, u, trigHex, kind, opts)) (cands[u.hex] = cands[u.hex] || []).push(u);
    // 15.2c: «the firing player may, at his discretion, use the terrain of the center of the hexside crossed rather than the terrain of the hex entered to determine Spotting Range, terrain modifiers on the Fire Table, and the modifiers to any resulting Morale Checks» (sólo si el stack traza LOS al hex que deja y al que entra)
    // BR TEM nota (1): «Units crossing a river are assumed to be in Billiard Table terrain if fired on because of a movement-based OW trigger» (obligatorio en Bloody Ridge, no es opción del que dispara; el puente anula el río y ya no tiene 'river')
    const brRiver = kind === 'move' && opts.from && Cl.configId && Cl.configId() === 'br' && A.dist(map, opts.from, trigHex, 2) === 1 && (map.neighbors(opts.from).find(e => e.id === trigHex) || { sideFeatures: [] }).sideFeatures.includes('river');
    let hsOpt = null; { const hs = brRiver ? 'Billiard Table' : (kind === 'move' && opts.from && A.dist(map, opts.from, trigHex, 2) === 1 ? A.hexsideTerrain(map, opts.from, trigHex) : null), hc = A.terrainClass(map.terrain(trigHex));
      if (hs && (PROT[hs] < PROT[hc] || (brRiver && hs !== hc))) { hsOpt = { cls: hs, hc, c2: {}, only: new Set(), forced: !!brRiver }; st.owTerr = { hex: trigHex, cls: hs };
        try { for (const u of Object.values(st.units)) if (u.side === oside && u.hex && !usedH.includes(u.hex) && !(opts.exclude && opts.exclude.includes(u.uid)) && A.owEligible(st, map, u, trigHex, kind, opts) && (brRiver || A.los(u.hex, opts.from, map, {}).clear)) (hsOpt.c2[u.hex] = hsOpt.c2[u.hex] || []).push(u); } finally { st.owTerr = null; }
        for (const h of Object.keys(hsOpt.c2)) if (!cands[h]) { cands[h] = hsOpt.c2[h]; hsOpt.only.add(h); } } }
    const strOf = h => cands[h].reduce((s2, u) => s2 + u.ty.fire.strength * u.steps, 0);
    let best = null; for (const h in cands) { const str = strOf(h); if (!best || str > best.str) best = { h, str }; }
    if (!best) return null;
    // 15.0: «The firing player chooses whether to respond to the Trigger and which stack to fire.» Overwatch Fires son voluntarios => gancho A.owChoose(st, map, side, trigHex, kind, [{h, str, units}], blancos) -> hex elegido o null (no responder).
    if (A.owChoose) { const opts2 = Object.keys(cands).map(h => ({ h, str: strOf(h), units: cands[h] })).sort((a, b) => b.str - a.str); const pk = A.owChoose(st, map, oside, trigHex, kind, opts2, S.stackAt(st, trigHex, trigSide)); if (!pk || !cands[pk]) return null; best = { h: pk, str: strOf(pk) }; }
    else if (A.owGate && !A.owGate(st, map, oside, trigHex, kind, S.stackAt(st, trigHex, trigSide))) return null;   // (heredado) decisión opcional del defensor controlado por la IA (aprendida)
    let useHs = false; if (hsOpt && hsOpt.c2[best.h]) { useHs = (hsOpt.only.has(best.h) || hsOpt.forced) ? true : !!(A.owHexside && A.owHexside(st, map, oside, trigHex, opts.from, hsOpt.hc, hsOpt.cls, hsOpt.c2[best.h])); if (useHs) cands[best.h] = hsOpt.c2[best.h]; } else if (hsOpt && hsOpt.only.has(best.h)) cands[best.h] = [];
    if (opts.impKey) { (st.owImp = st.owImp || {})[opts.impKey] = (st.owImp[opts.impKey] || []).concat(best.h); }   // 15.3i: un stack sólo dispara una vez por Impulse
    const vs = S.stackAt(st, trigHex, trigSide), ids = cands[best.h].map(u => u.uid);
    const pt = vs.filter(u => u.ty && u.ty.defense && (u.ty.defense.target_class === 'Point' || u.ty.defense.target_class === 'B')), pf = cands[best.h].filter(u => u.ty.fire.firer_class === 'P').map(u => u.uid);
    let r = null, rp = null; if (useHs) st.owTerr = { hex: trigHex, cls: hsOpt.cls };
    try {
    let pfUse = pf; if (pt.length && pf.length && pt.every(u => u.ty.defense.target_class === 'B') && A.owFireType) { if (A.owFireType(st, map, oside, trigHex, kind, pt, cands[best.h].filter(u => pf.includes(u.uid))) === 'area') pfUse = []; }   // 9.2b: «P-firers... may choose either type of fire against B-targets» (si sólo hay B-targets en el hex)
    if (pt.length && pfUse.length) rp = A.firePoint(st, map, pf, trigHex, pt.map(u => u.uid), { overwatch: true, noFired: true });   // 15.2g: A-firers en Area y P-firers en Point
    const aIds = rp && rp.ok ? ids.filter(i => !pfUse.includes(i)) : ids;
    if (aIds.length && S.stackAt(st, trigHex, trigSide).some(u => u.steps > 0)) r = A.fireArea(st, map, aIds, trigHex, { overwatch: true, noFired: true });
    } finally { st.owTerr = null; }
    if (rp && rp.ok) { if (r && r.ok) r.point = rp; else r = rp; }
    if (!r || !r.ok) return null; r.kind = kind; r.from = best.h; r.to = trigHex;
    if (useHs) r.hexside = hsOpt.cls;
    A.resolveVMFails(st, map, [best.h], { syr: false });   // Overwatch no es Asalto: sólo 17.8c
    // 15.1a/A-10: OW Return Fire (A) contra el stack que acaba de disparar OW; no responde la unidad que provocó el Trigger
    if (kind === 'move' && !opts.noReturn) { const rf = A.owCycle(st, map, oside, best.h, 'fire', { exclude: opts.movedUid ? [opts.movedUid] : [], noReturn: true }); if (rf) r.returnFire = rf; }
    return r;
  };
  // GD'42 1.5c (sustituye TCS 27.2a/b): los refuerzos pueden retrasarse pero NO cambiar de zona de entrada.
  // 27.2a: los refuerzos «entran pagando los MP del primer hex del borde» (más Minefield/Smoke); no pueden entrar si no les alcanzan los MP (27.2f: entrarán más tarde)
  A.reinfEntryCost = (st, map, u, hex) => MV.stepCost({ terrain: map.terrain(hex), sideFeatures: [], roadType: null, cls: cls(u), snow: st.snow, infantry: u.category === 'infantry', solidContours: 0 }).cost + A.entryExtra(st, map, u, hex);
  // GD'42 1.5c: entra por SW con 1/3 de sus MP (o 1 Vehicle Impulse); 27.2a: debe poder pagar el coste del primer hex
  A.reinfLeft = (u) => (u.pending === 'SW' && u.side === 'soviet' && u.ma ? Math.round(u.ma / 3) : (u.ma || 0)) - (u.mpUsed || 0);
  // 20.0c (excepción): con todo el MA sin gastar siempre puede pagar UN hex de terreno no prohibido, sea cual sea su coste
  A.reinfCanEnter = (st, map, u, hex) => { if (!u.ma) return true; const c = A.reinfEntryCost(st, map, u, hex); return c !== Infinity && (c <= A.reinfLeft(u) + 1e-9 || (u.mpUsed || 0) === 0); };
  A.reinfCharge = (st, map, u, hex) => { u.mpUsed = Math.min(u.ma || Infinity, (u.mpUsed || 0) + A.reinfEntryCost(st, map, u, hex)); };
  // 27.2a: la unidad «entra pagando los MP del primer hex»: entrar en ese hex dispara lo mismo que cualquier entrada de movimiento (18.8c Attack Zone, 15.0 Overwatch, 20.1d Bottleneck, 21.0b Minefield)
  A.reinfHazards = (st, map, uid) => { const u = st.units[uid], log = []; if (!u || !u.hex || u.steps <= 0) return log; const h = u.hex, side = u.side;
    if (st.arty && st.arty.cont && st.arty.cont.length) { const b = (R ? require('./artmission.js') : root.ARTMISSION).entering(st, map, uid, h); if (b) { log.push({ barrage: b, hex: h }); if (u.steps <= 0 || !u.hex) return log; } }
    if (st.overwatch !== false) { const ow = A.owCycle(st, map, side, h, 'move', { movedUid: uid }); if (ow) log.push(ow);
      if (u.steps > 0 && u.hex === h && A.isBottleneck(st, h)) { const ow2 = A.owCycle(st, map, side, h, 'move', { movedUid: uid }); if (ow2) log.push(ow2); } }
    if (u.steps > 0 && u.hex === h) { const mn = A.mineAt(st, h, side); if (mn && !mn.breach) { const ML = R ? require('./mines.js') : root.GDMines;
      if (u.category === 'vehicle') { let k = 0; for (let i = 0; i < u.steps; i++) if (ML.attackVehicleStep().kill) k++; if (k) removeSteps([u], k); log.push({ step: 'mines', veh: true, killed: k }); }
      else { const tot = u.steps, sm = tot >= 10 ? 1 : tot >= 6 ? 0 : tot >= 3 ? -1 : -2; const r = ML.attackFoot(sm); const e = { step: 'mines', r }; log.push(e); const ms = /^-(\d+) step/.exec(r.result || ''); if (ms) removeArea([u], +ms[1]); e.morale = A.mineMorale(st, map, side, h, r, [u]); } } }
    return log; };
  // CC 1.4 «Salir del mapa»: los jugadores designan áreas de entrada amigas (alemanas 1–6, canadienses A–D) como Puntos de Reunión; las unidades que FALLAN su hoja de operaciones pueden salir del mapa (1 MP) en su zona designada y volver a entrar por CUALQUIER zona amiga elegible cuando estén en una nueva hoja implementada.
  // Zonas medidas sobre la imagen del mapa (entry_zones.json): A–D (fila 35) completas; 2–5 alemanas (fila 01) aproximadas; 1 y 6 sin medir => sin hexes (LEDGER).
  // Zonas de entrada: victory.json entry_areas (A–D canadienses; Z1–Z6 alemanas), medidas sobre la imagen del mapa (el reglamento no da la lista de hexes: LEDGER)
  A.CC_ZONES = { soviet: { A: 'A', B: 'B', C: 'C', D: 'D' }, german: { 1: 'Z1', 2: 'Z2', 3: 'Z3', 4: 'Z4', 5: 'Z5', 6: 'Z6' } };
  // CC 2.7 Sherman Firefly: «Tratar a todos los carros Firefly como cañones AT cuando hagan fuego de área (esto es, dividen su factor de ataque por ½, redondeando hacia arriba)» y «los Firefly no pueden elegirse como pérdidas debido al fuego preciso mientras haya pasos de Sherman ordinarios en el hex». LEDGER: la regla de apilamiento (cada Sherman no HQ de C/1 Hus y Fort Garry con un Firefly de su unidad apilado) NO está implementada.
  A.ccIsFirefly = u => !!(u && Cl.configId && Cl.configId() === 'cc' && /Firefly/.test(u.name || ''));
  A.ccFireflyFilter = (st, hex, side, cands) => { if (!(Cl.configId && Cl.configId() === 'cc')) return cands; const ord = Object.values(st.units).some(o => o.side === side && o.hex === hex && o.steps > 0 && /Sherman/.test(o.name || '') && !/Firefly/.test(o.name || '')); if (!ord) return cands; const f = cands.filter(t => !A.ccIsFirefly(t)); return f.length ? f : cands; };
  // CC 2.7 apilamiento: cada Sherman no HQ del Sqn C 1º de Húsares y de Fort Garry Horse debe tener al menos un Firefly de SU unidad en su hex. Validador (devuelve los Sherman sin Firefly); LEDGER: no se impone aún en el movimiento (la pila se mueve por Impulsos) ni en el despliegue.
  A.ccFireflyUnit = u => { const m = /^(C-1 Hus|FGH)\b/.exec(u && u.name || ''); return m ? m[1] : null; };
  A.ccFireflyStackViolations = st => { if (!(Cl.configId && Cl.configId() === 'cc')) return []; const live = Object.values(st.units).filter(u => u.side === 'soviet' && u.hex && u.steps > 0 && !u.isMarker && A.ccFireflyUnit(u)); const out = [];
    for (const u of live) { if (/HQ/.test(u.name) || /Firefly/.test(u.name)) continue; if (!live.some(f => f.hex === u.hex && /Firefly/.test(f.name) && A.ccFireflyUnit(f) === A.ccFireflyUnit(u))) out.push(u.uid); } return out; };
  A.ccIsCC = () => !!(Cl.configId && Cl.configId() === 'cc');
  A.ccZoneHexes = (map, side, z) => { const k = A.CC_ZONES[side] && A.CC_ZONES[side][z]; if (!k) return []; const V = R ? require('./victory.js') : root.GDVictory, data = (V && V.data) || (typeof window !== 'undefined' && window.__victory) || {}; return ((data.entry_areas || {})[k] || []).filter(h => map.hexes[h]); };
  A.ccZoneOf = (map, side, hex) => { for (const z of Object.keys(A.CC_ZONES[side] || {})) if (A.ccZoneHexes(map, side, z).includes(hex)) return z; return null; };
  A.ccSetRally = (st, side, zones) => { if (!A.ccIsCC()) return { ok: false, why: 'sólo CC' }; const ok = zones.filter(z => A.CC_ZONES[side] && A.CC_ZONES[side][String(z)]); st.ccRally = st.ccRally || {}; st.ccRally[side] = ok.map(String); return { ok: true, zones: st.ccRally[side] }; };
  A.ccCanExit = (st, map, uid) => { const u = st.units[uid]; if (!A.ccIsCC()) return { ok: false, why: 'CC 1.4: sólo en Canadian Crucible' }; if (!u || u.isMarker || !u.hex || u.steps <= 0) return { ok: false, why: 'la unidad no está en el mapa' };
    if (!u.failing) return { ok: false, why: 'CC 1.4: sólo las unidades que fallan su hoja de operaciones' };
    const z = A.ccZoneOf(map, u.side, u.hex); if (!z) return { ok: false, why: 'CC 1.4: no está en un hex de zona de entrada amiga' };
    if (!((st.ccRally || {})[u.side] || []).includes(String(z))) return { ok: false, why: 'CC 1.4: la zona ' + z + ' no está designada como Punto de Reunión' };
    if (u.ma && (u.ma - (u.mpUsed || 0)) < 1 - 1e-9) return { ok: false, why: 'CC 1.4: salir cuesta 1 MP y no le queda' }; return { ok: true, zone: z }; };
  A.ccExitMap = (st, map, uid) => { const c = A.ccCanExit(st, map, uid); if (!c.ok) return c; const u = st.units[uid]; u.mpUsed = (u.mpUsed || 0) + 1; u.exitHex = u.hex; u.exitZone = c.zone; u.exitTurn = st.turn; u.exitDay = st.day; u.lastHex = u.hex; u.hex = null; u.offmap = true; u.assigned = false; return { ok: true, zone: c.zone }; };
  A.ccCanEnter = (st, map, uid, hex) => { const u = st.units[uid]; if (!A.ccIsCC() || !u || !u.offmap || u.hex || u.steps <= 0) return { ok: false, why: 'la unidad no está fuera del mapa por CC 1.4' };
    if (u.exitDay === st.day && u.exitTurn === st.turn) return { ok: false, why: 'CC 1.4: debe esperar a una nueva hoja de operaciones (no el mismo turno)' };
    if (A.ccNightBarred(st, u)) return { ok: false, why: 'CC 2.9: los Húsares no pueden volver a entrar antes del primer turno de amanecer del día siguiente' };
    if (!u.assigned) return { ok: false, why: 'CC 1.4: sólo cuando esté en una nueva hoja de operaciones implementada' };
    if (!A.ccZoneOf(map, u.side, hex)) return { ok: false, why: 'CC 1.4: debe entrar por una zona de entrada amiga (' + (u.side === 'german' ? '1–6' : 'A–D') + ')' };
    if (S.stackAt(st, hex).some(x => x.side !== u.side && x.steps > 0)) return { ok: false, why: 'hex ocupado por el enemigo' };
    u.mpUsed = 0; if (!A.reinfCanEnter(st, map, u, hex)) return { ok: false, why: 'no puede pagar el coste del primer hex' }; return { ok: true }; };
  A.ccEnterMap = (st, map, uid, hex) => { const c = A.ccCanEnter(st, map, uid, hex); if (!c.ok) return c; const u = st.units[uid]; u.hex = hex; u.offmap = false; A.reinfCharge(st, map, u, hex); u.status.moved = true; const log = A.reinfHazards(st, map, uid); return { ok: true, log }; };
  A.entryHexes = (st, map, hexes, area, side) => (R ? require('./state.js') : root.GDState).entryHexes(hexes, area);
  // ---- 24.1 Carriers: tanks/vehicles como transporte (24.1e); montar/desmontar cuesta 3 MP al transportador y 1 MP a la unidad (24.1b) ----
  A.passengers = (st, carrierUid) => Object.values(st.units).filter(p => p.mounted && p.mountedOn && p.mountedOn.uid === carrierUid && p.steps > 0);
  A.carrierCap = v => v.steps * ((v.ty && v.ty.defense ? v.ty.defense.value : 0) >= 3 ? 2 : (v.ty && v.ty.defense && v.ty.defense.value === 2) ? 1 : 0);   // 24.1e (un Vehicle con P-defense 1 no transporta)
  A.canCarry = (st, p, v) => { if (!p || !v || !p.hex || p.hex !== v.hex || p.side !== v.side || v.category !== 'vehicle' || v.steps <= 0 || p.steps <= 0 || p.mounted) return 'no hay transportador utilizable en el hex';
    if (A.isDual(p)) return 'las unidades con Integrated Carrier no se transportan (24.1a)';
    if (!(p.ty && p.ty.defense && p.ty.defense.target_class === 'Area')) return 'sólo se transportan unidades de objetivo Area (24.1a)';
    if (p.ty.move && p.ty.move.ma_foot === undefined && !p.ma) return 'sin MA'; if (p.towOnly) return 'los Vehicles no remolcan (24.1e)';
    if (p.side === 'soviet' && /(1319 RR|114 R)/.test(p.formation || '')) return "GD'42 3.5: el 1319 Rifle Regt y la 114 Rifle Bde no usan Vehicles como Carriers";
    if (p.mode !== 'move' || v.mode !== 'move' || p.status.suppressed || p.status.paralyzed || v.status.suppressed || v.status.paralyzed) return 'ambas unidades deben estar en Move Mode y sin Suppressed/Paralyzed (24.1b)';
    const same = Object.values(st.units).filter(x => x.hex === v.hex && x.side === v.side && x.category === 'vehicle' && x.steps > 0), cap = same.reduce((a, x) => a + A.carrierCap(x), 0);   // las capacidades de los Vehicles del stack se suman
    const carried = Object.values(st.units).filter(x => x.mounted && x.mountedOn && x.hex === v.hex && x.steps > 0).reduce((a, x) => a + x.steps, 0);
    if (carried + p.steps > cap) return 'capacidad insuficiente (' + carried + '+' + p.steps + ' > ' + cap + ')';
    if ((v.ma || 0) - (v.mpUsed || 0) < 3 || (p.ma || 0) - (p.mpUsed || 0) < 1) return 'MP insuficientes (24.1b: 3 al Carrier y 1 a la unidad)'; if (v.status.moved) return 'el Vehicle ya terminó su movimiento'; return null; };
  A.mount = (st, uid, carrierUid) => { const p = st.units[uid], v = st.units[carrierUid], why = A.canCarry(st, p, v); if (why) return { ok: false, why };
    const isCar = !!(v.category === 'carrier' || (v.ty && v.ty.carrier)); let span = null;
    if (!isCar) { /* 24.1e: los Vehicles de un stack suman capacidad «para llevar unidades de varios pasos»: si la unidad no cabe en su Vehicle (descontados sus otros pasajeros), viaja repartida entre los Vehicles del stack y éstos ya no pueden separarse mientras la lleven */
      const same = Object.values(st.units).filter(x => x.hex === v.hex && x.side === v.side && x.category === 'vehicle' && x.steps > 0), own = A.passengers(st, carrierUid).reduce((a, x) => a + x.steps, 0);
      if (p.steps > A.carrierCap(v) - own) span = same.map(x => x.uid); }
    p.mounted = true; p.mountedOn = Object.assign({ carrier: isCar, uid: carrierUid }, span ? { span } : {});   /* 17.3c/17.5c: sólo un Carrier propiamente dicho conserva a los montados; los Vehicles (24.1e) les obligan a desmontar */ p.mode = 'move'; delete p.status.dugIn; v.mpUsed = (v.mpUsed || 0) + 3; p.mpUsed = (p.mpUsed || 0) + 1; return { ok: true }; };
  A.dismount = (st, uid) => { const p = st.units[uid], v = p && p.mountedOn && st.units[p.mountedOn.uid]; if (!p || !p.mounted || !v) return { ok: false, why: 'la unidad no está transportada' };
    if (p.status.suppressed || p.status.paralyzed) return { ok: false, why: 'Suppressed/Paralyzed no desmontan voluntariamente (24.1b)' };
    if ((v.ma || 0) - (v.mpUsed || 0) < 3 || (p.ma || 0) - (p.mpUsed || 0) < 1) return { ok: false, why: 'MP insuficientes (24.1b)' };
    p.mounted = false; p.mountedOn = null; v.mpUsed = (v.mpUsed || 0) + 3; p.mpUsed = (p.mpUsed || 0) + 1; return { ok: true }; };
  // 24.1d: si el Carrier muere, mueren sus pasajeros; si pierde pasos, se eliminan pasos transportados equivalentes (sin Morale Check)
  A.enforceCarry = (st, v) => { for (const p of A.passengers(st, v.uid)) if (v.steps <= 0) dropPassenger(st, p, p.steps);
    /* 24.1e: «los Vehicles de un stack suman su capacidad»: si un Vehicle muere o pierde pasos, la capacidad TOTAL de la pila baja y los pasos llevados por Vehicles que excedan se eliminan (aunque viajaran sobre otro Vehicle del stack) */
    const h = v.hex || v.lastHex; if (!h) return; const same = Object.values(st.units).filter(x => x.hex === h && x.side === v.side && x.category === 'vehicle' && x.steps > 0), cap = same.reduce((a, x) => a + A.carrierCap(x), 0);
    const ps = Object.values(st.units).filter(x => x.mounted && x.mountedOn && !x.mountedOn.carrier && x.hex === h && x.side === v.side && x.steps > 0);
    let tot = ps.reduce((a, x) => a + x.steps, 0); for (const p of ps.slice().sort((a, b) => a.steps - b.steps)) { while (tot > cap && p.steps > 0) { dropPassenger(st, p, 1); tot--; } } };
  // 17.7a: Recovery + Recovery Overwatch Trigger (el rival puede disparar a las unidades que se recuperan, aunque tengan Fired; no Mortars Fired)
  A.recoverStack = (st, map, hex, side, inArtyZone) => {
    if (!S.canRecover(st, hex, !!inArtyZone, side)) return { ok: false };
    S.recover(st, hex, side);
    const ow = A.owCycle(st, map, side, hex, 'recovery', {}); return { ok: true, ow };
  };
  // 21.2 / 19.1c: +2 MP por entrar en minefield enemigo (sin brecha el ataque es al entrar), +1 MP por Smoke
  A.isBridgeHex = h => { const V = R ? require('./victory.js') : root.GDVictory, br = (V && V.data && V.data.bridges) || {}; return Object.values(br).some(a => a.includes(h)); };   // GD'42 1.5e
  A.mineAt = (st, h, side) => (st.mines && st.mines[h]) || null;   // 21.0a: no hay Minefields «amigos»
  // TCS 11.0 «Make a Morale Check if any result other than 'no effect' is achieved» + 21.0b (el Minefield ataca con Area Fire de fuerza 18): tras las pérdidas, las unidades de a pie atacadas hacen su Morale Check
  // (misma composición de flags que el Area Fire normal); GD'42 3.6 («useful in breaching minefields») presupone que el resultado Suppressed puede salir de un Minefield.
  A.mineMorale = (st, map, side, hex, r, units, o = {}) => { if (!r || !r.result || r.result === 'No Effect') return null; const alive = (units || S.stackAt(st, hex, side)).filter(u => u.steps > 0 && u.hex === hex && u.category !== 'vehicle'); if (!alive.length) return null;
    const kind = Cl.kind(st.turn), terr = A.terrOf(st, map, hex), cks = alive.map(u => ({ printed: A.printedMorale(u) + GS.bmOf(st, u) + (OP.moraleFlag(st, u) ? 2 : 0), stepsLost: u.stepsMax - u.steps })),
      mc = M.check(cks, 0, A.brFlags(st, hex, { night: kind === 'Night', protectiveOrPartly: terr !== 'Open' && terr !== 'Billiard Table', dugIn: alive.some(u => u.status.dugIn), paralyzed: alive.some(u => u.status.paralyzed), artyZone: A.inArtyZone(st, map, hex) }), o.rollM);
    return { mc, eff: S.applyMorale(st, map, hex, mc.result, [hex], { side, fromAssault: !!o.fromAssault }) }; };
  A.entryExtra = (st, map, u, h) => (A.mineAt(st, h, u.side) ? 2 : 0) + (XS.hasSmoke(st, h, map) ? 1 : 0);
  // 1.5e: colocación inicial (<=3 hexes de una unidad propia, no en puentes, no adyacente a enemigos); el hex más cercano al enemigo
  // GD'42 1.5e: el soviético puede retirar los minefields que no estén a <=10 hexes de una unidad alemana (en cualquier momento de su Action Phase)
  // Minefields retirables (1.5e): el alemán, en su Command Phase, cualquiera; el soviético, en su Action Phase, los que no estén a <=10 hexes de una unidad alemana
  // La retirada voluntaria de Minefields (regla 1.5e) es de GD'42: CC y BR no la tienen (sus campos de minas sólo se brechan)
  A.removableMines = (st, map, side) => { if (!A.sovGD()) return []; const hs = Object.keys(st.mines || {}); if (side === 'german') return hs;
    const ger = Object.values(st.units).filter(u => u.side === 'german' && u.hex && u.steps > 0); return hs.filter(h => !ger.some(g => A.dist(map, g.hex, h) <= 10)); };
  A.removeMine = (st, map, side, h) => { if (!st.mines || !st.mines[h]) return { ok: false, why: 'no hay Minefield en ' + h };
    if (!A.sovGD()) return { ok: false, why: 'la retirada voluntaria de Minefields es una regla de GD\'42 (no existe en este juego)' };
    if (side === 'german' && st.phase !== 'command') return { ok: false, why: 'el alemán sólo retira Minefields en su Command Phase (1.5e)' };
    if (side === 'soviet' && !(st.active === 'soviet' && /^action/.test(st.phase))) return { ok: false, why: 'el soviético sólo retira Minefields en su Action Phase (1.5e)' };
    if (!A.removableMines(st, map, side).includes(h)) return { ok: false, why: 'hay una unidad alemana a <=10 hexes (1.5e)' }; delete st.mines[h]; return { ok: true }; };
  // prob (opcional, IA): cada Minefield retirable se retira con esa probabilidad (autoaprendizaje); sin prob se retiran todos
  A.removeFarMines = (st, map, prob, rnd) => { const out = []; for (const h of A.removableMines(st, map, 'soviet')) if (prob === undefined || rnd() < prob) { delete st.mines[h]; out.push(h); } return out; };
  // GD'42 2.1b: artillería on-map alemana junto al borde NE/SE (hexes de las zonas de entrada NE y SE; la caja es NE o SE según el borde) puede salir a la caja off-map durante la Action Phase alemana
  // (disponible para misiones desde el turno siguiente) y volver a entrar si no disparó en la Air & Artillery Phase (mueve con normalidad desde el turno siguiente).
  A.exitArtillery = (st, map, uid) => { const u = st.units[uid], V = R ? require('./victory.js') : root.GDVictory;
    if (!u || u.side !== 'german' || u.category !== 'artillery_onmap' || !u.hex || u.steps <= 0 || !V.exitHexes(map).has(u.hex)) return { ok: false, why: 'sólo artillería on-map alemana en un hex de salida' };
    u.box = V.exitArea(map, u.hex); u.boxTurn = st.turn;   /* caja NE o SE: «enter and exit through the corresponding map edges» */ u.boxHex = u.hex; (u.lastHex = u.hex, u.hex = null); u.mode = 'fire'; return { ok: true }; };
  A.enterArtillery = (st, map, uid, hex) => { const u = st.units[uid], V = R ? require('./victory.js') : root.GDVictory;
    if (!u || !u.box || u.steps <= 0) return { ok: false, why: 'la unidad no está en la caja' }; if (V.exitArea(map, hex) !== u.box) return { ok: false, why: 'el hex de entrada debe estar en el borde ' + u.box + ' (la caja ' + u.box + ' entra y sale por su borde)' };
    const b = st.arty && st.arty.side.german.bats[u.battery]; if (b && b.used) return { ok: false, why: 'la batería disparó en la Air & Artillery Phase' };
    u.hex = hex; u.box = null; u.mode = 'move'; u.mpUsed = u.ma || 0; u.status.moved = true; return { ok: true }; };
  // GD'42 1.2c: puentes. st.bridges[name] = {destroyed, brt, startOwner}. Destruido: los no-infantería no cruzan entre sus dos hexes.
  A.bridgeHexes = (st, V) => (V && V.data && V.data.bridges) || {};
  A.initBridges = (st, V) => { st.bridges = st.bridges || {}; for (const n of Object.keys(A.bridgeHexes(st, V))) st.bridges[n] = { destroyed: false, brt: 0, startOwner: V.bridgeOwner(st, n) };
    // Estado inicial por escenario (set up del PDF; los combinados 4.4/4.7/4.10 heredan). Travino/Smolkovo: hexes deducidos por geometría (cruce río/carretera más cercano al pueblo; Smolkovo, en la carretera entre S10.11 y S10.15).
    const blown = { '4.1': ['Travino'], '4.3': ['Travino'], '4.4': ['Travino'], '4.5': ['Bogoroditskoe'], '4.7': ['Bogoroditskoe', 'Travino'], '4.8': ['Travino', 'Smolkovo'], '4.10': ['Travino', 'Smolkovo'] }[st.scenario] || [];
    for (const n of blown) if (st.bridges[n]) st.bridges[n].destroyed = true;
    /* Errata GD'42 ítem 17: 4.7 «Delete reference to Bogoroditskoe Bridge: no hours have been accumulated» -> BRT 0 */
    if (['4.8', '4.10'].includes(st.scenario) && st.bridges.Bogoroditskoe) st.bridges.Bogoroditskoe.repaired = true; };
  // «has held since the beginning of the game»: se anota si el control del puente pasó alguna vez al otro bando
  A.bridgeWatch = (st, V) => { for (const n of Object.keys(A.bridgeHexes(st, V))) { const b = st.bridges && st.bridges[n]; if (!b) continue; const o = V.bridgeOwner(st, n); if (o && b.startOwner && o !== b.startOwner) b.lostCtl = true; } };
  A.destroyBridge = (st, V, name) => { const b = st.bridges && st.bridges[name]; if (!b) return { ok: false, why: 'puente desconocido' }; if (b.destroyed) return { ok: false, why: 'ya destruido' };
    A.bridgeWatch(st, V); if (b.startOwner !== 'german' || b.lostCtl || V.bridgeOwner(st, name) !== 'german') return { ok: false, why: 'el alemán debe mantener el puente desde el inicio del juego' };
    if (st.bridgeDestroyedPhase === st.turn + '|' + st.active) return { ok: false, why: 'un puente por Action Phase' };
    b.destroyed = true; b.brt = 0; st.bridgeDestroyedPhase = st.turn + '|' + st.active; return { ok: true }; };
  // GD'42 Bridges/Fords 2): al final de una Action Phase soviética se acumula Bridge Repair Time (horas de reloj: 20 min por turno diurno, 1 h por turno horario) en UN solo puente a la vez.
  // Condición: Infantry soviética en AMBOS hexes del puente que han pasado TODA la Action Phase en ellos (no se han movido ni han sido forzadas a salir) y que no han sido atacadas en la Fire Table en la columna 1 o mayor (status.brtHit).
  // Si el alemán ocupa con Infantry cualquiera de los hexes, o se empieza a acumular en otro puente, el BRT del puente anterior vuelve a 0. 8 horas = reparado.
  A.brtMark = (units, res) => { if (res && typeof res.col === 'number' && res.col >= 1) for (const u of units || []) if (u && u.status) u.status.brtHit = true; };
  A.bridgeTick = (st, V, hourPerTurn) => { const out = [], K = Cl; if (hourPerTurn == null) hourPerTurn = K.turnMinutes(st.turn) / 60; const cand = [];
    for (const [name, hexes] of Object.entries(A.bridgeHexes(st, V))) { const b = st.bridges && st.bridges[name]; if (!b || !b.destroyed) continue;
      const occ = hexes.map(h => S.stackAt(st, h, 'soviet').filter(u => u.category === 'infantry' && u.steps > 0)), ger = hexes.some(h => S.stackAt(st, h, 'german').some(u => u.category === 'infantry' && u.steps > 0));
      if (ger) { b.brt = 0; continue; }
      if (occ.every(l => l.length) && !occ.flat().some(u => u.status.brtHit || u.status.moved || u.status.assaulted || u.status.syrMoved || (u.phaseHex && u.phaseHex !== u.hex))) cand.push(name); else b.brt = 0; }
    const active = st.brtActive && cand.includes(st.brtActive) ? st.brtActive : (cand.slice().sort((x, y) => st.bridges[y].brt - st.bridges[x].brt)[0] || null);
    for (const name of cand) if (name !== active) st.bridges[name].brt = 0;
    if (st.brtActive && st.brtActive !== active && st.bridges[st.brtActive]) st.bridges[st.brtActive].brt = 0; st.brtActive = active;
    if (active) { const b = st.bridges[active]; b.brt += hourPerTurn; if (b.brt >= 8 - 1e-9) { b.destroyed = false; b.brt = 0; b.repaired = true; st.brtActive = null; out.push(active); } }
    return out; };
  A.bridgeBlock = (st, V, u) => { if (!st.bridges || u.category === 'infantry') return null; const bl = []; for (const [n, hs] of Object.entries(A.bridgeHexes(st, V))) if (st.bridges[n] && st.bridges[n].destroyed) bl.push(hs);
    return bl.length ? (a, b) => bl.some(hs => (hs[0] === a && hs[1] === b) || (hs[1] === a && hs[0] === b)) : null; };
  // GD'42 1.3 Consolidación: «During the Command Phase of any night turn, both players may consolidate the losses of any platoons, MG units or multistep Vehicle units that are stacked with or adjacent to each other.
  // Such units must be from the same battalion, be the same type and may not be Suppressed or Paralyzed. Units not assigned to a battalion may not consolidate. Simply remove any number of steps desired from one unit and add them
  // to another. Any units eliminated in this fashion do NOT count towards Battalion Morale.» Sólo en la Command Phase (st.phase === 'command'), de noche (Night, no Twilight); el jugador elige origen, destino y nº de pasos.
  A.consolKind = u => u.category === 'vehicle' ? (u.stepsMax > 1 ? 'veh' : null) : u.category === 'infantry' ? 'plt' : (u.category === 'weapon' && (u.group || (u.ty && u.ty.weapon_label)) === 'MG') ? 'mg' : null;
  // Command Phase: la fase del motor, o la decisión pendiente del humano de ESTE turno (la interfaz avanza la fase mientras el popup sigue abierto)
  A.inCommandPhase = (st, side) => st.phase === 'command' || (st.pendingConsol || []).some(e => e.side === side && e.turn === st.turn);
  A.canConsolidate = (st, map, a, b) => !!(a && b && a !== b && A.inCommandPhase(st, a.side) && Cl.kind(st.turn) === 'Night' && a.side === b.side && a.steps > 0 && b.steps > 0 && a.hex && b.hex && a.battalion && a.battalion === b.battalion && a.type === b.type
    && A.consolKind(a) && A.consolKind(a) === A.consolKind(b) && (a.hex === b.hex || map.neighbors(a.hex).some(n => (n.id || n) === b.hex)) && !a.status.suppressed && !a.status.paralyzed && !b.status.suppressed && !b.status.paralyzed);
  // Un Vehicle que transporta unidades no cede pasos (bajaría su capacidad y 24.1d/e eliminaría pasos transportados: la Consolidación sólo mueve pérdidas, nunca crea bajas).
  A.consolidate = (st, map, fromUid, toUid, n = 1) => { const a = st.units[fromUid], b = st.units[toUid]; if (!A.canConsolidate(st, map, a, b)) return { ok: false, why: 'no pueden consolidarse (1.3)' };
    if (a.category === 'vehicle' && A.passengers(st, a.uid).length) return { ok: false, why: 'el Vehicle transporta unidades (24.1d/e)' };
    const k = Math.min(Math.floor(n), a.steps, b.stepsMax - b.steps); if (!(k > 0)) return { ok: false, why: 'sin espacio o sin pasos' }; a.steps -= k; b.steps += k;
    if (a.steps === 0) { a.lastHex = a.hex; a.hex = null; a.mounted = false; a.mountedOn = null; } return { ok: true, moved: k, eliminated: a.steps === 0 }; };
  A.consolidateOptions = (st, map, side) => { const us = Object.values(st.units).filter(u => u.side === side && u.hex && u.steps > 0 && u.battalion && A.consolKind(u)), out = [];
    for (const a of us) for (const b of us) if (a !== b && A.canConsolidate(st, map, a, b) && !(a.category === 'vehicle' && A.passengers(st, a.uid).length)) { const max = Math.min(a.steps, b.stepsMax - b.steps); if (max > 0) out.push({ from: a.uid, to: b.uid, max }); } return out; };
  // Command Phase (llamada una vez por turno tras OP.turnCommand): cada bando decide. Humano en este dispositivo: A.deferConsol(side) -> cola st.pendingConsol (popup); IA: A.consolPick(st, map, side) -> [{from,to,n}]; sin gancho: nada.
  A.deferConsol = null; A.consolPick = null;
  A.commandConsolidate = (st, map) => { const out = []; if (st.phase !== 'command' || Cl.kind(st.turn) !== 'Night') return out;
    for (const side of ['german', 'soviet']) { if (!A.consolidateOptions(st, map, side).length) continue; if (A.deferConsol && A.deferConsol(side)) { (st.pendingConsol = st.pendingConsol || []).push({ side, turn: st.turn }); continue; }
      for (const m of (A.consolPick ? A.consolPick(st, map, side) : [])) { const r = A.consolidate(st, map, m.from, m.to, m.n); if (r.ok) out.push({ side, from: m.from, to: m.to, n: r.moved }); } } return out; };
  // Canadian Crucible 4.1.f: minefields del despliegue inicial según el TEXTO de cada escenario (victory.json `mines[escenario]`): hexes fijos (con/sin brecha), «a N hexes de cualquier <unidad>» o «en/adyacente a un CDB». Los canadienses son 'soviet'.
  // La posición exacta dentro de lo que permite el texto la elige el motor (libre en el reglamento): hexes más al sur (de donde vienen los alemanes), terreno no Open-only, sin puentes, no adyacente a otro minefield.
  A.initMinesCC = (st, map) => { const V = R ? require('./victory.js') : root.GDVictory, md = V && V.data && V.data.mines; if (!md) return; const list = md[st.scenario] || md[String(st.scenario).split(' ')[0]]; if (!list) return;
    const cdb = (V.data.cdb || {}), place = (h, e, breach) => { if (!map.hexes[h] || st.mines[h]) return false; st.mines[h] = { owner: e.side, breach: !!breach, assigned: [] }; return true; };
    for (const e of list) { if (e.hexes) { for (const h of e.hexes) place(h, e, (e.breach || []).includes(h)); continue; }
      let cand = new Set();
      if (e.near) { const re = new RegExp(e.near), us = Object.values(st.units).filter(u => u.side === e.side && u.hex && u.steps > 0 && u.category === 'infantry' && re.test(u.name || '')); for (const u of us) for (const h of Object.keys(map.hexes)) if (A.dist(map, u.hex, h, e.r + 1) <= e.r) cand.add(h); }
      if (e.cdbIn) for (const h of (cdb[e.cdbIn] || [])) cand.add(h);
      if (e.cdbAdj) { const c = cdb[e.cdbAdj] || []; for (const h of c) { cand.add(h); for (const n of map.neighbors(h)) cand.add(n.id || n); } }
      const foe = Object.values(st.units).filter(u => u.side !== e.side && u.hex && u.steps > 0);
      const ok = h => !A.isBridgeHex(h) && !foe.some(f => A.dist(map, f.hex, h, 3) <= 1) && ['Open', 'Billiard Table', 'Partly Protective', 'Protective'].includes(A.terrainClass(map.terrain(h))) && !Object.keys(st.mines).some(k => A.dist(map, k, h, 3) <= 1);
      const row = h => +h.split('.')[1], arr = [...cand].filter(ok).sort((a, b) => row(a) - row(b) || (a < b ? -1 : 1)); let n = e.n; for (const h of arr) { if (n <= 0) break; if (place(h, e, false)) n--; } } };
  // Canadian Crucible 5.7 «Reemplazos»: cada noche a las 2400, al final de la Fase de Mando, ambos jugadores tiran 1d6 por cada compañía/escuadrón (canadienses: RR, RWR, CS, QOR y 1º Húsares; alemanes: I/26, II/26, I/12 Pz y II/12 Pz); mitad redondeando hacia arriba = pasos de reemplazo
  // (si todas las fichas de la compañía están fuera del tablero, la tirada completa). Los pasos van a secciones de infantería o vehículos; ninguna sección de infantería puede quedar al máximo (siempre una pérdida), las secciones eliminadas no reciben; los vehículos pueden reconstruir fichas eliminadas
  // apilándolas con otra ficha viva de la misma compañía. Armas pesadas y transportes no se reemplazan. Los vehículos reemplazados no cuentan como pérdidas (st.ccVehReplaced).
  // CC 5.7 Reserva operacional canadiense: desde las 0300 del 8 Jun, en cada Fase de Mando de hora completa 1d6; con 5+ llega UNA formación disponible (zona de entrada A–D, por defecto A).
  // Modificadores: +1 por pueblo clave en poder alemán, +1 Trip Wire (ficha alemana al norte de xx.30 incluido), +1 reserva de emergencia enviada, −1 por formación de refuerzo ya enviada; con total < −2 se fracasa hasta recuperar −2.
  A.ccReserve = (st, rollOverride) => { const V = (R ? require('./victory.js') : root.GDVictory); const data = V.data || (typeof window !== 'undefined' && window.__victory) || {}; const list = (data.reserve && data.reserve['5.7']) || []; if (!list.length) return null;
    st.ccRes = st.ccRes || { sent: [], trip: false }; const RS = st.ccRes;
    const towns = V.ccKeyTowns ? V.ccKeyTowns(st, data) : 0;
    if (!RS.trip) for (const u of Object.values(st.units)) if (u.side === 'german' && u.hex && u.steps > 0 && !u.isMarker && parseInt(String(u.hex).split('.')[1], 10) >= 30) { RS.trip = true; break; }
    const mod = towns + (RS.trip ? 1 : 0) + (st.ccEmergencyReserve ? 1 : 0) - RS.sent.length;
    const d = rollOverride != null ? rollOverride : T.d6(); const res = { roll: d, mod, towns, trip: RS.trip, sent: null };
    const now = A.ccTimeKey(st.day, st.turn);
    if (mod < -2) { res.fail = 'modificador < −2'; return res; }
    if (d + mod < 5) return res;
    const avail = list.filter(f => !RS.sent.includes(f.id) && f.windows.some(w => A.ccTimeKey(w[0], w[1]) <= now));
    // límite de infantería: 2 batallones (3 con la reserva de emergencia)
    const infSent = RS.sent.filter(i => ['1CS', 'QOR'].includes(i)).length, infMax = st.ccEmergencyReserve ? 3 : 2;
    const pick = (A.ccResPick && A.ccResPick(st, avail)) || avail.find(f => !(['1CS', 'QOR'].includes(f.id) && infSent >= infMax));
    if (!pick) return res; RS.sent.push(pick.id); res.sent = pick.id;
    for (const id of pick.uids) { const u = st.units[id]; if (u && !u.hex && u.steps > 0) u.pending = 'A'; }
    return res; };
  // CC 5.7 «Reserva de emergencia»: «Durante cualquier Fase de Mando, el jugador canadiense puede declarar que envía a la reserva de emergencia si los alemanes controlan actualmente Putot o Bretteville. El límite de la reserva de infantería aumenta hasta tres durante el resto de la partida y el jugador canadiense puede enviar inmediatamente una formación de la reserva, entrando automáticamente en juego. Además (...) +1 en las tiradas de dado de envío de reserva y las restricciones del CDB quedan suprimidas.»
  A.ccCanEmergency = (st, map) => { const V = R ? require('./victory.js') : root.GDVictory, data = V.data || (typeof window !== 'undefined' && window.__victory) || {};
    if (!A.ccIsCC() || !String(st.scenario).startsWith('5.7')) return { ok: false, why: 'CC 5.7: sólo en la campaña' }; if (st.ccEmergencyReserve) return { ok: false, why: 'la reserva de emergencia ya fue enviada' };
    if (!A.inCommandPhase(st, 'soviet')) return { ok: false, why: 'sólo durante una Fase de Mando' };
    if (!['Putot', 'Bretteville'].some(n => { const t = (data.towns || []).find(x => x.name === n), c = ((t && t.hexes) || []).map(h => (st.control || {})[h]); return c.length > 0 && c.every(x => x === 'german'); })) return { ok: false, why: 'los alemanes deben controlar Putot o Bretteville' }; return { ok: true }; };
  A.ccDeclareEmergency = (st, map) => { const c = A.ccCanEmergency(st, map); if (!c.ok) return c; const V = R ? require('./victory.js') : root.GDVictory, data = V.data || (typeof window !== 'undefined' && window.__victory) || {}; const list = (data.reserve && data.reserve['5.7']) || [];
    st.ccEmergencyReserve = true; st.ccRes = st.ccRes || { sent: [], trip: false }; const RS = st.ccRes, now = A.ccTimeKey(st.day, st.turn);
    const avail = list.filter(f => !RS.sent.includes(f.id) && f.windows.some(w => A.ccTimeKey(w[0], w[1]) <= now)), infSent = RS.sent.filter(i => ['1CS', 'QOR'].includes(i)).length;
    const pick = (A.ccResPick && A.ccResPick(st, avail)) || avail.find(f => !(['1CS', 'QOR'].includes(f.id) && infSent >= 3)); let sent = null;
    if (pick) { RS.sent.push(pick.id); sent = pick.id; for (const id of pick.uids) { const u = st.units[id]; if (u && !u.hex && u.steps > 0) u.pending = 'A'; } }
    return { ok: true, sent }; };
  A.ccTimeKey = (day, t) => { const dn = parseInt(String(day), 10) || 0; let hh = parseInt(String(t).slice(0, 2), 10), mm = parseInt(String(t).slice(2), 10); return (dn * 24 + (hh >= 24 ? hh : hh)) * 60 + mm; };
  A.ccCompany = u => { const n = String(u.name || ''); let m;
    if (u.side === 'soviet') { m = /^([A-D])-(RR|RWR|CS)-7 /.exec(n) || /^([A-D])-(QOR)-8 /.exec(n); if (m) return m[1] + '-' + m[2]; m = /^([A-C])-1 Hus /.exec(n); return m ? m[1] + '-1Hus' : null; }
    m = /^(\d+)-(I|II)-(26PG|12Pz) /.exec(n); return m ? m[1] + '-' + m[2] + '-' + m[3] : null; };
  A.ccReplacements = (st, rolls) => { if (!(Cl.configId && Cl.configId() === 'cc') || !String(st.scenario).startsWith('5.7')) return []; const out = []; st.ccVehReplaced = st.ccVehReplaced || { german: 0, soviet: 0 };
    const by = {}; for (const u of Object.values(st.units)) { if (u.isMarker) continue; const c = A.ccCompany(u); if (c) (by[u.side + '|' + c] = by[u.side + '|' + c] || []).push(u); }
    for (const k of Object.keys(by).sort()) { const us = by[k], side = k.split('|')[0]; const d = rolls && rolls.length ? rolls.shift() : T.d6(); const allOff = us.every(u => !u.hex || u.steps <= 0); let n = allOff ? d : Math.ceil(d / 2), given = 0;
      const inf = us.filter(u => u.category === 'infantry' && u.steps > 0 && u.steps < u.stepsMax - 1).sort((a, b) => (a.steps / a.stepsMax) - (b.steps / b.stepsMax));
      const veh = () => us.filter(u => u.category === 'vehicle' && u.steps > 0 && u.steps < u.stepsMax).sort((a, b) => a.steps - b.steps);
      while (n > 0) { let tgt = null, how = null; if (A.ccReplPick) { const p = A.ccReplPick(st, side, k, n, us); if (p && p.uid && st.units[p.uid]) { tgt = st.units[p.uid]; how = p.how || 'add'; } }
        if (!tgt) { tgt = inf.find(u => u.steps < u.stepsMax - 1) || veh()[0] || null; how = tgt ? 'add' : null;
          if (!tgt) { const dead = us.find(u => u.category === 'vehicle' && u.steps <= 0), mate = us.find(u => u.category === 'vehicle' && u.steps > 0 && u.hex); if (dead && mate) { tgt = dead; how = 'rebuild'; dead.hex = mate.hex; dead.mode = mate.mode; } } }
        if (!tgt) break; if (tgt.category === 'infantry' && tgt.steps >= tgt.stepsMax - 1) break; tgt.steps += 1; n--; given++; if (tgt.category === 'vehicle') st.ccVehReplaced[side]++; }
      out.push({ side, company: k.split('|')[1], roll: d, steps: given }); }
    if (st.log) st.log.push({ t: 'ccrepl', out }); return out; };
  A.initMines = (st, map, data) => {
    st.mines = {}; if (Cl.configId && Cl.configId() === 'cc') { A.initMinesCC(st, map); st.minesStart = Object.keys(st.mines).join(','); return; } try { A.initBridges(st, R ? require('./victory.js') : root.GDVictory); } catch (e) { /* sin datos de puentes */ } const sc = ((data && data.scenarios) || []).find(x => x.id === st.scenario); if (!sc) return;
    for (const side of ['german']) { const txt = JSON.stringify((sc[side] || {}).setup || ''); let nm = 0; txt.replace(/(\d+)\s+Minefields?/gi, (a, b) => { nm += +b; }); if (!nm) continue;
      const own = Object.values(st.units).filter(u => u.side === side && u.hex && u.steps > 0 && u.category === 'infantry'), foe = Object.values(st.units).filter(u => u.side !== side && u.hex && u.steps > 0);
      if (!own.length || !foe.length) continue; const bridge = { includes: h => A.isBridgeHex(h) };   // GD'42 1.5e: ni en hex de puente (hexes de victory.json)
      // 1.5e: cada Minefield del escenario se coloca a <=3 hexes de una unidad a la que está asignado = las unidades del bloque de despliegue (misma localización) que lo precede en el setup
      const groups = []; const setupLines = (sc[side] || {}).setup || [], dep = (st.deploy && st.deploy[side]) || [], unitLines = setupLines.filter(l => !/\d+\s+Minefields?/i.test(l));
      if (dep.length >= unitLines.length) {   // el despliegue inicial precede a los refuerzos en st.deploy
        let blk = [], j = 0; for (const l of setupLines) { const m = /(\d+)\s+Minefields?\s*$/i.exec(l); if (m && /^\s*\d+\s+Minefields?\s*$/i.test(l)) { groups.push({ n: +m[1], uids: blk.slice() }); continue; } const d = dep[j++]; if (d.location) blk = []; blk = blk.concat(d.uids); } }
      if (!groups.length || groups.reduce((a, g) => a + g.n, 0) !== nm) { groups.length = 0; groups.push({ n: nm, uids: own.map(u => u.uid) }); }
      const score = h => Math.min(...foe.map(f => A.dist(map, f.hex, h, 40)));
      for (const g of groups) { const us = g.uids.map(id => st.units[id]).filter(u => u && u.hex && u.steps > 0 && u.side === side && !u.isMarker); const pool = us.length ? us : own;
        const cand = new Map(); for (const u of pool) for (const h of Object.keys(map.hexes)) { if (st.mines[h] || cand.has(h)) continue; if (A.dist(map, u.hex, h, 4) > 3) continue; cand.set(h, 1); }
        const list = [...cand.keys()].filter(h => !bridge.includes(h) && !foe.some(f => A.dist(map, f.hex, h, 3) <= 1) && ['Open', 'Billiard Table', 'Partly Protective', 'Protective'].includes(A.terrainClass(map.terrain(h)))).sort((a, b) => score(a) - score(b));
        let n = Math.min(g.n, Math.max(0, 15 - Object.keys(st.mines).length)); for (const h of list) { if (n <= 0) break; if (Object.keys(st.mines).some(k => A.dist(map, k, h, 3) <= 1)) continue; st.mines[h] = { owner: side, breach: false, assigned: g.uids.slice(0, 3) }; n--; } } }   // máx. 15 marcadores en el mapa
  };
  // 21.3 Breaching: infantería a pie, no Suppressed/Paralyzed, en o adyacente al minefield enemigo; ataque columna 9 solo stacking
  A.breach = (st, map, uid, hex, opts = {}) => {
    const u = st.units[uid], mn = st.mines && st.mines[hex]; if (!u || !mn) return { ok: false, why: 'no hay minefield' };
    const ML = R ? require('./mines.js') : root.GDMines; if (!ML.canBreach(u) || u.status.moved || u.status.fired || u.steps <= 0) return { ok: false, why: 'unidad no puede abrir brecha' };
    if (A.dist(map, u.hex, hex, 3) > 1) return { ok: false, why: 'debe estar en o adyacente al minefield' };
    if (mn.breach) return { ok: false, why: 'ya hay brecha' };
    if (S.stackAt(st, hex, other(u.side)).length) return { ok: false, why: 'hex ocupado por el enemigo' };
    const log = []; const from = u.hex; u.hex = hex; u.status.moved = true;
    if (st.overwatch !== false && !opts.noOverwatch) { const ow = A.owCycle(st, map, u.side, hex, 'move', { from, movedUid: uid }); if (ow) log.push(ow); }      // 21.3b
    if (u.steps <= 0 || u.hex !== hex) return { ok: true, breached: false, log };
    const stk = S.stackAt(st, hex, u.side).filter(x => x.category !== 'vehicle'), tot = stk.reduce((a, x) => a + x.steps, 0), sm = tot >= 10 ? 1 : tot >= 6 ? 0 : tot >= 3 ? -1 : -2;
    const r = ML.attackBreach(sm, opts.roll), ms = /^-(\d+) step/.exec(r.result || ''); if (ms) removeArea(stk, +ms[1]);
    const alive = S.stackAt(st, hex, u.side).filter(x => x.category !== 'vehicle');
    if (alive.length && r.result && r.result !== 'No Effect') { const cks = alive.map(x => ({ printed: A.printedMorale(x) + GS.bmOf(st, x) + (OP.moraleFlag(st, x) ? 2 : 0), stepsLost: x.stepsMax - x.steps })); const mc = M.check(cks, 0, {}, opts.rollM); r.moraleEffect = S.applyMorale(st, map, hex, mc.result, [hex], { side: u.side }); }
    log.push({ step: 'breach-attack', r });
    const ok = u.steps > 0 && u.hex === hex && !u.status.suppressed && !u.status.paralyzed; if (ok) mn.breach = true;                // 21.3c
    return { ok: true, breached: ok, log };
  };
  // GD'42 3.4a: los vehículos soviéticos no combinan SFA/PFA salvo en el mismo hex; 3.4b: un solo tipo de Impulso por turno
  A.sovVehicleFire = (users, firers) => {
    if (!A.sovGD()) return null;
    const idx = users.map((u, i) => u.side === 'soviet' && u.category === 'vehicle' ? i : -1).filter(i => i >= 0); if (!idx.length) return null;
    if (idx.some(i => users[i].status.impKind === 'move')) return 'los vehículos soviéticos no pueden disparar tras mover en el mismo turno (GD\'42 3.4b)';
    if (new Set(idx.map(i => users[i].hex)).size > 1) return 'los vehículos soviéticos solo combinan fuego desde el mismo hex (GD\'42 3.4a)';
    for (const i of idx) users[i].status.impKind = 'fire'; return null; };
  // BR 3.3a/3.3b (sólo Bloody Ridge): moral japonés = -1 con 8 pasos en el hex y -1 más por cada 4 adicionales (8-11 -1, 12-15 -2, 16-20 -3…); nivel final <0 vale 0; sin modificador nocturno. Japoneses = 'german'.
  A.brStackMod = steps => steps < 8 ? 0 : steps === 20 ? -3 : -(Math.floor(steps / 4) - 1);   // el texto impreso dice «16-20 steps a -3» (a 20 pasos la fórmula daría -4): se sigue el texto literal
  A.brFlags = (st, hex, flags) => { if (!(Cl.configId && Cl.configId() === 'br')) return flags; const us = Object.values(st.units).filter(u => u.hex === hex && u.steps > 0 && !u.isMarker); if (!us.length || us.some(u => u.side !== 'german')) return flags; return Object.assign({}, flags, { extra: A.brStackMod(us.reduce((t, u) => t + u.steps, 0)), nightOff: true, clamp0: true }); };
  // 20.1d + errata 20.1c: puentes (no destruidos) y todos los hexes de minefield son Bottlenecks
  A.isBottleneck = (st, h) => { const V = R ? require('./victory.js') : root.GDVictory, br = (V && V.data && V.data.bridges) || {};
    for (const n of Object.keys(br)) if (br[n].includes(h) && !(st.bridges && st.bridges[n] && st.bridges[n].destroyed)) return true;
    const mn = st.mines && st.mines[h]; return !!mn; };   // Errata TCS 3.1 item 9 (20.1c): TODOS los hexes de minefield, con o sin brecha, son Bottlenecks
  // 4.0 Holding Terrain Features: solo cuenta el recorrido hecho cuando el rasgo YA está despejado de enemigos (primero despejar, luego mover).
  A.trailStep = (st, map, u, h) => { const V = R ? require('./victory.js') : root.GDVictory; const cc = A.ccIsCC(), g = V && !cc && map.terrain(h) === 'village' ? V.villageHexes(map, h) : [h];   // CC (regla de control 4.2.b): el control es hex a hex, no por rasgo
    if (Object.values(st.units).some(x => x.side !== u.side && x.hex && g.includes(x.hex) && x.steps > 0 && !x.isMarker)) return;
    if (cc) (st.trailLast = st.trailLast || {})[h] = u.side;
    ((st.trail = st.trail || {})[u.side] = st.trail[u.side] || []).push(h); };
  A.move = (st, map, uid, hex, opts = {}) => {
    const prev = {}, r = A.reach(st, map, uid, prev, opts.impK); if (!(hex in r)) return false; const u = st.units[uid];
    /* 24.1e: los Vehicles de un stack suman capacidad; si éste se separa, los pasajeros que se quedan deben caber en los Vehicles que se quedan (si no, antes deben desmontar) */
    if (u.category === 'vehicle' && u.hex) { const going = new Set([uid, ...(opts.movingSet || [])]); const stay = Object.values(st.units).filter(x => x.hex === u.hex && x.side === u.side && x.category === 'vehicle' && x.steps > 0 && !going.has(x.uid)), capLeft = stay.reduce((a, x) => a + A.carrierCap(x), 0);
      const ridersLeft = Object.values(st.units).filter(x => x.mounted && x.mountedOn && !x.mountedOn.carrier && x.hex === u.hex && x.side === u.side && x.steps > 0 && !going.has(x.mountedOn.uid)).reduce((a, x) => a + x.steps, 0);
      if (ridersLeft > capLeft) return false;
      for (const x of Object.values(st.units)) if (x.mounted && x.mountedOn && x.mountedOn.span && x.steps > 0 && x.hex === u.hex && x.mountedOn.span.includes(uid) && x.mountedOn.span.some(q => st.units[q] && st.units[q].steps > 0 && st.units[q].hex === u.hex && !going.has(q))) return false; }   // el pasajero repartido sólo se mueve con TODO su grupo de Vehicles if (u.side === 'soviet' && u.category === 'vehicle' && u.status.impKind === 'fire') return false;   // GD'42 3.4b
    if (u.side === 'soviet' && u.category === 'vehicle' && A.sovGD()) u.status.impKind = 'move'; const path = []; for (let h = hex; h && h !== u.hex; h = prev[h]) path.unshift(h);
    const log = []; const side = u.side; st.trail = st.trail || {}; st.trail[side] = st.trail[side] || [];
    const impMove = !!(opts.impK || A.impUsed(u) > 0) && u.category === 'vehicle', n0 = opts.impK ? (opts.impK === 'rest' ? 3 - A.impUsed(u) : opts.impK) : 3 - A.impUsed(u), i0 = A.impUsed(u), cost = r[hex] || 0, ma0 = u.ma || 0;
    const chargePass = d0 => { if (!(ma0 > 0)) return; for (const pp of A.passengers(st, uid)) { const dq = (pp.ma || 0) * ((u.mpUsed || 0) - d0) / ma0; if (dq > 0) pp.mpUsed = Math.min(pp.ma || 0, (pp.mpUsed || 0) + dq); } };   /* 24.1: «While a passenger, a unit expends MPs in proportion to the Carrier's MA» */
    const fin = () => { const d0 = u.mpUsed || 0; if (u.category === 'artillery_onmap' && Cl.configId && Cl.configId() === 'br') u.brMovedAt = A.ccTimeKey(st.day, st.turn);   // BR 1.3: tras moverse esperan 1 h para el fuego indirecto
      if (!impMove) { u.status.moved = true; u.mpUsed = Math.min(ma0, (u.mpUsed || 0) + cost); chargePass(d0); return; } u.imp = (u.imp || 0) + n0; u.mpUsed = Math.min(ma0, (u.mpUsed || 0) + cost); u.status.impMoved = true; chargePass(d0); };
    const impIdx = h => impMove && n0 > 1 && (r[h] || 0) > (i0 + 1 >= 3 ? ma0 - i0 * ma0 / 3 : ma0 / 3) + 1e-9 ? 2 : 1;   // 20.2c: al superar los MP de un Impulse empieza otro (15.3i)
    for (const h of path) {
      const from = u.hex; u.hex = h; A.trailStep(st, map, u, h); /* 4.0: «despejar y luego mover» */ for (const pp of A.passengers(st, uid)) pp.hex = h; { const nb = map.neighbors(from).find(x => (x.id || x) === h); u.status.roadMoving = (path[0] === h ? true : !!u.status.roadMoving) && A.stepFollowsRoad(st, map, u, nb, h); }   // 11.3f: Road Moving
      if (st.arty && st.arty.cont && st.arty.cont.length) { const b = (R ? require('./artmission.js') : root.ARTMISSION).entering(st, map, uid, h); if (b) { log.push({ barrage: b, hex: h }); if (u.steps <= 0 || !u.hex) { st.lastMove = { log, stopped: h }; return true; } } }   // 18.8c
      if (opts.noOverwatch || st.overwatch === false) continue;
      const ow = A.owCycle(st, map, side, h, 'move', { from, movedUid: uid, impKey: impMove ? uid + ':' + (i0 + impIdx(h)) : null }); if (ow) { log.push(ow); }
      if (u.steps > 0 && u.hex === h && A.isBottleneck(st, h)) { const ow2 = A.owCycle(st, map, side, h, 'move', { from, movedUid: uid, impKey: impMove ? uid + ':' + (i0 + impIdx(h)) : null }); if (ow2) log.push(ow2); }   // 20.1d: Bottleneck = Trigger extra
      if (u.steps > 0 && u.hex === h) { const mn = A.mineAt(st, h, side); if (mn && !mn.breach) { const ML = R ? require('./mines.js') : root.GDMines;   // 21.0b
          if (u.category === 'vehicle') { let k = 0; for (let i = 0; i < u.steps; i++) if (ML.attackVehicleStep().kill) k++; if (k) removeSteps([u], k); log.push({ step: 'mines', veh: true, killed: k }); }
          else { const stk = [u], /* 21.0b/21.0c: sólo ataca a la unidad que ENTRA (modificada sólo por apilamiento de las que entran, como en entryHazards); las ya presentes no son atacadas */ tot = stk.reduce((a, x) => a + x.steps, 0), sm = tot >= 10 ? 1 : tot >= 6 ? 0 : tot >= 3 ? -1 : -2; const r = ML.attackFoot(sm); const e = { step: 'mines', r }; log.push(e); const ms = /^-(\d+) step/.exec(r.result || ''); if (ms) removeArea(stk, +ms[1]); e.morale = A.mineMorale(st, map, side, h, r, stk); } } }
      if (u.steps <= 0 || !u.hex) { fin(); st.lastMove = { log, stopped: h }; return true; }
      if (u.status.suppressed || u.status.paralyzed || u.mode !== 'move') { fin(); st.lastMove = { log, stopped: h }; return true; }   // detenido por moral/SYR
      if (u.hex !== h) { fin(); st.lastMove = { log, stopped: u.hex }; return true; }                                                    // SYR
    }
    fin(); u.moved = true; st.lastMove = { log, stopped: hex };
    if (impMove) { try { (R ? require('./deploy.js') : root.GDDeploy).enforce(st, { vehOnly: true }); } catch (e) { /* sin módulo de despliegue */ } }   // 5.0: stacking al final de cada Vehicle Impulse
    return true;
  };
  // 24.3a: observador del escalón superior (misma formación; si el mortero es una compañía de armas pesadas, la formación padre). Suppressed/Paralyzed no observan; el Mode no importa.
  A.mortarObservers = (st, map, u, hex) => {
    if (u.side === 'soviet' && A.sovGD()) {   // GD'42 3.2: sólo objetivos que el propio mortero ve o que se ven desde un hex adyacente
      const vis = Cl.visibility(st.turn, st.snow), spots = [u.hex].concat(map.neighbors(u.hex).map(n => n.id || n)).filter(h => A.canSee(st, map, h, hex) && A.los(h, hex, map, {}).clear);
      return spots.length ? [u] : []; }
    // CC (regla de los morteros del CHLO): «Los morteros del CHLO son un recurso de la división: cualquier unidad de un batallón de infantería puede ser su observador»
    const ccChlo = A.ccIsCC() && u.side === 'soviet' && /CHLO Mtr/.test(u.name || '');
    const parts = String(u.formation || '').split('/'); if (parts.length > 1 && /(Mtr|Weapons|HW)/i.test(parts[parts.length - 1])) parts.pop(); const pre = ccChlo ? 'Infantry/' : parts.join('/'); const vis = Cl.visibility(st.turn, st.snow);
    return Object.values(st.units).filter(o => o.side === u.side && o.hex && o.steps > 0 && !o.isMarker && !o.status.suppressed && !o.status.paralyzed && String(o.formation || '').startsWith(pre) /* 24.3a/24.3e: cualquier unidad del escalón (también otro Mortar o el propio Mortar si ve el objetivo) */ && A.canSee(st, map, o.hex, hex) && A.los(o.hex, hex, map, {}).clear); };
  // 24.3c/24.5a: Smoke o Illum de Mortero (>=80mm) o Infantry Gun (>=100mm) en lugar de una SFA
  const mmOf = u => { const m = /(\d+(?:\.\d+)?)\s*mm/i.exec((u.ty && u.ty.weapon_label) || ''); return m ? parseFloat(m[1]) : 0; };
  // BR 3.2b: cada turno, a discreción del jugador japonés, cada cañón de 70mm es Mortero (fuerza 1, alcance máx. 14, sin Smoke/Illum: 70 < 80 mm) o Infantry Gun (valores de la ficha)
  A.brIs70 = u => !!(u && u.ty && /^70mm/i.test(u.ty.weapon_label || '') && (u.brBase ? u.brBase.group : u.group) === 'IG');
  A.brMortarMode = (u, on) => { if (!A.brIs70(u)) return { ok: false, why: 'sólo cañones de 70mm' }; if (!!u.brMortar === !!on) return { ok: true };
    if (u.status && (u.status.fired || u.status.moved)) return { ok: false, why: 'ya ha disparado o se ha movido este turno' };
    if (on) { u.brBase = { group: u.group, ty: u.ty }; u.group = 'Mtr'; u.ty = Object.assign({}, u.ty, { fire: Object.assign({}, u.ty.fire, { strength: 1, range: 14, trajectory: 'high' }) }); u.brMortar = true; }
    else { u.group = u.brBase.group; u.ty = u.brBase.ty; u.brBase = null; u.brMortar = false; } return { ok: true }; };
  A.canIndirectSmoke = u => !!(u.ty && u.ty.fire && u.mode === 'fire' && !u.status.fired && !u.status.moved && u.steps > 0 && !u.status.suppressed && !u.status.paralyzed && ((u.group === 'Mtr' && mmOf(u) >= 80) || (u.group === 'IG' && mmOf(u) >= 100)));
  A.indirectSmoke = (st, map, uid, hex, type = 'Smoke', opts = {}) => {
    const u = st.units[uid]; if (!u || !A.canIndirectSmoke(u)) return { ok: false, why: 'no puede disparar Smoke/Illum' }; if (opts.overwatch) return { ok: false, why: 'no en respuesta a un Trigger' };
    const d = A.dist(map, u.hex, hex); if (d > u.ty.fire.range || d < 1) return { ok: false, why: 'fuera de alcance' };
    if (!opts.overwatch && !OP.canSFA(st, u)) return { ok: false, why: OP.ccCdbBlocked(st, u) ? 'CC 2.2: fuera de un CDB no puede efectuar SFA' : 'unidad Unassigned' };
    const r = { ok: true, type, uid, hex };
    if (type === 'Illum') { if (Cl.kind(st.turn) !== 'Night') return { ok: false, why: 'Illum sólo de noche' }; st.arty = st.arty || { missions: [], illum: {}, cont: [], side: {} }; st.arty.illum = st.arty.illum || {}; st.arty.illum[hex] = { turn: st.turn, owner: u.side, r: 3 }; r.placed = true; }   // 26.2b: mortero/IG radio 3
    else { const ok = u.group === 'Mtr' ? A.mortarObservers(st, map, u, hex).length > 0 : A.los(u.hex, hex, map, {}).clear; if (!ok) return { ok: false, why: 'sin observador / LOS' };
      r.roll = opts.roll != null ? opts.roll : T.d6(); r.placed = r.roll >= 4; if (r.placed) XS.place(st, hex, 'normal', u.side, map.terrain(hex), 1); }
    u.status.fired = true; r.ow = st.overwatch === false ? null : A.owCycle(st, map, u.side, u.hex, 'fire');      // Fire-based Trigger
    return r;
  };
  // Firer descriptor para F.area.
  // CC 2.10 Pioneers: cada paso cuenta como dos en el combate de asalto (fuerza de ataque) y recibe +1 en sus tiradas AT. Sólo en Canadian Crucible (sólo canadienses: unidades «Eng»; el canadiense es 'soviet' internamente).
  A.isPio = u => !!(Cl.configId && Cl.configId() === 'cc' && u.side === 'soviet' && u.category === 'infantry' && /Eng$/.test(String(u.name || u.template_name || '')));
  A.firer = (u, range) => {
    const f = u.ty && u.ty.fire; if (!f) return null;
    const c = u.category === 'infantry' ? 'inf' : (u.group === 'Mtr' ? 'mortar' : (f.trajectory === 'high' ? 'high' : 'low'));
    let str = f.strength;                                                                                                           // 11.1f / 10.0b
    if (u.category === 'vehicle' || u.category === 'artillery_onmap' || ['AT', 'IG', 'AA'].includes(u.group)) str = f.strength * u.steps;
    else if ((u.group === 'Mtr' || u.category === 'carrier') && u.steps < u.stepsMax) str = Math.round(f.strength / 2 + 0.01);
    return { cls: c, strength: str, range, steps: u.steps, uid: u.uid, pio: A.isPio(u) };
  };
  // 20.2f: Vehicles que usan Impulse y entran en un hex con otros Vehicles pueden formar una pila nueva y moverse juntos en otro Impulse; en la pila recién combinada el número de Impulses gastados es el del Vehicle que más haya gastado.
  A.stackMates = (st, uid) => { const u = st.units[uid]; if (!u || u.category !== 'vehicle' || !u.hex || u.steps <= 0 || u.mode !== 'move') return []; return Object.values(st.units).filter(o => o.uid !== uid && o.side === u.side && o.hex === u.hex && o.category === 'vehicle' && o.steps > 0 && o.mode === 'move' && !o.mounted && !o.status.moved && !o.status.suppressed && !o.status.paralyzed); };
  A.moveStack = (st, map, uids, hex, opts = {}) => { const us = uids.map(id => st.units[id]); if (us.length < 2 || us.some(u => !u || u.category !== 'vehicle' || u.hex !== us[0].hex || u.side !== us[0].side || u.mode !== 'move' || u.status.moved || u.steps <= 0)) return false;
    const m = Math.max(...us.map(A.impUsed)), save = us.map(u => ({ imp: u.imp, ik: u.status.impKind })); for (const u of us) u.imp = (u.imp || 0) + (m - A.impUsed(u));
    const ok = us.every(u => { const r = A.reach(st, map, u.uid, {}, opts.impK); return hex in r; });
    if (!ok) { us.forEach((u, i) => { u.imp = save[i].imp; }); return false; }
    const movingSet = us.map(x => x.uid); for (const u of us) { if (u.steps <= 0 || u.hex === hex) continue; A.move(st, map, u.uid, hex, Object.assign({}, opts, { movingSet })); } return true; };
  A.canFire = (u, rangeHexes) => u.mode === 'fire' && !u.status.paralyzed && !u.status.modeChg && !u.status.fired && !u.status.atSFA && !u.status.moved && !u.status.impMoved && !(u.status.pfa > 0) && u.steps > 0 && u.ty && u.ty.fire && rangeHexes <= (u.ty.fire.range || 0) * (u.ty.fire.firer_class === 'P' ? 2 : 1);   // 11.1e: P-firers, Area Fire hasta el doble
  const GS = R ? require('./state.js') : root.GDState, OP = R ? require('./opsheet.js') : root.GDOpSheet;
  GS.onCCNight = st => A.ccReplacements(st);
  // CC 2.9 Repliegue nocturno: «Las unidades canadienses del 1º de Húsares automáticamente fallan en cualquier hoja de operaciones implementada en la que estén durante el primer turno de noche de cada día del juego y deben abandonar el mapa tan pronto como sea posible. No pueden volver a entrar antes del primer turno de amanecer del día siguiente.»
  // LEDGER: «primer turno de noche de cada día» = 2300 (el día de juego empieza a las 0100, que ya es noche; con 0100 los Húsares nunca combatirían); amanecer = 0420 (K.dawn).
  A.CC_NIGHT_TURN = '2300'; A.CC_DAWN_TURN = '0420';
  A.ccHussar = u => !!(u && u.side === 'soviet' && /\bHus\b/.test(u.name || '') && !u.isMarker);
  A.ccNightWithdraw = st => { if (!A.ccIsCC() || st.turn !== A.CC_NIGHT_TURN) return []; const out = [], D = Cl.DAYS || [], i = D.indexOf(st.day);
    for (const sh of OP.sheets(st, 'soviet')) { if (!sh.implemented || sh.state !== 'open') continue; const ids = sh.units.filter(id => A.ccHussar(st.units[id]) && st.units[id].steps > 0 && st.units[id].hex); if (!ids.length) continue; for (const id of ids) { st.units[id].ccNightBar = { day: D[i + 1] || null, turn: A.CC_DAWN_TURN }; out.push(id); } OP.fail(st, sh, ids); }
    for (const u of Object.values(st.units)) if (A.ccHussar(u) && u.steps > 0 && !u.ccNightBar) u.ccNightBar = { day: D[i + 1] || null, turn: A.CC_DAWN_TURN };
    return out; };
  A.ccNightBarred = (st, u) => { const b = u && u.ccNightBar; if (!b) return false; const D = Cl.DAYS || []; const di = D.indexOf(st.day), bi = D.indexOf(b.day); if (bi < 0) return true; return di < bi || (di === bi && +st.turn < +b.turn); };
  GS.onCCNightW = st => A.ccNightWithdraw(st);
  // Hook de Fase de Mando (CC 5.7): si el canadiense lo controla la IA (A.ccAILevel('soviet') > 0) decide declarar la reserva de emergencia con un peso aprendido (A.ccEmergencyDecide, lo pone la IA)
  A.ccEmergencyTurn = st => { const lv = A.ccAILevel ? A.ccAILevel('soviet') : 0; if (!(lv > 0) || !A.ccEmergencyDecide || !A.ccCanEmergency(st, null).ok) return null; return A.ccEmergencyDecide(st, lv) ? A.ccDeclareEmergency(st, null) : null; };
  GS.onCCEmerg = st => A.ccEmergencyTurn(st);
  // CC 5.7, 12 SS Flak Bn opcional («Cuando esté disponible, el jugador alemán puede elegir traer al 12 SS Flak Bn en el mapa. Puede entrar a través de las Zonas 3–6 y no puede ejecutar misiones de artillería el turno en el que entra. Deben estar incluidas en una hoja de operaciones implementada para entrar al mapa. El jugador alemán puede elegir enviarlas de vuelta fuera del mapa mediante una hoja de operaciones o bien ejecutar instrucciones de fallo. Después de que salgan del mapa deben esperar una hora (del juego) antes de que puedan efectuar misiones de artillería otra vez.»)
  A.ccFlakPieces = st => Object.values(st.units).filter(u => u.ccFlakOpt);
  A.ccFlakOffPieces = st => A.ccFlakPieces(st).filter(u => !u.hex && !u.pending && u.steps > 0);
  A.ccFlakOnPieces = st => A.ccFlakPieces(st).filter(u => u.hex && u.steps > 0);
  A.ccFlakSheetOf = (st, u) => OP.sheets(st, 'german').find(sh => sh.units.includes(u.uid) && ((sh.state === 'open' && sh.implemented) || sh.state === 'failed')) || null;
  A.ccFlakBring = st => {
    if (!A.ccIsCC() || !String(st.scenario).startsWith('5.7')) return { ok: false, why: 'CC 5.7: sólo en la campaña' };
    const ps = A.ccFlakOffPieces(st); if (!ps.length) return { ok: false, why: 'no hay piezas del 12 SS Flak fuera del mapa' };
    const r = OP.create(st, 'german', { type: 'Prep.Defense', uids: ps.map(u => u.uid), name: 'Defensa preparada (12 SS Flak)' });
    if (!r.ok) return { ok: false, why: 'sin hoja de operaciones: ' + r.why };
    const im = OP.implement(st, r.sheet); if (im && im.ok === false) { r.sheet.state = 'failed'; return { ok: false, why: 'hoja no implementable: ' + im.why }; }
    for (const u of ps) { u.pending = 'Z3456'; u.mode = 'move'; u.reinf = true; u.reinfDone = true; }
    (st.ccFlakLogs = st.ccFlakLogs || []).push({ day: st.day, turn: st.turn, act: 'bring', n: ps.length });
    return { ok: true, n: ps.length, sheet: r.sheet.id };
  };
  A.ccFlakExit = (st, ids) => {
    if (!A.ccIsCC() || !String(st.scenario).startsWith('5.7')) return { ok: false, why: 'CC 5.7: sólo en la campaña' };
    const ps = (ids ? ids.map(i => st.units[i]).filter(Boolean) : A.ccFlakOnPieces(st)).filter(u => u.ccFlakOpt && u.hex && u.steps > 0); if (!ps.length) return { ok: false, why: 'no hay piezas del 12 SS Flak en el mapa' };
    const bad = ps.filter(u => !A.ccFlakSheetOf(st, u)); if (bad.length) return { ok: false, why: 'sólo salen por una hoja de operaciones implementada o por instrucciones de fallo' };
    const key = A.ccTimeKey(st.day, st.turn);
    for (const u of ps) { for (const sh of OP.sheets(st, 'german')) sh.units = sh.units.filter(i => i !== u.uid); u.hex = null; u.ccFlakOut = key; u.assigned = false; u.mode = 'move'; u.pending = null; u.reinfDone = false; }
    (st.ccFlakLogs = st.ccFlakLogs || []).push({ day: st.day, turn: st.turn, act: 'exit', n: ps.length });
    return { ok: true, n: ps.length };
  };
  // Espera de una hora tras salir del mapa (¿puede hacer misiones de artillería la batería?)
  A.ccFlakWaiting = (st, uids) => { const now = A.ccTimeKey(st.day, st.turn); return uids.some(i => { const u = st.units[i]; return u && u.ccFlakOut != null && now - u.ccFlakOut < 60; }); };
  // Hook de Fase de Mando: la IA alemana decide con pesos aprendidos (A.ccFlakDecide, lo pone la IA); si la controla un humano deja el aviso st.pendingCCFlak (popup en la interfaz)
  A.ccFlakTurn = st => { st.pendingCCFlak = null; const lv = A.ccAILevel ? A.ccAILevel('german') : 0; const off = A.ccFlakOffPieces(st), on = A.ccFlakOnPieces(st); const out = [];
    if (!off.length && !on.length) return out;
    if (lv > 0 && A.ccFlakDecide) { if (off.length && A.ccFlakDecide(st, lv, 'in')) { const r = A.ccFlakBring(st); if (r.ok) out.push('Entra el 12 SS Flak (' + r.n + ' piezas)'); }
      else if (on.length && on.every(u => A.ccFlakSheetOf(st, u)) && A.ccFlakDecide(st, lv, 'out')) { const r = A.ccFlakExit(st); if (r.ok) out.push('Sale el 12 SS Flak (' + r.n + ' piezas)'); } }
    else if (!(lv > 0) && Cl.isFullHour && Cl.isFullHour(st.turn)) st.pendingCCFlak = { off: off.length, on: on.length };   // al humano se le pregunta en cada hora completa (como la reserva operacional)
    return out; };
  GS.onCCFlak = st => A.ccFlakTurn(st);

  GS.onCCHour = st => (st.turn >= '0300' || st.day !== '8 Jun') ? A.ccReserve(st) : null;
  // CC (apartado Unidades de 716th Inf.): «Cada unidad MG está atrincherada, sin órdenes, y no puede moverse o colocarse en una hoja de operaciones hasta que una unidad de la 12ª SS División Panzer haya movido adyacente a ella, momento en el cual se añade inmediatamente a la hoja implementada de la unidad que ha pasado junto a ella.»
  A.cc716Init = st => { if (!st || !st.units || !A.ccIsCC()) return; for (const u of Object.values(st.units)) if (OP.cc716Dormant(u) && u.hex && u.steps > 0) { u.assigned = false; u.status = u.status || {}; u.status.dugIn = true; } };
  A.cc12SS = u => !!(u && u.side === 'german' && !/^716\b/.test(u.name || '') && /^12SS/.test(u.formation || ''));
  // Apilamiento obligatorio de los Firefly en movimiento: ningún movimiento (proyectado con el grupo que mueve junto) puede crear un Sherman no HQ sin Firefly de su unidad en su hex. Sólo cuenta lo NUEVO (el despliegue inicial puede traer violaciones).
  A.ccFfBound = u => !!(u && u.category === 'vehicle' && u.steps > 0 && u.hex && A.ccFireflyUnit(u) && !/HQ/.test(u.name || ''));
  // Entrada de refuerzos (regla de apilamiento Firefly): un Sherman no HQ sólo puede entrar en un hex donde ya esté un Firefly de su unidad; si no queda ningún Firefly vivo de su unidad (colocado o pendiente) no hay restricción. Los Firefly entran primero.
  A.ccEntryOk = (st, u, hex) => { if (!A.ccIsCC() || !u || !A.ccFireflyUnit(u) || /HQ|Firefly/.test(u.name || '') || u.category !== 'vehicle') return true; const un = A.ccFireflyUnit(u); const ffs = Object.values(st.units).filter(f => f.side === u.side && !f.isMarker && f.steps > 0 && /Firefly/.test(f.name || '') && A.ccFireflyUnit(f) === un && (f.hex || f.pending)); if (!ffs.length) return true; return ffs.some(f => f.hex === hex); };
  // Apartado 3.1 de GD'42 (sólo Battalion Fire; Katyusha, 376 Howitzer y fuego rápido sólo en barrages preplaneados): afecta únicamente al bando soviético de GD'42, nunca a CC ni BR. Lo usa la interfaz para decidir si la misión debe trazarse como plan.
  A.artPreOnly = (st, side, a) => side === 'soviet' && A.sovGD() && !!(a.type === 'Rocket' || a.fast || (a.bats || []).some(n => /376/.test(n) || /376/.test((((st.arty || {}).side || {}).soviet && st.arty.side.soviet.bats[n] || {}).bn || '')));
  A.ccFfBad = (st, movers, hex, set0) => { const save = movers.map(u => u.hex); for (const u of movers) u.hex = hex; let v; try { v = A.ccFireflyStackViolations(st); } finally { movers.forEach((u, i) => { u.hex = save[i]; }); } return v.some(id => !set0.has(id)); };
  { const move0 = A.move; A.move = (st, map, uid, hex, opts = {}) => { const u0 = st.units[uid]; if (A.ccIsCC() && OP.cc716Dormant(u0)) return false;
      if (A.ccIsCC() && A.ccFfBound(u0) && u0.hex !== hex) { const set0 = new Set(A.ccFireflyStackViolations(st)), movers0 = [u0].concat((opts.movingSet || []).map(id => st.units[id]).filter(x => x && x !== u0));
        if (A.ccFfBad(st, movers0, hex, set0)) { const why = 'CC 2.7: cada Sherman no HQ debe quedar con un Firefly de su unidad en su hex';
          if (opts.movingSet) { st.ccMoveWhy = why; return false; }
          const grp = Object.values(st.units).filter(x => x !== u0 && x.hex === u0.hex && x.side === u0.side && A.ccFfBound(x) && A.ccFireflyUnit(x) === A.ccFireflyUnit(u0) && x.mode === 'move' && !x.status.moved), ffs = grp.filter(x => /Firefly/.test(x.name)), tries = []; if (!/Firefly/.test(u0.name)) for (const f of ffs) tries.push([f]); tries.push(grp);
          const ext = tries.find(t => t.length && !A.ccFfBad(st, [u0].concat(t), hex, set0));
          if (!ext || !(A.ccAILevel && A.ccAILevel(u0.side) > 0)) { st.ccMoveWhy = why + (ext ? ' (mueve junto con ' + ext.map(x => x.name).join(', ') + ')' : ''); return false; }
          const ok = A.moveStack(st, map, [u0.uid].concat(ext.map(x => x.uid)), hex, opts); if (ok) (st.cc27Log = st.cc27Log || []).push({ uid: u0.uid, with: ext.map(x => x.uid), hex }); else st.ccMoveWhy = why; return !!ok && u0.hex === hex; } }
      const r = move0(st, map, uid, hex, opts); if (r && A.ccIsCC() && A.cc12SS(u0) && u0.hex) { for (const o of Object.values(st.units)) if (OP.cc716Dormant(o) && o.hex && o.steps > 0 && A.dist(map, o.hex, u0.hex) === 1) { o.cc716Woken = true; const sh = OP.sheets(st, 'german').find(x => x.implemented && x.state === 'open' && x.units.includes(uid)); if (sh) OP.addUnits(st, sh, [o.uid]); (st.cc716Log = st.cc716Log || []).push({ uid: o.uid, by: uid, sheet: sh ? sh.id : null }); } }
      return r; }; }
  let CUR = null; A.bind = st => { CUR = st; A.cc716Init(st); return st; };
  // 8.1b: el humo bloquea la LOS (los extremos siempre ven hacia dentro/fuera)
  // GD'42 1.2a: un símbolo de Steep Slope bloquea la LOS desde/hacia unidades situadas en el lado bajo y adyacentes a él, hacia hexes no adyacentes al otro lado
  const steepBlocks = (a, b, map) => { if (!map.elevData || a === b || A.dist(map, a, b) <= 1) return false;
    // «blocks LOS to and from units which are down hill of, and adjacent to, this symbol»: la unidad está en un hex con un hexside Steep Slope cuyo vecino al otro lado es más alto (lado bajo); cualquier LOS no adyacente desde/hacia ella queda bloqueada
    const low = x => { const ex = map.elevData[x]; if (!ex || !ex[2] || !ex[2].length) return false; const hx = map.hexes[x]; return ex[2].some(d => { const nid = hx[5][d]; return nid && map.hexes[nid] && map.elevOf(nid) > map.elevOf(x); }); };
    return low(a) || low(b); };
  A.los = (a, b, map, o) => { if (!map._blk) { map._blk = true; map.smoke = h => !!CUR && XS.blocksLOS(CUR, h, map); }   /* 8.1b: humo + Continuous Fire Attack Zones (18.6b) */ if (!(o && o.noSteep) && steepBlocks(a, b, map)) return { clear: false, why: 'Steep Slope (1.2a)' }; return L.check(a, b, map, o || {}); };
  // 10.0g / 24.1d: si un Carrier pierde k de sus n pasos, sus pasajeros pierden la misma proporción (redondeo arriba; con 10.0f: primero el mayor); destruido ⇒ mueren todos. Sin Morale Check. Cuenta para Battalion Morale (10.0c).
  const dropPassenger = (st, p, n) => { for (let i = 0; i < n && p.steps > 0; i++) { p.steps--; const el = p.steps === 0; if (el) { (p.lastHex = p.hex, p.hex = null); p.mounted = false; p.mountedOn = null; } const r = GS.stepLost(st, p, el, M); if (r && r.vmFail) (st.vmFails = st.vmFails || []).push(r.vmFail); } };
  A.carrierLoss = (st, v, n0) => { const ps = A.passengers(st, v.uid); if (!ps.length || !(n0 > v.steps)) return; const P = ps.reduce((a, x) => a + x.steps, 0), k = n0 - v.steps;
    if (v.steps <= 0) { for (const p of ps) dropPassenger(st, p, p.steps); return; }
    /* 10.0g: se elimina la misma proporción de pasos transportados (redondeo arriba) «usando 10.0f para asignar las bajas»: la 1.ª baja del mayor (empate: elige el defensor), la mitad (redondeo arriba) del resto la elige el defensor y el atacante asigna lo demás */
    let lose = Math.ceil(P * k / n0); const tside = v.side, pl = () => ps.filter(x => x.steps > 0), pick = (cands, role) => { if (!A.areaPicker || cands.length < 2) return null; const who = role === 'atk' ? other(tside) : tside; const c = A.areaPicker(st, who, cands.slice(), role); return c && cands.includes(c) ? c : null; };
    { const el = pl(); if (lose > 0 && el.length) { const mx = Math.max(...el.map(x => x.steps)), ties = el.filter(x => x.steps === mx); dropPassenger(st, pick(ties, 'first') || ties[0], 1); lose--; } }
    const take = (k2, byValueAsc) => { let left = k2; while (left > 0) { const l = pl(); const c = pick(l, byValueAsc ? 'def' : 'atk') || l.sort((a, b) => byValueAsc ? unitValue(a) - unitValue(b) : unitValue(b) - unitValue(a))[0]; if (!c) break; dropPassenger(st, c, 1); left--; } return left; };
    { const dsh = Math.ceil(lose / 2), ash = lose - dsh; take(dsh, true); take(ash, false); } };
  const removeSteps = (units, n) => { const before = new Map(units.filter(u => u.category === 'vehicle').map(u => [u, u.steps])); const r_ = removeSteps0(units, n); if (CUR) for (const u of units) if (u.category === 'vehicle') { A.carrierLoss(CUR, u, before.get(u)); A.enforceCarry(CUR, u); } return r_; };
  const removeSteps0 = (units, n) => { const order = units.filter(u => u.steps > 0).sort((a, b) => a.steps - b.steps); const lost = []; for (const u of order) { while (n > 0 && u.steps > 0) { u.steps--; n--; const el = u.steps === 0; if (el) { lost.push(u); (u.lastHex = u.hex, u.hex = null); u.mounted = false; u.mountedOn = null; } if (CUR) { const r = GS.stepLost(CUR, u, el, M); if (r.vmFail) (CUR.vmFails = CUR.vmFails || []).push(r.vmFail); } } if (!n) break; } return { lost, left: n }; };
  // 10.0f: el primer paso sale de la unidad con MÁS pasos (no montada); el resto se reparte entre unidades elegibles del hex objetivo
  // 10.0f: el primer paso sale de la unidad con MÁS pasos (no montada); del resto, el defensor reparte la mitad (redondeo arriba) y el atacante el resto.
  // Política automática (sin elección interactiva): el defensor sacrifica lo menos valioso; el atacante apunta a lo más valioso (mayor fuerza de fuego, peor moral).
  const unitValue = u => ((u.ty && u.ty.fire ? u.ty.fire.strength : 0) * Math.max(1, u.steps)) + (u.ty && u.ty.defense && u.category === 'infantry' ? (6 - u.ty.defense.value) : 0);
  const inCarrier = u => !!(u.mountedOn && u.mountedOn.carrier);   /* 10.0f: sólo las unidades dentro de un CARRIER propiamente dicho quedan fuera del reparto de bajas; 24.1e: las llevadas por Vehicles «se tratan normalmente en combate (10.0f y 11.3e no se aplican)» */
  const removeArea = (units, n, chooser) => { if (n <= 0) return { lost: [] }; const el = units.filter(u => u.steps > 0 && !inCarrier(u)), mx = el.reduce((m, u) => Math.max(m, u.steps), 0), ties = el.filter(u => u.steps === mx), tside = el[0] && el[0].side, pick = (cands, role) => { if (!A.areaPicker || cands.length < 2) return null; const who = role === 'atk' ? other(tside) : tside; const c = A.areaPicker(CUR, who, cands.slice(), role); return c && cands.includes(c) ? c : null; };   // 10.0f: el defensor elige entre los mayores y la mitad (redondeo arriba); el atacante el resto
  const big = pick(ties, 'first') || el.slice().sort((a, b) => b.steps - a.steps)[0]; const lost = []; if (big) { const d = removeSteps([big], 1); lost.push(...d.lost); n--; }
    if (n > 0) { const pool = () => units.filter(u => u.steps > 0 && !inCarrier(u)), dsh = Math.ceil(n / 2), ash = n - dsh;
      const take = (k, byValueAsc) => { let left = k; while (left > 0) { const pl = pool(); const c = pick(pl, byValueAsc ? 'def' : 'atk') || pl.sort((a, b) => byValueAsc ? unitValue(a) - unitValue(b) : unitValue(b) - unitValue(a))[0]; if (!c) break; const d = removeSteps([c], 1); lost.push(...d.lost); left--; } return left; };
      let rest = take(dsh, true); rest += take(ash, false); if (rest > 0) lost.push(...removeSteps(units, rest).lost); }   // transportadas (mountedOn) sólo al agotarse el resto
    return { lost }; };
  // 22.0k/17.8c: formaciones de vehículos con Vehicle Morale fallido hacen SYR inmediata (se aplica por el llamador).
  A.removeSteps = removeSteps; A.removeArea = removeArea;
  // 17.8c: «All units in a formation that fails a Vehicle Morale Check are immediately dropped from any implemented Op Sheets, fail their current mission, become Unassigned and must execute Failure Instructions [6.11b]».
  A.vmDropFormation = (st, OPm, key) => { const us = Object.values(st.units).filter(u => u.moraleKind === 'vehicle' && u.steps > 0 && u.hex && GS.vmKey(u) === key); if (!us.length) return []; const sides = [...new Set(us.map(u => u.side))];
    for (const side of sides) { const ids = us.filter(u => u.side === side).map(u => u.uid); for (const sh of ((st.opsheets && st.opsheets[side]) || []).slice()) { const mine = ids.filter(id => (sh.units || []).includes(id)); if (mine.length) OPm.fail(st, sh, mine); }
      for (const id of ids) { const u = st.units[id]; if (!u.failing) { u.assigned = false; u.failing = true; u.rally = u.rally || u.rpHex || null; } } }
    return us.map(u => u.uid); };
  A.resolveVMFails = (st, map, threats = [], opts = {}) => { const out = []; const OPm = R ? require('./opsheet.js') : root.GDOpSheet; for (const key of new Set(st.vmFails || [])) { if (OPm && OPm.fail) A.vmDropFormation(st, OPm, key);   // 17.8c: toda la formación pasa a Unassigned con sus Failure Instructions, SIEMPRE (también fuera del Asalto)
    if (opts.syr === false) continue;   // 22.0k: la SYR inmediata es sólo de «Vehicle Morale Check during Assault combat»
    for (const u of Object.values(st.units)) if (u.moraleKind === 'vehicle' && GS.vmKey(u) === key && u.hex && u.steps > 0) { const h = u.hex, go = new Set(Object.values(st.units).filter(x => x.hex === h && x.side === u.side && x.moraleKind === 'vehicle' && GS.vmKey(x) === key && x.steps > 0).map(x => x.uid)); for (const x of Object.values(st.units)) if (x.mounted && x.mountedOn && go.has(x.mountedOn.uid)) go.add(x.uid);   // 22.0k: sólo se retiran los Vehicles de la formación fallida (con sus pasajeros); el resto del hex se queda
        const stay = S.stackAt(st, h, u.side).filter(x => !go.has(x.uid)); for (const x of stay) x.hex = '__vm:' + h; let r; try { r = S.syr(st, map, h, threats, { forced: true, vehicleOnly: true, side: u.side }); } finally { for (const x of stay) if (x.hex === '__vm:' + h) x.hex = h; } out.push({ key, hex: h, r }); break; } } st.vmFails = []; return out; };
  // 11.1: el Area Fire afecta a A-targets y B-targets; los P-targets son inmunes; la infantería (A-fire) no afecta B-1.
  A.areaVulnerable = (u, firerCls) => { const d = u.ty && u.ty.defense; if (!d) return true; if (d.target_class === 'Point') return false; if (d.label === 'B-1' && firerCls && firerCls.some(c => c === 'inf')) return false; /* 11.1b/9.2a: B-1 sólo sufre pérdidas si NINGUNA unidad que dispara es Infantry (ejemplo del reglamento: Inf + Mortar) */ return true; };
  // Morale impresa: 24.4/24.5/25: AT, IG y AA (B-0) = 3; 24.6a: On-Map Artillery = 6; Infantry/Weapons de Area: su valor de defensa (12.2d: los B con Morale tienen Defensa 0)
  A.printedMorale = u => { const d = u.ty && u.ty.defense; if (d && d.value) return d.value; return u.category === 'artillery_onmap' ? 6 : 3; };
  A.targetInfo = (st, map, hex, side, firerCls) => {
    const us = S.stackAt(st, hex, side).filter(u => A.areaVulnerable(u, firerCls) && !u.mountedOn), pu = us.length ? us : S.stackAt(st, hex, side).filter(u => A.areaVulnerable(u, firerCls));
    const moving = pu.some(u => u.mode === 'move'), dug = pu.every(u => u.status.dugIn);                          // 11.3b: postura menos favorable al defensor
    return { terrain: A.terrOf(st, map, hex), posture: moving ? 'Move' : dug ? 'Dug In' : 'Fire', steps: S.stackAt(st, hex, side).filter(u => A.areaVulnerable(u, firerCls) && !(u.mountedOn && u.mountedOn.carrier)).reduce((s, u) => s + u.steps, 0), spotted: true };   // 11.3e: cuentan las llevadas por Vehicles (no las metidas en un Carrier), remolcadas y B-1 afectables
  };
  // 9.3/11.3/11.4: modificadores de Fire Table sin conectar (Cross Fire, Suppressed/Paralyzed, cobertura P-2+, carretera, Arty Zone)
  A.inArtyZone = (st, map, hex) => { if (!st.arty || !st.arty.cont) return false; for (const m of st.arty.cont) { if (m.hex === hex) return true; if (m.type === 'Rocket') continue; const sd = st.arty.side && st.arty.side[m.side], b0 = sd && m.bats && sd.bats[m.bats[0]]; if ((m.battalion || (m.bats && m.bats.length > 1) || (b0 && b0.kind === 'battalion')) && map.neighbors(m.hex).some(n => (n.id || n) === hex)) return true; } return false; };   // Battalion Fire Mission = hex objetivo + 6 adyacentes (tabla de tamaños de zona): también un batallón soviético de una sola unidad (kind 'battalion'); Rocket = 1 hex (igual que AM.zoneHexes)
  // 11.4: Cross Fire. Solo firers de Trayectoria Baja (11.2: todos salvo Mortars, Infantry Guns, Artillería en mapa y los marcados de trayectoria alta —rango blanco en el contador—; los AT Guns, vehículos y P-firers SÍ cuentan, 11.2b).
  // Doce líneas de 30° irradian del centro del hex objetivo (una por cada lado y una por cada vértice = múltiplos de 30° en el plano del mapa, hexes de lado plano). Se cuentan las líneas «sobre y entre» los dos firers por el ángulo menor; con 5 o más hay Cross Fire.
  // Los centros de hexes.json están redondeados a 1 px: un firer está «sobre» una línea si su desviación angular es ≤ atan(1,5 px / distancia).
  A.crossFireLines = (c, e1, e2) => {
    const bearing = e => { const dx = e[0] - c[0], dy = e[1] - c[1]; let a = Math.atan2(dy, dx) * 180 / Math.PI; if (a < 0) a += 360; return { a, tol: Math.atan2(1.5, Math.hypot(dx, dy)) * 180 / Math.PI }; };
    const p = bearing(e1), q = bearing(e2); let lo = p.a, hi = q.a, tl = p.tol, th = q.tol; if (lo > hi) { [lo, hi] = [hi, lo]; [tl, th] = [th, tl]; }
    if (hi - lo > 180) { const nlo = hi, nhi = lo + 360; [tl, th] = [th, tl]; lo = nlo; hi = nhi; }   // arco menor: de hi a lo+360
    return Math.floor((hi + th) / 30 + 1e-9) - Math.ceil((lo - tl) / 30 - 1e-9) + 1;
  };
  A.crossFire = (map, firerUnits, hex) => { const lt = firerUnits.filter(u => u.ty && u.ty.fire && u.ty.fire.trajectory !== 'high' && !['Mtr', 'IG'].includes(u.group) && u.category !== 'artillery_onmap'); if (lt.length < 2) return false;
    const c = map.hexes[hex]; if (!c) return false;
    for (let i = 0; i < lt.length; i++) for (let j = i + 1; j < lt.length; j++) { const e1 = map.hexes[lt[i].hex], e2 = map.hexes[lt[j].hex]; if (!e1 || !e2 || lt[i].hex === lt[j].hex || lt[i].hex === hex || lt[j].hex === hex) continue; if (A.crossFireLines(c, e1, e2) >= 5) return true; } return false; };
  // Fire Table «Both»: Attack Zone (-2) y Smoke (-1) si el firer o el objetivo están en ellos; 24.3e: para Mortars también cuenta el observador (el mejor posible)
  A.zoneSmoke = (st, map, users, hex) => { const az = h => A.inArtyZone(st, map, h), sm = h => !!XS.hasSmoke(st, h, map); let a = az(hex), k = sm(hex);
    for (const u of users) { if (!u.hex) continue; if (u.group === 'Mtr') { const obs = A.mortarObservers(st, map, u, hex); if (obs.length) { if (obs.every(o => az(o.hex) || az(u.hex))) a = true; if (obs.every(o => sm(o.hex) || sm(u.hex))) k = true; continue; } } if (az(u.hex)) a = true; if (sm(u.hex)) k = true; }
    return { az: a, smoke: k }; };
  // 26.2d: de noche, desde un hex iluminado se ve cualquier hex iluminado a cualquier distancia y los no iluminados sólo si son adyacentes; si no, Visibility normal
  A.canSee = (st, map, a, b) => { const d = A.dist(map, a, b), vis = Cl.visibility(st.turn, st.snow);
    if (Cl.kind(st.turn) === 'Night') { const ia = A.isIllum(st, map, a), ib = A.isIllum(st, map, b); if (ia && ib) return !st.snow || d <= 3; if (ia && !ib) return d <= 1; }   /* 26.2d: «at any range (subject to other rules)»: la nieve (GD'42 1.1: «Maximum visibility is 3 hexes») sigue acotando entre hexes iluminados */
    return d <= vis; };
  // 7.1 Spotting Range Table (tables.json: spotting_range). Columnas 0,1,2,3,4,6,8,12,ilimitado; base 3 = A-target/AT, 4 = IG/AA/Artillery, 8 = Vehicle/Carrier.
  const SPOT_COLS = [0, 1, 2, 3, 4, 6, 8, 12, Infinity];
  A.spotBase = u => (u.category === 'vehicle' || u.category === 'carrier' || (A.isDual && A.isDual(u) && u.mode === 'move' && u.moveType === 'vehicle')) ? 6 : (u.group === 'IG' || u.group === 'AA' || u.category === 'artillery_onmap') ? 4 : 3;   // índices de SPOT_COLS (3, 4, 8)
  // Rango de detección de una unidad objetivo `t` (en `hex`) respecto al observador `f` (7.1e): desplazamientos del objetivo + del observador + «both» acumulativos
  A.spotRangeUnit = (st, map, t, hex, f) => {
    const kind = Cl.kind(st.turn); let sh = 0, i = A.spotBase(t);
    const terr = A.terrOf(st, map, hex); if (terr === 'Billiard Table') sh += 2; else if (terr === 'Partly Protective' || terr === 'Protective') sh -= 1;
    if (t.status.fired || (t.status.pfa || 0) > 0 || t.status.fireTrigger) sh += 4;
    if (t.status.roadMoving) sh += 2; if (t.mode === 'move') sh += 1;
    if (kind === 'Night') sh -= A.isIllum(st, map, hex) ? 1 : 3; else if (kind === 'Twilight') sh -= 1;
    if (t.status.dugIn) sh -= 1;
    if (f) { if (f.status.dugIn) sh += 1;
      if (XS.hasSmoke(st, f.hex, map)) sh -= 1; if (A.inArtyZone(st, map, f.hex)) sh -= 1; if (f.status.suppressed || f.status.paralyzed) sh -= 1; }
    if (XS.hasSmoke(st, hex, map)) sh -= 1; if (A.inArtyZone(st, map, hex)) sh -= 1; if (t.status.suppressed || t.status.paralyzed) sh -= 1;
    i += sh; return i < 0 ? 0 : i >= SPOT_COLS.length ? Infinity : SPOT_COLS[i]; };
  // 7.1e: se usa la unidad del hex que da el rango MÁS LARGO (aunque no sea el objetivo previsto)
  A.spotRange = (st, map, tside, hex, f) => { let best = 0; for (const t of S.stackAt(st, hex, tside)) { if (!t.ty || t.steps <= 0 || t.isMarker) continue; best = Math.max(best, A.spotRangeUnit(st, map, t, hex, f)); } return best; };
  // ¿puede el firer (o su observador, si es Mortar: 7.1c) detectar el hex objetivo? Devuelve el observador o null
  A.spotsHex = (st, map, f, hex, tside) => { const obs = f.group === 'Mtr' ? A.mortarObservers(st, map, f, hex) : [f]; for (const o of obs) { if (!o.hex) continue; if (A.dist(map, o.hex, hex) <= A.spotRange(st, map, tside, hex, o)) return o; } return null; };
  A.fireMods = (st, map, users, hex, targets) => {
    const kind = Cl.kind(st.turn), m = {};
    m.crossFire = A.crossFire(map, users, hex);
    m.firerSuppressed = users.some(u => u.status.suppressed || u.status.paralyzed);
    m.allSuppressed = targets.length > 0 && targets.every(u => u.status.suppressed || u.status.paralyzed);
    m.p2plus = S.stackAt(st, hex, targets.length ? targets[0].side : 'soviet').some(u => u.category === 'vehicle' && u.steps > 0 && u.ty && u.ty.defense && u.ty.defense.target_class === 'Point' && u.ty.defense.value >= 2);
    m.roadMoving = targets.some(u => u.status.roadMoving);
    const zs = A.zoneSmoke(st, map, users, hex); m.artyZone = zs.az; m.smokeBoth = zs.smoke;
    return m;
  };
  // Disparo de área (SFA simplificado): firers = uids; devuelve el informe y aplica efectos.
  // 26.2b: Illum de artillería ilumina radio 5 (sólo de noche; no en Dawn/Dusk/Twilight)
  A.isIllum = (st, map, hex) => { if (!st.arty || Cl.kind(st.turn) !== 'Night') return false; for (const h of Object.keys(st.arty.illum || {})) if (A.dist(map, h, hex) <= (st.arty.illum[h].r || 5)) return true; return false; };
  // 16.0 AT Rolls: cada paso de Infantry a <=1 hex (o en el mismo hex en Asalto/Overrun) puede hacer 1 tirada contra 1 paso de Vehicle/Carrier/B-target.
  A.atTargets = (st, side, hex) => S.stackAt(st, hex, other(side)).filter(u => u.steps > 0 && (u.category === 'vehicle' || u.category === 'carrier' || (u.ty && u.ty.defense && u.ty.defense.target_class === 'B')));
  // AT Roll Table (16.0): modificadores. Visibilidad 3 o menos (nieve incluida) o noche; se niega en áreas iluminadas.
  A.atFlags = (st, map, hex, side, at, t) => { const kind = Cl.kind(st.turn), ill = A.isIllum(st, map, hex);
    return { ccGerAT: side === 'german' && Cl.configId && Cl.configId() === 'cc' && st.day === '8 Jun' && st.turn < '1700', smoke: !!XS.hasSmoke(st, hex, map), stackedWithInfantry: S.stackAt(st, hex, other(side)).some(x => x.category === 'infantry' && x.steps > 0 && !x.mounted), firerSuppressed: at.some(u => u.status.suppressed || u.status.paralyzed),
      artyZone: at.some(u => A.inArtyZone(st, map, u.hex)) || A.inArtyZone(st, map, hex), lowVisibility: kind === 'Night' || Cl.visibility(st.turn, st.snow) <= 3, illuminated: ill, roadMoving: !!t.status.roadMoving, targetBOrP1P2: !!(t.ty && t.ty.defense && (t.ty.defense.target_class === 'B' || (t.ty.defense.target_class === 'Point' && t.ty.defense.value <= 2))) }; };
  A.atAttack = (st, map, side, attackers, hex, o = {}) => {
    const AT = R ? require('./atroll.js') : root.ATROLL; const tg = A.atTargets(st, side, hex); const out = { rolls: [], kills: 0, lost: 0 };
    const at = attackers.filter(u => u.steps > 0 && u.category === 'infantry' && !u.mounted && !(u.status.paralyzed && !o.inHex)); const tSteps = tg.reduce((a, u) => a + u.steps, 0), aSteps = at.reduce((a, u) => a + u.steps, 0);
    if (!at.length || !tSteps) return out; let n = AT.maxRolls(aSteps, tSteps); const terr = A.terrainClass(map.terrain(hex)), tc = terr === 'Protective' ? 'Protective' : terr === 'Partly Protective' ? 'Partly Protective' : 'Open';
    const kind = Cl.kind(st.turn), ill = A.isIllum(st, map, hex);
    const flags = t => A.atFlags(st, map, hex, side, at, t); const owners = at.flatMap(u => Array(u.steps).fill(u));   // el paso i-ésimo hace la tirada i-ésima
    for (let i = 0; i < n; i++) { const live = A.atTargets(st, side, hex); if (!live.length) break; let t = live[0]; if (A.atPicker && live.length > 1) { const c = A.atPicker(st, side, live.slice(), { roll: i + 1, of: n }); if (c && live.includes(c)) t = c; }   // 16.0: «each designated target step»: el atacante elige contra qué Vehicle/Carrier/B-target tira cada paso (por defecto: el primero de la pila)
      const r = AT.roll(tc, !o.inHex, Object.assign(flags(t), { ccPio: !!(owners[i] && A.isPio(owners[i])) })); out.rolls.push(r);
      if (r.kill) { removeSteps([t], 1); out.kills++; } if (r.attackerStepLost) { const a = owners[i]; if (a && a.steps > 0) { removeSteps([a], 1); out.lost++; } } }   // 16.1e: pierde el paso de la unidad que hace ESA tirada (cada paso atacante hace una)
    return out; };
  A.fireArea0 = (st, map, uids, hex, opts = {}) => {
    const rollF = opts.rollF, rollM = opts.rollM, firers = [], users = [];
    for (const id of uids) { const u = st.units[id]; const d = A.dist(map, u.hex, hex); if (!(opts.overwatch ? (u.mode === 'fire' && !u.status.paralyzed && u.steps > 0 && u.ty && u.ty.fire && d <= (u.ty.fire.range || 0) * (u.ty.fire.firer_class === 'P' ? 2 : 1) && !u.status.moved) : A.canFire(u, d)) || (!opts.overwatch && !OP.canSFA(st, u))) continue; const l = u.group === 'Mtr' ? { clear: d >= 1 && A.mortarObservers(st, map, u, hex).length > 0 } : (!A.canSee(st, map, u.hex, hex) ? { clear: false } : A.los(u.hex, hex, map, {})); if (!l.clear) continue; if (opts.overwatch && !A.spotsHex(st, map, u, hex, other(u.side))) continue; const f = A.firer(u, d); if (f) { firers.push(f); users.push(u); } }   // 9.3 / 7.1b: Overwatch sólo dentro del Spotting Range
    if (!opts.overwatch) { const rj = A.sovVehicleFire(users, firers); if (rj) return { ok: false, why: rj }; }   // GD'42 3.4a/b
    if (!firers.length) return { ok: false, why: 'ningún tirador válido' };
    if (!opts.overwatch && st.active && users[0].side !== st.active) return { ok: false, why: '13.1a: los SFAs sólo se hacen en la Action Phase del jugador activo' };
    st.sfaHex = st.sfaHex || {}; if (!opts.overwatch && !opts.noSfaLimit) { if (st.sfaHex[hex]) return { ok: false, why: 'ese hex ya fue objetivo de un SFA en esta fase (13.1h)' }; }
    // 24.4: AT Guns en Area Fire usan la mitad de su fuerza Point, sumada primero y redondeada hacia arriba
    { const at = firers.map((f, i) => (users[i].group === 'AT' || A.ccIsFirefly(users[i])) ? i : -1).filter(i => i >= 0); if (at.length) { const sum = at.reduce((a, i) => a + firers[i].strength, 0), r0 = firers[at[0]]; const merged = Object.assign({}, r0, { strength: Math.ceil(sum / 2), steps: 1, uid: r0.uid, atMerged: true });
      const keep = firers.filter((f, i) => !at.includes(i)); keep.push(merged); firers.length = 0; keep.forEach(f => firers.push(f)); } }
    for (let i = users.length - 1; i >= 0; i--) { const u = users[i]; if (u.category === 'artillery_onmap' && st.arty && !(R ? require('./artmission.js') : root.ARTMISSION).directBF(st, u)) { users.splice(i, 1); firers.splice(firers.findIndex(f => f.uid === u.uid), 1); } }   // 24.6c
    if (!firers.length) return { ok: false, why: 'sin munición (BF)' };
    const tgt = A.targetInfo(st, map, hex, users[0].side === 'german' ? 'soviet' : 'german', firers.map(f => f.cls)); if (!tgt.steps) return { ok: false, why: 'sin objetivo' };
    tgt.spotted = !!opts.overwatch || users.some(u => A.spotsHex(st, map, u, hex, users[0].side === 'german' ? 'soviet' : 'german'));
    if (users.every(u => u.group === 'Mtr' || u.category === 'artillery_onmap')) tgt.artyOrMortar = true;   // 11.3e nota *: el modificador de pila 1-4 pasos «sólo se aplica a Mortars, Artillery o si ningún objetivo del hex está spotted»   // 7.1d: un SFA es unspotted si el hex no contiene ninguna unidad detectada
    const kind = Cl.kind(st.turn), ill = A.isIllum(st, map, hex), mods = { night: kind === 'Night' && !ill, illuminated: kind === 'Night' && ill, twilight: kind === 'Twilight', smoke: !!(st.smoke && st.smoke[hex]) };
    { const tu0 = S.stackAt(st, hex, users[0].side === 'german' ? 'soviet' : 'german').filter(u => A.areaVulnerable(u, firers.map(f => f.cls))); Object.assign(mods, A.fireMods(st, map, users, hex, tu0)); mods.smoke = !!(XS.hasSmoke(st, hex, map) || mods.smokeBoth); mods.mrCross = mods.crossFire; mods.mrPara = tu0.some(u => u.status.paralyzed); mods.mrArty = A.inArtyZone(st, map, hex); }
    { const tg0 = S.stackAt(st, hex, users[0].side === 'german' ? 'soviet' : 'german'); if (tg0.some(x => ['Pio.632', 'Bau.22'].includes(x.battalion))) st.pioFree = true; }   // GD'42 2.3
    const rep = F.area(firers, tgt, mods, rollF); rep.firers = users.map(u => u.uid); A.brtMark(S.stackAt(st, hex, users[0].side === 'german' ? 'soviet' : 'german'), rep);   // Bridges/Fords 2): atacada en la Fire Table
    if (!opts.noFired) for (const u of users) u.status.fired = true; if (!opts.overwatch) st.sfaHex[hex] = true;
    const tside = users[0].side === 'german' ? 'soviet' : 'german', targets = S.stackAt(st, hex, tside).filter(u => A.areaVulnerable(u, firers.map(f => f.cls)));
    if (rep.steps > 0) { const d = removeArea(targets, rep.steps); rep.lost = d.lost.map(u => u.uid); }   // 10.0d/f: todas las pérdidas son del objetivo; el atacante sólo elige unidad
    const alive = S.stackAt(st, hex, tside).filter(u => u.category !== 'vehicle' && !(u.ty && u.ty.defense && u.ty.defense.target_class === 'Point'));
    if (rep.morale && alive.length) {
      const checkers = alive.map(u => ({ printed: A.printedMorale(u) + GS.bmOf(st, u) + (OP.moraleFlag(st, u) ? 2 : 0), stepsLost: u.stepsMax - u.steps }));
      for (const u of targets) if (u.steps <= 0 && u.category !== 'vehicle' && !(u.ty && u.ty.defense && u.ty.defense.target_class === 'Point')) checkers.push({ printed: A.printedMorale(u) + GS.bmOf(st, u), stepsLost: u.stepsMax });   // 17.2a: eliminadas elegibles
      const flags = { night: kind === 'Night', protectiveOrPartly: tgt.terrain !== 'Open' && tgt.terrain !== 'Billiard Table', dugIn: tgt.posture === 'Dug In', crossFire: mods.mrCross, paralyzed: mods.mrPara, artyZone: mods.mrArty, p2plus: mods.p2plus };
      const mc = M.check(checkers, opts.bm || 0, A.brFlags(st, hex, flags), rollM); rep.moraleCheck = mc;
      rep.moraleEffect = S.applyMorale(st, map, hex, mc.result, opts.threats || users.map(u => u.hex), { side: tside });
    }
    // 24.5b: IG >=100mm atacan además UN objetivo Point del hex (Artillery Point Fire Table; rango máx 14, -1 a 8-14)
    { const AR_ = R ? require('./artillery.js') : root.ARTY, pts = S.stackAt(st, hex, tside).filter(t => t.steps > 0 && t.ty && t.ty.defense && t.ty.defense.target_class === 'Point');   // 24.5b/24.6b: el jugador elige un Point por cañón y todas las elecciones se hacen ANTES de disparar
      const igs = users.filter(u => u.group === 'IG' && mmOf(u) >= 100 && u.steps > 0 && A.dist(map, u.hex, hex) <= 14), sel = [];
      if (pts.length) for (const u of igs) for (let gun = 0; gun < (u.category === 'artillery_onmap' ? u.steps : 1); gun++) { let t = A.igPicker && pts.length > 1 ? A.igPicker(st, u.side, pts.slice(), u) : null; if (!t || !pts.includes(t)) t = pts.slice().sort((a, b) => (b.ty.defense.value - a.ty.defense.value) || (b.steps - a.steps))[0]; sel.push([u, t]); }
      for (const [u, pt] of sel) { if (pt.steps <= 0) continue; const d = A.dist(map, u.hex, hex);
        const k = AR_.pointKill({ fast: false, bad: false, targetMove: pt.mode === 'move', continuous: false, mm: mmOf(u), extra: d >= 8 ? -1 : 0 }, opts.rollP); (rep.igPoint = rep.igPoint || []).push({ uid: u.uid, target: pt.uid, sum: k.sum, modified: k.modified, kill: k.kill }); if (k.kill) removeSteps([pt], 1); } }
    if (!opts.overwatch && st.overwatch !== false && users[0].steps > 0 && users[0].hex) rep.ow = A.owCycle(st, map, users[0].side, users[0].hex, 'fire');     // 15.1b: OW Fire-based
    return Object.assign({ ok: true }, rep);
  };
  // ---- Point Fire (12.0): uids de P-firers; targetUids = P-/B-targets elegidos en el hex ----
  A.rangeCat = (R_, d) => d <= Math.ceil(R_ / 2) ? 'Close' : d <= R_ ? 'Nominal' : 'Long';
  A.firePoint = (st, map, uids, hex, targetUids, opts = {}) => {
    const users = [];
    for (const id of uids) { const u = st.units[id]; if (!u || !u.ty || !u.ty.fire || u.ty.fire.firer_class !== 'P') continue; const d = A.dist(map, u.hex, hex); if ((!opts.overwatch && !OP.canPFA(st, u)) || d > 2 * u.ty.fire.range || u.mode !== 'fire' || (u.status.fired && !opts.overwatch) || (u.status.pfa || 0) >= 3 || u.status.moved || u.status.paralyzed || u.steps <= 0 || (!opts.overwatch && ((u.status.modeChg && !u.status.modeChgImp) || (u.category === 'vehicle' && A.impUsed(u) >= 3)))) continue;   // 14.1g/14.1f
 if (!A.canSee(st, map, u.hex, hex)) continue; if (!A.los(u.hex, hex, map, {}).clear) continue; users.push({ u, d }); }
    if (!users.length) return { ok: false, why: 'ningún P-firer válido' };
    if (!opts.overwatch && st.active && users[0].u.side !== st.active) return { ok: false, why: '14.1: las PFAs sólo se hacen en la Action Phase del jugador activo' };
    if (!opts.overwatch) { const rj = A.sovVehicleFire(users.map(x => x.u), []); if (rj) return { ok: false, why: rj }; }   // GD'42 3.4a/b
    const side = users[0].u.side, tside = other(side);
    const tg = targetUids.map(id => st.units[id]).filter(t => t && t.hex === hex && t.side === tside && t.steps > 0 && t.ty && t.ty.defense && (t.ty.defense.target_class === 'Point' || t.ty.defense.target_class === 'B'));
    if (!tg.length) return { ok: false, why: 'objetivo no válido para Point Fire' };
    { const keep = users.filter(x => A.spotsHex(st, map, x.u, hex, tside)); if (!keep.length) return { ok: false, why: '7.1b: objetivo fuera del Spotting Range' }; users.length = 0; users.push(...keep); }   // 7.1b/14.1a: PFA sólo contra objetivos spotted
    const pSteps = users.reduce((s2, x) => s2 + x.u.steps, 0), pMin = Math.min(...users.map(x => x.u.ty.fire.strength));
    const pDef = Math.max(...tg.map(t => t.ty.defense.target_class === 'B' ? (/B-(\d)/.exec(t.ty.defense.label) || [0, 0])[1] * 1 : t.ty.defense.value));
    const cats = users.map(x => A.rangeCat(x.u.ty.fire.range, x.d)), order = ['Long', 'Nominal', 'Close'], cat = order.find(c => cats.includes(c));   // el que más favorece al defensor
    const posture = tg.some(t => t.mode === 'move') ? 'Move' : tg.every(t => t.status.dugIn) ? 'Dug In' : 'Fire';
    const kind = Cl.kind(st.turn);
    if (tg.some(x => ['Pio.632', 'Bau.22'].includes(x.battalion))) st.pioFree = true;   // GD'42 2.3
    const pfm = A.fireMods(st, map, users.map(x => x.u), hex, tg);   // 12.1d / tabla «Both»: Arty Attack Zone −2 y Smoke −1 si el firer o el objetivo están en ellos
    const rep = F.point(pSteps, pMin, pDef, { terrain: A.terrOf(st, map, hex), posture, spotted: true }, cat, Object.assign({ night: kind === 'Night' && !A.isIllum(st, map, hex), twilight: kind === 'Twilight', illuminated: kind === 'Night' && A.isIllum(st, map, hex), smoke: !!(XS.hasSmoke(st, hex, map) || pfm.smokeBoth) }, (({ crossFire, firerSuppressed, allSuppressed, roadMoving, artyZone }) => ({ crossFire, firerSuppressed, allSuppressed, roadMoving, artyZone }))(pfm)), opts.roll);
    if (!opts.overwatch) for (const x of users) x.u.status.pfa = (x.u.status.pfa || 0) + 1;   // 14.1c/d: hasta 3 PFA por fase, no marca Fired
    if (!rep.allowed) return { ok: false, why: 'diferencial de Point Fire no permitido' };
    rep.ok = true; rep.firers = users.map(x => x.u.uid); rep.killed = [];
    const owAfter = () => { if (!opts.overwatch && st.overwatch !== false && users[0].u.steps > 0 && users[0].u.hex) { const o_ = { pfa: true }; rep.ow = A.owCycle(st, map, users[0].u.side, users[0].u.hex, 'fire', o_); if (o_.vehSyrLog) rep.vehSyr = o_.vehSyrLog; } };   // 15.2h: los Vehicles que hacen SYR tras el Trigger quedan registrados (la SYR puede destruirlos: 17.4b/c, minas, Overwatch 15.3j)
    // 10.0h/12.2e: firer y defensor eligen alternadamente un paso objetivo, empezando el firer (A.pfPicker(st, side, cands, who) opcional; por defecto el firer elige el más valioso y el defensor el menos)
    let k = rep.kills, turn = 0; const val = t => (t.ty.defense && t.ty.defense.value) || 0;
    while (k > 0) { const cands = A.ccFireflyFilter(st, hex, tside, tg.filter(t => t.steps > 0)); if (!cands.length) break; const who = turn++ % 2 === 0 ? side : tside;
      let t = A.pfPicker ? A.pfPicker(st, who, cands.slice(), who === side ? 'firer' : 'defender') : null; if (!t || !cands.includes(t)) t = cands.slice().sort((a, b) => who === side ? val(b) - val(a) : val(a) - val(b))[0];
      removeSteps([t], 1); k--; rep.killed.push(t.uid); }
    owAfter();
    return rep;
  };
  // ---- Asalto (22.0) ----
  const SS = R ? require('./assault.js') : root.ASSAULT;
  const other = s => s === 'german' ? 'soviet' : 'german';
  const postureCell = (terrain, posture) => T.data.target_terrain_posture.rows[terrain][posture][0];
  // 11.3f: ¿el paso siguió el camino? (Jungle Trail de BR es opcional: si el terreno cuesta menos o el sendero está prohibido, no es «Road Moving»)
  A.stepFollowsRoad = (st, map, u, nb, to) => { if (!nb || !nb.roadType) return false; if (nb.roadType !== 'jtrail') return true; return !!MV.stepCost({ terrain: map.terrain(to), sideFeatures: nb.sideFeatures, roadType: 'jtrail', cls: cls(u), snow: st.snow, infantry: u.category === 'infantry', solidContours: nb.solidContours || 0 }).road; };
  A.entryCost = (st, map, u, hex) => { const n = map.neighbors(u.hex).find(x => x.id === hex); if (!n) return Infinity; return MV.stepCost({ terrain: map.terrain(hex), sideFeatures: n.sideFeatures, roadType: null, cls: cls(u), snow: st.snow, infantry: u.category === 'infantry', solidContours: n.solidContours || 0, allMA: Math.max(0, (u.ma || 0) - (u.mpUsed || 0)) }).cost; };
  // 22.0a: necesita MP suficientes para entrar (puede haber movido antes con MP restantes)
  // BR 3.4a: pelotón de infantería japonés ('german') que empieza su Action Phase adyacente a un hex EE.UU. sólo puede asaltar como PRIMERA acción; si deja de estar adyacente queda libre.
  A.brBanzaiLocked = (st, map, u) => { if (!(Cl.configId && Cl.configId() === 'br') || u.side !== 'german' || u.category !== 'infantry') return false; if (!(u.status.moved || u.status.fired)) return false;
    const adj = h => map.neighbors(h).some(n => Object.values(st.units).some(e => e.side === 'soviet' && e.hex === n.id && e.steps > 0 && !e.isMarker)); return adj(u.phaseHex === undefined ? u.hex : u.phaseHex) && adj(u.hex); };
  // BR 3.4b: los japoneses que inician un asalto permanecen en Move Mode durante todo el asalto (no pasan a Fire Mode en el paso 7).
  A.brBanzaiStay = (sd, attackerSide) => !!(Cl.configId && Cl.configId() === 'br' && sd === 'german' && attackerSide === 'german');
  A.assaultEligible = (st, map, u, hex) => !(u.mounted && u.mountedOn) && !A.brBanzaiLocked(st, map, u) && u.mode === 'move' && u.steps > 0 && OP.canInitiateAssault(st, u) && map.neighbors(u.hex).some(n => n.id === hex) && u.ma > 0 && (u.ma - (u.mpUsed || 0)) >= A.entryCost(st, map, u, hex) && !u.status.assaulted && !!(u.ty && (u.ty.fire || u.category === 'infantry'));
  // 16.0/16.1: SFA/Overwatch con AT Rolls (infantería en Fire Mode a <=1 hex), junto al fuego normal o sola (16.1g: sin Fired marker pero cuenta como SFA)
  const AT_DEC = ['none', 'before', 'after', 'only'];
  A.fireArea = (st, map, uids, hex, opts = {}) => {
    // 16.1a/b/g, 13.1b: elegibles ANTES del fuego normal (el Fired marker del propio SFA no los excluye; 16.1f orden libre)
    const us = opts.noAT ? [] : uids.map(i => st.units[i]).filter(u => u && u.hex && u.mode === 'fire' && u.category === 'infantry' && u.steps > 0 && !u.status.paralyzed && !u.mounted && !u.status.atSFA && A.dist(map, u.hex, hex) <= 1 && !u.status.moved && (opts.overwatch || (!u.status.fired && !u.status.modeChg && OP.canSFA(st, u))));
    // 16.1a: «No unit is ever required to make an AT Roll attack» y 16.1f: «AT Rolls may be resolved before or after Area Fires ... as desired by the firing player» => decisión del jugador: 'none' | 'before' | 'after' | 'only' (16.1g: SFA sólo de AT Rolls). Sin gancho = 'after' (comportamiento histórico).
    const canAT = us.length > 0 && A.atTargets(st, us[0].side, hex).length > 0;
    let dec = opts.at || (opts.atOnly ? 'only' : opts.noAT ? 'none' : null); if (!dec) dec = !canAT ? 'none' : (A.atDecider ? A.atDecider(st, map, us[0].side, us, hex, { overwatch: !!opts.overwatch }) : 'after'); if (!AT_DEC.includes(dec)) dec = 'after';
    let at = null; const doAT = () => { const a_ = A.atAttack(st, map, us[0].side, us, hex, {}); if (a_.rolls.length && !opts.overwatch) for (const u of us) u.status.atSFA = true; return a_.rolls.length ? a_ : null; };   // 16.1g/13.1b: cuenta como SFA (no mueve, no más SFAs) aunque sin Fired marker
    if (canAT && (dec === 'before' || dec === 'only')) at = doAT();
    const r = dec === 'only' ? null : A.fireArea0(st, map, uids, hex, opts);
    if (canAT && dec === 'after') at = doAT();
    if (!at) return r;
    if (r && r.ok) { r.atRolls = at; return r; }
    return { ok: true, atOnly: true, atRolls: at, kind: opts.overwatch ? 'overwatch' : 'sfa', colLabel: 'AT', result: 'AT Rolls: ' + at.kills + ' destruidos' };
  };
  // 22.0f: en Asalto/Overrun se ignoran los desplazamientos negativos que afectan por igual a ambos bandos (Night, Smoke, Attack Zone, ambos Suppressed...).
  // Los que sólo afectan a un bando SÍ se aplican a sus fuegos: «Firer: Any Suppressed or Paralyzed −2» y «Target: P-2+ target in hex −2» (Other Modifiers).
  // El «All Suppressed/Paralyzed» del objetivo no se aplica a rango 0 (nota 3) y Cross Fire no existe a rango 0.
  A.combatMods = (st, hex, side) => {
    const o = other(side), sa = S.stackAt(st, hex, side), sd = S.stackAt(st, hex, o);
    const supp = us => us.some(u => u.status.suppressed || u.status.paralyzed), p2 = us => us.some(u => u.category === 'vehicle' && u.steps > 0 && u.ty && u.ty.defense && u.ty.defense.target_class === 'Point' && u.ty.defense.value >= 2);
    const fsMine = supp(sa), fsTheirs = supp(sd), p2OnMyTarget = p2(sd), p2OnTheirTarget = p2(sa);
    return { firerSuppressed: fsMine && !fsTheirs, p2plus: p2OnMyTarget && !p2OnTheirTarget };
  };
  // Un fuego de un bando en el hex: todos los Area Fires consolidados (22.0h), rango 0.
  const sideFire0 = (st, map, side, hex, rep, tShift, ct, defer, noPara) => {
    const us = S.stackAt(st, hex, side).filter(u => !(u.group === 'Mtr') && !(noPara && u.status.paralyzed) && (!u.mountedOn || u.category === 'infantry') && u.ty && u.ty.fire && (u.category === 'infantry' || u.category === 'vehicle' || u.mode === 'fire'));
    if (!us.length) return null;
    const firers = us.map(u => A.firer(u, 0)).filter(Boolean); const tgtSide = other(side);
    const tgt = A.targetInfo(st, map, hex, tgtSide, firers.map(f => f.cls)); if (!tgt.steps) return null;
    const r = F.area(firers, tgt, Object.assign({ terrainOverride: tShift }, A.combatMods(st, hex, side)), rep.roll); r.side = side;
    const targets = S.stackAt(st, hex, tgtSide).filter(u => A.areaVulnerable(u, firers.map(f => f.cls))); A.brtMark(targets, r); const sp = F.areaLossSplit(r.steps);
    if (defer) { r.apply = () => { r.lost = removeArea(targets.filter(u => u.steps > 0), r.steps).lost.map(u => u.uid); }; return r; }
    r.lost = removeArea(targets, r.steps).lost.map(u => u.uid);
    return r;
  };
  // 22.0h/16.1b: en Asalto la infantería (incluso Paralyzed, no en Overrun) añade AT Rolls in-hex contra Vehicle/Carrier/B-target
  const sideFire = (st, map, side, hex, rep, tShift, ct, defer, noPara) => {
    const att = () => S.stackAt(st, hex, side).filter(u => u.category === 'infantry' && u.steps > 0 && !u.mounted);
    const canAT = !noPara && att().length > 0 && A.atTargets(st, side, hex).length > 0;
    // 16.1a/22.0h: las AT Rolls no son obligatorias y se hacen «in any order desired» respecto a Area y Point Fire: 'none' | 'before' | 'after' | 'only'. Sin gancho: comportamiento histórico (diferido = antes; inmediato = después).
    let dec = !canAT ? 'none' : (A.atDecider ? A.atDecider(st, map, side, att(), hex, { assault: true, defer: !!defer }) : (defer ? 'before' : 'after')); if (!AT_DEC.includes(dec)) dec = defer ? 'before' : 'after';
    let at0 = null; const run = () => { at0 = A.atAttack(st, map, side, att(), hex, { inHex: true }); return at0; };
    if (canAT && !defer && (dec === 'before' || dec === 'only')) run();
    let r = dec === 'only' ? null : sideFire0(st, map, side, hex, rep, tShift, ct, defer, noPara);
    if (!canAT || dec === 'none') return r;
    if (!r) r = { side, steps: 0, lost: [], noArea: true, apply: () => { }, };
    if (at0) { r.atRolls = at0; return r; }
    if (defer) { const ap = r.apply; r.apply = dec === 'after' ? () => { if (ap) ap(); r.atRolls = run(); } : () => { r.atRolls = run(); if (ap) ap(); }; return r; }
    r.atRolls = run(); return r; };
  const checkSide = (st, map, side, hex, r, ctx) => {
    const alive = S.stackAt(st, hex, side).filter(u => u.category !== 'vehicle'); if (!alive.length || !r || !r.morale) return null;
    const cks = alive.map(u => ({ printed: A.printedMorale(u) + GS.bmOf(st, u) + (OP.moraleFlag(st, u) ? 2 : 0), stepsLost: u.stepsMax - u.steps }));
    const mc = M.check(cks, 0, A.brFlags(st, hex, { night: ctx.night, protectiveOrPartly: ctx.protective, paralyzed: alive.some(u => u.status.paralyzed), artyZone: A.inArtyZone(st, map, hex), dugIn: alive.some(u => u.status.dugIn) }), undefined);   // 17.2
    const eff = S.applyMorale(st, map, hex, mc.result, [hex], { side, fromAssault: true, initiator: !!ctx.attSide && ctx.attSide === side }); return { mc, eff };
  };
  // 22.0 pasos 4 y 5 (también Overrun, 23.0): Attack Zone y Minefield atacan al stack que entra. Devuelve las unidades que siguen en el hex y si quedó Suppressed/Paralyzed/SYR/eliminado.
  const entryHazards = (st, map, entered, hex, side, night, terr, log) => {
    if (st.arty && st.arty.cont && st.arty.cont.length && entered[0]) { const b = (R ? require('./artmission.js') : root.ARTMISSION).entering(st, map, entered[0].uid, hex, {}); if (b) log.push({ step: 'barrage', b }); }
    const mn = st.mines && st.mines[hex];
    if (mn && entered.some(x => x.steps > 0 && x.hex === hex)) { const ML = R ? require('./mines.js') : root.GDMines;   // paso 5: el Minefield ataca aunque haya Breach (22.0)
      const stk = entered.filter(x => x.steps > 0 && x.hex === hex && x.category !== 'vehicle'), tot = stk.reduce((a, x) => a + x.steps, 0), sm = tot >= 10 ? 1 : tot >= 6 ? 0 : tot >= 3 ? -1 : -2;
      if (stk.length) { const r = ML.attackFoot(sm); const e = { step: 'mines', r }; log.push(e); const ms = /^-(\d+) step/.exec(r.result || ''); if (ms) removeArea(stk, +ms[1]);
        if (r.result && r.result !== 'No Effect' && S.stackAt(st, hex, side).some(x => x.category !== 'vehicle')) e.morale = checkSide(st, map, side, hex, { morale: true }, { night, protective: terr !== 'Open' }); }   // TCS 11.0: Morale Check ante cualquier resultado que no sea «No Effect»
      for (const x of entered) if (x.category === 'vehicle' && x.steps > 0 && x.hex === hex) { let k = 0; for (let i = 0; i < x.steps; i++) if (ML.attackVehicleStep().kill) k++; if (k) removeSteps([x], k); log.push({ step: 'mines', veh: true, killed: k }); } }
    const left = entered.filter(x => x.steps > 0 && x.hex === hex);
    return { left, ended: !left.length || left.some(x => x.status.suppressed || x.status.paralyzed) || left.length < entered.filter(x => x.steps > 0).length };
  };
  // 15.2f/15.3b: Final Overwatch: Fired no impide disparar (salvo Mortar, 24.3b) y el marcador Fired NO se pierde ni se pone (15.3k)
  A.finalOW = (st, map, ids, origin, tgtHex) => { const use = ids.filter(i => !(st.units[i].group === 'Mtr' && st.units[i].status.fired)); if (!use.length) return null; if (A.owChooseFinal && !A.owChooseFinal(st, map, st.units[use[0]].side, origin, use.map(i => st.units[i]))) return null; /* 15.0: el Overwatch es voluntario (también el Final) */ const saved = use.map(i => [i, st.units[i].status.fired]); for (const i of use) st.units[i].status.fired = false; // 15.2f: el no-fasante puede, a su discreción, usar el terreno del lado de hex cruzado (origin → tgtHex) en vez del del hex Trigger para la Fire Table y las Morale Checks
    let useHs = false, hs = null; if (tgtHex) { hs = A.hexsideTerrain(map, origin, tgtHex); const hc = A.terrainClass(map.terrain(origin)); if (hs && PROT[hs] < PROT[hc]) useHs = !!(A.owHexside && A.owHexside(st, map, st.units[use[0]].side, origin, tgtHex, hc, hs, use.map(i => st.units[i]))); }
    let r; if (useHs) st.owTerr = { hex: origin, cls: hs }; try { r = A.fireArea(st, map, use, origin, { overwatch: true, noFired: true }); } finally { st.owTerr = null; for (const [i, f] of saved) { const u = st.units[i]; if (u) u.status.fired = f; } } if (r && useHs) r.hexside = hs; return r; };
  A.assault = (st, map, uids, hex, opts = {}) => {
    const atk = uids.map(id => st.units[id]).filter(u => A.assaultEligible(st, map, u, hex)); const log = [];
    if (!atk.length) return { ok: false, why: 'ninguna unidad puede asaltar' };
    if (atk.length > 1) { const keep = atk.filter(u => u.phaseHex === undefined || u.phaseHex === u.hex); if (keep.length !== atk.length) { atk.length = 0; atk.push(...keep); } }   // 20.0h: sólo el stack existente desde el inicio de la Action Phase
    if (!atk.length) return { ok: false, why: '20.0h: el stack debe existir desde el inicio de la Action Phase' };
    const side = atk[0].side, dside = other(side), origin = atk[0].hex;
    const def = S.stackAt(st, hex, dside).slice(); if (!def.length) return { ok: false, why: 'hex sin defensores' };
    if (atk.some(u => u.hex !== origin)) return { ok: false, why: 'la pila debe estar en un solo hex' };
    // 2: Final Overwatch de los defensores (no Suppressed/Paralyzed)
    const ow = def.filter(u => !u.status.suppressed && !u.status.paralyzed && u.ty && u.ty.fire && u.mode === 'fire').map(u => u.uid);
    // 22.0 paso 2: a su elección el defensor hace un SYR voluntario en lugar del Final Overwatch (Suppressed/Paralyzed se quedan)
    const wantSYR = opts.defSYR !== undefined ? opts.defSYR : (A.defSYRDecider ? A.defSYRDecider(st, map, dside, def, atk, hex) : false);
    if (wantSYR && def.some(u => !u.status.suppressed && !u.status.paralyzed && u.ma)) { const r = S.syr(st, map, hex, [origin], { side: dside, forced: false }); log.push({ step: 'defSYR', r }); }
    else if (ow.length) { const r = A.finalOW(st, map, ow, origin, hex); log.push({ step: 'overwatch', r }); }
    const stillAtk = atk.filter(u => u.steps > 0 && u.hex === origin && !u.status.suppressed && !u.status.paralyzed);
    if (!stillAtk.length) return { ok: true, outcome: 'repelled', log };
    // 3: entra; se quita Suppressed (no Paralyzed) a los defensores
    for (const u of stillAtk) { u.mpUsed = (u.mpUsed || 0) + A.entryCost(st, map, { ...u, hex: origin }, hex); u.hex = hex; u.status.moved = true; u.assaulted = true; }
    try { (R ? require('./deploy.js') : root.GDDeploy).enforce(st, { onlyHex: hex }); } catch (e) { /* sin módulo de despliegue */ }   // 5.0: los límites de apilamiento se aplican durante la ejecución de Asaltos y Overruns (cada bando cuenta aparte)
    for (const u of S.stackAt(st, hex, dside)) u.status.suppressed = false;
    const kind = Cl.kind(st.turn), night = kind === 'Night', terr = A.terrainClass(map.terrain(hex));
    // 4: Attack Zone del Artillery / 5: minas (22.0): si el atacante queda Suppressed/Paralyzed/SYR o eliminado, el Asalto termina y vuelve a su hex de origen
    // 22.0 paso 5 (última frase): «If all defending units retreated in step 2, skip to step 7» → si el defensor huyó entero en el paso 2 no hay pasos 4 y 5 (ni 6)
    if (S.stackAt(st, hex, dside).length) { const hz = entryHazards(st, map, stillAtk.slice(), hex, side, night, terr, log); if (hz.ended) { for (const x of hz.left) x.hex = origin; return { ok: true, outcome: 'repelled', log }; } }
    // 6-7: rondas
    let rounds = 0;
    while (rounds++ < 200) {   // 22.0 paso 7: sin tope en el libro; 200 sólo como salvaguarda de bucle
      const aS = S.stackAt(st, hex, side), dS = S.stackAt(st, hex, dside);
      if (!aS.length || !dS.length) break;
      const aSupp = aS.some(u => u.status.suppressed || u.status.paralyzed), dSupp = dS.some(u => u.status.suppressed || u.status.paralyzed);
      const order = SS.fireOrder(aSupp, dSupp);
      const posOf = us => us.some(u => u.mode === 'move') ? 'Move' : us.every(u => u.status.dugIn) ? 'Dug In' : 'Fire';   // 11.3b: postura menos favorable al defensor (en ambos bandos)
      const tA = postureCell(terr, posOf(aS)), tD = postureCell(terr, posOf(dS));
      const c = SS.cancelTerrain(Math.min(tA, 0), Math.min(tD, 0)); const shiftOnAtk = tA >= 0 ? tA : c.attacker, shiftOnDef = tD >= 0 ? tD : c.defender;
      const ctx = { night, protective: terr !== 'Open', attSide: side };
      const doA = () => sideFire(st, map, side, hex, {}, shiftOnDef), doD = () => sideFire(st, map, dside, hex, {}, shiftOnAtk);
      let ra, rd;
      if (order === 'attacker') { ra = doA(); const ca = checkSide(st, map, dside, hex, ra, ctx); rd = S.stackAt(st, hex, dside).length ? doD() : null; const cd = checkSide(st, map, side, hex, rd, ctx); log.push({ round: rounds, order, ra, rd, ca, cd }); }
      else if (order === 'defender') { rd = doD(); const cd = checkSide(st, map, side, hex, rd, ctx); ra = S.stackAt(st, hex, side).length ? doA() : null; const ca = checkSide(st, map, dside, hex, ra, ctx); log.push({ round: rounds, order, ra, rd, ca, cd }); }
      else { ra = sideFire(st, map, side, hex, {}, shiftOnDef, null, true); rd = sideFire(st, map, dside, hex, {}, shiftOnAtk, null, true); if (ra) ra.apply(); if (rd) rd.apply();   // 22.0 paso 6: fuego simultáneo
        const cd = checkSide(st, map, side, hex, rd, ctx); const a2 = S.stackAt(st, hex, side).length; const ca = a2 ? checkSide(st, map, dside, hex, ra, ctx) : null; log.push({ round: rounds, order, ra, rd, ca, cd }); }
      { const vf = A.resolveVMFails(st, map, [hex]); if (vf.length) log.push({ step: 'vmSYR', vf }); }
      // 22.0 paso 7: entre rondas desmontar / pasar a Fire Mode, decide primero el atacante (decisión del jugador; IA: autoaprendida)
      if (A.assaultStep7) for (const sd of [side, dside]) { const stk = S.stackAt(st, hex, sd); if (!stk.length || !S.stackAt(st, hex, other(sd)).length) continue; const ch = A.assaultStep7(st, map, sd, hex, stk) || {};
        const did = []; if (ch.dismount) for (const u of stk.slice()) if (u.mounted) { const r = A.dismount(st, u.uid); if (r && r.ok) did.push(['dismount', u.uid]); }
        if (ch.fire && !A.brBanzaiStay(sd, side)) for (const u of S.stackAt(st, hex, sd)) if (u.mode === 'move' && !u.mounted && u.ty && u.ty.fire && A.setMode(st, u.uid, 'fire')) did.push(['fire', u.uid]);
        if (did.length) log.push({ step: 'step7', side: sd, did }); }   // 22.0k: SYR inmediata de formaciones con Vehicle Morale fallido; el Asalto continúa con los demás
    }
    const aLeft = S.stackAt(st, hex, side).length, dLeft = S.stackAt(st, hex, dside).length;
    const outcome = aLeft && !dLeft ? 'attacker' : dLeft && !aLeft ? 'defender' : 'draw';
    for (const u of S.stackAt(st, hex, side)) u.status.assaulted = true;
    // Empate tras el tope de rondas: dos bandos no pueden quedar en el mismo hex (5.1) -> el atacante, que entró, se retira al hex de origen suppressed.
    if (outcome === 'draw') for (const u of S.stackAt(st, hex, side)) { u.hex = origin; u.status.suppressed = true; u.status.moved = true; }
    return { ok: true, outcome, rounds: rounds - 1, log };
  };
  // ---- Overrun (23.0): una ronda; los vehículos atraviesan y salen ----
  A.overrun = (st, map, uids, hex, exitHex, opts = {}) => {
    const AT = R ? require('./atroll.js') : root.ATROLL;
    const veh = uids.map(id => st.units[id]).filter(u => u && u.mode === 'move' && u.steps > 0 && !u.status.paralyzed && (u.category === 'vehicle' || u.category === 'carrier' || u.mounted) && OP.canInitiateAssault(st, u) && u.ma && map.neighbors(u.hex).some(n => n.id === hex));
    for (let i = veh.length - 1; i >= 0; i--) { const u = veh[i]; if (u.mounted && u.mountedOn && !veh.some(c => c.uid === u.mountedOn.uid)) veh.splice(i, 1); }   // 23.0a: los pasajeros van (y disparan) con su Carrier; solos no inician un Overrun
    if (veh.length > 1) { const keep = veh.filter(u => u.phaseHex === undefined || u.phaseHex === u.hex); veh.length = 0; veh.push(...keep); }   // 20.0h
    if (!veh.length) return { ok: false, why: 'sin vehículos elegibles' };
    const side = veh[0].side, dside = other(side), origin = veh[0].hex, log = [];
    const def = S.stackAt(st, hex, dside); if (!def.length) return { ok: false, why: 'hex sin defensores' };
    // coste de entrada <=3 (23.0b) y MP para entrar y salir
    const stepC = (from, toId) => { const n = map.neighbors(from).find(x => x.id === toId); if (!n) return Infinity; return Math.max(...veh.map(v => MV.stepCost({ terrain: map.terrain(toId), sideFeatures: n.sideFeatures, roadType: n.roadType, cls: v.moveClass || 'tracked', snow: st.snow, infantry: false, solidContours: n.solidContours || 0 }).cost)); };   // 23.0b: coste para la pila = el del integrante más caro
    const cin = stepC(origin, hex) + A.entryExtra(st, map, veh[0], hex), cout = stepC(hex, exitHex) + A.entryExtra(st, map, veh[0], exitHex);   // 23.0b: el coste de entrada incluye Minefield/Smoke
    const ok = SS.canOverrun(cin, cout, Math.min(...veh.map(u => A.impUsed(u) > 0 ? A.impBudget(u, 'rest') : u.ma - (u.mpUsed || 0))));   // 23.0a/h/j: MP restantes
    if (!ok) return { ok: false, why: 'MP insuficientes o coste de entrada > 3' };
    if (S.stackAt(st, exitHex).some(u => u.side === dside)) return { ok: false, why: 'hex de salida ocupado por el enemigo' };
    // 2: Final Overwatch (23.0f: sin SYR voluntaria)
    const ow = def.filter(u => !u.status.suppressed && !u.status.paralyzed && u.ty && u.ty.fire && u.mode === 'fire').map(u => u.uid);
    if (ow.length) log.push({ step: 'overwatch', r: A.finalOW(st, map, ow, origin, hex) });
    let atk = veh.filter(u => u.steps > 0 && u.hex === origin && !u.status.suppressed && !u.status.paralyzed);
    if (!atk.length) return { ok: true, outcome: 'repelled', log };
    for (const u of atk) { u.hex = hex; }
    try { (R ? require('./deploy.js') : root.GDDeploy).enforce(st, { onlyHex: hex }); } catch (e) { /* sin módulo de despliegue */ }   // 5.0: ídem en el Overrun
    { const kind0 = Cl.kind(st.turn); const hz = entryHazards(st, map, atk.slice(), hex, side, kind0 === 'Night', A.terrainClass(map.terrain(hex)), log); if (hz.ended) { for (const x of hz.left) x.hex = origin; return { ok: true, outcome: 'repelled', log }; } atk = hz.left; }   // 23.0: pasos 4 y 5 del Asalto
    // fuego simultáneo: terreno normal (23.0c); infantería defensora hace AT Rolls (16.0)
    const kind = Cl.kind(st.turn), night = kind === 'Night', terr = A.terrainClass(map.terrain(hex));
    const atkFire = sideFire(st, map, side, hex, {}, undefined, null, true, true), dFire = sideFire(st, map, dside, hex, {}, undefined, null, true, true);   // 23.0: fuego simultáneo
    const defInf = S.stackAt(st, hex, dside).filter(u => u.category === 'infantry' && !u.status.paralyzed); const atRolls = [];   // 23.0e/17.5a: Paralyzed no hace AT Rolls
    const vTg = () => S.stackAt(st, hex, side).filter(u => u.steps > 0 && (u.category === 'vehicle' || u.category === 'carrier') || u.ty && u.ty.defense && u.ty.defense.target_class === 'B');
    const defOwners = defInf.flatMap(u => Array(u.steps).fill(u)); let rolls = AT.maxRolls(defInf.reduce((s2, u) => s2 + u.steps, 0), vTg().reduce((s2, u) => s2 + u.steps, 0));
    for (let i = 0; i < rolls; i++) { const tgt = vTg(); if (!tgt.length) break; const r = AT.roll(terr === 'Protective' ? 'Protective' : terr === 'Partly Protective' ? 'Partly Protective' : 'Open', true, A.atFlags(st, map, hex, dside, defInf, tgt[0])); atRolls.push(r); if (r.kill) removeSteps([tgt[0]], 1); if (r.attackerStepLost) { const ow = defOwners[i]; if (ow && ow.steps > 0) removeSteps([ow], 1); } }
    if (atkFire) atkFire.apply(); if (dFire) dFire.apply();
    log.push({ step: 'fire', atkFire, dFire, atRolls });
    const ctx = { night, protective: terr !== 'Open', attSide: side };
    const cd = checkSide(st, map, side, hex, dFire, ctx); const aLeft = S.stackAt(st, hex, side).length;
    const ca = aLeft ? checkSide(st, map, dside, hex, atkFire, ctx) : null;
    // salida: los supervivientes que no hicieron SYR/Supresión pasan al hex de salida (23.0h/i)
    const outs = S.stackAt(st, hex, side).filter(u => !u.status.suppressed && !u.status.paralyzed);
    for (const u of outs) { u.hex = exitHex; u.mpUsed = (u.mpUsed || 0) + cin + cout; u.status.moved = (u.ma - u.mpUsed) < 1; }   // 23.0h: puede seguir moviendo con los MP restantes
    if (outs.length && st.overwatch !== false && !opts.consecutive) { const ow2 = A.owCycle(st, map, side, exitHex, 'move', { from: hex, movedUid: outs[0].uid });   // 23.0k: Overrun consecutivo sin Trigger
 if (ow2) log.push({ step: 'exit-overwatch', r: ow2 });   // 23.0i: Movement Trigger al salir
    }
    for (const u of S.stackAt(st, hex, side)) { u.mpUsed = (u.mpUsed || 0) + cin; u.status.moved = true; }
    const dLeft = S.stackAt(st, hex, dside).length;
    // 22.0 «Every Assault combat must end with one side or the other alone in the target hex»: los atacantes Suppressed/Paralyzed que no pueden salir regresan al hex de origen
    if (dLeft) for (const u of S.stackAt(st, hex, side)) u.hex = origin;
    return { ok: true, outcome: dLeft ? 'defender-holds' : 'cleared', exited: outs.map(u => u.uid), log, cd, ca };
  };
  // 17.4 (1): SYR VOLUNTARIA «in lieu of performing normal movement during the owning player's Action Phase (all eligible units)»: toda unidad del hex que no esté Suppressed/Paralyzed participa y las demás se quedan atrás; la pila retrocede 3 hexes (6 si sólo Vehicles/Carriers) al hex opuesto a la acción enemiga (aquí: los enemigos más cercanos) y aplica los pasos 4-6.
  // No puede haber movido, hecho un SFA ni disparado antes (sustituye al movimiento); tras ella no hay movimiento normal en la fase (20.0a, status.syrMoved).
  A.voluntarySYR = (st, map, hex, side, opts = {}) => {
    if (st.active && side !== st.active) return { ok: false, why: '17.4: la SYR voluntaria se hace en la Action Phase del propio jugador' };
    const stk = S.stackAt(st, hex, side).filter(u => u.steps > 0), el = stk.filter(u => !u.status.suppressed && !u.status.paralyzed); if (!el.length) return { ok: false, why: '17.4: ninguna unidad elegible (los Suppressed/Paralyzed se quedan atrás)' };
    if (el.some(u => u.status.moved || u.status.atSFA || u.status.fired || u.status.syrMoved || (u.mpUsed || 0) > 0 || u.status.assaulted)) return { ok: false, why: '17.4: la SYR voluntaria sustituye al movimiento normal: ninguna unidad del hex puede haberse movido ni haber disparado ya' };
    let threats = opts.threats; if (!threats) { const foes = Object.values(st.units).filter(x => x.side !== side && x.hex && x.steps > 0 && !x.isMarker); let dmin = Infinity; for (const f of foes) dmin = Math.min(dmin, A.dist(map, hex, f.hex, 30)); threats = dmin === Infinity ? [] : [...new Set(foes.filter(f => A.dist(map, hex, f.hex, 30) === dmin).map(f => f.hex))]; }
    const r = S.syr(st, map, hex, threats, { side, forced: false }); return { ok: true, r, threats };
  };
  A.endActionPhase = (st, side) => { st.sfaHex = {}; st.commUsed = {}; st.owImp = {}; st.recovered = {}; try { (R ? require('./deploy.js') : root.GDDeploy).enforce(st); } catch (e) { /* sin módulo de despliegue */ } try { A.bridgeWatch(st, R ? require('./victory.js') : root.GDVictory); } catch (e) { /* sin datos de puentes */ } if (side === 'soviet') { try { A.bridgeTick(st, R ? require('./victory.js') : root.GDVictory); } catch (e) { /* sin datos de puentes */ } } for (const u of Object.values(st.units)) if (u.side === side) { delete u.status.moved; delete u.status.roadMoving; delete u.status.pfa; delete u.status.modeChg; delete u.status.assaulted; delete u.status.asSup; delete u.status.commissarUsed; delete u.status.syrMoved; delete u.status.impMoved; delete u.status.modeChgImp; u.imp = 0; u.mpUsed = 0; }
    const foe = other(side); for (const x of Object.values(st.units)) if (x.side === foe) x.phaseHex = x.hex; };   // 24.3c / 2.0 Action Phase 2): el humo/Illum de Mortero/IG se retira al empezar la Action Phase de su dueño (G.nextPhase), no al acabar la del rival
  A.startTurn = st => { st.sfaHex = {}; st.commUsed = {}; for (const x of Object.values(st.units)) x.phaseHex = x.hex; for (const u of Object.values(st.units)) delete u.status.impKind; for (const u of Object.values(st.units)) { u.firedLast = !!(u.status.fired || u.status.atSFA); delete u.status.brtHit; delete u.status.moved; delete u.status.roadMoving; delete u.status.pfa; delete u.status.modeChg; delete u.status.assaulted; delete u.status.asSup; delete u.status.commissarUsed; delete u.status.impMoved; delete u.status.modeChgImp; u.imp = 0; u.mpUsed = 0; } st.recovered = {}; st.owImp = {}; XS.cleanup(st); };   // (Fired/atSFA: se retiran al empezar la Action Phase de su dueño, G.nextPhase)   // 19.2 Clean Up
  // 22.0k/23.0: los Vehicle Morale fallidos por pérdidas en Asalto/Overrun se resuelven al terminar
  let asDepth = 0;   // profundidad de Asalto/Overrun en curso: dentro, el Vehicle Morale fallido provoca SYR (22.0k); fuera, sólo 17.8c
  for (const nm of ['assault', 'overrun']) { const f = A[nm]; if (f) A[nm] = (st, map, uids, hex, ...rest) => { asDepth++; let r; try { r = f(st, map, uids, hex, ...rest); } finally { asDepth--; } A.resolveVMFails(st, map, [hex]); return r; }; }
  // 17.8c «immediately»: tras cualquier fuego (Area/Point) la formación con Vehicle Morale fallido pasa ya a Unassigned (antes quedaba pendiente hasta el siguiente Asalto/Point Fire de la UI)
  // (misma regla para toda acción pública que pueda quitar pasos a Vehicles: Movimiento y Overwatch/minas/SYR, Recuperación, desmontar/montar, brechas, humo, SYR voluntaria)
  for (const nm of ['fireArea', 'firePoint', 'move', 'moveStack', 'breach', 'indirectSmoke', 'voluntarySYR', 'recoverStack', 'mount', 'dismount', 'endActionPhase', 'startTurn']) { const f = A[nm]; if (f) A[nm] = (st, ...rest) => { const r = f(st, ...rest); if (!asDepth && st && st.vmFails && st.vmFails.length) A.resolveVMFails(st, ['mount', 'dismount', 'endActionPhase', 'startTurn'].includes(nm) ? null : rest[0], [], { syr: false }); return r; }; }
  // Registro de eventos visibles (para cámara guiada y repetición): A.rec = [] activa la grabación.
  A.rec = null;
  { const ev = e => { if (A.rec) A.rec.push(e); };
    const om = A.move; A.move = (st, map, uid, hex, ...r) => { const i = A.rec ? A.rec.length : 0, u = st.units[uid], from = u && u.hex, res = om(st, map, uid, hex, ...r); if (A.rec && res && from && from !== hex) A.rec.splice(i, 0, { k: 'move', uid, side: u.side, from, to: u.hex || hex }); return res; };
    for (const [nm, k] of [['fireArea', 'fire'], ['firePoint', 'fire'], ['assault', 'assault'], ['overrun', 'assault']]) { const f = A[nm]; if (f) A[nm] = (st, map, uids, hex, ...r) => { if (A.rec) { const fr = [...new Set((uids || []).map(i => st.units[i] && st.units[i].hex).filter(Boolean))]; if (fr.length) ev({ k, from: fr, to: hex, side: (st.units[uids[0]] || {}).side }); } return f(st, map, uids, hex, ...r); }; } }
  // 24.1 / 22.0 / 23.0: los transportados van siempre con su Carrier (también si éste asalta, hace Overrun o se retira): el hex de los pasajeros sigue al del transportador
  for (const nm of ['assault', 'overrun']) { const o = A[nm]; A[nm] = (st, ...a) => { const mp0 = {}; for (const p of Object.values(st.units)) if (p.mounted && p.mountedOn && p.steps > 0) { const c = st.units[p.mountedOn.uid]; if (c) mp0[c.uid] = c.mpUsed || 0; } const r = o(st, ...a); for (const p of Object.values(st.units)) if (p.mounted && p.mountedOn && p.steps > 0) { const c = st.units[p.mountedOn.uid]; if (c && c.steps > 0 && c.hex) { p.hex = c.hex; const d = (c.mpUsed || 0) - (mp0[c.uid] || 0); if (d > 0 && c.ma > 0) p.mpUsed = Math.min(p.ma || 0, (p.mpUsed || 0) + (p.ma || 0) * d / c.ma); } } return r; }; }   /* 24.1: los pasajeros gastan MP en proporción al MA del Carrier también en Assault/Overrun */
  S.afterLoss = (st, u, n0) => { if (u.category === 'vehicle' || u.category === 'carrier') { A.carrierLoss(st, u, n0); A.enforceCarry(st, u); } };   // 10.0g: los pasajeros siguen la suerte del transportador
  if (typeof module !== 'undefined') module.exports = A; else root.GDActions = A;
})(typeof self !== 'undefined' ? self : this);
