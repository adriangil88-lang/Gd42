// IA de GD'42: 3 niveles (1 pasivo/aleatorio, 2 heurístico, 3 heurístico con pesos aprendidos por autojuego).
(function (root) {
  const R = typeof require !== 'undefined';
  const A = R ? require('../engine/actions.js') : root.GDActions, S = R ? require('../engine/status.js') : root.GDStatus, G = R ? require('../engine/state.js') : root.GDState;
  const AI = {};
  AI.DEFAULT_W = { optCDB: 1.0, ccFlak: 1.0, ccEmerg: 1.0, ccExit: 1.0, optNorrey: 1.0, opt13th: 1.0, initFirst: 1.0, bArea: 1.0, commissar: 1.0, ovsWeak: 1.0, mort70: 0.6, navAim: 0.6, recap: 0.7, impulse: 0.6, retreat: 1.0, advance: 1.0, cover: 0.6, danger: 0.5, fire: 1.0, assault: 1.0, hold: 0.2, aggression: 1.0,
    // Decisiones opcionales (todas aprendidas por autojuego; ver L.LIMITS):
    focus: 0.3,     // fuego: penalización por distancia al elegir blanco (alto = concentra en lo cercano)
    objFire: 0.5,   // fuego: prima por blancos próximos a objetivos
    mount: 0.3,     // probabilidad de montar infantería en Carriers
    objRisk: 0.9,   // asalto: exigencia de superioridad sobre un hex objetivo
    ground: 1.2,    // asalto: exigencia de superioridad sobre un hex normal
    overkill: 1.25, // asalto: cuánta fuerza extra se concentra antes de asaltar
    mass: 1.0,      // asalto: nº de asaltos concentrados por fase (×2)
    bait: 0.25,     // probabilidad de sacrificar una unidad barata para provocar Overwatch/fuego del rival
    guard: 0.5,     // defensa de objetivos propios (prima por quedarse cerca)
    support: 0.3,   // posicionamiento: cohesión con la propia fuerza (apoyo mutuo futuro)
    disperse: 0.3,  // posicionamiento: penalización por apilar (evita Area Fire/asaltos sobre pilas grandes)
    ow: 1.0,        // Overwatch defensivo: disposición a disparar
    airThr: 1.0, artThr: 1.0, artRes: 0.5,   // aviones/artillería: umbral de rentabilidad y reserva de munición
    resFrac: 1.0, commit: 1.0,               // reservas de Op Sheet: fracción retenida y distancia de empeño
    demo: 1.0, exit: 1.0, box: 1.0, trp: 1.0, recov: 1.0, flank: 0.3,
    opAtk: 0.5, opHasty: 0.5, objPick: 0.5, consol: 0.7, lossSpread: 0.5, mineRm: 0.3, mineRmS: 0.9, aaUse: 1.0, selfSup: 1.0, vehMove: 1.0 };   // selfSup (18.8a) / vehMove (18.9d): tendencia a auto-suprimir / pasar a Move Mode dentro de una Attack Zone   // aaUse: tendencia a comprometer un cañón AA contra una Sortie (25.1e)   // Op Sheets automáticas (refuerzos/unidades libres): tendencia a escribir un Attack en vez de Hasty Defense
  // GD'42 1.4g(4)/2.5: pueblo VP alemán que nombra el Attack soviético (decisión opcional): objPick 0 = el más cercano, 1 = el de más VP; el valor sale del autoaprendizaje
  // BR 2.6: ¿declara el EE.UU. «recuperar terreno perdido» (único Attack posible de noche) y cuál? Peso aprendible 'recap' (DEFAULT 0.7): probabilidad de intentarlo; elige el hex perdido más cercano a sus unidades
  AI.brRecapPick = (st, side, level, sheet, lost, map) => { if (TT().rng() >= Math.min(0.95, Math.max(0.05, AI.W(level, side).recap || 0.7))) return null; const A2 = R ? require('../engine/actions.js') : root.GDActions, us = sheet.units.map(id => st.units[id]).filter(u => u && u.hex);
    const d = h => us.length && map ? Math.min(...us.map(u => A2.dist(map, u.hex, h, 60))) : 0; return lost.slice().sort((a, b) => d(a) - d(b))[0]; };
  // BR 3.4c: el japonés que inicia el asalto elige qué unidad pierde cada paso del banzai: peso aprendido 'ovsWeak' (peso neutro = mitad de las veces la más débil por fuerza×pasos; si no, una al azar)
  AI.banzaiPick = (st, us, n, level) => { const val = u => ((u.ty && u.ty.fire && u.ty.fire.strength) || 0) * u.steps; if (TT().rng() < Math.min(0.95, Math.max(0.05, 0.5 * (AI.W(level, 'german').ovsWeak || 1)))) return us.slice().sort((a, b) => val(a) - val(b))[0]; return us[Math.floor(TT().rng() * us.length)]; };
  AI.pickObjective = (st, side, level, sheet, cands) => { const w = Math.max(0, Math.min(1, AI.W(level, side).objPick)), mv = Math.max(1, ...cands.map(c => c.vp)), md = Math.max(1, ...cands.map(c => c.dist || 0)); let best = null, bs = -Infinity; for (const c of cands) { const sc = w * c.vp / mv - (1 - w) * (c.dist || 0) / md; if (sc > bs) { bs = sc; best = c; } } return best; };
  // GD'42 1.3 (decisión opcional, Command Phase nocturna): la IA decide cada Consolidación con su peso aprendido `consol` (probabilidad de aceptar cada traspaso del plan: la unidad más débil cede TODOS sus pasos a otra del mismo batallón/tipo que los absorba)
  // GD'42 1.5b (decisión del dueño en el Set up): reparto de las bajas de una línea. La IA elige con su peso aprendido `lossSpread` (prob. de repartir «parejo», 27.1e, frente a concentrar las bajas en las últimas unidades de la línea).
  AI.setupLossPlan = (st, side, level, e) => { const G = R ? require('../engine/state.js') : root.GDState, w = Math.max(0, Math.min(1, (AI.W(level, side).lossSpread))); return TT().rng() < w ? G.setupLossSpread(e.orig, e.uids, e.n) : G.setupLossDefault(e.orig, e.uids, e.n); };
  AI.consolPick = (st, map, side) => { const A = R ? require('../engine/actions.js') : root.GDActions, w = Math.max(0, Math.min(1, AI.W((st.aiLevel && st.aiLevel[side]) || 3, side).consol)), moves = [], v = {};
    for (const o of A.consolidateOptions(st, map, side)) for (const k of [o.from, o.to]) if (v[k] === undefined) v[k] = st.units[k].steps;
    const opts = A.consolidateOptions(st, map, side).sort((x, y) => st.units[x.from].steps - st.units[y.from].steps || (x.from < y.from ? -1 : 1) || (x.to < y.to ? -1 : 1));
    for (const o of opts) { const a = st.units[o.from], b = st.units[o.to]; if (!(v[o.from] > 0) || !(v[o.to] > 0) || v[o.to] < v[o.from] || v[o.to] >= b.stepsMax || b.stepsMax - v[o.to] < v[o.from]) continue; if (!(Math.random() < w)) continue; moves.push({ from: o.from, to: o.to, n: v[o.from] }); v[o.to] += v[o.from]; v[o.from] = 0; }
    return moves; };
  // 22.0 paso 2: ¿SYR voluntario en lugar de Final Overwatch? Decisión por pesos aprendidos (retreat): sólo si la proporción de pasos atacante/defensor es alta.
  AI.defSYR = (st, map, side, level, def, atk) => { if (level < 2) return false; const W = AI.W(level, side), a = atk.reduce((x, u) => x + u.steps, 0), d = def.reduce((x, u) => x + u.steps, 0) || 1;
    const strA = atk.reduce((x, u) => x + (u.ty && u.ty.fire ? u.ty.fire.strength * u.steps : 0), 0), strD = def.reduce((x, u) => x + (u.ty && u.ty.fire ? u.ty.fire.strength * u.steps : 0), 0) || 1;
    return Math.min(a / d, strA / strD) * (W.retreat || 1) > 2.5; };
  // 22.0 paso 7: desmontar / Fire Mode entre rondas. Fire Mode da el desplazamiento de terreno de protección y permite disparar a Weapons (22.0b); el peso aprendido 'assault' inclina la decisión.
  AI.assaultStep7 = (st, map, side, level, stk) => { if (level < 2) return { fire: true }; const w = AI.W(level, side).assault || 1; return { fire: true, dismount: w >= 0.8 && stk.some(u => u.mounted) }; };
  // 22.0c: ¿perder un paso o SYR? Pila grande -> perder el paso; el peso aprendido 'retreat' inclina hacia SYR.
  // 24.5b: el Point que ataca un Infantry Gun; nivel 0 = el primero; nivel >=1: pasos + defensa ponderada por el peso aprendido `aggression` (más agresivo = va a por los blindados más duros)
  // 16.0: elección del paso objetivo de cada AT Roll (decisión opcional → autoaprendizaje): se prefiere el objetivo de mayor valor (pasos y defensa), ponderado por el peso aprendido 'aggression'; el nivel 0 toma el primero.
  AI.atPick = (st, side, level, cands) => { if (level < 1) return cands[0]; const g = AI.W(level, side).aggression || 1; return cands.slice().sort((a, b) => (b.steps + g * 0.5 * ((b.ty && b.ty.defense && b.ty.defense.value) || 0)) - (a.steps + g * 0.5 * ((a.ty && a.ty.defense && a.ty.defense.value) || 0)))[0]; };
  // GD'42 2.4/3.8: elección de a quién se añaden los pasos de Reemplazo y dónde se colocan los vehículos recuperados (decisión opcional → autoaprendizaje): nivel 0 = reparto por orden (mayor déficit); nivel >=1: déficit + cercanía al enemigo ponderada por el peso aprendido 'aggression' (agresivo = refuerza el frente / coloca la devolución lo más cerca permitido del enemigo; cauto = al revés).
  AI.replPick = (st, side, level, kind, cands, left, map) => { if (level < 1) return null; const g = AI.W(level, side).aggression || 1, foe = side === 'german' ? 'soviet' : 'german';
    const enemies = Object.values(st.units).filter(e => e.side === foe && e.hex && e.steps > 0), dE = h => (map && enemies.length) ? Math.min.apply(null, enemies.map(e => A.dist(map, e.hex, h))) : 10, near = h => 2 / (1 + dE(h)), sgn = g >= 1 ? 1 : -1;
    const best = (arr, f) => arr.slice().sort((a, b) => f(b) - f(a))[0];
    if (kind === 'inf' || kind === 'sveh') { const c = best(cands, u => (u.stepsMax - u.steps) + sgn * Math.abs(g) * near(u.hex)); return c ? { uid: c.uid } : null; }
    const opts = cands.map(o => o.t === 'ret' ? { o, hex: best(o.hexes, h => sgn * near(h)), v: 2 } : { o, v: 1 + Math.min(left, o.room) * 0.5 + sgn * Math.abs(g) * near(o.u.hex) }); const c = best(opts, x => x.v);
    return c ? (c.o.t === 'ret' ? { uid: c.o.u.uid, t: 'ret', hex: c.hex } : { uid: c.o.u.uid, t: 'add' }) : null; };
  // 17.4l: SYR por Artillery Mission → el dueño puede convertirlo en Paralyzed (decisión opcional → autoaprendizaje): una IA reacia a retirarse (peso aprendido 'retreat' bajo) prefiere quedarse en el hex Paralyzed; nivel <2 nunca convierte.
  AI.artSyrChoice = (st, side, level) => level >= 2 && (AI.W(level, side).retreat || 1) < 0.7;
  // 15.2c/15.2f: ¿usar el terreno del lado de hex cruzado en vez del del hex Trigger? Sólo se ofrece cuando el lado es MENOS protector (Open/Billiard Table) que el hex: es dominante para el que dispara (más fuerza en la Fire Table, más alcance de detección, Morale Checks peores para el blanco), así que la IA de nivel ≥1 siempre lo usa; el nivel 0 (pasivo) no.
  // 18.10b: hex del Trigger de Overwatch tras una misión on-map: agresión ≥ 1 → el hex con MENOS pasos propios (arriesga lo mínimo), si no el de más. Pesos aprendidos.
  AI.owTrigPick = (st, side, level, hexes) => { const g = AI.W(level, side).aggression || 1; const n = h => Object.values(st.units).filter(u => u.hex === h && u.side === side && u.steps > 0).reduce((a, u) => a + u.steps, 0); return hexes.slice().sort((a, b) => g >= 1 ? n(a) - n(b) : n(b) - n(a))[0]; };
  AI.owHexside = (st, side, level) => level >= 1;
  // 16.1a/16.1f/22.0h: ¿hacer AT Rolls (no son obligatorias; una tirada original ≤3 destruye el paso atacante) y en qué orden respecto al Area Fire? Decisión opcional → autoaprendizaje: se hacen si la esperanza (P(kill) sobre 2d6 × 2 pasos de valor del Vehicle × peso 'aggression') supera el riesgo propio (3/36 × peso 'retreat'); siempre DESPUÉS del Area Fire (16.1f: así el fuego de área puede eliminar antes a la infantería apilada, −3). Nivel 0 = histórico.
  AI.atDecide = (st, map, side, level, us, hex, ctx) => { if (level < 1) return 'after'; const AT = R ? require('../engine/atroll.js') : root.ATROLL, tg = A.atTargets(st, side, hex); if (!tg.length) return 'none'; const w = AI.W(level, side), g = w.aggression || 1, rt = w.retreat || 1;
    const terr = A.terrainClass(map.terrain(hex)), tc = terr === 'Protective' ? 'Protective' : terr === 'Partly Protective' ? 'Partly Protective' : 'Open', fl = A.atFlags(st, map, hex, side, us, tg[0]); let pk = 0; for (let r0 = 2; r0 <= 12; r0++) if (AT.roll(tc, !(ctx && ctx.assault), fl, r0).kill) pk += (6 - Math.abs(r0 - 7)) / 36;
    return pk * 2 * g >= (3 / 36) * rt ? 'after' : 'none'; };
  // 17.4 (1): SYR voluntaria en lugar de mover (decisión opcional → autoaprendizaje): sólo con nivel ≥2, cuando la presión enemiga sobre el stack (fuerza/(1+distancia) a ≤3 hexes) multiplicada por el peso aprendido 'retreat' supera 3 veces su propia fuerza y el hex no es un objetivo.
  AI.syrVoluntary = (st, map, u, level, myStr, outPress, objs) => level >= 2 && myStr > 0 && outPress * (AI.W(level, u.side).retreat || 1) > 3 * myStr && !(objs || []).includes(u.hex);
  AI.igPick = (st, side, level, cands) => { if (level < 1) return cands[0]; const g = AI.W(level, side).aggression || 1; return cands.slice().sort((a, b) => (b.steps + g * 0.5 * (b.ty.defense.value || 0)) - (a.steps + g * 0.5 * (a.ty.defense.value || 0)))[0]; };
  // 1.4e/27.1f: Op Sheets iniciales de la IA. Parte de las órdenes históricas (informativas) y, según su peso aprendido 'aggression', cambia una Prepared Defense por una Hasty Defense
  // (más movilidad, sin minas 21.1) o un Attack por Hasty Defense cuando es muy prudente ('retreat' alto): decisión opcional → autoaprendizaje.
  AI.initialTypes = (st, side, level, hist) => { if (level < 1) return hist; const w = AI.W(level, side), ag = w.aggression || 1, rt = w.retreat || 1;
    return hist.map(t => t.type === 'Prep.Defense' && ag >= 1.6 ? Object.assign({}, t, { type: 'Hasty Defense' }) : t.type === 'Attack' && rt >= 1.8 && ag < 0.7 ? Object.assign({}, t, { type: 'Hasty Defense' }) : t); };
  AI.asSupChoice = (st, side, level, stk) => { const tot = stk.reduce((a, u) => a + u.steps, 0); return level >= 2 && tot >= 4 / Math.max(0.3, AI.W(level, side).retreat || 1) ? 'step' : 'syr'; };
  // 24.2b/c: tipo de movimiento de unidades con Integrated Carrier: vehículo si el enemigo está lejos (umbral según el peso aprendido 'advance')
  AI.mvType = (st, map, u, level, side) => { if (!A.isDual || !A.isDual(u)) return undefined; const d = Math.min(Infinity, ...Object.values(st.units).filter(e => e.side !== side && e.hex && e.steps > 0 && !e.isMarker).map(e => A.dist(map, u.hex, e.hex))); return d > 8 / Math.max(0.3, AI.W(level, side).advance || 1) ? 'vehicle' : 'foot'; };
  AI.weights = Object.assign({}, AI.DEFAULT_W);
  AI.sideW = {};   // pesos aprendidos en vivo por 'bando:nivel' (GDLearn); si no hay, nivel 3 usa AI.weights y el resto DEFAULT_W
  // Perfiles de personalidad: multiplicadores sobre los pesos (null = el comportamiento aprendido tal cual).
  AI.PROFILES = { agresivo: { fire: 1.2, assault: 1.5, aggression: 1.4, advance: 1.3, retreat: 0.7, cover: 0.7, danger: 0.7 }, defensivo: { retreat: 1.4, cover: 1.5, danger: 1.3, assault: 0.6, aggression: 0.6, advance: 0.7, guard: 1.5 }, cauto: { retreat: 1.2, cover: 1.2, danger: 1.2, assault: 0.8, aggression: 0.8 } };
  AI.profile = null; const pcache = new Map();
  AI.W = (level, side) => { const w = AI.sideW[side + ':' + level] || (level === 3 ? (AI.sideBase[side] || AI.weights) : AI.DEFAULT_W), m = AI.profile && AI.PROFILES[AI.profile]; if (!m) return w; const k = AI.profile; let e = pcache.get(w); if (!e || e.k !== k) { const o = Object.assign({}, w); for (const q in m) if (typeof o[q] === 'number') o[q] *= m[q]; e = { k, o }; pcache.set(w, e); } return e.o; };
  AI.sideBase = {};   // pesos entrenados por bando (nivel 3) cuando ai_weights.json trae «sides» (BR: entrenados jugando BR, no los de GD'42)
  AI.loadWeights = o => { AI.sideBase = {}; if (o && o.weights) AI.weights = Object.assign({}, AI.DEFAULT_W, o.weights); if (o && o.sides) for (const s of Object.keys(o.sides)) AI.sideBase[s] = Object.assign({}, AI.DEFAULT_W, o.sides[s]); return AI.weights; };
  const other = s => s === 'german' ? 'soviet' : 'german';
  const PROT = { woods: 2, village: 2, buildings: 2, obscured: 1, clear: 0, hangars: 2, airfield: 0 };
  const px = (map, h) => map.center(h), hd = (map, a, b) => { const A_ = px(map, a), B_ = px(map, b); return Math.hypot(A_[0] - B_[0], A_[1] - B_[1]) / 94; };
  // Objetivos: soviético ataca pueblos con VP; alemán defiende (objetivo = pueblos con VP que poseía).
  AI.objectives = (st, map, side, towns) => towns.filter(t => t.vp > 0 && map.terrain && (st.hexes ? true : true)).map(t => t.hex);
  const rnd = (rng, n) => Math.floor(rng() * n);
  // Valor esperado de un fuego: fuerza de los tiradores * vulnerabilidad del objetivo (heurística de selección).
  const targetValue = (st, map, h, side) => S.stackAt(st, h, other(side)).reduce((s, u) => s + u.steps * (u.ty && u.ty.defense ? 1 : 1), 0);
  // BR 3.2b: modo del 70mm (Mortero fp1 indirecto / IG fp4 directo): peso aprendido 'mort70'; con LOS directo a un enemigo en alcance prefiere IG
  const ccGame = () => { const C = R ? require('../engine/clock.js') : root.CLOCK; return !!(C && C.configId && C.configId() === 'cc'); };   // CC 1.2.b: fuego pre-anotado para ambos bandos
  const window_br = () => { const C = R ? require('../engine/clock.js') : root.CLOCK; return !!(C && C.configId && C.configId() === 'br'); };
  AI.brMode70 = (st, map, side, level) => { const A2 = R ? require('../engine/actions.js') : root.GDActions; if (!A2.brIs70) return;
    for (const u of Object.values(st.units)) { if (u.side !== side || !u.hex || !A2.brIs70(u)) continue; const w = (AI.W(level, side).mort70 || 0.6);
      const direct = Object.values(st.units).some(e => e.side !== side && e.hex && e.steps > 0 && A2.dist(map, u.hex, e.hex) <= 14 && A2.los(u.hex, e.hex, map, {}).clear);
      const p = Math.min(0.95, Math.max(0.05, (direct ? 0.15 : 0.7) * w / 0.6)); A2.brMortarMode(u, TT().rng() < p); } };
  // BR 3.2a: el japonés anota el objetivo de cada buque entre los hexes elegibles; el peso aprendido 'navAim' decide cuánto apunta a los objetivos de EE.UU. (más cercanos) frente a un elegible al azar
  AI.brNavalPlot = (st, map, side, level, rng) => { const AM = R ? require('../engine/artmission.js') : root.ARTMISSION, A2 = R ? require('../engine/actions.js') : root.GDActions; if (!AM.brShips) return;
    const el = Object.keys(map.hexes).filter(h => AM.brNavalEligible(map, h)); if (!el.length) return; const w = AI.W(level, side).navAim || 0.6, ctl = (st.control && Object.keys(st.control).filter(h => st.control[h] === 'soviet')) || [];
    const ref = ctl.length ? ctl : []; const near = h => ref.length ? Math.min(...ref.map(r => A2.dist(map, h, r))) : 0, sorted = el.slice().sort((a, b) => near(a) - near(b));
    for (const ship of AM.brShips(st)) { const p = Math.min(0.95, Math.max(0.05, 0.5 * w / 0.6)), h = TT().rng() < p ? sorted[Math.min(sorted.length - 1, Math.floor(TT().rng() * Math.min(3, sorted.length)))] : el[Math.floor(TT().rng() * el.length)]; AM.brNavalPlot(st, map, ship, h); } };
  AI.fireAll = (st, map, side, level, rng, objs) => {
    if (st.scenario && /^5\.[2-5]$/.test(st.scenario) && window_br()) AI.brMode70(st, map, side, level);
    const W = AI.W(level, side), objSet = new Set(objs || []);
    const enemies = Object.values(st.units).filter(u => u.side !== side && u.hex && u.steps > 0 && !u.isMarker);
    const eh = [...new Set(enemies.map(u => u.hex))]; const done = [];
    const mine = G.live(st, side).filter(u => u.hex && u.mode === 'fire' && !u.status.fired && !u.status.moved && u.ty && u.ty.fire);
    const byHex = {}; for (const u of mine) (byHex[u.hex] = byHex[u.hex] || []).push(u);
    for (const h in byHex) {
      const grp = byHex[h]; if (level === 1 && rng() < 0.5) continue;
      let best = null;
      for (const t of eh) { const d = A.dist(map, h, t, 14); if (d > 14) continue; const v = (targetValue(st, map, t, side) + (objSet.has(t) ? 3 * W.objFire : 0)) / (1 + d * W.focus); if (!best || v > best.v) best = { t, v, d }; }
      if (!best) continue;
      if (level === 1) { const c = eh.filter(t => A.dist(map, h, t, 14) <= 14); best.t = c[rnd(rng, c.length)] || best.t; }
      const tgt = S.stackAt(st, best.t, other(side)); const pt = tgt.filter(u => u.ty && u.ty.defense && (u.ty.defense.target_class === 'Point' || u.ty.defense.target_class === 'B'));
      const pf = grp.filter(u => u.ty.fire.firer_class === 'P');
      let r = null;
      if (pt.length && pf.length) r = A.firePoint(st, map, pf.map(u => u.uid), best.t, pt.map(u => u.uid));
      if ((!r || !r.ok)) r = A.fireArea(st, map, grp.map(u => u.uid), best.t, {});
      if (r && r.ok) { done.push({ from: h, to: best.t, r }); A.resolveVMFails(st, map, [h], { syr: false }); }
      // 16.0/16.1g: la infantería que no ha disparado ni movido hace un SFA solo de AT Rolls contra vehículos adyacentes
      const inf = grp.filter(u => u.category === 'infantry' && u.steps > 0 && u.hex && !u.status.fired && !u.status.atSFA && !u.status.moved);
      if (inf.length) for (const n of map.neighbors(h)) { const nh = n.id || n; if (A.atTargets(st, side, nh).length) { const dec2 = level >= 1 ? AI.atDecide(st, map, side, level, inf, nh, {}) : 'after'; const r2 = dec2 === 'none' ? null : A.fireArea(st, map, inf.map(u => u.uid), nh, { at: 'only' }); if (r2 && r2.ok) { done.push({ from: h, to: nh, r: r2 }); A.resolveVMFails(st, map, [h], { syr: false }); } break; } }
    }
    return done;
  };
  // Elige el mejor hex de movimiento para una unidad.
  // Objetivos de la IA atacante: pueblos con VP que su bando aún no controla (los ya tomados se defienden, no se persiguen).
  // Condiciones de victoria por pueblo/puente (V.evaluate): el soviético debe controlar estos nombres; el alemán los recupera/niega.
  const SCN_REQ = { '4.1': { bridge: 'Bogoroditskoe' }, '4.5': { bridge: 'Bogoroditskoe', towns: ['Bogoroditskoe'] },
    '4.8': { towns: ['Travino', 'Voronino', 'Boevka', 'Lapkovo', 'Bolshie Merkushi'] },
    '4.9': { towns: ['Gorovatka', 'Shernosekovo', 'Novaya Boyarshchina', 'Martinovo', 'Korenevka'] } };
  AI.objectives = (st, towns, side, bridges) => { const q = SCN_REQ[st.scenario] || {}, ctl = h => (st.control || {})[h], out = [];
    const reqHexes = (q.towns || []).map(n => (towns.find(x => x.name === n) || {}).hex).filter(Boolean), br = q.bridge ? ((bridges || {})[q.bridge] || []) : [];
    if (side === 'soviet') { for (const t of towns) if (t.vp > 0 && ctl(t.hex) !== 'soviet') out.push(t.hex);
      for (const h of reqHexes.concat(br)) if (ctl(h) !== 'soviet' && !out.includes(h)) out.push(h); }
    else { for (const h of br) if (ctl(h) !== 'german') out.push(h); }                                  // contraataque alemán por el puente
    return out; };
  // 20.2 Vehicle Impulses (avanzar-y-disparar): Impulse 1 = mover 1/3 MA, Impulse 2 = pasar a Fire Mode, Impulse 3 = PFA. La frecuencia sale del peso aprendido 'impulse'.
  AI.impulseTactic = (st, map, u, objs, level, rng) => {
    if (u.category !== 'vehicle' || u.status.moved || u.status.fired || u.mounted || A.passengers(st, u.uid).length) return false;
    if (u.mode !== 'move' && !A.setMode(st, u.uid, 'move', AI.mvType(st, map, u, level, u.side))) return false;
    const enemies = Object.values(st.units).filter(e => e.side !== u.side && e.hex && e.steps > 0 && !e.isMarker);
    const prev = {}, reach = A.reach(st, map, u.uid, prev, 1); const hs = Object.keys(reach).filter(h => h !== u.hex && !enemies.some(e => hd(map, h, e.hex) <= 1)); if (!hs.length) return false;
    const goal = (objs && objs.length ? objs : enemies.map(e => e.hex)); const dg = h => Math.min(...goal.map(g => hd(map, h, g)));
    const best = hs.reduce((b, h) => dg(h) < dg(b) ? h : b, hs[0]); if (dg(best) >= dg(u.hex)) return false;
    if (!A.move(st, map, u.uid, best, { impK: 1 }) || u.hex !== best) return false;
    if (u.steps > 0 && A.setMode(st, u.uid, 'fire') && u.ty && u.ty.fire && u.ty.fire.firer_class === 'P') {
      const hexes = [...new Set(enemies.map(e => e.hex))].filter(h => hd(map, u.hex, h) <= 2 * (u.ty.fire.range || 0)).sort((a, b) => hd(map, u.hex, a) - hd(map, u.hex, b));
      for (const h of hexes) { const pt = S.stackAt(st, h, other(u.side)).filter(e => e.ty && e.ty.defense && (e.ty.defense.target_class === 'Point' || e.ty.defense.target_class === 'B')); if (!pt.length) continue; const r = A.firePoint(st, map, [u.uid], h, pt.map(e => e.uid)); if (r && r.ok) { A.resolveVMFails(st, map, [u.hex]); break; } } }
    return true; };
  // Hexes de objetivo que el bando ya controla (a defender)
  AI.guardHexes = (st, side) => Object.keys(st.control || {}).filter(h => st.control[h] === side);
  AI.moveUnit = (st, map, u, objs, level, rng) => {
    const reach = A.reach(st, map, u.uid); const hs = Object.keys(reach); if (!hs.length) return false;
    const enemies = Object.values(st.units).filter(e => e.side !== u.side && e.hex && e.steps > 0 && !e.isMarker);
    const W = AI.W(level, u.side);
    const friends = G.live(st, u.side).filter(x => x.uid !== u.uid && x.hex && x.steps > 0 && ustr(x) > 0).map(x => x.hex), gset = AI.guardHexes(st, u.side);
    const pressure = h => enemies.reduce((a, e) => { const d = hd(map, h, e.hex); return d <= 3 ? a + ustr(e) / (1 + d) : a; }, 0), myStr = G.live(st, u.side).filter(x => x.hex === u.hex).reduce((a, x) => a + ustr(x), 0), outPress = pressure(u.hex);
    if (ccGame() && u.failing && A.ccExitMap) { const pr = Math.min(0.95, Math.max(0.02, 0.4 * (W.ccExit || 1)));   // CC salir del mapa: designar Puntos de Reunión y salir, decisión por peso aprendido
      st.ccRallyAI = st.ccRallyAI || {}; if (!(u.side in st.ccRallyAI)) { st.ccRallyAI[u.side] = rng() < pr; if (st.ccRallyAI[u.side]) A.ccSetRally(st, u.side, Object.keys(A.CC_ZONES[u.side] || {}).filter(z => A.ccZoneHexes(map, u.side, z).length)); }
      if (st.ccRallyAI[u.side] && A.ccCanExit(st, map, u.uid).ok && rng() < pr) { if (A.ccExitMap(st, map, u.uid).ok) return true; } }
    if (level >= 2 && !u.failing && A.voluntarySYR && AI.syrVoluntary(st, map, u, level, myStr, outPress, objs)) { const rs = A.voluntarySYR(st, map, u.hex, u.side); if (rs.ok) return true; }   // 17.4 (1)
    if (u.failing && u.rally && map.hexes[u.rally]) { const best = hs.reduce((b, h) => hd(map, h, u.rally) < hd(map, b, u.rally) ? h : b, hs[0]); if (best && best !== u.hex) { A.move(st, map, u.uid, best); return true; } }   // 6.11c: Failure Instructions
    const score = h => {
      const o = objs.length ? Math.min(...objs.map(x => hd(map, h, x))) : 0;
      const prot = PROT[map.terrain(h)] || 0;
      const ed = enemies.length ? Math.min(...enemies.map(e => hd(map, h, e.hex))) : 99;
      const danger = ed < 3 ? (3 - ed) : 0;
      const gd = gset.length ? Math.min(...gset.map(x => hd(map, h, x))) : 99, guard = gd < 4 ? 4 - gd : 0;           // defensa de objetivos propios
      const sup = friends.length ? Math.max(0, 4 - Math.min(...friends.map(f => hd(map, h, f)))) : 0;                 // apoyo mutuo: cerca de la propia fuerza
      const stk = G.live(st, u.side).filter(x => x.hex === h && x.uid !== u.uid).reduce((a, x) => a + x.steps, 0);     // apilamiento (vulnerable a Area Fire y asaltos)
      const hold = (h === u.hex && (gset.includes(h) || objs.includes(h)) ? 1 : 0);
      const flank = enemies.length && ed >= 2 ? Math.abs(((px(map, h)[1] - px(map, enemies[0].hex)[1]) / 94)) * 0.1 : 0;
      const outg = pressure(h);                                                                                         // retirada: huir de donde se está en inferioridad
      return -W.advance * o * (u.side === 'soviet' ? 1 : 0.15) + W.cover * prot - W.danger * danger * (u.status.suppressed ? 2 : 1) + W.guard * guard + W.support * sup - W.disperse * stk * 0.5 + W.hold * 4 * hold + W.flank * flank - (myStr < outPress ? W.retreat * 0.06 * outg : 0) + (level >= 2 ? 0 : rng() * 3);
    };
    let best = null; for (const h of hs) { if (h === u.hex) continue; const sc = score(h); if (!best || sc > best.sc) best = { h, sc }; }
    if (!best || best.sc <= score(u.hex)) return false;
    if (level === 1 && rng() < 0.5) return false;
    return A.move(st, map, u.uid, best.h);
  };
  // Fuerza de fuego aproximada de una unidad / de una pila defensora (terreno protector, fortificación y supresión).
  const ustr = u => (u.ty && u.ty.fire ? u.ty.fire.strength * u.steps : 0);
  const defStr = (st, map, hex, side) => { const d = S.stackAt(st, hex, other(side)); if (!d.length) return 0;
    const raw = d.reduce((a, x) => a + ustr(x), 0), supp = d.every(x => x.status.suppressed || x.status.paralyzed) ? 0.6 : 1, dug = d.every(x => x.status.dugIn) ? 1.2 : 1;
    return raw * (PROT[map.terrain(hex)] ? 1.5 : 1) * supp * dug; };
  // Asalto concentrado: reúne en un hex contiguo a un hex enemigo las unidades que puedan llegar y asalta con la pila completa
  // (TCS 22.0: el asalto lo resuelve la pila entera). Prioriza objetivos y hexes débiles; acepta peor proporción si es un objetivo.
  AI.massAssaults = (st, map, side, level, rng, objs) => {
    if (level < 2) return [];
    const W = AI.W(level, side), DPm = R ? require('../engine/deploy.js') : root.GDDeploy, out = [], objSet = new Set(objs || []);
    const mine = G.live(st, side).filter(u => u.hex && map.hexes[u.hex] && u.mode === 'move' && !u.status.fired && !u.status.assaulted && u.ma > 0 && ustr(u) > 0);
    if (!mine.length) return out;
    const foes = [...new Set(Object.values(st.units).filter(e => e.side !== side && e.hex && map.hexes[e.hex] && e.steps > 0 && !e.isMarker).map(e => e.hex))];
    const cand = foes.filter(h => mine.some(u => hd(map, u.hex, h) <= 9)).map(h => ({ h, d: defStr(st, map, h, side) })).filter(x => x.d > 0);
    cand.sort((a, b) => (objSet.has(b.h) ? 1 : 0) - (objSet.has(a.h) ? 1 : 0) || a.d - b.d);
    const reachC = {}; const reachOf = u => reachC[u.uid] || (reachC[u.uid] = A.reach(st, map, u.uid));
    let done = 0;
    for (const E of cand) { if (done >= Math.max(1, Math.round(4 * W.mass))) break;
      const need = Math.max(0.5, W.assault) * (objSet.has(E.h) ? W.objRisk : W.ground) * (E.d + 1);
      let best = null;
      for (const nb of map.neighbors(E.h)) { const N = nb.id || nb; if (!map.hexes[N]) continue; if (S.stackAt(st, N, other(side)).length) continue;
        const here = mine.filter(u => u.hex === N && u.steps > 0 && u.mode === 'move'), contrib = [];
        for (const u of mine) { if (!u.hex || u.steps <= 0 || u.hex === N || u.status.assaulted || u.mode !== 'move') continue; if (hd(map, u.hex, N) > 9) continue; const c = reachOf(u)[N]; if (c == null) continue;
          if ((u.ma - (u.mpUsed || 0) - c) < A.entryCost(st, map, { ...u, hex: N }, E.h)) continue; contrib.push(u); }
        const tot = here.reduce((a, u) => a + ustr(u), 0) + contrib.reduce((a, u) => a + ustr(u), 0);
        if (tot > need && (!best || tot > best.tot)) best = { N, here, contrib, tot }; }
      if (!best) continue;
      let acc = best.here.reduce((a, u) => a + ustr(u), 0); const uids = best.here.map(u => u.uid);
      for (const u of best.contrib.sort((a, b) => ustr(b) - ustr(a))) { if (acc > need * W.overkill) break; if (!u.hex || u.steps <= 0 || u.mode !== 'move') continue;
        if (A.move(st, map, u.uid, best.N) && u.hex === best.N && u.steps > 0) { acc += ustr(u); uids.push(u.uid); } }
      const grp = uids.filter(id => { const u = st.units[id]; return u && u.hex === best.N && u.steps > 0; });
      if (!grp.length || !S.stackAt(st, E.h, other(side)).length) continue;
      if (grp.reduce((a, id) => a + ustr(st.units[id]), 0) <= defStr(st, map, E.h, side) * Math.max(0.5, W.assault) * 0.8) continue;   // los refuerzos no llegaron
      const r = A.assault(st, map, grp, E.h); if (r.ok) { out.push(r); done++; } }
    return out; };
  AI.assaults = (st, map, side, level, rng) => { (st.aiLevel = st.aiLevel || {})[side] = level;
    if (level < 2) return []; const W0 = AI.W(level, side);
    const out = [], seen = new Set();
    for (const u of G.live(st, side)) { if (!u.hex || seen.has(u.hex) || u.mode !== 'move') continue; seen.add(u.hex);
      const grp = G.live(st, side).filter(x => x.hex === u.hex && x.mode === 'move');
      const str = grp.reduce((s, x) => s + (x.ty && x.ty.fire ? x.ty.fire.strength * x.steps : 0), 0);
      for (const n of map.neighbors(u.hex)) { const d = S.stackAt(st, n.id, other(side)); if (!d.length) continue;
        const dstr = defStr(st, map, n.id, side);
        const need = AI.W(level, side).assault * (W0.ground + 0.1); if (str > dstr * need) { const r = A.assault(st, map, grp.map(x => x.uid), n.id); if (r.ok) { out.push(r); break; } } } }
    return out;
  };
  AI.placeArrivals = (st, map, side, hexes, objs, rng) => {
    const pend = G.pendingFor(st, side), placed = [];
    const pend2 = []; { const isFF = x => /Firefly/.test(x.name || ''), isSh = x => A.ccFireflyUnit && A.ccFireflyUnit(x) && !isFF(x) && !/HQ/.test(x.name || '') && x.category === 'vehicle', used = new Set();   // pares Firefly + Sherman de su unidad: cada Sherman entra tras un Firefly de su unidad (regla de apilamiento Firefly)
      for (const x of pend) { if (!isSh(x)) continue; const f = pend.find(y => isFF(y) && !used.has(y.uid) && A.ccFireflyUnit(y) === A.ccFireflyUnit(x)); if (f) { used.add(f.uid); pend2.push(f); } pend2.push(x); used.add(x.uid); }
      for (const x of pend) if (!used.has(x.uid)) pend2.push(x); }
    for (const u of pend2) { const es = A.entryHexes(st, map, hexes, u.pending, side); if (!es.length) continue;
      const DPk = R ? require('../engine/deploy.js') : root.GDDeploy;
      let best = null, bd = Infinity; for (const h of es) { if (!DPk.deployOk(st, h, u) || !A.reinfCanEnter(st, map, u, h) || !A.ccEntryOk(st, u, h)) continue; const d = objs.length ? Math.min(...objs.map(o => hd(map, h, o))) : 0; if (d < bd) { bd = d; best = h; } }
      if (!best) continue;   // 5.1 / 27.2f: sin hueco legal, entra en un turno posterior
      G.place(st, u.uid, best); A.reinfCharge(st, map, u, best); u.pending = null; u.mode = 'move'; A.reinfHazards(st, map, u.uid); placed.push(u.uid); }
    return placed;
  };
  // Fase de acción completa de la IA.
  // Aviones (25.0): coloca Sorties de Area Fire sobre el hex enemigo más rentable (se considera la probabilidad por terreno).
  AI.sorties = (st, map, side, level, rng) => {
    const Y = R ? require('../engine/aircraft.js') : root.GDAir, out = []; if (!st.air || level < 2) return out; const foe = other(side);
    const hexes = [...new Set(Object.values(st.units).filter(u => u.side === foe && u.hex && u.steps > 0).map(u => u.hex))].filter(h => Y.brOk(st, map, h, side));
    const val = h => { const base = Y.baseNumber(map, h); return (steps(h, foe) + 0.5 * map.neighbors(h).reduce((a, n) => a + steps(n.id || n, foe), 0) - 3 * steps(h, side)) * (7 - base) / 4; };
    const steps = (h, sd) => S.stackAt(st, h, sd).reduce((a, u) => a + u.steps, 0);
    const WA = AI.W(level, side), ranked = hexes.map(h => ({ h, v: val(h) })).filter(x => x.v > 2 * WA.airThr).sort((a, b) => b.v - a.v);
    for (const [type] of Y.available(st, side)) { while (Y.canPlace(st, side) && st.air.pool[side][type] > 0 && ranked.length) { const t = ranked[Math.min(ranked.length - 1, 0)]; const r = Y.place(st, map, { side, type, hex: t.h, mode: 'area' }); if (!r.ok) break; out.push({ type, hex: t.h }); t.v *= 0.6; ranked.sort((a, b) => b.v - a.v); if (ranked[0].v <= 2 * WA.airThr) ranked.length = 0; } }
    return out;
  };
  // GD'42 3.1e (+ errata 9/10): traza un barrage preplaneado. El inicio, la duración y el barrage andante salen de los pesos aprendidos (aggression/artThr).
  AI.plotBarrage = (st, map, side, level, rng, b, hex, hot) => {
    const AM = R ? require('../engine/artmission.js') : root.ARTMISSION, A_ = R ? require('../engine/actions.js') : root.GDActions, w = AI.W(level, side);
    if (ccGame() && side === 'soviet' && /^(14th|19th)/.test(b.name || '')) { const Vx = R ? require('../engine/victory.js') : root.GDVictory, cd = new Set(Object.values(((Vx && Vx.data) || (typeof window !== 'undefined' && window.__victory) || {}).cdb || {}).flat());   // CC regla canadiense de artillería: sólo hexes de CDB
      if (cd.size) { const hc = {}; for (const h of Object.keys(hot || {})) if (cd.has(h)) hc[h] = hot[h]; hot = hc; if (!cd.has(hex)) { const bh = Object.keys(hc).sort((x, y) => hc[y] - hc[x])[0]; if (!bh) return { ok: false }; hex = bh; } } }
    const opts = AM.startOptions(st, [b.name], 4); if (!opts.length) return { ok: false };
    const o = opts[Math.min(opts.length - 1, Math.floor(rng() * Math.min(opts.length, 1 + Math.round(w.aggression || 1))))];
    const dur = 1 + Math.min(2, Math.floor(rng() * (1.2 + (w.aggression || 1)))), path = [hex];
    for (let i = 1; i < dur; i++) { const prev = path[i - 1]; let best = prev, bs = (hot && hot[prev]) || 0;
      for (const h of Object.keys(hot || {})) if (A_.dist(map, prev, h) <= 3 && hot[h] > bs + 0.5) { best = h; bs = hot[h]; } path.push(best); }
    return AM.plot(st, map, { side, bats: [b.name], hex, path, start: o.t, startDay: o.day, duration: dur }); };
  // Antes de empezar (3.1e errata 9: trazado libre): la IA soviética traza sus barrages iniciales sobre los hexes enemigos más cargados.
  AI.initialBarrages = (st, map, side, level, rng) => { const AM = R ? require('../engine/artmission.js') : root.ARTMISSION; if (!st.arty || level < 1 || (side !== 'soviet' && !ccGame())) return [];
    const foe = other(side), steps = (h, s2) => S.stackAt(st, h, s2).reduce((a, u) => a + u.steps, 0), hot = {};
    for (const e of Object.values(st.units)) if (e.side === foe && e.hex && e.steps > 0 && !hot[e.hex]) hot[e.hex] = steps(e.hex, foe) + 0.5 * map.neighbors(e.hex).reduce((a, n) => a + steps(n.id || n, foe), 0);
    const ranked = Object.keys(hot).sort((a, b) => hot[b] - hot[a]), out = []; let k = 0;
    for (const b of Object.values(st.arty.side[side].bats)) if (ccGame() ? /^(14th|19th)/.test(b.name || '') : (b.kind === 'rocket' || /376/.test(b.name || '') || /376/.test(b.bn || ''))) { const h = ranked[Math.min(k++, ranked.length - 1)]; if (!h) break; const r = AI.plotBarrage(st, map, side, level, rng, b, h, hot); if (r.ok) out.push(r.plan); }
    return out; };
  // Artillería (18.0): coloca misiones HE/Cohete sobre los hexes enemigos observados con mejor relación daño/fuego amigo.
  AI.artillery = (st, map, side, level, rng) => {
    const AM = R ? require('../engine/artmission.js') : root.ARTMISSION, out = []; if (!st.arty || level < 2) return out;
    const sd = st.arty.side[side], foe = other(side), steps = (h, sd2) => S.stackAt(st, h, sd2).reduce((a, u) => a + u.steps, 0);
    const mine = G.live(st, side).filter(u => u.hex && !/artillery_onmap/.test(u.category || ''));
    const cand = {}; for (const e of Object.values(st.units)) { if (e.side !== foe || !e.hex || e.steps <= 0 || cand[e.hex]) continue;
      const ob = mine.find(u => AM.observerOk(st, map, u.uid, e.hex)); if (!ob) continue;
      const zone = [e.hex].concat(map.neighbors(e.hex).map(n => n.id || n));
      cand[e.hex] = { hex: e.hex, ob: ob.uid, score: steps(e.hex, foe) + 0.5 * zone.slice(1).reduce((a, h) => a + steps(h, foe), 0) - 2 * zone.reduce((a, h) => a + steps(h, side), 0) }; }
    // CC 1.2.b: fuego pre-anotado de ambos bandos. Se activan los planes pendientes; la artillería que solo puede disparar pre-anotado (14th/19th, CC 2.4.a) traza uno nuevo sobre el mejor hex enemigo.
    if (ccGame()) { for (const r of AM.activatePlans(st, map)) if (r.mission && r.mission.side === side) out.push({ battery: r.mission.bats.join('+'), hex: r.mission.hex, type: r.mission.type, preplanned: true });
      const hotC = {}; for (const e of Object.values(st.units)) if (e.side === foe && e.hex && e.steps > 0 && !hotC[e.hex]) hotC[e.hex] = steps(e.hex, foe) + 0.5 * map.neighbors(e.hex).reduce((a, n) => a + steps(n.id || n, foe), 0) - 3 * steps(e.hex, side) - 1.5 * map.neighbors(e.hex).reduce((a, n) => a + steps(n.id || n, side), 0);
      const bestC = Object.keys(hotC).sort((a, b) => hotC[b] - hotC[a])[0];
      if (bestC) for (const b of Object.values(sd.bats)) if (/^(14th|19th)/.test(b.name || '') && !b.plan) AI.plotBarrage(st, map, side, level, rng, b, bestC, hotC); }
    // GD'42 3.1e: barrages preplaneados soviéticos (Katyusha, 376 Howitzer): se activan los pendientes y se traza uno nuevo sobre el mejor hex enemigo
    if (side === 'soviet') { for (const r of AM.activatePlans(st, map)) if (r.mission) out.push({ battery: r.mission.bats.join('+'), hex: r.mission.hex, type: r.mission.type, preplanned: true });
      const hot = {}; for (const e of Object.values(st.units)) if (e.side === foe && e.hex && e.steps > 0 && !hot[e.hex]) hot[e.hex] = steps(e.hex, foe) + 0.5 * map.neighbors(e.hex).reduce((a, n) => a + steps(n.id || n, foe), 0) - 3 * steps(e.hex, side) - 1.5 * map.neighbors(e.hex).reduce((a, n) => a + steps(n.id || n, side), 0);
      const best = Object.keys(hot).sort((a, b) => hot[b] - hot[a])[0];
      if (best && hot[best] >= 4) for (const b of Object.values(sd.bats)) if ((b.kind === 'rocket' || /376/.test(b.name || '') || /376/.test(b.bn || '')) && !b.plan) AI.plotBarrage(st, map, side, level, rng, b, best, hot); }
    const list = Object.values(cand).sort((a, b) => b.score - a.score);
    const WR = AI.W(level, side), reserve = Math.round(WR.artRes * 2) / 2;
    for (const c of list) { if (c.score < 2 * WR.artThr) break;
      const bats = Object.values(sd.bats).filter(b => !b.used && !(ccGame() && b.plan && !b.plan.done) && !(side === 'soviet' && (b.kind === 'rocket' || /376/.test(b.name || '') || /376/.test(b.bn || '') || b.plan))).sort((a, b) => (b.kind === 'rocket') - (a.kind === 'rocket'));
      for (const b of bats) { const type = b.kind === 'rocket' ? 'Rocket' : 'HE'; const key = b.kind === 'rocket' ? 'Katyusha' : b.mm + 'mm', pool = sd.ammo[key];
        if (!pool || (pool[type === 'Rocket' ? 'Barrages' : 'HE'] || 0) < (b.kind === 'battalion' ? 3 : 1) + reserve) continue;
        const r = AM.place(st, map, { side, type, bats: [b.name], hex: c.hex, observer: c.ob }); if (r.ok) { out.push({ battery: b.name, hex: c.hex, type }); break; } }
    }
    return out;
  };
  // Reservas de Op Sheet (6.14b), TRP (GD'42 2.1a) y salida/entrada de artillería on-map (GD'42 2.1b)
  AI.reserves = (st, map, side, W) => { W = W || AI.DEFAULT_W; const OPs = R ? require('../engine/opsheet.js') : root.GDOpSheet; if (!OPs || !OPs.sheets) return 0; let n = 0;
    for (const sh of OPs.sheets(st, side)) { if (!sh.implemented || sh.state !== 'open' || sh.units.length < 4) continue;
      const near = id => { const u = st.units[id]; return u && u.hex && Object.values(st.units).some(e => e.side !== side && e.hex && e.steps > 0 && !e.isMarker && hd(map, u.hex, e.hex) <= 6); };
      if (!sh.reserve || !sh.reserve.length) { if (sh.aiReserved) continue; sh.aiReserved = true;
        const cand = sh.units.filter(id => { const u = st.units[id]; return u && u.hex && u.steps > 0 && u.category === 'infantry' && !near(id); }).slice(0, Math.floor(sh.units.length * W.resFrac / (side === 'soviet' ? 4 : 2)));   // el atacante retiene menos reservas
        if (cand.length) { const r = OPs.setReserve(st, sh, cand); if (r.ok) n += cand.length; } }
      else { const reach = (side === 'soviet' ? 10 : 6) * W.commit, nearR = id => { const u = st.units[id]; return u && u.hex && Object.values(st.units).some(e => e.side !== side && e.hex && e.steps > 0 && !e.isMarker && hd(map, u.hex, e.hex) <= reach); }; const hot = sh.reserve.filter(nearR); const late = Object.values(st.units).some(e => e.side !== side && e.hex && e.steps > 0 && !e.isMarker && sh.units.some(id => { const u = st.units[id]; return u && u.hex && hd(map, u.hex, e.hex) <= 4; }));
        if (hot.length || late) OPs.commitReserve(st, sh, sh.reserve.slice()); } }
    return n; };
  AI.trps = (st, map, W) => { W = W || AI.DEFAULT_W; const AMm = R ? require('../engine/artmission.js') : root.ARTMISSION; if (!AMm || !AMm.setTRP || (st.trp && st.trp.length >= 4) || st.aiTRP) return 0; st.aiTRP = true;
    const VV = R ? require('../engine/victory.js') : root.GDVictory, sov = Object.values(st.units).filter(u => u.side === 'soviet' && u.hex && u.steps > 0 && !u.isMarker);
    if (!sov.length || !(VV.data && VV.data.towns)) return 0;
    const towns = VV.data.towns.filter(t => map.hexes[t.hex]).map(t => ({ hex: t.hex, d: Math.min(...sov.map(u => hd(map, u.hex, t.hex))) })).sort((a, b) => a.d - b.d).slice(0, Math.max(1, Math.round(4 * W.trp)));
    for (const t of towns) AMm.setTRP(st, 'german', t.hex); return towns.length; };
  AI.artilleryBox = (st, map, W) => { W = W || AI.DEFAULT_W; const VV = R ? require('../engine/victory.js') : root.GDVictory; if (!VV || !VV.exitHexes) return 0; const ex = VV.exitHexes(map), foes = Object.values(st.units).filter(e => e.side === 'soviet' && e.hex && e.steps > 0 && !e.isMarker); let n = 0;
    for (const u of Object.values(st.units)) { if (u.side !== 'german' || u.category !== 'artillery_onmap' || u.steps <= 0) continue;
      if (u.hex && ex.has(u.hex) && foes.some(e => hd(map, u.hex, e.hex) <= 7 * W.box)) { if (A.exitArtillery(st, map, u.uid).ok) n++; }
      else if (u.box && u.boxTurn !== st.turn) { const c = [...ex].filter(h => VV.exitArea(map, h) === u.box && !foes.some(e => hd(map, h, e.hex) <= 9 * W.box)).sort((a, b) => hd(map, a, u.boxHex || a) - hd(map, b, u.boxHex || b))[0]; if (c && A.enterArtillery(st, map, u.uid, c).ok) n++; } }
    return n; };
  // Overwatch defensivo opcional (15.0): la IA decide con un peso aprendido si dispara según el valor del blanco (no desperdicia OW contra una ficha suelta).
  const TT = () => R ? require('../engine/tables.js') : root.TCS;
  AI.owGate = (st, map, side, level, vs) => { if (level < 2) return true; const W = AI.W(level, side), ts = vs.reduce((a, u) => a + Math.max(0, u.steps), 0); return TT().rng() < Math.min(1, W.ow * (0.45 + 0.2 * Math.min(ts, 4))); };
  // 15.2h: SYR de Vehicle en lugar de Overwatch ante un Point Fire: decisión opcional => peso aprendido 'retreat' x peligro (P-firers enemigos con alcance) frente a los pasos del Vehicle
  AI.owVehSYR = (st, map, side, level, vs, trig) => { if (level < 2) return false; const W = AI.W(level, side), foe = Object.values(st.units).filter(u => u.side !== side && u.hex && u.steps > 0 && u.ty && u.ty.fire && u.ty.fire.firer_class === 'P' && A.dist(map, u.hex, vs[0].hex) <= 2 * u.ty.fire.range),
    danger = foe.reduce((a, u) => a + u.steps, 0), mine = vs.reduce((a, u) => a + u.steps, 0) || 1; return TT().rng() < Math.min(0.7, 0.15 * (W.retreat || 1) * danger / mine); };
  // 2.0: el ganador de la Iniciativa elige ir primero o segundo (A&A y Action): decisión opcional => peso aprendido 'initFirst' (1.0 = 50 %).
  AI.initChoice = (st, kind, side, level) => TT().rng() < Math.min(0.95, Math.max(0.05, 0.5 * (AI.W(level, side).initFirst || 1))) ? 'first' : 'second';
  // 5.0: el dueño elige qué pasos destruye en un hex sobreapilado: peso aprendido 'ovsWeak' (1.0 = 50 %): quitar de la unidad más débil (por fuerza de fuego×pasos) o de una al azar.
  AI.overstackPick = (st, side, live, excess, kind, level) => { const val = u => ((u.ty && u.ty.fire && u.ty.fire.strength) || 0) * u.steps; const r = TT().rng(); if (r < Math.min(0.95, Math.max(0.05, 0.5 * (AI.W(level, side).ovsWeak || 1)))) return live.slice().sort((a, b) => val(a) - val(b))[0]; return live[Math.floor(TT().rng() * live.length)]; };
  // 15.0: el jugador elige si responde al Trigger y con qué stack: la decisión de responder es la aprendida (owGate); el stack, el de mayor fuerza.
  AI.owChoose = (st, map, side, level, hex, kind, opts, vs) => (AI.owGate(st, map, side, level, vs) && opts[0]) ? opts[0].h : null;
  AI.owChooseFinal = (st, map, side, level, hex, units) => AI.owGate(st, map, side, level, units);
  // CC escenario 5-8, regla opcional «Si ambos jugadores están de acuerdo, el jugador canadiense recibe el 13th Field Regiment RCA al comienzo del escenario»: acuerdo de un bando IA = peso aprendido 'opt13th' (peso neutro = 50 %).
  AI.optNorreyAgree = (st, side, level) => TT().rng() < Math.min(0.95, Math.max(0.02, 0.5 * (AI.W(level, side).optNorrey || 1)));   // CC 5.7 regla opcional (Norrey sin defender): decisión por peso aprendido
  { const Ax = R ? require('../engine/actions.js') : root.GDActions; if (Ax) Ax.ccFlakDecide = (st, level, what) => TT().rng() < Math.min(0.95, Math.max(0.02, (what === 'in' ? 0.35 : 0.12) * (AI.W(level, 'german').ccFlak || 1))); }   // CC 5.7: traer/retirar el 12 SS Flak Bn opcional: decisión por peso aprendido
  { const Ax = R ? require('../engine/actions.js') : root.GDActions; if (Ax) Ax.ccEmergencyDecide = (st, level) => TT().rng() < Math.min(0.95, Math.max(0.02, 0.5 * (AI.W(level, 'soviet').ccEmerg || 1))); }   // CC 5.7 reserva de emergencia: decisión por peso aprendido
  AI.optCDBAgree = (st, side, level) => TT().rng() < Math.min(0.95, Math.max(0.02, 0.5 * (AI.W(level, side).optCDB || 1)));   // CC 5.7 regla opcional (ignorar las restricciones de CDB y de hojas alemanas): decisión por peso aprendido
  AI.opt13thAgree = (st, side, level) => TT().rng() < Math.min(0.95, Math.max(0.02, 0.5 * (AI.W(level, side).opt13th || 1)));
  // GD'42 3.6 Comisarios: perder un paso e ignorar la supresión es opcional => peso aprendido 'commissar' (1.0 = 50 % en un asalto, 25 % fuera de él); pierde el paso la unidad con más pasos.
  AI.commissarChoose = (st, side, level, stk, opts) => TT().rng() < Math.min(0.95, Math.max(0.02, (opts && opts.fromAssault ? 0.5 : 0.25) * (AI.W(level, side).commissar || 1))) ? stk[0] : null;
  // 9.2b: las armas P pueden disparar Point o Area contra B-targets => peso aprendido 'bArea' (1.0 = 30 % Area).
  AI.owFireType = (st, map, side, level, trig, kind, targets, firers) => TT().rng() < Math.min(0.9, Math.max(0.05, 0.3 * (AI.W(level, side).bArea || 1))) ? 'area' : 'point';
  AI.hook = ctl => { G.initChoice = (st, kind, winner) => { const lv = ctl(winner); return lv ? AI.initChoice(st, kind, winner, lv) : (G.humanInitChoice ? G.humanInitChoice(st, kind, winner) : 'first'); }; A.owVehSYR = (st, map, side, vs, trig) => { const lv = ctl(side); return lv ? AI.owVehSYR(st, map, side, lv, vs, trig) : false; }; A.owGate = (st, map, side, hex, kind, vs) => { const lv = ctl(side); return !lv ? true : AI.owGate(st, map, side, lv, vs); }; };
  // Sacrificio / cebo: una unidad barata avanza a la zona de fuego del rival para forzar que gaste Overwatch o fuego y abrir paso a la fuerza principal.
  AI.bait = (st, map, side, level, rng) => { const W = AI.W(level, side); if (level < 2 || rng() >= Math.min(1, W.bait)) return null;
    const foes = Object.values(st.units).filter(e => e.side !== side && e.hex && e.steps > 0 && !e.isMarker && e.mode === 'fire' && !e.status.fired && e.ty && e.ty.fire && !e.status.suppressed);
    if (!foes.length) return null;
    const mine = G.live(st, side).filter(u => u.hex && u.mode === 'move' && !u.status.moved && !u.status.fired && u.ma > 0 && !u.mounted && u.category === 'infantry' && ustr(u) > 0).sort((a, b) => ustr(a) - ustr(b));
    const avg = mine.length ? mine.reduce((a, u) => a + ustr(u), 0) / mine.length : 0; const u = mine.find(x => ustr(x) <= avg); if (!u) return null;
    const reach = A.reach(st, map, u.uid); let best = null;
    for (const h of Object.keys(reach)) { if (h === u.hex) continue; let ex = 0, adj = false; for (const f of foes) { const d = hd(map, h, f.hex); if (d <= 1) adj = true; if (d <= (f.ty.fire.range || 0)) ex += ustr(f); } if (adj || ex <= 0) continue;
      const sc = ex - 3 * S.stackAt(st, h, side).length; if (!best || sc > best.sc) best = { h, sc }; }
    if (!best) return null; if (!A.move(st, map, u.uid, best.h)) return null; return { uid: u.uid, hex: best.h }; };
  AI.playAction = (st, map, side, ctx) => {
    const level = ctx.level || 2, rng = ctx.rng || Math.random, objs = ctx.towns ? AI.objectives(st, ctx.towns, side, ctx.bridges) : (ctx.objectives || []);
    const rep = { arrivals: AI.placeArrivals(st, map, side, ctx.hexes, objs, rng), fires: [], moves: 0, assaults: [] };
    if (level >= 2) { rep.reserves = AI.reserves(st, map, side, AI.W(level, side)); if (side === 'german') { rep.trp = AI.trps(st, map, AI.W(level, side)); rep.artBox = AI.artilleryBox(st, map, AI.W(level, side)); } }
    if (ccGame() && A.ccEnterMap) { rep.ccEnter = []; for (const u of Object.values(st.units)) if (u.side === side && u.offmap && !u.hex && u.steps > 0 && u.assigned) { const zs = Object.keys(A.CC_ZONES[side] || {}).flatMap(z => A.ccZoneHexes(map, side, z)); const o = objs[0], tgt = o && map.hexes[o.hex] ? o.hex : null; const sorted = zs.slice().sort((a, b) => (tgt ? hd(map, a, tgt) - hd(map, b, tgt) : 0)); for (const h of sorted) { if (A.ccEnterMap(st, map, u.uid, h).ok) { rep.ccEnter.push(u.uid); break; } } } }
    // 1) fuego de las unidades en modo fuego; 2) cambio de modo y movimiento; 3) asaltos
    rep.fires = AI.fireAll(st, map, side, level, rng, objs);
    const attacker = side === 'soviet' || (ctx.posture === 'attack') || objs.length > 0;
    rep.baits = []; for (let i = 0; i < 2; i++) { const b = AI.bait(st, map, side, level, rng); if (b) rep.baits.push(b); else break; }
    if (attacker) rep.massAssaults = AI.massAssaults(st, map, side, level, rng, objs);
    // 24.1 Carriers: desmontar cerca del enemigo; montar la infantería libre en Vehicles del mismo hex antes de avanzar
    if (level >= 2) {
      const near = (u, r) => Object.values(st.units).some(e => e.side !== side && e.hex && e.steps > 0 && !e.isMarker && hd(map, u.hex, e.hex) <= r);
      for (const p of G.live(st, side)) if (p.mounted && p.mountedOn && p.hex && near(p, 4)) A.dismount(st, p.uid);
      if (attacker) for (const v of G.live(st, side)) { if (v.category !== 'vehicle' || !v.hex || !v.ma || v.status.moved || near(v, 8)) continue;
        for (const p of G.live(st, side).filter(x => x.hex === v.hex && x.category === 'infantry' && !x.mounted && x.ma && !x.status.fired && !x.status.moved && !x.status.suppressed && !x.status.paralyzed)) {
          if (rng() > AI.W(level, side).mount) continue; if (v.mode !== 'move') A.setMode(st, v.uid, 'move', AI.mvType(st, map, v, level, side)); if (p.mode !== 'move') A.setMode(st, p.uid, 'move', AI.mvType(st, map, p, level, side)); A.mount(st, p.uid, v.uid); } } }
    for (const u of G.live(st, side)) { if (!u.hex || u.status.moved || u.status.fired) continue;
      const enemyNear = Object.values(st.units).some(e => e.side !== side && e.hex && e.steps > 0 && !e.isMarker && hd(map, u.hex, e.hex) <= 6);
      if (u.status.suppressed || u.status.paralyzed) { if (!u.status.paralyzed && enemyNear && level >= 2 && rng() > Math.min(1, 0.6 * AI.W(level, side).recov) && AI.moveUnit(st, map, u, objs, level, rng)) continue; if (S.canRecover(st, u.hex, false, side)) { if (A.recoverStack) A.recoverStack(st, map, u.hex, side, false); else S.recover(st, u.hex, side); } continue; }
      if (attacker && u.ma) { if (u.mode !== 'move' && !enemyNear) A.setMode(st, u.uid, 'move', AI.mvType(st, map, u, level, side)); else if (u.mode !== 'move' && enemyNear && level >= 2 && u.category === 'infantry' && rng() < Math.min(1, 0.5 * AI.W(level, side).aggression)) A.setMode(st, u.uid, 'move', AI.mvType(st, map, u, level, side)); if (u.mode === 'move' && u.category === 'vehicle' && enemyNear && level >= 2 && rng() < 0.5 * (AI.W(level, side).impulse === undefined ? 0.6 : AI.W(level, side).impulse) && AI.impulseTactic(st, map, u, objs, level, rng)) { rep.moves++; rep.impulses = (rep.impulses || 0) + 1; } else if (u.mode === 'move' && AI.moveUnit(st, map, u, objs, level, rng)) rep.moves++; }
      else if (!attacker && u.mode === 'move' && !enemyNear) A.setMode(st, u.uid, 'fire');
    }
    rep.assaults = (rep.massAssaults || []).concat(AI.assaults(st, map, side, level, rng));
    if (side === 'soviet') A.removeFarMines(st, map, Math.min(1, AI.W(level, side).mineRmS), () => { const T_ = R ? require('../engine/tables.js') : root.TCS; return ((T_.d6() - 1) * 6 + (T_.d6() - 1) + 0.5) / 36; });   // GD'42 1.5e
    if (side === 'german' && st.bridges && level >= 2) { const VV = R ? require('../engine/victory.js') : root.GDVictory;   // GD'42 1.2c: destruye el puente si vehículos soviéticos se acercan
      for (const [n, hs] of Object.entries((VV.data && VV.data.bridges) || {})) { const near = Object.values(st.units).some(u => u.side === 'soviet' && u.category === 'vehicle' && u.hex && u.steps > 0 && hs.some(h => hd(map, u.hex, h) <= 6 * AI.W(level, side).demo)); if (near) { const r = A.destroyBridge(st, VV, n); if (r.ok) rep.bridge = n; } } }
    // salida de mapa (scenario 4.6/4.8): el soviético en un hex de salida sale
    if (side === 'soviet' && (st.scenario === '4.6' || st.scenario === '4.8') && level >= 2) { const VV = (typeof require !== 'undefined') ? require('../engine/victory.js') : root.GDVictory; rep.exits = 0; if (VV && VV.canExit) for (const u of G.live(st, side)) if (rng() < Math.min(1, AI.W(level, side).exit) && VV.canExit(st, map, u.uid) && VV.exitUnit(st, map, u.uid)) rep.exits++; }
    return rep;
  };
  // 18.8a: ¿auto-suprimir los hexes candidatos (A-targets/B no-vehículo en Fire Mode en o junto a una Attack Zone)? Decisión por peso aprendido (selfSup) según la exposición (pasos en el hex).
  AI.autoSuppress = (st, side, level, cands) => { if (level < 2) return []; const W = AI.W(level, side), T_ = R ? require('../engine/tables.js') : root.TCS; return cands.filter(h => { const steps = Object.values(st.units).filter(u => u.side === side && u.hex === h && u.steps > 0).reduce((a, u) => a + u.steps, 0), p = Math.min(1, 0.15 * (W.selfSup === undefined ? 1 : W.selfSup) * Math.min(6, steps)); return ((T_.d6() - 1) * 6 + (T_.d6() - 1) + 0.5) / 36 < p; }); };
  // 18.9d: ¿pasar a Move Mode los Vehicles en una Attack Zone? (el Point Fire de artillería tiene −1 contra Move Mode); decisión por peso aprendido (vehMove).
  AI.vehToMove = (st, side, level, cands) => { if (level < 2) return []; const W = AI.W(level, side), T_ = R ? require('../engine/tables.js') : root.TCS; const p = Math.min(1, 0.5 * (W.vehMove === undefined ? 1 : W.vehMove)); return cands.filter(() => ((T_.d6() - 1) * 6 + (T_.d6() - 1) + 0.5) / 36 < p); };
  // 25.1e: cuál de los AA Guns candidatos se compromete contra la Sortie: peso aprendido de agresión (≥1: el de más pasos, que aguanta mejor el Overwatch; si no, el de menos).
  AI.aaPick = (st, side, level, cs) => { const w = AI.W(level, side).aggression || 1; return cs.slice().sort((a, b) => w >= 1 ? b.steps - a.steps : a.steps - b.steps)[0]; };
  AI.aaGate = (st, side, level) => { if (level < 2) return true; const W = AI.W(level, side), T_ = R ? require('../engine/tables.js') : root.TCS; return ((T_.d6() - 1) * 6 + (T_.d6() - 1) + 0.5) / 36 < Math.min(1, 0.85 * W.aaUse); };
  // Tipo de Op Sheet para unidades libres (decisión opcional de la IA, sale de los pesos aprendidos): el soviético ataca casi siempre (1.4), el alemán defiende salvo que el peso favorezca atacar.
  AI.opType = (st, side, free, level) => { const W = AI.W(level == null ? 3 : level, side), T_ = R ? require('../engine/tables.js') : root.TCS, u = ((T_.d6() - 1) * 6 + (T_.d6() - 1) + 0.5) / 36, a = side === 'soviet' ? Math.min(1, 0.5 + 0.5 * W.opAtk) : Math.min(1, 0.6 * W.opAtk); return u < a ? 'Attack' : 'Hasty Defense'; };
  { const Ah = R ? require('../engine/actions.js') : root.GDActions; if (Ah) Ah.consolPick = (st, map, side) => AI.consolPick(st, map, side); }   // GD'42 1.3
  { const OPh = R ? require('../engine/opsheet.js') : root.GDOpSheet; if (OPh) OPh.mineKeep = (st, map, hs) => { const W = AI.W((st.aiLevel && st.aiLevel.german) || 3, 'german'), T_ = R ? require('../engine/tables.js') : root.TCS, A = R ? require('../engine/actions.js') : root.GDActions, foe = Object.values(st.units).filter(u => u.side === 'soviet' && u.hex && u.steps > 0 && !u.isMarker);
    return hs.filter(h => !foe.some(f => A.dist(map, f.hex, h) <= 12) && ((T_.d6() - 1) * 6 + (T_.d6() - 1) + 0.5) / 36 < Math.min(1, W.mineRm)); }; }   // 1.5e: retira (autoaprendizaje) los minefields sin enemigo a <=12 hexes, para liberar el tope de 15
  { const OPh = R ? require('../engine/opsheet.js') : root.GDOpSheet; if (OPh) OPh.nightChoice = (st, side) => { const W = AI.W((st.aiLevel && st.aiLevel[side]) || 3, side), T_ = R ? require('../engine/tables.js') : root.TCS, u = ((T_.d6() - 1) * 6 + (T_.d6() - 1) + 0.5) / 36; return u < Math.min(1, W.opHasty) ? 'hasty' : 'failure'; };   // GD'42 1.4f: Hasty Defense o fallo (opcional de la IA, autoaprendizaje)
  if (OPh) OPh.typeHook = (st, side, free) => AI.opType(st, side, free, (st.aiLevel && st.aiLevel[side]) || 3); }
  if (typeof module !== 'undefined') module.exports = AI; else root.GDAI = AI;
})(typeof self !== 'undefined' ? self : this);
