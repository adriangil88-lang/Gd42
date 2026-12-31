// Aviones (TCS 4.02, 25.0 + GD'42 2.2/3.3): reserva de Sorties, colocación, AA, Sortie Success Table, Area/Point.
(function (root) {
  const R = typeof require !== 'undefined';
  const T = R ? require('./tables.js') : root.TCS, A = R ? require('./actions.js') : root.GDActions, S = R ? require('./status.js') : root.GDStatus, L = R ? require('./los.js') : root.LOS;
  const Cl = R ? require('./clock.js') : root.CLOCK, AM = R ? require('./artmission.js') : root.ARTMISSION, X = R ? require('./smoke.js') : root.GDSmoke;
  const Y = {};
  const isBR = () => !!(Cl && Cl.configId && Cl.configId() === 'br');
  // reglamento BR, Aircraft Availability Table (2d6 cada turno de día salvo 0600; a las 0600 3×P-400 y 3×F4F automáticos). Las salidas del turno no usadas se pierden.
  Y.BR_TABLE = [{ lo: 2, hi: 7, list: [] }, { lo: 8, hi: 9, list: [['P-400', 1]] }, { lo: 10, hi: 10, list: [['F4F', 1]] }, { lo: 11, hi: 11, list: [['P-400', 2]] }, { lo: 12, hi: 12, list: [['P-400', 2], ['F4F', 1]] }];
  Y.brAvail = roll => (Y.BR_TABLE.find(r => roll >= r.lo && roll <= r.hi) || { list: [] }).list;
  Y.brStartTurn = (st, rolls = []) => { st.air.sorties = []; st.air.flown = { german: 0, soviet: 0 }; st.air.fresh = { german: {}, soviet: {} }; st.air.pool = { german: {}, soviet: {} }; st.air.brRoll = null;
    if (Cl.kind(st.turn) !== 'Day') return []; let list, roll = null; if (st.turn === '0600') list = [['P-400', 3], ['F4F', 3]]; else { roll = rolls.length ? rolls.shift() : T.twoD6(); list = Y.brAvail(roll); }
    st.air.brRoll = roll; for (const [t, n] of list) st.air.pool.soviet[t] = n; return list.length ? list.map(([type, n]) => ({ side: 'soviet', type, n, roll })) : [{ side: 'soviet', type: null, n: 0, roll }]; };
  // BR 1.5b: «spotted hexes» = todo hex despejado (observación aérea) o cualquier hex al que una unidad de EE.UU. traza LOS
  Y.brOk = (st, map, hex, side) => !isBR() || Y.brSpotted(st, map, hex, side);
  Y.brSpotted = (st, map, hex, side) => map.terrain(hex) === 'clear' || Object.values(st.units).some(u => u.side === side && u.hex && u.steps > 0 && A.los(u.hex, hex, map, {}).clear);
  const other = s => s === 'german' ? 'soviet' : 'german';
  Y.TYPES = { 'P-400': { key: 'us_p400', side: 'soviet' }, 'F4F': { key: 'us_f4f', side: 'soviet' }, 'Ju-87': { key: 'de_ju87', side: 'german' }, 'Ju-88': { key: 'de_ju88', side: 'german' }, 'IL-2': { key: 'su_il2', side: 'soviet' } };
  Y.stats = (types, name) => types[Y.TYPES[name].key];
  const parseUnit = str => String(str).split(',').map(x => { const m = /(\d+)D6\s*x\s*([\w-]+)/i.exec(x); return m ? { dice: +m[1], type: m[2] } : null; }).filter(Boolean);
  const hhmm = s => s;
  // Programa las llegadas aéreas del escenario (sólo si sus notas las mencionan) a partir de las Order of Arrival.
  Y.init = (st, data, scn) => {
    const sc = (Array.isArray(data.scenarios) ? data.scenarios.find(x => x.id === scn) : (data.scenarios || {})[scn]) || {};
    const note = (typeof sc.reinforcements === 'string' ? sc.reinforcements : '') + ' ' + (sc.german && typeof sc.german.reinforcements === 'string' ? sc.german.reinforcements : '') + ' ' + (sc.soviet && typeof sc.soviet.reinforcements === 'string' ? sc.soviet.reinforcements : '');
    const enabled = isBR() || /\bair\b/i.test(note) || ['4.4', '4.7', '4.10'].includes(scn);
    const f = String(sc.first || '').split(' '), l = String(sc.last || '').split(' '), campaign = l[0] === 'variable' || !/^\d{4}$/.test(l[0]);
    const win = /air reinforcements for (\d+ \w+) (\d{4}) - (\d{4})/i.exec(note);
    const okEntry = e => campaign ? true : win ? (e.date === win[1] && e.time >= win[2] && e.time <= win[3]) : (e.date === f.slice(1).join(' ') && e.time >= f[0] && e.time <= l[0]);
    const sched = []; if (enabled) for (const side of ['german', 'soviet']) for (const e of (data[side + 'OrderOfArrival'] || [])) if (e.area === 'Air' && okEntry(e)) sched.push({ side, date: e.date, time: e.time, list: parseUnit(e.unit), done: false });
    st.air = { sched, pool: { german: {}, soviet: {} }, arrivedTurn: { german: null, soviet: null }, flown: { german: 0, soviet: 0 }, sorties: [] };
    return st.air;
  };
  // Inicio de turno: llegadas (1D6 por tipo), pérdida de salidas sin usar en nieve/Dusk (GD'42 2.2)
  Y.startTurn = (st, rolls = []) => {
    if (!st.air) return []; if (isBR()) return Y.brStartTurn(st, rolls); const out = []; const kind = Cl.kind(st.turn);
    st.air.sorties = []; st.air.flown = { german: 0, soviet: 0 }; st.air.fresh = { german: {}, soviet: {} };   // fresh = salidas recibidas ESTE turno (no usables hasta el siguiente: «subsequent … turns»)
    if (st.snow || kind !== 'Day') st.air.pool = { german: {}, soviet: {} };
    for (const e of st.air.sched) if (!e.done && e.date === st.day && e.time === st.turn) { e.done = true;
      for (const l of e.list) { const n = rolls.length ? rolls.shift() : T.d6(); st.air.pool[e.side][l.type] = (st.air.pool[e.side][l.type] || 0) + n * 1; out.push({ side: e.side, type: l.type, n }); st.air.arrivedTurn[e.side] = st.turn; st.air.fresh[e.side][l.type] = (st.air.fresh[e.side][l.type] || 0) + n * 1; } }
    if (st.snow) { st.air.pool = { german: {}, soviet: {} }; for (const o of out) o.lost = true; }   // Errata GD'42 (1 Aug 09) item 8: «If sorties are received on a Snow turn, they are immediately lost»
    return out;
  };
  // GD'42 2.2/3.3: «at a maximum rate of one per turn during subsequent clear/daylight turns»: las recién recibidas no se usan el turno de llegada
  Y.usable = (st, side, type) => Math.max(0, ((st.air.pool[side][type]) || 0) - ((st.air.fresh && st.air.fresh[side] && st.air.fresh[side][type]) || 0));
  Y.available = (st, side) => st.air ? Object.entries(st.air.pool[side]).filter(([, n]) => n > 0) : [];
  // Máximo 1 por turno, en turnos de día sin nieve y posteriores a la llegada
  Y.canPlace = (st, side) => { if (!st.air) return false; const left = Y.available(st, side).reduce((a, [t]) => a + Y.usable(st, side, t), 0); if (!left) return false; if (Cl.kind(st.turn) !== 'Day') return false; if (isBR()) return true;   // BR 1.5b: todas las salidas del turno, sin límite de 1; 26.0 (3) / 26.1g: ni de noche ni en Dawn/Dusk/Twilight
    return Cl.kind(st.turn) === 'Day' && !st.snow && st.air.flown[side] < 1; };
  Y.place = (st, map, m) => { const a = st.air; if (!a || !Y.TYPES[m.type] || Y.TYPES[m.type].side !== m.side) return { ok: false, why: 'tipo no válido' };
    if (!(Y.usable(st, m.side, m.type) > 0) || !Y.canPlace(st, m.side)) return { ok: false, why: 'sin salidas disponibles' }; if (!map.hexes[m.hex]) return { ok: false, why: 'hex no válido' }; if (isBR() && !Y.brSpotted(st, map, m.hex, m.side)) return { ok: false, why: 'BR 1.5b: sólo contra hexes observados (despejado o con LOS de una unidad de EE.UU.)' };
    if (m.mode === 'point' && !(m.targetUid && st.units[m.targetUid])) return { ok: false, why: 'Point necesita objetivo' };
    a.pool[m.side][m.type]--; a.flown[m.side]++; const s = { side: m.side, type: m.type, hex: m.hex, mode: m.mode || 'area', targetUid: m.targetUid, state: 'placed' }; a.sorties.push(s); return { ok: true, sortie: s }; };
  const isAA = u => u.ty && /\bAA\b/.test(u.ty.weapon_label || '') && u.category !== 'aircraft';
  // 25.1e: lista de AA Guns que pueden defender el hex (Fire Mode, sin Fired/Suppressed/Paralyzed, LOS, alcance impreso (A) o largo (P))
  Y.findAAAll = (st, map, side, hex) => Object.values(st.units).filter(u => u.side === side && u.hex && u.steps > 0 && isAA(u) && u.mode === 'fire' && !u.status.fired && !u.status.suppressed && !u.status.paralyzed && u.ty.fire
    && A.dist(map, u.hex, hex) <= (u.ty.fire.firer_class === 'P' ? 2 : 1) * u.ty.fire.range && A.los(u.hex, hex, map, {}).clear);
  Y.findAA = (st, map, side, hex) => Y.findAAAll(st, map, side, hex)[0] || null;
  Y.spotter = (st, map, side, hex) => Object.values(st.units).find(u => u.side === side && u.hex && u.steps > 0 && u.mode === 'fire' && !u.status.suppressed && !u.status.paralyzed && A.dist(map, u.hex, hex) <= 6 && A.los(u.hex, hex, map, {}).clear) || null;
  Y.baseNumber = (map, hex) => { const t = map.terrain(hex), c = A.terrainClass(t); return c === 'Open' ? 3 : (t === 'woods' && !((map.hexes[hex][4] || []).length) ? 7 : 5)   /* 25.2 nota: «Full woods hex» = completamente bosque y SIN carretera ni sendero (hexes.json[4] = road_dirs) */; };
  Y.inArtyZone = (st, map, hex) => (st.arty && st.arty.cont || []).some(c => c.hex === hex);                      // sólo Continuous están en mapa en esta subfase
  // 25.2: resuelve todas las sorties colocadas. types: unit_types (para fuerza/Point Kill #). opts: {rolls:[...], rollP}
  Y.resolve = (st, map, types, opts = {}) => {
    const a = st.air, rep = []; if (!a) return rep; const order = [st.firstArt || st.first, other(st.firstArt || st.first)];
    for (const side of order) for (const s of a.sorties.filter(x => x.side === side && x.state === 'placed')) {
      const r = { side, type: s.type, hex: s.hex, mode: s.mode }; const def = other(side); s.state = 'done'; rep.push(r);
      const cands = opts.noAA ? [] : Y.findAAAll(st, map, def, s.hex); let aa0 = cands[0] || null; if (cands.length > 1 && opts.aaPick) { const c = opts.aaPick(def, cands.slice(), s); if (c && cands.includes(c)) aa0 = c; }   /* 25.1e «Only ONE AA Gun may be committed to any one Sortie»: cuál lo elige el no-fásico */
      const aa = aa0 && (!opts.aaGate || opts.aaGate(def, aa0, s)) ? aa0 : null;   // 25.1e: «may commit»: decisión opcional del no-fásico
      if (aa) { aa.status.fired = true; r.aa = aa.uid; if (A.owCycle && st.overwatch !== false) r.ow = A.owCycle(st, map, def, aa.hex, 'fire'); }   // 18.10c: Trigger OW antes de la Sortie
      const sp = isBR() ? (Y.brSpotted(st, map, s.hex, side) ? true : null) : Y.spotter(st, map, side, s.hex); const us = [].concat(S.stackAt(st, s.hex, 'german'), S.stackAt(st, s.hex, 'soviet')).filter(u => u.steps > 0);
      const smoke = X.hasSmoke(st, s.hex, map); if (smoke || Y.inArtyZone(st, map, s.hex)) { r.ok = false; r.why = smoke ? 'humo' : 'zona de artillería'; continue; }
      let mod = 0; if (us.some(u => u.category === 'vehicle' || u.carrier)) mod++; if (us.some(u => u.mode === 'move')) mod++; if (aa) mod--; if (!sp) mod--;
      const base = Y.baseNumber(map, s.hex), roll = opts.rolls && opts.rolls.length ? opts.rolls.shift() : T.d6(); r.base = base; r.roll = roll; r.mod = mod; r.ok = roll + mod >= base;
      if (!r.ok) continue;
      const stats = Y.stats(types, s.type);
      if (s.mode === 'area') {
        for (const sd of [def, side]) { const h = AM.areaHit(st, map, s.hex, sd, stats.area_fire, opts); if (h) { (r.hits = r.hits || []).push({ side: sd, lost: h.lost || [], steps: h.steps, col: h.colLabel, roll: h.roll, result: h.result, moraleCheck: h.moraleCheck ? { value: h.moraleCheck.value, roll: h.moraleCheck.roll, result: h.moraleCheck.result } : undefined });/* dados del fuego de área de la Sortie INFORMADOS (Fire Table + Morale Check) */ } }
      } else {
        const t = st.units[s.targetUid]; const d = t && t.ty && t.ty.defense; if (!t || t.hex !== s.hex || t.steps <= 0 || !d || !(d.target_class === 'Point' || d.target_class === 'B')) { r.ok = false; r.why = 'objetivo no válido'; continue; }
        let pm = 0; const tc = A.terrainClass(map.terrain(s.hex)); if (tc !== 'Open') pm -= 2; if ((t.category === 'vehicle' || t.category === 'carrier') && t.mode === 'move') pm -= 1;   /* Sortie Point Fire: «Vehicle or Carrier in Move Mode» */ const dv = d.value != null ? d.value : (/B-(\d)/.exec(d.label || '') || [0, 9])[1]; if (+dv <= 2) pm += 2; if (t.status.dugIn) pm -= 1;
        const sum = opts.rollP != null ? opts.rollP : T.twoD6(); r.point = { sum, mod: pm, kill: sum + pm >= stats.point_kill_number, need: stats.point_kill_number }; if (['Pio.632', 'Bau.22'].includes(t.battalion)) st.pioFree = true;   /* GD'42 2.3 */ if (r.point.kill) { A.removeSteps([t], 1); r.point.target = t.uid; }
      }
    }
    A.resolveVMFails && A.resolveVMFails(st, map, [], { syr: false });
    a.sorties = []; return rep;
  };
  if (typeof module !== 'undefined') module.exports = Y; else root.GDAir = Y;
})(typeof self !== 'undefined' ? self : this);
