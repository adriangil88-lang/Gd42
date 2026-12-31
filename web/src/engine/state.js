// Estado de partida: instancias de unidades, carga de escenario, reloj y bucle de turno (TCS 2.0 secuencia, GD'42 4.x).
(function (root) {
  const T = (typeof require !== 'undefined') ? require('./tables.js') : root.TCS;
  const K = (typeof require !== 'undefined') ? require('./clock.js') : root.CLOCK;
  const G = {};
  // Fases del turno (TCS 2.0): Mando -> Aire y Artillería -> Acción 1 -> Acción 2 -> Limpieza.
  G.PHASES = ['command', 'airArty', 'action1', 'action2', 'cleanup'];
  G.SIDES = ['german', 'soviet'];
  G.other = s => s === 'german' ? 'soviet' : 'german';

  // Crea una instancia de unidad a partir del roster + tipo.
  G.makeUnit = (r, types) => {
    const ty = (types && types[r.type_key]) || {};
    return {
      uid: r.uid, name: r.name, side: r.side, type: r.type_key, group: r.group, category: r.category,
      formation: r.formation_key, company: r.company, battalion: r.battalion, moraleGroup: r.morale_group, moraleKind: r.morale_kind,
      isMarker: !!r.is_marker, battery: r.battery || null,
      steps: r.steps_max, stepsMax: r.steps_max,
      hex: null, offmap: false, mode: 'fire', status: {}, // status: suppressed, paralyzed, dugIn, moved, fired, spotted…
      integrated: !!(ty.move && ty.move.ma_vehicle), ma: ty.move ? ty.move.ma : null, moveClass: ty.move ? ty.move.move_class : null, ty,
      uncertain: r.uncertain || null
    };
  };

  // Índice de batallones/formaciones para el moral de batallón.
  G.moraleGroups = units => {
    const m = {};
    for (const u of Object.values(units)) if (u.moraleGroup) (m[u.moraleGroup] = m[u.moraleGroup] || []).push(u.uid);
    return m;
  };

  // Refuerzos terrestres por escenario. GD'42 1.5 «In a campaign game, both sides receive reinforcements per their respective Order of Arrival Table»: sólo la campaña (Last Turn: Variable) usa la tabla completa.
  // Un escenario suelto recibe únicamente (a) las unidades que su propio Set up dice que «enter per the Reinforcement Table» (líneas de despliegue de roster) y (b) lo que su apartado «Reinforcements:» enumera (4.6 / 4.8 / 4.9); siempre dentro de [First Turn, Last Turn].
  G.SCN_REINF = { '5.7': [{ side: 'german', area: 'Z345', day: '8 Jun', times: ['0300', '0500', '0800', '1000', '1200', '1600', '1800'] }, { side: 'german', area: 'Z345', day: '10 Jun', times: ['0100'] }], '4.6': [{ side: 'german', area: 'SE', day: '30 Nov' }], '4.8': [{ side: 'german', area: 'NE', day: '1 Dec', times: ['1200', '1420'] }], '4.9': [{ side: 'german', area: 'SE', day: '1 Dec', from: '1200', to: '1320' }] };
  G.scenarioArrivals = (sc, id, roster) => {
    const all = roster.arrivals || []; if (!/^\d{4}\b/.test(String(sc.last))) return all;
    const own = new Set(); for (const sd of G.SIDES) for (const l of ((sc[sd] || {}).units || [])) for (const u of l.uids) own.add(u);
    const key = (d, t) => { const [n, m] = String(d).split(' '); return ((m === 'Dec' ? 30 : 0) + (+n)) * 10000 + (+t); };
    const f = sc.first.split(' '), l = sc.last.split(' '), lo = key(f.slice(1).join(' '), f[0]), hi = key(l.slice(1).join(' '), l[0]);
    return all.filter(a => { const k = key(a.date, a.time); if (k < lo || k > hi) return false; if (a.uids.some(u => own.has(u))) return true;
      return (G.SCN_REINF[id] || []).some(r => r.side === a.side && String(a.area).replace('*', '') === r.area && a.date === r.day && (!r.times || r.times.includes(a.time)) && (!r.from || (a.time >= r.from && a.time <= r.to))); });
  };
  // ---- GD'42 1.5b: bajas de Set up a elección del dueño ----
  // Etiqueta de tipo del texto («Inf», «MG», «T-34s», «AT»…): la «s» final es plural. «Inf» = infantería (incluye SMG, no MG).
  G.lossMatch = (u, label) => { if (label === '*') return !u.isMarker; const t = String(label).replace(/s$/, ''); return u.group === label || u.weapon === label || u.group === t || u.weapon === t; };
  // Reparto por defecto (IA «concentrada» / respaldo): quita pasos empezando por las últimas unidades de la línea (comportamiento histórico del motor).
  G.setupLossDefault = (orig, uids, n) => { const plan = {}; for (const id of uids.slice().reverse()) { const k = Math.min(n, orig[id]); if (k > 0) { plan[id] = k; n -= k; } } return plan; };
  // Reparto «parejo» (27.1e como política de la IA): un paso cada vez a la unidad con más pasos restantes.
  G.setupLossSpread = (orig, uids, n) => { const left = Object.assign({}, orig), plan = {}; while (n > 0) { const id = uids.slice().sort((a, b) => left[b] - left[a])[0]; if (!id || left[id] <= 0) break; left[id]--; plan[id] = (plan[id] || 0) + 1; n--; } return plan; };
  // Valida un reparto: suma = n, enteros, ≤ pasos originales, sólo unidades de la selección.
  G.setupLossCheck = (e, plan) => { let t = 0; for (const [id, k] of Object.entries(plan || {})) { if (!e.uids.includes(id)) return 'unidad ajena a la selección (1.5b)'; if (!Number.isInteger(k) || k < 0 || k > e.orig[id]) return 'bajas inválidas en ' + id; t += k; } return t === e.n ? null : 'deben quitarse exactamente ' + e.n + ' pasos (1.5b), no ' + t; };
  // Aplica el reparto: ajusta pasos y reconstruye las listas de despliegue (una unidad a 0 pasos no entra en el juego ni cuenta para Battalion/Vehicle Morale, 1.5b).
  G.setupLossSet = (st, id, plan, mk) => { const e = (st.setupLoss || []).find(x => x.id === id); if (!e) return { ok: false, why: 'sin esa baja de Set up' }; const why = G.setupLossCheck(e, plan); if (why) return { ok: false, why };
    e.plan = {}; for (const [u, k] of Object.entries(plan)) if (k) e.plan[u] = k; const line = st.deploy[e.side][e.dep];
    for (const uid of e.uids) { const u = st.units[uid] || mk(uid); u.steps = e.orig[uid] - (e.plan[uid] || 0); if (u.steps > 0) { st.units[uid] = u; if (line && !line.uids.includes(uid)) line.uids.push(uid); } else { delete st.units[uid]; if (line) line.uids = line.uids.filter(x => x !== uid); } }
    if (line) { const order = e.order || []; if (order.length) line.uids.sort((a, b) => order.indexOf(a) - order.indexOf(b)); }
    G.initMorale(st);   // 1.5b: las unidades eliminadas en el Set up no cuentan para Vehicle Morale (el total de pasos del formación se recalcula con las unidades que quedan)
    return { ok: true }; };
  G.setupLossPending = st => (st.setupLoss || []).filter(e => !e.done);
  G.setupLossClose = st => { delete st.setupLoss; };
  // Carga un escenario: devuelve el estado inicial. Las posiciones las coloca el jugador (deploy) salvo que 'placement' las fije.
  G.newGame = (roster, types, scenarioId, opts = {}) => {
    const sc = roster.scenarios[scenarioId]; if (!sc) throw new Error('Escenario desconocido ' + scenarioId);
    const all = {}; for (const r of roster.units) all[r.uid] = G.makeUnit(r, types);
    const units = {}, deploy = { german: [], soviet: [] }, artillery = { german: [], soviet: [] }; const scnEnter = []; const st0 = { setupLoss: [] };
    for (const side of G.SIDES) {
      const s = sc[side]; if (!s) continue;
      for (const ln of s.units) {
        const list = ln.uids.map(id => id);
        let kept = list.slice();
        // GD'42 1.5b «unit losses are designated in parentheses (#) and steps of the type indicated may be removed in any manner desired … The Infantry designation includes SMG but not MG units … Players may assign step losses in any manner
        // desired within the given formation (this supersedes TCS rule 27.1e)»: el reparto es DECISIÓN DEL DUEÑO (popup en la interfaz; IA: pesos aprendidos). Aquí se fija un reparto inicial por defecto (G.setupLossDefault) que el
        // dueño puede sustituir antes de empezar con G.setupLossSet; la etiqueta de tipo del texto («T-34s») casa con el grupo del arma (G.lossMatch).
        for (const l of ln.losses || []) {
          const pool = kept.map(id => all[id]).filter(u => G.lossMatch(u, l[1])); const e = { id: side + ':' + deploy[side].length + ':' + (st0.setupLoss.length), side, line: ln.line, kind: l[1], n: Math.min(l[0], pool.reduce((a, u) => a + u.steps, 0)), want: l[0], dep: deploy[side].length, uids: pool.map(u => u.uid), order: ln.uids.slice(), orig: {}, plan: {} };
          for (const u of pool) e.orig[u.uid] = u.steps; e.plan = G.setupLossDefault(e.orig, e.uids, e.n); for (const u of pool) u.steps = e.orig[u.uid] - (e.plan[u.uid] || 0); st0.setupLoss.push(e);
        }
        for (const id of kept) { units[id] = all[id]; }
        // Líneas «enter at W40.40 on 1200 turn» / «entering per the Reinforcement Table»: son refuerzos, no despliegue inicial (no se colocan al empezar).
        if (/^enter/i.test(String(ln.location || ''))) { const em = /^enter at (\w+(?:\.\d+)?) on (\d{4}) turn(?: day (.+))?$/i.exec(ln.location); if (em) scnEnter.push({ side, date: em[3] || sc.first.split(' ').slice(1).join(' '), time: em[2], area: em[1], unit: ln.line, n: kept.length, uids: kept.filter(id => all[id].steps > 0), flags: ['scenario'] }); for (const id of kept) if (all[id].steps <= 0) delete units[id]; continue; }
        deploy[side].push({ line: ln.line, location: ln.location, uids: kept.filter(id => all[id].steps > 0) });
        for (const id of kept) if (all[id].steps <= 0) delete units[id];
      }
      for (const a of s.artillery || []) { for (const id of a.uids) units[id] = all[id]; if (artillery[side].some(x => x.battery === a.battery)) continue;   // «combine 4.1 and 4.2»: 463 figura en ambos, es una sola batería
        artillery[side].push({ battery: a.battery, uids: a.uids, preplot: a.preplot }); }
    }
    const arrivals = G.scenarioArrivals(sc, scenarioId, roster).concat(scnEnter).map(a => ({ side: a.side, day: a.date, time: a.time, area: a.area, uids: a.uids, done: false }));
    for (const a of arrivals) for (const id of a.uids) if (!units[id] && (opts.withArrivals !== false) && !(all[id].steps != null && all[id].steps <= 0)) units[id] = all[id];   // una unidad eliminada en el Set up (1.5b) no reaparece como ficha a 0 pasos por figurar en una llegada anterior al inicio (campañas)
    // Campaña: marcadores de los batallones de artillería soviéticos de refuerzo (461/464/I-695): existen (sin mapa) hasta que llega una unidad de su formación (AM.registerArrivals)
    if (!/^\d{4}\b/.test(String(sc.last))) for (const r of roster.units) if (r.side === 'soviet' && r.battery && /^offmap/.test(r.category) && !units[r.uid]) units[r.uid] = all[r.uid];
    // CC 5.7 (12 SS Flak Bn opcional): las 8 piezas 88mm están fuera del mapa, sin llegada programada; el alemán puede traerlas (A.ccFlakBring) cuando quiera.
    if (K.configId && K.configId() === 'cc') for (const r of roster.units) if (r.uid.indexOf(scenarioId + ':') === 0 && r.side === 'german' && r.category === 'weapon' && /12Flak 88mm$/.test(r.name || '') && !units[r.uid] && !arrivals.some(x => x.uids.includes(r.uid)) && (opts.withArrivals !== false)) { units[r.uid] = all[r.uid]; units[r.uid].ccFlakOpt = true; if (!artillery.german.some(b => b.uids.includes(r.uid))) { const bt = artillery.german.find(b => /^2\/12 SS Flak/.test(b.battery) && /^2-12Flak/.test(r.name)); if (bt) bt.uids = bt.uids.concat([r.uid]); } }
    const first = sc.first.split(' ');
    const stg = { units }; // '0700 29 Nov'
    const st1 = G.initMorale({
      scenario: scenarioId, name: sc.name, last: sc.last, day: first.slice(1).join(' '), turn: first[0], scnFirst: { day: first.slice(1).join(' '), turn: first[0] }, phase: 'setup',
      snow: false, units, deploy, artillery, arrivals, opsheets: { german: [], soviet: [] },
      bm: {}, vm: {}, log: [], initiative: null, active: null, setupLoss: st0.setupLoss
    });
    // Juegos con posiciones exactas (p. ej. Canadian Crucible): sc.placed {uid: hex} coloca las unidades sin zonas de despliegue (GD'42 no lo usa)
    if (sc.placed) for (const uid of Object.keys(sc.placed)) if (st1.units[uid]) st1.units[uid].hex = sc.placed[uid];
    return st1;
  };

  // Ubicación de unidades.
  G.at = (st, hex) => Object.values(st.units).filter(u => u.hex === hex && !u.offmap && u.steps > 0);
  G.place = (st, uid, hex) => { const u = st.units[uid]; if (!u) throw new Error('uid ' + uid); if (u.ccFlakOpt) { u.ccFlakEnter = st.day + '|' + st.turn; u.ccFlakOut = null; }   /* CC 5.7: el Flak 12 SS no puede ejecutar misiones de artillería el turno en el que entra */ if (u.pending === 'SW' && u.side === 'soviet') { if (u.category === 'vehicle') u.imp = Math.max(u.imp || 0, 2); if (u.ma) u.mpUsed = Math.max(u.mpUsed || 0, u.ma - Math.round(u.ma / 3)); }   // GD'42 1.5c: entra por SW con 1/3 de sus MP
    if (u.pending) u.reinf = true;   // 27.2b/d: entra como refuerzo => su Op Sheet (escrita antes de la partida) está automáticamente implementada
    u.hex = hex; u.offmap = false; };
  G.live = (st, side) => Object.values(st.units).filter(u => u.side === side && u.steps > 0 && !u.isMarker);

  // Bucle de turno.
  G.startTurn = (st, rng = T.d6) => {
    if (st.turn === '0700' || st.turn === st.firstTurn || st.snow === undefined) { /* nada */ }
    if (K.configId() === 'br') for (const u of Object.values(st.units)) if (u.brMortar && u.brBase) { u.group = u.brBase.group; u.ty = u.brBase.ty; u.brBase = null; u.brMortar = false; }   // BR 3.2b: la elección vale un turno
    if (K.isFullHour(st.turn) && G.noSnow) { st.snow = false; }   // juegos sin nieve (Canadian Crucible): no hay tirada ni popup (flag del catálogo)
    else if (K.isFullHour(st.turn)) { const rs = K.rollSnow(st.day, T.twoD6()); st.snow = !!rs.snow; st.snowLog = { day: st.day, turn: st.turn, roll: rs.sum, number: K.snowNumber(st.day), snow: !!rs.snow }; st.pendingSnow = { turn: st.turn, day: st.day }; }   // GD'42 1.1: 2 dados en la Command Phase de cada hora completa; se anuncia al humano (popup con OK) y el resultado vale para toda la hora siguiente (TCS 7.0a)
    if (K.isFullHour(st.turn) && st.turn !== st.firstTurn) st.hourlyLog = G.hourlyMorale(st);
    else if (K.configId() === 'br' && st.turn !== st.firstTurn) { const e = G.hourlyMorale(st, null, '1st Raider Bn'); if (e.bn.length) st.hourlyLog = e; }   // BR 2.5 (Edson): el 1st Raider Bn tira para reducir su moral de Batallón en CADA turno, no sólo en las horas completas
    if (G.onCCEmerg && String(st.scenario).startsWith('5.7') && K.configId && K.configId() === 'cc') st.ccEmergLog = G.onCCEmerg(st);   // CC 5.7 reserva de emergencia (cualquier Fase de Mando): la IA canadiense decide antes de la tirada de reserva operacional
    if (G.onCCFlak && String(st.scenario).startsWith('5.7') && K.configId && K.configId() === 'cc') st.ccFlakLog = G.onCCFlak(st);   // CC 5.7: el 12 SS Flak Bn opcional (la IA alemana decide por pesos; el humano recibe un aviso con popup)
    if (G.onCCNightW && K.configId && K.configId() === 'cc') { st.ccNightLog = G.onCCNightW(st); st.pendingCCNight = st.ccNightLog.length ? { units: st.ccNightLog.slice() } : null; }   // CC 2.9 repliegue nocturno de los 1st Hussars
    if (K.isFullHour(st.turn) && G.onCCHour && String(st.scenario).startsWith('5.7') && K.configId && K.configId() === 'cc') st.ccReserveLog = G.onCCHour(st);   // CC 5.7 reserva operacional canadiense (Fase de Mando de cada hora completa)   // 17.1d / 17.8d (Command Phase de cada hora completa)
    st.firstArt = st.first = st.first || 'german';   // provisional: la Iniciativa se tira al empezar cada fase (G.nextPhase)
    st.phase = 'command'; st.active = null;
    return st;
  };
  // 2.0: «To determine Initiative for the Aircraft & Artillery Phase and the Action Phase, each player rolls one die. The player with the higher roll has the Initiative and chooses to be first or
  // second for the phase in question. Re-roll any ties.» => una tirada por fase (A&A y Action) y el ganador ELIGE. GD'42 1.5a: el soviético siempre tiene la Iniciativa en la primera Action Phase.
  // Decisión opcional: G.initChoice(st, kind, winner, roll) -> 'first' | 'second' (jugador humano: popup; IA: peso aprendido 'initFirst'); sin gancho, el ganador va primero.
  G.initChoice = null;
  // Iniciativa del primer turno: CC la imprime en cada escenario («Iniciativa: Alemanes/Canadienses», CC_Rules_SP págs. 6-15; 'soviet' = canadiense en CC); GD'42/BR/Omaha: el motor conserva 'soviet'.
  const CC_FIRST_INIT = { '5.1': 'german', '5.2': 'german', '5.3': 'soviet', '5.4': 'german', '5.5': 'german', '5.6': 'german', '5.7': 'german', '5.8': 'soviet', '5.9': 'soviet' };
  G.CC_FIRST_INIT = CC_FIRST_INIT;
  G.firstInitiative = st => (K.configId && K.configId() === 'cc' && CC_FIRST_INIT[String(st.scenario).split(' ')[0]]) || 'soviet';
  G.rollInitiative = (st, kind, rng = T.d6) => { const r = K.initiative(rng); let win = r.winner === 'a' ? 'german' : 'soviet'; if (kind === 'act' && !st._firstDone) win = G.firstInitiative(st); const ch = G.initChoice ? G.initChoice(st, kind, win, r) : 'first';
    const first = ch === 'second' ? G.other(win) : win; return Object.assign({}, r, { kind, winner: win, choice: ch === 'second' ? 'second' : 'first', first }); };
  // Pasos 1-2 de cada Action Phase (2.0): retirar los Fired del jugador que fasea y su humo/Illum de Mortero/IG del turno previo.
  G.beginAction = st => { st.startPending = false; const side = st.active; if (!side) return st;
    for (const u of Object.values(st.units)) if (u.side === side && u.status) { delete u.status.fired; delete u.status.atSFA; }   // 2.0 Action Phase 1): «Remove all Fired markers from the phasing player's units»
    const XS_ = (typeof require !== 'undefined') ? require('./smoke.js') : root.GDSmoke; XS_.startActionPhase(st, side); if (st.arty && st.arty.illum) for (const h of Object.keys(st.arty.illum)) if (st.arty.illum[h] && st.arty.illum[h].owner === side) delete st.arty.illum[h];   // 2.0 Action Phase 2): «Remove Mortar and IG Smoke and Illum placed by the player during the previous turn»
    return st; };
  // opts.defer: la UI entra en la Action Phase 1 con la A&A pendiente; los pasos 1-2 se difieren (G.beginAction) hasta que la A&A (que va ANTES en la secuencia) se resuelva.
  G.nextPhase = (st, opts) => {
    st.commUsed = {};   // GD'42 3.6: la opción de Comisario es «una vez por fase y pila»
    const i = G.PHASES.indexOf(st.phase);
    if (i < 0) { st.phase = 'command'; return st; }
    if (i === G.PHASES.length - 1) { return G.endTurn(st); }
    if (st.phase === 'command' && st.turn === '2400' && G.onCCNight && String(st.scenario).startsWith('5.7')) G.onCCNight(st);   // CC 5.7 Reemplazos: al final de la Fase de Mando de las 2400
    st.phase = G.PHASES[i + 1];
    if (st.phase === 'airArty') { st.initArt = G.rollInitiative(st, 'art'); st.firstArt = st.initArt.first; }
    if (st.phase === 'action1') { st.initiative = G.rollInitiative(st, 'act'); st.first = st.initiative.first; st._firstDone = true; }
    st.active = (st.phase === 'action1') ? st.first : (st.phase === 'action2') ? G.other(st.first) : null;
    if (opts && opts.defer && st.phase === 'action1') st.startPending = true; else G.beginAction(st);
    return st;
  };
  // 17.1d/17.8d: cada hora completa se tira 1d6 por batallón con BM>=1 y por formación con VM>=1: si <= valor, se reduce en 1.
  // 17.1e/17.8d: no tiran las formaciones con alguna unidad en una Op Sheet de Ataque implementada con misión de ataque (no reserva). 26.1d: de noche sólo en turnos pares.
  G.hourlyMorale = (st, dice, only) => { const M_ = (typeof require !== 'undefined') ? require('./morale.js') : root.MORALE; const out = { bn: [], vm: [] };
    const hhmm = +st.turn; const night = K.kind(st.turn) === 'Night'; if (night && Math.floor(hhmm / 100) % 2 !== 0 && !only) return out;   /* 26.1d: «even Night turns (2000, 2200, 2400, etc.)» = turnos Night de hora par; 1800 también (antes faltaba) */
    const OPS = (typeof require !== 'undefined') ? require('./opsheet.js') : root.GDOpSheet; const attacking = new Set();
    for (const side of ['german', 'soviet']) for (const sh of (OPS && OPS.sheets && st.opsheets ? OPS.sheets(st, side) : [])) if (sh.implemented && sh.state === 'open' && sh.type === 'Attack') for (const id of sh.units) { const u = st.units[id]; if (u && !(sh.reserve || []).includes(id)) { if (u.moraleGroup) attacking.add(u.moraleKind === 'vehicle' ? G.vmKey(u) : u.moraleGroup); } }
    for (const k of Object.keys(st.bm || {})) { const b = st.bm[k]; if ((only && k !== only) || M_.bnValue(b) < 1 || attacking.has(k) || (k === '1st Para Bn' && !st.brTorgerson && b.inf >= 1 && M_.bnValue(b) <= 1 && String(st.scenario).startsWith('5.') && K.configId() === 'br')) continue; const d = dice && dice.length ? dice.shift() : T.d6(); const r = M_.bnRecover(b, d); out.bn.push({ k, d, ok: r.ok }); }
    for (const k of Object.keys(st.vm || {})) { const f = st.vm[k]; if (only || f.vm < 1 || attacking.has(k)) continue; const d = dice && dice.length ? dice.shift() : T.d6(); out.vm.push({ k, d, ok: M_.vmRecover(f, d) }); }
    return out; };
  G.endTurn = st => {
    for (const u of Object.values(st.units)) { const f = u.status.fired, a = u.status.atSFA; u.status = { dugIn: u.status.dugIn, paralyzed: u.status.paralyzed, suppressed: u.status.suppressed }; if (f) u.status.fired = f; if (a) u.status.atSFA = a; }   // 2.0 Action Phase 1): los Fired markers sólo se retiran al empezar la Action Phase de su dueño (siguen puestos durante la fase del rival, también a través del cambio de turno)
    const nx = K.nextTurn(st.day, st.turn);
    const lastT = st.last.split(' ')[0], lastD = st.last.split(' ').slice(1).join(' ');
    if (!nx || (st.day === lastD && st.turn === lastT)) { st.phase = 'over'; return st; }
    st.day = nx.day; st.turn = nx.t;
    // CC 5.7: muerte súbita alemana a las 0600 y 1800 de cada día: si el alemán tiene nivel de victoria Mayor (o Abrumadora) en ese momento, la partida termina inmediatamente.
    if (String(st.scenario).startsWith('5.7') && K.configId && K.configId() === 'cc' && (st.turn === '0600' || st.turn === '1800') && G.mapRef) { const V = (typeof require !== 'undefined') ? require('./victory.js') : root.GDVictory;
      try { const r = V.evaluate(st, G.mapRef); if (r && /^(Mayor|Abrumadora) alemana$/.test(r.level || '')) { st.phase = 'over'; st.suddenDeath = r.level; return st; } } catch (e) { /* sin mapa */ } }
    return G.startTurn(st);
  };
  // Llegadas pendientes para el turno actual (por hora; el área indica el borde).
  G.dueArrivals = st => st.arrivals.filter(a => !a.done && a.day === st.day && a.time === st.turn);
  // Hexes de entrada de una zona (heurística: borde de la imagen compuesta; 27.2).
  G.entryAreas = null; try { if (typeof require !== 'undefined') G.entryAreas = require('../../assets/victory.json').entry_areas || null; } catch (e) { }   // {N,NE,SE,NW,SW:[hex]} desde victory.json (flechas rojas de allmaps.png, vmod GD42_v1_5)
  G.entryHexes = (hexes, area) => {
    const a = String(area).replace('*', ''), out = [];
    if (/^[A-Z]?\d+\.\d+$/.test(a) && hexes[a]) return [a]; if (/^[A-Z]\d+\.\d+$/.test(a)) return [];   // «enter at W40.40»: el hex concreto (4.1/4.3)
    if (G.entryAreas && G.entryAreas[a]) return G.entryAreas[a].filter(h => hexes[h]);
    for (const id in hexes) { const [x, y] = hexes[id]; const top = y < 120, bot = y > 6380, west = x < 150, east = x > 8180; if (!(top || bot || west || east)) continue;
      const up = y < 3238, lf = x < 4175;
      const ok = a === 'N' ? top : a === 'NE' ? ((top || east) && !lf && up) : a === 'NW' ? ((top || west) && lf && up) : a === 'SE' ? ((bot || east) && !lf && !up) : a === 'SW' ? ((bot || west) && lf && !up) : false;
      if (ok) out.push(id); }
    return out;
  };
  // Libera las llegadas de este turno para 'side': quedan pendientes de colocar (offmap).
  G.releaseArrivals = (st, side) => {
    const rel = [];
    for (const a of st.arrivals) if (!a.done && a.side === side && a.day === st.day && a.time === st.turn) { a.done = true; for (const id of a.uids) { const u = st.units[id]; if (u && !u.isMarker) { u.pending = String(a.area).replace('*', ''); rel.push(id); } } }
    // 27.2f: pueden entrar más tarde: se conservan los pendientes de turnos previos
    if (rel.length && G.onRelease) G.onRelease(st, rel);   // artmission.js: baterías de refuerzo de campaña
    return rel;
  };
  G.pendingFor = (st, side) => Object.values(st.units).filter(u => u.side === side && u.pending && !u.hex && u.steps > 0);
  // ---- Moral de Batallón (17.1) y de Vehículos (17.8) ----
  const TRACKS = { c1: ['box1'], cb: ['circle', 'box1', 'box1'], cc: ['circle', 'circle', 'box1'] };
  const per = /\/(39|14|16|17) TR$/;
  G.vmKey = u => per.test(u.moraleGroup || '') ? u.moraleGroup + '#' + u.company : (/StuG\.GD$/.test(u.moraleGroup || '') ? u.moraleGroup + '#' + u.company : u.moraleGroup);
  G.vmTrack = key => {
    if (!key) return null;
    if (/Gr\.R\.GD\/IV Bn$/.test(key) || /Pz\.GD$/.test(key) || /StuG\.GD#/.test(key)) return TRACKS.c1;
    if (/PzJ\.GD$/.test(key)) return TRACKS.cb;
    if (/Fla\.GD$/.test(key)) return [];
    if (/253 Tk Bn$|49 Tk Bn$/.test(key)) return TRACKS.cc;
    if (/39 TR#/.test(key)) return TRACKS.c1;
    if (/(14|16|17) TR#/.test(key)) return TRACKS.cb;
    return [];
  };
  G.initMorale = st => {
    st.bm = {}; st.vm = {}; const tot = {};
    if (K.configId() === 'br' && String(st.scenario).startsWith('5.') && Object.values(st.units).some(u => u.battalion === '1st Para Bn')) st.bm['1st Para Bn'] = { inf: 1, other: 0, counted: 0 };   // BR 2.3: 1 punto de Moral de Batallón irrecuperable hasta que Torgerson toma el mando
    for (const u of Object.values(st.units)) if (u.moraleKind === 'vehicle' && u.moraleGroup) { const k = G.vmKey(u); tot[k] = (tot[k] || 0) + u.stepsMax; }
    for (const k in tot) { const t = G.vmTrack(k); if (t) st.vm[k] = { track: t.slice(), used: 0, vm: 0, steps: tot[k], stepsLost: 0 }; }
    return st;
  };
  G.bmOf = (st, u) => { if (!u.moraleGroup || u.moraleKind === 'vehicle') return 0; const b = st.bm && st.bm[u.moraleGroup]; return b ? (b.inf + Math.floor(b.other / 3)) : 0; };
  // 17.1c: una unidad Infantry/Weapon eliminada que no pertenece a una formación con Battalion Morale cuenta para el batallón (del mismo bando) cuya unidad esté más cerca de ella; en empate decide el rival (aquí: el batallón con mayor Battalion Morale actual, el que más daña).
  G.bnClosest = (st, u) => { if (u.moraleGroup || u.moraleKind === 'vehicle' || !['infantry', 'weapon', 'artillery_onmap'].includes(u.category)) return null; const map = G.mapRef, A_ = (typeof require !== 'undefined') ? require('./actions.js') : root.GDActions, from = u.hex || u.lastHex; if (!map || !from || !A_) return null;
    const best = {}; for (const o of Object.values(st.units)) { if (o === u || o.side !== u.side || !o.moraleGroup || o.moraleKind === 'vehicle' || !o.hex || o.steps <= 0) continue; const d = A_.dist(map, from, o.hex); if (!(best[o.moraleGroup] <= d)) best[o.moraleGroup] = d; }
    const ks = Object.keys(best); if (!ks.length) return null; const m = Math.min(...ks.map(k => best[k])); const tie = ks.filter(k => best[k] === m); const val = k => { const b = st.bm && st.bm[k]; return b ? b.inf + Math.floor(b.other / 3) : 0; }; const ord = tie.sort((a, b) => val(b) - val(a) || (a < b ? -1 : 1)); if (ord.length > 1 && G.bnTieChoose) { const c = G.bnTieChoose(st, u, ord, G.other(u.side), val); if (c && ord.includes(c)) return c; } return ord[0]; };   // 17.1c: «the opposing player decides which battalion»: gancho (humano: popup; IA: el de mayor BM, que es lo más dañino)
  G.bnTieChoose = null;
  // Un paso perdido: vehículo -> Vehicle Morale; unidad eliminada no-vehículo -> Battalion Morale. Devuelve {vmFail}
  G.stepLost = (st, u, eliminated, M, dice) => {
    const out = {};
    if (u.moraleKind === 'vehicle') { const f = st.vm && st.vm[G.vmKey(u)]; if (f) { const r = M.vmLoss(f, dice); out.vm = r; if (r.failed) out.vmFail = G.vmKey(u); } }
    else if (eliminated && (u.moraleGroup || G.bnClosest(st, u))) { const grp = u.moraleGroup || G.bnClosest(st, u); st.bm = st.bm || {}; const b = st.bm[grp] = st.bm[grp] || { inf: 0, other: 0, counted: 0 }; if (u.category === 'infantry') b.inf++; else b.other++; if (grp === '1st Para Bn' && !st.brTorgerson && K.configId() === 'br' && (b.inf + Math.floor(b.other / 3)) >= 3) { st.brTorgerson = true; if (b.inf > 0) b.inf--; else if (b.other >= 3) b.other -= 3; st.brLog = (st.brLog || []).concat('Torgerson toma el mando de los Paracaidistas (BR 2.3): recupera 1 punto de Moral de Batallón'); } }
    return out;
  };
  G.units = st => Object.values(st.units);
  if (typeof module !== 'undefined') module.exports = G; else root.GDState = G;
})(typeof self !== 'undefined' ? self : this);
