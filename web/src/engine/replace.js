// Reemplazos alemanes (GD'42 2.4): cada 0300, 2d6 pasos de Infantry/MG GD + (1d6/2 redondeo arriba) pasos de vehículo recuperados.
(function (root) {
  const R_ = typeof require !== 'undefined';
  const T = R_ ? require('./tables.js') : root.TCS, A = R_ ? require('./actions.js') : root.GDActions, G = R_ ? require('./state.js') : root.GDState;
  const P = {};
  const isGD = u => (u.formation || (u.formation_path || []).join('/') || '').includes('Großdeutschland') || /GD/.test(u.battery || u.company || '');
  P.rollRaw = () => [T.twoD6(), T.d6()];                // 2.4: 2d6 de pasos de infantería/MG y 1d6 (mitad, redondeo arriba) de vehículo; la UI los tira ANTES para anunciarlos
  P.rollRawSov = () => [T.d6() + T.d6() + T.d6(), T.d6()];   // 3.8: 3d6 y 1d6
  // Reemplazos diarios de las 0300: regla de GD'42 (2.4/3.8); CC (reemplazos propios de 5.7 a las 2400) y BR no la usan
  P.due = st => { const CL = R_ ? require('./clock.js') : root.CLOCK; return !(CL && CL.configId && CL.configId() !== 'gd42') && st.turn === '0300' && st.replDay !== st.day; };
  P.roll = (st, rolls = []) => { const inf = rolls.length ? rolls[0] : T.twoD6(), d = rolls.length > 1 ? rolls[1] : T.d6(); return { inf, veh: Math.ceil(d / 2) }; };
  P.infTargets = st => Object.values(st.units).filter(u => u.side === 'german' && u.hex && u.steps > 0 && u.steps < u.stepsMax && (u.category === 'infantry' || /MG/i.test(u.group || '') || /MG/.test((u.ty && u.ty.weapon_label) || '')) && isGD(u)).sort((a, b) => (b.stepsMax - b.steps) - (a.stepsMax - a.steps));
  P.addInf = (st, uid, n = 1) => { const u = st.units[uid]; if (!u || u.side !== 'german' || !u.hex || u.steps <= 0) return 0; const k = Math.min(n, u.stepsMax - u.steps); u.steps += k; return k; };
  P.deadVehicles = st => Object.values(st.units).filter(u => u.side === 'german' && u.category === 'vehicle' && u.steps <= 0 && !u.hex);
  // Decisión del jugador (2.4 «may be added to any GD Infantry or MG unit» / «Add or place such steps or units within 5 hexes…»; 3.8 «any Infantry or MG unit»): gancho opcional
  // P.picker(st, side, kind, cands, left) -> uid | {uid, n, hex} | null. kind: 'inf' (cands = unidades), 'veh' (cands = [{t:'ret'|'add', u, hexes?, room?}]), 'sveh'. Humano: popup (game.js); IA: autoaprendizaje (AI.replPick); sin gancho o respuesta inválida: reparto por orden (mayor déficit).
  P.picker = null;
  const fmOf = u => u.moraleGroup ? G.vmKey(u) : null, sameFm = (a, b) => fmOf(a) === fmOf(b);   // «its Vehicle Morale formation» = clave de VM (formación o compañía)
  const foesNear = (st, map, h, r) => Object.values(st.units).some(e => e.side === 'soviet' && e.hex && e.steps > 0 && A.dist(map, e.hex, h) <= r);
  const vehSteps = (st, h) => Object.values(st.units).filter(x => x.side === 'german' && x.hex === h && x.steps > 0 && x.category === 'vehicle' && !x.mounted && !x.towed).reduce((a, x) => a + x.steps, 0);
  // 2.4: hexes legales para colocar un vehículo recuperado de la dead pile: a <=5 hexes de un Vehicle de SU formación de Vehicle Morale con pasos, no a <=8 de ningún enemigo (+5.1: máx. 6 pasos de vehículos por hex)
  P.returnHexes = (st, map, d) => { const anchors = Object.values(st.units).filter(x => x.side === 'german' && x.category === 'vehicle' && x.hex && x.steps > 0 && sameFm(x, d)); if (!anchors.length) return [];
    const out = [], seen = new Set(), pref = []; for (const a of anchors) for (const h of [a.hex].concat(map.neighbors(a.hex).map(x => x.id || x))) pref.push(h);
    for (const h of pref.concat(Object.keys(map.hexes))) { if (seen.has(h)) continue; seen.add(h); if (!anchors.some(a => A.dist(map, a.hex, h) <= 5) || foesNear(st, map, h, 8) || vehSteps(st, h) + 1 > 6) continue; out.push(h); }
    return out; };
  P.returnVeh = (st, map, uid, hex) => { const u = st.units[uid]; if (!u || u.steps > 0 || u.hex) return false; if (!P.returnHexes(st, map, u).includes(hex)) return false; G.place(st, uid, hex); u.steps = 1; return true; };
  // 2.4: multipaso con bajas, a <=5 hexes de un Vehicle de su formación (puede ser él mismo) y a >8 de todo enemigo
  P.vehAddTargets = (st, map) => Object.values(st.units).filter(u => u.side === 'german' && u.category === 'vehicle' && u.hex && u.steps > 0 && u.steps < u.stepsMax && !foesNear(st, map, u.hex, 8)
    && Object.values(st.units).some(x => x.side === 'german' && x.category === 'vehicle' && x.hex && x.steps > 0 && sameFm(x, u) && A.dist(map, x.hex, u.hex) <= 5));
  const choose = (st, side, kind, cands, left, map) => { let c = null; if (P.picker && cands.length) { try { c = P.picker(st, side, kind, cands.slice(), left, map); } catch (e) { c = null; } } return c; };
  P.auto = (st, map, rolls) => { const r = P.roll(st, rolls); st.replDay = st.day; let n = r.inf, gained = 0; const log = [];
    for (let g = 0; n > 0 && g < 100; g++) { const cands = P.infTargets(st).filter(u => u.steps < u.stepsMax); if (!cands.length) break;
      const c = choose(st, 'german', 'inf', cands, n, map), uid = c && typeof c === 'object' ? c.uid : c; let u = cands.find(x => x.uid === uid) || cands[0]; const want = c && typeof c === 'object' && c.n > 0 ? Math.floor(c.n) : n;
      const k = P.addInf(st, u.uid, Math.min(n, want)); n -= k; gained += k; log.push({ k: 'inf', uid: u.uid, n: k }); if (!k) break; }
    let v = r.veh, back = 0, added = 0;
    for (let g = 0; v > 0 && g < 100; g++) { const opts = []; for (const d of P.deadVehicles(st)) { const hs = P.returnHexes(st, map, d); if (hs.length) opts.push({ t: 'ret', u: d, hexes: hs }); }
      for (const u of P.vehAddTargets(st, map)) opts.push({ t: 'add', u, room: u.stepsMax - u.steps }); if (!opts.length) break;
      const c = choose(st, 'german', 'veh', opts, v, map), uid = c && typeof c === 'object' ? c.uid : c; let o = opts.find(x => x.u.uid === uid && (!c || !c.t || c.t === x.t)) || opts[0];
      if (o.t === 'ret') { const hx = c && c.hex && o.hexes.includes(c.hex) ? c.hex : o.hexes[0]; if (!P.returnVeh(st, map, o.u.uid, hx)) break; v--; back++; log.push({ k: 'ret', uid: o.u.uid, hex: hx }); }
      else { const want = c && typeof c === 'object' && c.n > 0 ? Math.floor(c.n) : v, k = Math.min(v, want, o.room); o.u.steps += k; v -= k; added += k; log.push({ k: 'add', uid: o.u.uid, n: k }); if (!k) break; } }
    return { roll: r, infSteps: gained, vehBack: back, vehAdded: added, log }; };
  // GD'42 3.8: cada día a las 0300 (Command Phase) el soviético recibe 3d6 pasos de Infantry/MG y 1d6 pasos de vehículo para contadores multipaso con bajas
  P.dueSov = st => st.turn === '0300' && st.replDaySov !== st.day;
  P.sovInfTargets = st => Object.values(st.units).filter(u => u.side === 'soviet' && u.hex && u.steps > 0 && u.steps < u.stepsMax && (u.category === 'infantry' || /MG/i.test(u.group || '') || /MG/.test((u.ty && u.ty.weapon_label) || ''))).sort((a, b) => (b.stepsMax - b.steps) - (a.stepsMax - a.steps));
  P.sovVehTargets = st => Object.values(st.units).filter(u => u.side === 'soviet' && u.category === 'vehicle' && u.hex && u.steps > 0 && u.stepsMax > 1 && u.steps < u.stepsMax);
  P.autoSoviet = (st, rolls, map) => { st.replDaySov = st.day; const inf = rolls && rolls.length ? rolls[0] : T.d6() + T.d6() + T.d6(), veh = rolls && rolls.length > 1 ? rolls[1] : T.d6(); let n = inf, g = 0, v = veh, vb = 0; const log = [];
    for (let i = 0; n > 0 && i < 200; i++) { const cands = P.sovInfTargets(st); if (!cands.length) break; const c = choose(st, 'soviet', 'inf', cands, n, map), uid = c && typeof c === 'object' ? c.uid : c, u = cands.find(x => x.uid === uid) || cands[0], want = c && typeof c === 'object' && c.n > 0 ? Math.floor(c.n) : n;
      const k = Math.min(n, want, u.stepsMax - u.steps); u.steps += k; n -= k; g += k; log.push({ k: 'inf', uid: u.uid, n: k }); if (!k) break; }
    for (let i = 0; v > 0 && i < 200; i++) { const cands = P.sovVehTargets(st); if (!cands.length) break; const c = choose(st, 'soviet', 'sveh', cands, v, map), uid = c && typeof c === 'object' ? c.uid : c, u = cands.find(x => x.uid === uid) || cands[0], want = c && typeof c === 'object' && c.n > 0 ? Math.floor(c.n) : v;
      const k = Math.min(v, want, u.stepsMax - u.steps); u.steps += k; v -= k; vb += k; log.push({ k: 'veh', uid: u.uid, n: k }); if (!k) break; }
    return { inf, veh, infSteps: g, vehSteps: vb, log }; };
  if (typeof module !== 'undefined') module.exports = P; else root.GDRepl = P;
})(typeof self !== 'undefined' ? self : this);
