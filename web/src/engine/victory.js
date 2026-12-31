// Victoria: control de pueblos, nivel de campaña (4.0) y comprobaciones de escenario.
(function (root) {
  const V = {};
  // Hexes de un pueblo = hexes 'village' contiguos al hex de referencia (villageLimits).
  V.villageHexes = (map, hex) => {
    const tw = V.data && (V.data.towns || []).find(t => t.hexes && t.hexes.includes(hex)); if (tw) return tw.hexes.slice();   // juegos con pueblos explícitos (CC)
    const out = new Set(); const q = [hex]; const isV = h => ['village', 'buildings'].includes(map.terrain(h));
    out.add(hex); while (q.length) { const c = q.pop(); for (const n of map.neighbors(c)) if (!out.has(n.id) && map.terrain(n.id) === 'village') { out.add(n.id); q.push(n.id); } }
    return [...out];
  };
  // Un jugador "mantiene" un rasgo si lo ha ocupado y no hay enemigos dentro: st.control[hex] = side.
  // 4.0 «Holding Terrain Features»: para mantener un rasgo (pueblo) hay que despejarlo por completo de enemigos y luego moverse por cualquier parte de él;
  // el control es del rasgo entero. st.trail[side] = hexes recorridos en la fase (los registra A.move). Los hexes sueltos (puentes, bosque 4.8) se mantienen por ocupación.
  // 4.0 (control soviético): conexión por carretera (primaria o secundaria; el estado de los puentes no importa) con una zona de entrada soviética (NW o SW),
  // libre de enemigos sobre la carretera o a un hex de ella. Un rasgo (pueblo) es una unidad: dentro del mismo pueblo la conexión es continua.
  V.SOV_AREAS = ['NW', 'SW'];
  const vgCache = new WeakMap();
  const villageOf = (map, h) => { let c = vgCache.get(map); if (!c) { c = {}; vgCache.set(map, c); } if (c[h] === undefined) { const g = map.terrain(h) === 'village' ? V.villageHexes(map, h) : [h]; for (const x of g) c[x] = g; } return c[h]; };
  V.sovConnected = (st, map) => {
    const areas = (V.data && V.data.entry_areas) || {}, taint = new Set();
    for (const u of Object.values(st.units)) if (u.side === 'german' && u.hex && u.steps > 0 && !u.isMarker) { taint.add(u.hex); for (const n of map.neighbors(u.hex)) taint.add(n.id); }
    const seen = new Set(), q = [];
    for (const a of V.SOV_AREAS) for (const h of areas[a] || []) if (!taint.has(h) && !seen.has(h)) { seen.add(h); q.push(h); }
    while (q.length) { const c = q.pop(); const nb = map.neighbors(c).filter(n => n.roadType === 'primary' || n.roadType === 'secondary').map(n => n.id);
      for (const n of nb) if (!seen.has(n) && !taint.has(n)) { seen.add(n); q.push(n); } }
    return seen;
  };
  V.updateControl = (st, hexes, map) => {
    if (V.ccSnapshot) V.ccSnapshot(st);
    st.control = st.control || {}; const trail = st.trail || {}, done = new Set();
    const at = h => Object.values(st.units).filter(u => u.hex === h && u.steps > 0 && !u.isMarker).map(u => u.side);
    const clk = typeof require !== 'undefined' ? require('./clock.js') : root.CLOCK, gd42 = !clk || !clk.configId || clk.configId() === 'gd42';   // la conexión por carretera de la apartado 4.0 es de GD'42; en CC el control es por ocupación o último paso, y en BR/Omaha no existe
    const conn = gd42 && map && V.data && V.data.entry_areas ? V.sovConnected(st, map) : null, linked = g => !conn || g.some(h => conn.has(h));
    const hasRoad = h => map.neighbors(h).some(n => n.roadType === 'primary' || n.roadType === 'secondary'), needRoad = g => g.some(hasRoad);   // interpretación: un rasgo sin ninguna carretera primaria/secundaria (Lapkovo, el bosque N08.05 de 4.8…) no puede exigir una conexión por carretera; si no, las condiciones de victoria soviética de 4.8 serían inalcanzables
    const setCtl = (g, side) => { if (side === 'soviet' && needRoad(g) && !linked(g)) return; for (const h of g) st.control[h] = side; };
    if (clk && clk.configId && clk.configId() === 'cc') {   // CC (regla de control 4.2.b): un hex está controlado si el jugador lo ocupa o fue el último en pasar sobre él; sin conexión por carretera y hex a hex (la población lo está si lo están todos sus hexes)
      const all = new Set(hexes); if (map && V.data) for (const t of V.data.towns) for (const h of V.villageHexes(map, t.hex)) all.add(h);
      for (const h of all) { const sides = new Set(at(h)); if (sides.size > 1) continue; const side = sides.size === 1 ? [...sides][0] : (st.trailLast || {})[h]; if (side) st.control[h] = side; }
      st.trail = {}; st.trailLast = {}; return; }
    const grpOf = {};
    if (map && V.data) for (const t of V.data.towns) { const g = V.villageHexes(map, t.hex); g.forEach(h => { done.add(h); grpOf[h] = g; }); const present = new Set(g.flatMap(at));
      if (clk && clk.configId && clk.configId() === 'br') {   // BR (apartado 4.0): se controla siendo el último en ocupar POR COMPLETO el rasgo (ambos hexes si son dos); pasar por encima no cuenta y una ocupación parcial no cambia el control
        const per = g.map(h => new Set(at(h))); const s0 = per[0].size === 1 ? [...per[0]][0] : null; if (s0 && per.every(x => x.size === 1 && x.has(s0))) setCtl(g, s0); continue; }
      if (present.size > 1) continue;   // enemigos dentro: nadie lo despeja
      const side = present.size === 1 ? [...present][0] : ['german', 'soviet'].find(sd => g.some(h => (trail[sd] || []).includes(h)) && !['german', 'soviet'].filter(o => o !== sd).some(o => g.some(h => (trail[o] || []).includes(h))));
      if (side) setCtl(g, side); }
    for (const h of hexes) { if (done.has(h)) continue; const sides = new Set(at(h)); if (sides.size === 1) setCtl([h], [...sides][0]); }
    if (conn) { const seenG = new Set(); for (const h of hexes) { if (st.control[h] !== 'soviet' || seenG.has(h)) continue; const g = grpOf[h] || [h]; g.forEach(x => seenG.add(x)); if (needRoad(g) && !linked(g)) for (const x of g) if (st.control[x] === 'soviet') delete st.control[x]; } }
    st.trail = {};
  };
  V.controls = (st, side, hexes) => hexes.every(h => (st.control || {})[h] === side);
  V.controlCount = (st, side, hexes) => hexes.filter(h => (st.control || {})[h] === side).length;
  // Puente: ocupar ambos hexes con una unidad.
  V.holdsBridge = (st, side, a, b) => V.controls(st, side, [a, b]);
  // Nivel de campaña: VP soviéticos de pueblos controlados al final del 1600.
  V.sovietVP = (st, data, map) => { let vp = 0; const det = []; for (const t of data.towns) { if (!t.vp) continue; const hs = V.villageHexes(map, t.hex); const held = hs.some(h => (st.control || {})[h] === 'soviet') && !hs.some(h => (st.control || {})[h] === 'german'); if (held) { vp += t.vp; det.push(t.name); } } return { vp, towns: det }; };
  V.level = (day, vp, shift = 0) => {
    const row = V.levels.rows[day]; if (!row) return null; const cols = V.levels.columns;
    let idx = row.findIndex(r => { const m = /^(\d+)(?:-(\d+))?(\+)?$/.exec(r); const lo = +m[1], hi = m[3] ? Infinity : (m[2] ? +m[2] : lo); return vp >= lo && vp <= hi; });
    idx = Math.max(0, Math.min(cols.length - 1, idx - shift));      // shift>0 favorece al alemán
    return { idx, label: cols[idx] };
  };
  // Desplazamientos: +1 alemán por 75+ pasos de vehículo soviético eliminados; +1 soviético por cada unidad que sale NE/SE con >=25 pasos de infantería.
  V.shift = (germanVehKills, sovietExits) => (germanVehKills >= 75 ? 1 : 0) - sovietExits;
  // Salidas soviéticas por el borde NE/SE (4.0 Victory Shifts: «exited off the NE/SE map edge») y caja de artillería alemana (GD'42 2.1b: «adjacent to the NE or SE map edges»):
  // los hexes de las zonas de entrada NE y SE (flechas rojas del mapa, victory.json entry_areas). Cada hex pertenece a una sola zona (V.exitArea).
  V.exitArea = (map, hex) => { const S0 = (typeof require !== 'undefined') ? require('./state.js') : root.GDState; for (const a of ['NE', 'SE']) if (S0.entryHexes(map.hexes, a).includes(hex)) return a; return null; };
  V.exitHexes = map => { if (map._exitHexes) return map._exitHexes; const S0 = (typeof require !== 'undefined') ? require('./state.js') : root.GDState; return (map._exitHexes = new Set([...S0.entryHexes(map.hexes, 'NE'), ...S0.entryHexes(map.hexes, 'SE')])); };
  V.formationKey = u => { const parts = String(u.formation || '').split('/'); const i = parts.findIndex(p => /(Bde|RR|TR|Rgt|Regiment|Brigade|MB)\s*$/i.test(p)); return i >= 0 ? parts.slice(0, i + 1).join('/') : null; };
  V.canExit = (st, map, uid) => { const u = st.units[uid]; return !!(u && u.side === 'soviet' && u.hex && u.steps > 0 && !u.isMarker && V.exitHexes(map).has(u.hex)); };
  V.exitUnit = (st, map, uid) => { if (!V.canExit(st, map, uid)) return false; const u = st.units[uid]; (st.exited = st.exited || []).push({ uid, key: V.formationKey(u), inf: u.category === 'infantry' ? u.steps : 0 }); u.exitedFrom = u.hex; u.hex = null; return true; };
  V.exitCount = st => { const m = {}; for (const e of st.exited || []) if (e.key) m[e.key] = (m[e.key] || 0) + e.inf; return Object.values(m).filter(n => n >= 25).length; };
  V.germanVehKills = st => Object.values(st.units).filter(u => u.side === 'soviet' && u.category === 'vehicle' && !(st.exited || []).some(e => e.uid === u.uid)).reduce((a, u) => a + (u.stepsMax - u.steps), 0);
  V.load = d => { V.levels = d.levels; V.data = d; try { const S0 = (typeof require !== 'undefined') ? require('./state.js') : root.GDState; if (S0 && d.entry_areas) S0.entryAreas = d.entry_areas; } catch (e) { } return V; };
  const townByName = (data, n) => data.towns.find(t => t.name.toLowerCase() === n.toLowerCase());
  // 4.6: arroyo Korenevka = cadena de hexes con hexside 'stream' conectada a la salida S28.00
  V.creek = map => { if (map._creek) return map._creek; const H = map.hexes, has = k => Object.values(H[k][3] || {}).some(a => a.includes('stream')); const seen = new Set(['S28.00']), q = ['S28.00'];
    while (q.length) { const c = q.pop(); for (const n of Object.values(H[c][5])) if (H[n] && has(n) && !seen.has(n)) { seen.add(n); q.push(n); } } return (map._creek = [...seen].map(k => [H[k][0], H[k][1]])); };
  V.eastOfCreek = (map, hex) => { const h = map.hexes[hex]; if (!h) return false; const cr = V.creek(map).filter(p => Math.abs(p[1] - h[1]) < 60); if (!cr.length) return false; return h[0] > Math.max(...cr.map(p => p[0])) + 40; };
  V.sovietTanksEast = (st, map) => Object.values(st.units).filter(u => u.side === 'soviet' && u.hex && u.steps > 0 && u.category === 'vehicle' && /T-34|T-70|KV|tank/i.test((u.ty && u.ty.weapon_label) || '') && V.eastOfCreek(map, u.hex));
  // 4.8: «el bosque alrededor de N08.05» = hexes de bosque contiguos a N8.05 hasta 2 hexes
  V.forestN805 = map => { if (map._forest) return map._forest; const out = new Set(['N8.05']); let fr = ['N8.05']; for (let d = 0; d < 2; d++) { const nx = []; for (const c of fr) for (const n of map.neighbors(c)) if (!out.has(n.id) && map.terrain(n.id) === 'woods') { out.add(n.id); nx.push(n.id); } fr = nx; } return (map._forest = [...out]); };
  V.extraHexes = (map, sc) => sc === '4.8' ? V.forestN805(map) : [];
  // Control inicial: los alemanes mantienen todo salvo lo ocupado por unidades soviéticas en el despliegue.
  V.trackedHexes = (map, data, sc) => { const out = new Set(); for (const t of data.towns) for (const h of V.villageHexes(map, t.hex)) out.add(h); for (const b of Object.values(data.bridges || {})) for (const h of b) out.add(h); for (const h of ((data.tracked || {})[sc || V.curScn] || [])) { out.add(h); for (const n of map.neighbors(h)) out.add(n.id || n); } for (const h of V.extraHexes(map, sc || V.curScn)) out.add(h); return [...out]; };
  V.INIT_SOV = { '4.6': ['Osinovka', 'Smolkovo (N)', 'Smolkovo (S)'], '4.8': ['Travino', 'Voronino', 'Boevka', 'Lapkovo', 'Bolshie Merkushi'], '4.9': ['Gorovatka', 'Shernosekovo', 'Novaya Boyarshchina', 'Martinovo', 'Korenevka'] };
  V.initControl = (st, map, data) => { V.curScn = st.scenario; st.control = {}; for (const h of V.extraHexes(map, st.scenario)) st.control[h] = Object.values(st.units).some(u => u.side === 'german' && u.hex === h && u.steps > 0) ? 'german' : 'soviet';   // 4.8: el soviético defiende el bosque
    for (const t of data.towns) { const hs = V.villageHexes(map, t.hex); const sov = Object.values(st.units).some(u => u.side === 'soviet' && u.hex && hs.includes(u.hex) && u.steps > 0) || (((V.INIT_SOV[st.scenario] || []).includes(t.name)) && !Object.values(st.units).some(u => u.side === 'german' && u.hex && hs.includes(u.hex) && u.steps > 0)); for (const h of hs) st.control[h] = sov ? 'soviet' : 'german'; } for (const b of Object.values(data.bridges || {})) for (const h of b) st.control[h] = st.control[h] || 'german';
    if (data.initial_control) { const ic = data.initial_control[String(st.scenario).slice(0, 3)] || data.initial_control.default || {}; for (const t of data.towns) if (ic[t.name]) for (const h of (t.hexes || [])) st.control[h] = ic[t.name]; } };   // CC 4.1.h: control inicial por pueblo
  // CC 4.2.c: «Un jugador puede declarar durante cualquier Fase de Mando que una población controlada por él pasa a estar controlada por el enemigo si el jugador contrario tiene al menos una ficha en un hex de la población y todas las unidades amigas de los hexes de la población (si las hay) están sin asignar.»
  V.canDeclareLoss = (st, map, name, side, data = V.data) => { const cc = typeof require !== 'undefined' ? require('./clock.js') : root.CLOCK; if (!cc || !cc.configId || cc.configId() !== 'cc') return { ok: false, why: 'solo Canadian Crucible' };
    if (st.phase !== 'command') return { ok: false, why: 'CC 4.2.c: solo durante una Fase de Mando' }; const t = townByName(data, name); if (!t) return { ok: false, why: 'población desconocida' };
    const hs = t.hexes && t.hexes.length ? t.hexes : V.villageHexes(map, t.hex), foe = side === 'german' ? 'soviet' : 'german';
    if (!hs.every(h => (st.control || {})[h] === side)) return { ok: false, why: 'CC 4.2.c: la población no está controlada por ti' };
    const here = Object.values(st.units).filter(u => u.hex && hs.includes(u.hex) && u.steps > 0 && !u.isMarker);
    if (!here.some(u => u.side === foe)) return { ok: false, why: 'CC 4.2.c: el enemigo no tiene ninguna ficha en un hex de la población' };
    if (here.some(u => u.side === side && u.assigned)) return { ok: false, why: 'CC 4.2.c: hay unidades amigas asignadas en la población' };
    return { ok: true, hexes: hs, foe }; };
  V.declareLoss = (st, map, name, side, data = V.data) => { const r = V.canDeclareLoss(st, map, name, side, data); if (!r.ok) return r; for (const h of r.hexes) st.control[h] = r.foe; if (st.log) st.log.push({ t: 'declareLoss', town: name, side }); return { ok: true, town: name, to: r.foe }; };
  // CC 5.7, REGLA OPCIONAL: «Como opción añadida, probar a dejar Norrey sin defender y no controlada inicialmente por el jugador canadiense (...). Desplegar la compañía C y unidades de apoyo en el CDB de Bretteville.»
  // Interpretación (LEDGER): «unidades de apoyo» = todas las fichas canadienses que el escenario despliega en el CDB de Norrey (C Coy RR, AT RR [4 x AT], A Coy CHLO [2 x MG]); se colocan en el hex de la B Coy RR dentro del CDB de Bretteville.
  V.applyOptNorrey = (st, map, data = V.data) => { const cc = typeof require !== 'undefined' ? require('./clock.js') : root.CLOCK; if (!st.optNorrey || !cc || !cc.configId || cc.configId() !== 'cc' || !/^5\.7\b/.test(String(st.scenario)) || !data || !data.cdb) return { ok: false, moved: [] };
    const nor = new Set(data.cdb.Norrey || []), bre = new Set(data.cdb.Bretteville || []), can = Object.values(st.units).filter(u => u.side === 'soviet' && u.hex && u.steps > 0 && !u.isMarker);
    const ref = can.find(u => bre.has(u.hex) && /^B-RR/.test(u.name || '')) || can.find(u => bre.has(u.hex)); if (!ref) return { ok: false, moved: [] };
    const moved = []; for (const u of can) if (nor.has(u.hex)) { const old = u.hex; u.hex = ref.hex; if (u.rpHex === old) u.rpHex = ref.hex; if (u.rally === old) u.rally = ref.hex; moved.push(u.uid); }
    const t = townByName(data, 'Norrey'), hs = t && t.hexes && t.hexes.length ? t.hexes : []; for (const h of hs) delete st.control[h];   // «no controlada inicialmente por el jugador canadiense»: sin controlador
    return { ok: true, moved, to: ref.hex }; };
  V.townOwner = (st, map, name, data = V.data) => { const t = townByName(data, name); if (!t) return null; const hs = V.villageHexes(map, t.hex); const c = hs.map(h => (st.control || {})[h]); if (c.every(x => x === 'soviet')) return 'soviet'; if (c.some(x => x === 'german')) return 'german'; return null; };
  // Bridges/Fords 1): «A player can control a bridge by occupying both hexes with a unit. It remains in his control until the opposing player fulfills the same conditions»:
  // el control del puente es persistente (st.bridgeCtl); sólo cambia cuando los DOS hexes quedan controlados por el otro bando. Con hexes en disputa mantiene al último dueño.
  V.bridgeOwner = (st, name, data = V.data) => { const b = (data.bridges || {})[name]; if (!b) return null; const c = b.map(h => (st.control || {})[h]); st.bridgeCtl = st.bridgeCtl || {};
    if (c.every(x => x && x === c[0])) st.bridgeCtl[name] = c[0]; return st.bridgeCtl[name] || null; };
  const lvl = (st, map, bonusGer) => { const r = V.sovietVP(st, V.data, map); const vp = Math.max(0, r.vp - (bonusGer || 0)); const L = V.level(st.day, vp, V.shift(V.germanVehKills(st), V.exitCount(st))); return { vp: r.vp, bonusGer: bonusGer || 0, level: L && L.label, towns: r.towns }; };
  // Evaluación por escenario (4.1-4.10). Devuelve {winner:'german'|'soviet'|'draw', text}.
  V.evaluate = (st, map, data = V.data) => {
    const sc = st.scenario, own = n => V.townOwner(st, map, n, data), win = (w, text, extra) => Object.assign({ winner: w, text }, extra || {});
    const allSov = names => names.every(n => own(n) === 'soviet');
    switch (sc) {
      case '4.1': { const bh = (data.bridges || {}).Bogoroditskoe || [], occ = sd => bh.length && bh.every(h => Object.values(st.units).some(u => u.side === sd && u.hex === h && u.steps > 0 && !u.isMarker)), o = occ('german') ? 'german' : occ('soviet') ? 'soviet' : null;   /* 4.1: «el jugador que tiene unidades en ambos hexes del puente» (unidades presentes, no control histórico) */ return o ? win(o, 'Controla ambos hexes del puente de Bogoroditskoe') : win('draw', 'Nadie controla ambos lados del puente (empate histórico)'); }
      case '4.2': { const hs = V.villageHexes(map, townByName(data, 'Karskaya').hex), sov = V.controlCount(st, 'soviet', hs), ger = V.controlCount(st, 'german', hs); return sov === hs.length ? win('soviet', 'El soviético mantiene todos los hexes de Karskaya') : ger >= 4 ? win('german', 'El alemán mantiene ' + ger + ' hexes de Karskaya') : win('draw', 'Empate histórico (Karskaya)'); }
      case '4.5': { const o = V.bridgeOwner(st, 'Bogoroditskoe', data), t = own('Bogoroditskoe'); return o && o === t ? win(o, 'Mantiene Bogoroditskoe y el puente') : win('draw', 'Nadie mantiene ambos (empate histórico)'); }
      case '4.6': { const sov = own('Osinovka') === 'soviet' && own('Smolkovo (N)') === 'soviet' && own('Smolkovo (S)') === 'soviet' && Object.values(st.units).some(u => u.side === 'soviet' && u.hex && u.steps > 0 && V.villageHexes(map, townByName(data, 'Gorovatka').hex).includes(u.hex));
        if (sov) return win('soviet', 'El soviético mantiene Osinovka y Smolkovo (N y S) y ocupa Gorovatka');
        const tk = V.sovietTanksEast(st, map), ger = own('Gorovatka') === 'german' && !tk.length;
        return ger ? win('german', 'Victoria alemana histórica: mantiene Gorovatka y no hay tanques soviéticos al este del arroyo Korenevka') : win('draw', 'Ninguno cumple sus condiciones' + (tk.length ? ' (tanques soviéticos al este del arroyo: ' + tk.length + ')' : '')); }
      case '4.8': return allSov(['Travino', 'Voronino', 'Boevka', 'Lapkovo', 'Bolshie Merkushi']) && V.controls(st, 'soviet', V.forestN805(map)) ? win('soviet', 'El soviético mantiene los pueblos exigidos') : win('german', 'Victoria alemana: el soviético no mantiene todos los pueblos');
      case '4.9': return allSov(['Gorovatka', 'Shernosekovo', 'Novaya Boyarshchina', 'Martinovo', 'Korenevka']) ? win('soviet', 'El soviético mantiene los pueblos exigidos') : win('german', 'Victoria alemana histórica: el soviético no mantiene todos los pueblos');
      default: { // 4.3, 4.4, 4.7, 4.10: tabla de niveles 4.0 (+3 PV alemanes en 4.3 si controla ambos lados del puente)
        const bonus = sc === '4.3' && V.bridgeOwner(st, 'Bogoroditskoe', data) === 'german' ? 3 : 0; const r = lvl(st, map, bonus);
        const w = /^Germ/.test(r.level || '') ? 'german' : /^Sov/.test(r.level || '') ? 'soviet' : 'draw';
        return win(w, 'Nivel de victoria: ' + r.level + ' (PV soviéticos ' + r.vp + (bonus ? ', −' + bonus + ' por el puente' : '') + ')', r); }
    }
  };
  if (typeof module !== 'undefined') module.exports = V; else root.GDVictory = V;
})(typeof self !== 'undefined' ? self : this);
