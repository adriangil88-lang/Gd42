// Supresión, Parálisis, SYR, Rendición y Recuperación (TCS 17.3–17.7) sobre el estado de partida.
(function (root) {
  const MV = (typeof require !== 'undefined') ? require('./movement.js') : root.MOVE;
  const S = {};
  const VEH = new Set(['vehicle', 'carrier', 'tank', 'afv']);
  const isVeh = u => VEH.has(u.category) || ['Pz', 'StuG', 'Marder', 'Sdkfz', 'T-34', 'T-70', 'T-60', 'KV-1'].includes(u.group);
  const PROT = { woods: 2, village: 2, buildings: 2, obscured: 1, clear: 0, hangars: 2, airfield: 0 };
  // 10.0c / 17.4: toda pérdida de pasos (también las de una SYR sin camino o con minas) cuenta para Battalion/Vehicle Morale, libera el hex del destruido y arrastra a sus pasajeros
  S.afterLoss = null;
  const lose = (st, u, n) => { const GSm = (typeof require !== 'undefined') ? require('./state.js') : root.GDState, Mm = (typeof require !== 'undefined') ? require('./morale.js') : root.MORALE;
    const n0 = u.steps; for (let i = 0; i < n && u.steps > 0; i++) { u.steps--; const el = u.steps === 0; if (el) (u.lastHex = u.hex, u.hex = null); const r = GSm.stepLost(st, u, el, Mm); if (r && r.vmFail) (st.vmFails = st.vmFails || []).push(r.vmFail); }
    if (S.afterLoss) S.afterLoss(st, u, n0); };
  const stackAt = (st, hex, side) => Object.values(st.units).filter(u => u.hex === hex && !u.offmap && u.steps > 0 && !u.isMarker && (!side || u.side === side));
  S.stackAt = stackAt;

  // 17.3c / 17.5c: pasa a Fire Mode salvo montados en Carrier; los montados en Vehicles desmontan.
  const toFire = u => { if (u.mounted && u.mountedOn && !u.mountedOn.carrier) { u.mounted = false; u.mountedOn = null; } if (!(u.mounted && u.mountedOn && u.mountedOn.carrier)) u.mode = 'fire'; };
  S.suppress = (st, hex, side) => { for (const u of stackAt(st, hex, side)) { if (u.status.paralyzed || u.category === 'vehicle') continue;   // 17.0a: Vehicles ignoran Suppressed
     u.status.suppressed = true; toFire(u); } };   // 17.3d/17.5d: sin efecto adicional
  S.paralyze = (st, hex, side) => { for (const u of stackAt(st, hex, side)) { if (u.category === 'vehicle') continue; u.status.paralyzed = true; u.status.suppressed = false; toFire(u); } };
  // 17.6: se retira todo el stack (incluye tanques); devuelve las unidades para Battalion/Vehicle Morale.
  S.surrender = (st, hex, side) => { const out = stackAt(st, hex, side).slice(); for (const u of out) { u.surrendered = true; lose(st, u, u.steps); (u.lastHex = u.lastHex || hex); u.hex = null; } return out; };   // 17.6: todas las unidades del hex, también vehículos; cuentan para Battalion y Vehicle Morale

  // 17.7: Recovery (una vez por stack y Action Phase; no en Artillery Attack Zone).
  S.lose = lose;
  S.canRecover = (st, hex, inArtyZone, side) => !inArtyZone && !(st.recovered && st.recovered[hex]) && stackAt(st, hex, side).some(u => u.status.suppressed || u.status.paralyzed);
  S.recover = (st, hex, side) => {
    for (const u of stackAt(st, hex, side)) { if (u.status.paralyzed) { u.status.paralyzed = false; u.status.suppressed = true; } else u.status.suppressed = false; }
    (st.recovered = st.recovered || {})[hex] = true;
  };

  // 17.4: SYR. map: HEXMAP; threats: hexes de unidades enemigas spotted (para dirección y 17.4e).
  const dist = (map, a, b) => { const A = map.center(a), B = map.center(b); return Math.hypot(A[0] - B[0], A[1] - B[1]) / 94; };
  const minDist = (map, h, thr) => thr.length ? Math.min(...thr.map(t => dist(map, h, t))) : Infinity;
  // Los Comisarios son una regla de GD'42; en Canadian Crucible y Bloody Ridge el bando interno 'soviet' (canadiense / EE.UU.) no los tiene
  S.commissarsApply = () => { const CL = (typeof require !== 'undefined') ? require('./clock.js') : root.CLOCK; return !(CL && CL.configId && CL.configId() !== 'gd42'); };
  S.commissarChoose = null; S.syrChoose = null; S.syrHuman = null;   // ganchos de la decisión del dueño (UI)
  S.syrPath = (st, map, from, side, threats, maxHexes, cls) => {
    threats = (threats || []).filter(Boolean);
    const enemy = new Set(Object.values(st.units).filter(u => u.side !== side && u.steps > 0 && u.hex && !u.offmap).map(u => u.hex));
    // 17.4e: «no closer to any spotted enemy units than it began»: se usan TODOS los enemigos detectados desde el hex inicial (visibilidad + LOS + Spotting Range 7.1), no sólo los que causaron el SYR
    let spotHexes = threats.slice();
    try { const AA = (typeof require !== 'undefined') ? require('./actions.js') : root.GDActions, own = Object.values(st.units).find(u => u.hex === from && u.side === side && u.steps > 0 && !u.isMarker);
      if (AA && AA.spotRange && own) for (const e of Object.values(st.units)) { if (e.side === side || !e.hex || e.steps <= 0 || e.isMarker || e.offmap || spotHexes.includes(e.hex)) continue; const d = AA.dist(map, from, e.hex); if (d > 12 || !AA.canSee(st, map, from, e.hex) || !AA.los(from, e.hex, map, {}).clear) continue; if (d <= AA.spotRange(st, map, e.side, e.hex, own)) spotHexes.push(e.hex); } } catch (err) { /* sin módulo de acciones */ }
    const d0 = minDist(map, from, spotHexes);
    let best = null, cands = [];
    // 17.4d: «the owning player may at his discretion end the retreat at that point» => S.syrChoose(st, side, from, opciones[{path,end,prot,len,terrain,score}], porDefecto) -> path elegido (null = la de por defecto)
    const dec = !!(S.syrChoose && S.syrHuman && S.syrHuman(side));   // sólo si el dueño es un humano (la IA conserva su heurística)
    const pick = () => { if (!dec) return best.path; const seenP = new Map(); for (const c of cands.sort((x, y) => y.score - x.score)) { const k = c.path.join(); if (!seenP.has(k)) seenP.set(k, c); } const opts = [...seenP.values()]; if (opts.length < 2) return best.path; const ch = S.syrChoose(st, side, from, opts, best.path); const m = Array.isArray(ch) ? opts.find(o => o.path.join() === ch.join()) : null; return m ? m.path : best.path; };   /* 17.4b/d: el dueño elige la ruta completa entre TODAS las legales (sin tope) */
    const walk = (cur, path, seen) => {
      // 17.4e: la posición final no puede estar más cerca del enemigo spotted
      if (path.length) {
        const dEnd = minDist(map, cur, spotHexes), prot = PROT[map.terrain(cur)] || 0;
        const ok = dEnd >= d0 - 1e-9;
        const score = (ok ? 1000 : 0) + (dEnd - d0) * 10 + prot * 3 + (path.length >= maxHexes ? 1 : 0) - (path.length >= maxHexes ? 0 : 0);
        if (ok && (prot > 0 || path.length >= maxHexes) && (!best || score > best.score)) best = { score, path: path.slice(), stopsProtected: prot > 0 };
        if (ok && (prot > 0 || path.length >= maxHexes)) cands.push({ score, path: path.slice(), end: cur, prot, len: path.length, terrain: map.terrain(cur) });   // 17.4d: opciones legales de fin de retirada (el dueño puede terminarla en un hex Protective/Partly o seguir hasta el máximo)
        if (ok && prot > 0 && path.length && !dec) return;          // 17.4d: por defecto se detiene en el primer Protective/Partly; con decisión del dueño (S.syrChoose) se exploran también las continuaciones
      }
      if (path.length >= maxHexes) return;
      for (const n of map.neighbors(cur)) {
        if (seen.has(n.id) || enemy.has(n.id)) continue;
        // 17.4d: sin doubling back y razonablemente recto: no acercarse al enemigo más cercano
        if (minDist(map, n.id, threats) < minDist(map, cur, threats) - 1e-9) continue;
        const c = MV.stepCost({ terrain: map.terrain(n.id), sideFeatures: n.sideFeatures, roadType: n.roadType, cls, snow: st.snow, infantry: cls === 'foot', solidContours: n.solidContours || 0 }).cost;
        if (c === Infinity) continue;
        seen.add(n.id); path.push(n.id); walk(n.id, path, seen); path.pop(); seen.delete(n.id);
      }
    };
    // 17.4b: el stack se retira al hex opuesto a la acción enemiga; si ese hex está bloqueado (terreno, enemigos, o ninguna retirada válida desde él) se sustituye por otro lo más cercano posible (menor ángulo)
    const C0 = map.center(from); let vx = 0, vy = 0; for (const t of threats) { const T0 = map.center(t), dx = C0[0] - T0[0], dy = C0[1] - T0[1], l = Math.hypot(dx, dy); if (l > 1e-6) { vx += dx / l; vy += dy / l; } }
    if (minDist(map, from, threats) > 1e-9 && Math.hypot(vx, vy) > 1e-6) {
      const firsts = map.neighbors(from).filter(n => !enemy.has(n.id)).map(n => { const P = map.center(n.id), ex = P[0] - C0[0], ey = P[1] - C0[1]; return { n, ang: Math.acos(Math.max(-1, Math.min(1, (ex * vx + ey * vy) / (Math.hypot(ex, ey) * Math.hypot(vx, vy))))) }; }).sort((a, b) => a.ang - b.ang);
      let got = false, angOk = 0;
      for (const f of firsts) { if (got && (!dec || Math.abs(f.ang - angOk) > 1e-6)) break;   /* 17.4b: empates de ángulo = «as close as possible» => elige el dueño */
        const c = MV.stepCost({ terrain: map.terrain(f.n.id), sideFeatures: f.n.sideFeatures, roadType: f.n.roadType, cls, snow: st.snow, infantry: cls === 'foot', solidContours: f.n.solidContours || 0 }).cost; if (c === Infinity) continue;
        if (minDist(map, f.n.id, spotHexes) < d0 - 1e-9) continue; if (!got) { best = null; cands = []; } const seen = new Set([from, f.n.id]); walk(f.n.id, [f.n.id], seen); if (best && !got) { got = true; angOk = f.ang; } }
      if (got) return pick();
      return null;
    }
    walk(from, [], new Set([from]));
    return best ? pick() : null;
  };
  // Ejecuta SYR del stack. Devuelve {moved:[...], destroyed:[...], to}. 'forced' = obligatorio por Morale (17.4 pasos 1-2).
  S.syr = (st, map, hex, threats, opts = {}) => {
    let stack = stackAt(st, hex, opts.side); const forced = opts.forced !== false;
    if (!forced) stack = stack.filter(u => !u.status.suppressed && !u.status.paralyzed);   // voluntario: Suppressed/Paralyzed se quedan
    const out = { moved: [], destroyed: [], to: null };
    if (!stack.length) return out;
    if (forced) {
      if (opts.fromAssault) for (const u of stack) if (u.status.paralyzed) { const loss = Math.ceil(u.steps / 2); for (let i = 0; i < loss && u.steps > 0; i++) { u.steps--; const el = u.steps === 0; if (el) (u.lastHex = u.hex, u.hex = null); const GSm = (typeof require !== 'undefined') ? require('./state.js') : root.GDState, Mm = (typeof require !== 'undefined') ? require('./morale.js') : root.MORALE; const r = GSm.stepLost(st, u, el, Mm); if (r && r.vmFail) (st.vmFails = st.vmFails || []).push(r.vmFail); } }   // 17.4k: cuenta para Battalion/Vehicle Morale   // paso 1
      for (const u of stack) { if (!(u.status.paralyzed && u.mounted && u.mountedOn && u.mountedOn.carrier)) u.status.paralyzed = false; u.status.suppressed = false; }      // paso 2; 17.5d: Paralyzed montado en Carrier conserva el marcador
    }
    const carrierish = u => isVeh(u) || (u.mounted && u.mountedOn) || u.towed || (/_integ/.test(u.type || '') && u.mode === 'move' && u.moveType === 'vehicle');   // 17.4 paso 3: Integrated Carrier en Move Mode sobrevive
    // paso 3: cañones AT/IG/AA, morteros y artillería on-map no Move-mode con transporte se eliminan (no en Vehicle SYR)
    if (!opts.vehicleOnly) for (const u of stack) if (['AT', 'IG', 'AA', 'Mtr', 'Art'].includes(u.group) && !carrierish(u)) { lose(st, u, u.steps); out.destroyed.push(u.uid); }
    const alive = stack.filter(u => u.steps > 0);
    const fast = alive.length > 0 && alive.every(carrierish);   // 17.4c: «a stack consisting only of Vehicles and/or Carriers» — tras el paso 3 (cañones sin transporte destruidos) sólo quedan los supervivientes
    for (const u of alive) { u.mode = 'move'; delete u.status.dugIn; }                       // paso 4
    if (!alive.length) return out;
    const cls = alive.some(u => u.moveClass === 'foot') ? 'foot' : (alive[0].moveClass || 'foot');
    const path = S.syrPath(st, map, hex, alive[0].side, threats, fast ? 6 : 3, cls);
    if (!path) { for (const u of alive) { lose(st, u, u.steps); out.destroyed.push(u.uid); } return out; }   // 17.4b/c
    // 17.4f/g/h/i/j: la pila avanza hex a hex: cada hex entrado genera un Trigger de Overwatch de Movimiento (15.3j), recibe el ataque de Barrages (17.4g) y de Minefields (17.4h/21.3d: aunque haya brecha).
    // 17.4i: mientras retroceden ignoran todo nuevo resultado de Morale salvo Surrender (inSYR; los demás apilados sí se ven afectados); 17.4j: SYR anidados = recursión natural.
    { const ML = (typeof require !== 'undefined') ? require('./mines.js') : root.GDMines, AA = (typeof require !== 'undefined') ? require('./actions.js') : root.GDActions, AMs = (typeof require !== 'undefined') ? require('./artmission.js') : root.ARTMISSION; const side0 = alive[0].side; let prevH = hex;
      for (const u of alive) u.inSYR = true;
      try { for (const h of path) {
        const live = alive.filter(u => u.steps > 0); if (!live.length) break;
        for (const u of live) u.hex = h;                                                                   // la pila entra en h
        if (AA && AA.owCycle && st.overwatch !== false && !opts.noOverwatch) { const ow = AA.owCycle(st, map, side0, h, 'move', { from: prevH, movedUid: live[0].uid }); if (ow) (out.ow = out.ow || []).push({ hex: h, ow }); }   // 17.4f
        const live2 = alive.filter(u => u.steps > 0 && u.hex === h); if (!live2.length) break;
        if (AMs && AMs.enteringStack) { const b = AMs.enteringStack(st, map, live2, h, {}); if (b) (out.barrage = out.barrage || []).push({ hex: h, b }); }   // 17.4g
        const mn = st.mines && st.mines[h];
        if (mn) { out.mines = out.mines || [];   // 21.0a/17.4h: no hay Minefields «amigos»; siempre atacan, haya brecha o no
          const foot = live2.filter(u => u.steps > 0 && !isVeh(u)), vehs = live2.filter(u => u.steps > 0 && isVeh(u));
          for (const v of vehs) { let k = 0; for (let i = 0; i < v.steps; i++) if (ML.attackVehicleStep().kill) k++; lose(st, v, k); out.mines.push({ hex: h, uid: v.uid, killed: k }); }
          if (foot.length) { const tot = foot.reduce((a, x) => a + x.steps, 0), r = ML.attackFoot(tot >= 10 ? 1 : tot >= 6 ? 0 : tot >= 3 ? -1 : -2), m = /^-(\d+) step/.exec(r.result || ''); let n = m ? +m[1] : 0; out.mines.push({ hex: h, result: r.result });
            for (const u of foot.slice().sort((a, b) => a.steps - b.steps)) { const k = Math.min(n, u.steps); lose(st, u, k); n -= k; } } }
        for (const u of alive) if (u.steps <= 0) { (u.lastHex = u.hex, u.hex = null); if (!out.destroyed.includes(u.uid)) out.destroyed.push(u.uid); }
        prevH = h; } } finally { for (const u of alive) delete u.inSYR; }
      for (const u of alive) if (u.steps <= 0 && !out.destroyed.includes(u.uid)) out.destroyed.push(u.uid); }
    const alive2 = alive.filter(u => u.steps > 0); if (!alive2.length) return out;
    const to = path[path.length - 1];
    for (const u of alive2) {
      u.hex = to; out.moved.push(u.uid); if (!forced) u.status.syrMoved = true;   // 20.0a: tras un SYR voluntario no hay movimiento normal en la fase
      if (!(isVeh(u) || (u.mounted && u.mountedOn) || u.towed || /_integ/.test(u.type || '') && u.mode === 'move' && u.moveType === 'vehicle')) { u.mode = 'fire'; u.status.suppressed = true; };   // paso 6: Vehicle/Carrier/Integrated Carrier y montadas siguen en Move Mode sin Suppressed
    }
    out.to = to; out.path = path; return out;
  };
  // Resultado de tirada de Morale (tabla) -> efecto sobre el stack.
  // BR 2.2 (Marine Morale, sólo Bloody Ridge; 'soviet' = Marines): en asalto ignoran Suppressed y SYR; en el resto, SYR cuenta como Suppressed. 2.3: los Paracaidistas no gozan de la regla hasta que Torgerson toma el mando (st.brTorgerson).
  S.brMarineResult = (st, hex, result, opts) => { const CL = (typeof require !== 'undefined') ? require('./clock.js') : root.CLOCK; if (!(CL && CL.configId && CL.configId() === 'br') || opts.side !== 'soviet') return result; if (Object.values(st.units).some(u => u.hex === hex && u.steps > 0 && u.battalion === '1st Para Bn') && !st.brTorgerson) return result;
    if (opts.fromAssault && (result === 'Suppressed' || result === 'SYR')) return 'No Effect'; return result === 'SYR' ? 'Suppressed' : result; };
  // BR 3.4c: el japonés ('german') que INICIA un asalto cambia sus resultados de moral: Suppressed → el stack pierde un paso (sin Suppressed); Paralyzed/SYR → se ignora y pierde (1d6)/2 pasos redondeando normalmente (0.5 → 1); Surrender → eliminado y retirado del juego. Elección de la unidad que pierde: S.banzaiPick (jugador) o la de menos pasos.
  S.brBanzaiSteps = d => Math.floor(d / 2 + 0.5);
  S.banzaiPick = null;
  S.brBanzai = (st, hex, result, opts) => { const CL = (typeof require !== 'undefined') ? require('./clock.js') : root.CLOCK; if (!(CL && CL.configId && CL.configId() === 'br') || opts.side !== 'german' || !opts.fromAssault || !opts.initiator) return null;
    if (result === 'Suppressed' || result === 'Paralyzed' || result === 'SYR') { const T0 = (typeof require !== 'undefined') ? require('./tables.js') : root.TCS; const roll = result === 'Suppressed' ? null : (opts.banzaiRoll != null ? opts.banzaiRoll : T0.d6()); let n = result === 'Suppressed' ? 1 : S.brBanzaiSteps(roll); const lost = [];
      while (n > 0) { const us = stackAt(st, hex, 'german').filter(u => u.category !== 'vehicle'); if (!us.length) break; const u = (S.banzaiPick && S.banzaiPick(st, us, n)) || us.slice().sort((a, b) => a.steps - b.steps)[0]; lose(st, u, 1); lost.push(u.uid); n--; }
      return { effect: 'banzai', from: result, roll, lost }; }
    return null; };
  S.applyMorale = (st, map, hex, result, threats, opts = {}) => {
    result = S.brMarineResult(st, hex, result, opts);
    { const b = S.brBanzai(st, hex, result, opts); if (b) return b; }
    if (result !== 'Surrender' && Object.values(st.units).some(u => u.inSYR && u.hex === hex)) {   // 17.4i: los que retroceden ignoran el resultado; los demás apilados sí lo sufren
      const hid = Object.values(st.units).filter(u => u.inSYR && u.hex === hex); for (const u of hid) u.hex = '__syr:' + hex;
      try { return S.applyMorale(st, map, hex, result, threats, opts); } finally { for (const u of hid) if (u.hex === '__syr:' + hex) u.hex = hex; } }
    switch (result) {
      case 'No Effect': return { effect: 'none' };
      case 'Suppressed': {
        // GD'42 3.6 Comisarios: Inf/MG soviéticos pueden perder un paso (uno por pila y fase) e ignorar la supresión
        if (opts.side === 'soviet' && S.commissarsApply()) { const pol = (st.commissar && st.commissar.soviet) || 'assault', stk = stackAt(st, hex, 'soviet').filter(u => u.steps > 0 && (u.group === 'Inf' || u.group === 'MG')), tot = stk.reduce((a, u) => a + u.steps, 0);
          const can = stk.length && tot >= 1 && !(st.commUsed && st.commUsed[hex]);   // «once in a single phase for a given stack»: marca por hex y FASE (st.commUsed, se limpia en cada cambio de fase); el texto no exige ≥2 pasos
          let v = null; if (can) { if (S.commissarChoose) { const c = S.commissarChoose(st, hex, stk.slice().sort((a, b) => b.steps - a.steps), opts); v = c && stk.includes(c) ? c : null; }   // GD'42 3.6: «MAY choose to lose a step»: decide el dueño en el momento (humano: popup; IA: aprendida); sin gancho, la política previa
            else if (pol === 'always' || (pol === 'assault' && opts.fromAssault)) v = stk.slice().sort((a, b) => b.steps - a.steps)[0]; }
          if (v) {
            v.steps--; if (v.steps === 0) (v.lastHex = v.hex, v.hex = null); (st.commUsed = st.commUsed || {})[hex] = true;
            return { effect: 'commissar', lostStep: v.uid }; } }
        if (opts.fromAssault) {   // 22.0c
          const stk = stackAt(st, hex, opts.side).filter(u => u.steps > 0 && !isVeh(u));
          if (!stk.some(u => u.status.paralyzed) && stk.some(u => u.status.asSup) && stk.reduce((a, u) => a + u.steps, 0) >= 2 && S.asSupDecider && S.asSupDecider(st, map, opts.side, stk, hex) === 'step') {   // 22.0c: a elección del dueño, perder un paso del mayor (10.0f) en lugar de SYR
            const v = stk.slice().sort((a, b) => b.steps - a.steps)[0]; v.steps--; if (v.steps === 0) (v.lastHex = v.hex, v.hex = null); S.suppress(st, hex, opts.side); return { effect: 'suppressed', lostStep: v.uid, why: '22.0c' }; }
          if (stk.some(u => u.status.paralyzed || u.status.asSup)) return Object.assign({ effect: 'syr', why: '22.0c' }, S.syr(st, map, hex, threats, { forced: true, fromAssault: true, side: opts.side }));
          for (const u of stk) if (!u.status.suppressed) u.status.asSup = true;
        }
        S.suppress(st, hex, opts.side); return { effect: 'suppressed' }; }
      case 'Paralyzed':
        if (opts.fromAssault && stackAt(st, hex, opts.side).some(u => u.status.paralyzed && u.steps > 0 && !isVeh(u))) return { effect: 'surrender', why: '22.0c', units: S.surrender(st, hex, opts.side).map(u => u.uid) };   // 22.0c
        S.paralyze(st, hex, opts.side); return { effect: 'paralyzed' };
      case 'SYR': if (opts.artyPhase && (opts.syrToParalyzed !== undefined ? !!opts.syrToParalyzed : !!(S.artSyrChoice && S.artSyrChoice(st, map, hex, opts.side)))) { S.paralyze(st, hex, opts.side); return { effect: 'paralyzed' }; }   // 17.4l: el dueño elige (hook S.artSyrChoice; sin hook = SYR)
      return Object.assign({ effect: 'syr' }, S.syr(st, map, hex, threats, { forced: true, fromAssault: opts.fromAssault, side: opts.side }));   // 17.4l
      case 'Surrender': return { effect: 'surrender', units: S.surrender(st, hex, opts.side).map(u => u.uid) };
    }
    throw new Error('resultado de moral desconocido ' + result);
  };
  S.isVeh = isVeh;
  if (typeof module !== 'undefined') module.exports = S; else root.GDStatus = S;
})(typeof self !== 'undefined' ? self : this);
