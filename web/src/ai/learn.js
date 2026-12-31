// Autoaprendizaje de la IA de GD'42 (en vivo, persistente): estrategia evolutiva (1+1)-ES con línea base, por bando y nivel.
//  - begin(): para cada bando controlado por la IA (niveles 2 y 3) elige los pesos de la partida: con prob. EXPLORE juega con una
//    versión perturbada de los pesos medios ("aspirante"); el resto, con los pesos medios.
//  - end(): calcula la recompensa de la partida (resultado + pérdidas relativas + progreso) y mueve los pesos medios hacia el
//    aspirante si superó a la línea base (o en sentido contrario si fue peor). Nivel 3 aprende más rápido que el 2.
//  - observe(): perfil del oponente (agresividad/movilidad) para adaptar el nivel 3 (más cobertura/defensa frente a un rival agresivo).
//  - Nivel 1 no aprende (pasivo/aleatorio). Persistencia: localStorage (try/catch) o el almacén que se pase a load().
(function (root) {
  const L = {};
  L.KEY = 'gd42_ai_learn_v1';
  L.EXPLORE = 0.6;
  L.SIGMA = { 2: 0.12, 3: 0.2 };       // desviación relativa de la perturbación
  L.LR = { 2: 0.35, 3: 0.6 };          // fracción del paso hacia el aspirante
  L.LIMITS = { optCDB: [0.1, 2.5], ccFlak: [0.1, 2.5], ccEmerg: [0.1, 2.5], ccExit: [0.1, 2.5], optNorrey: [0.1, 2.5], opt13th: [0.1, 2.5], initFirst: [0.2, 1.8], bArea: [0.1, 2.5], commissar: [0.1, 2.5], ovsWeak: [0.2, 1.8], mort70: [0.1, 1.5], navAim: [0.1, 1.5], recap: [0.05, 1], impulse: [0, 2], retreat: [0.2, 3], advance: [0.2, 3], cover: [0.05, 2.5], danger: [0.05, 2.5], fire: [0.3, 2.5], assault: [0.3, 2.5], aggression: [0.3, 2.5], hold: [0, 2],
    focus: [0.05, 1], objFire: [0, 2.5], mount: [0, 1], objRisk: [0.4, 2], ground: [0.5, 2.5], overkill: [1, 2], mass: [0.3, 2], bait: [0, 1], guard: [0, 2], support: [0, 1.5], disperse: [0, 1.5], ow: [0.2, 2],
    airThr: [0.3, 2.5], artThr: [0.3, 2.5], artRes: [0, 2], resFrac: [0.3, 2], commit: [0.4, 2], demo: [0.4, 2], exit: [0.2, 2], box: [0.4, 2], trp: [0.25, 1], recov: [0.3, 2], flank: [0, 1.5], opAtk: [0, 1.5], objPick: [0.05, 1], consol: [0, 1], lossSpread: [0, 1], opHasty: [0, 1], mineRm: [0, 1], mineRmS: [0.2, 1], aaUse: [0.2, 1.5], selfSup: [0, 2], vehMove: [0, 2] };
  L.KEYS = Object.keys(L.LIMITS);
  L.state = { v: 1, sets: {}, opp: { german: { aggr: 0.5, n: 0 }, soviet: { aggr: 0.5, n: 0 } }, games: 0, log: [] };
  L.cur = {};         // partida en curso: { 'bando': {level, w, base, eps, explore} }
  let store = null, AI = null;
  const clamp = (k, x) => Math.min(L.LIMITS[k][1], Math.max(L.LIMITS[k][0], x));
  const key = (side, level) => side + ':' + level;
  const gauss = rng => { let u = 0, v = 0; while (!u) u = rng(); while (!v) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  L.attach = (ai, storage) => { AI = ai; { const id = root.__gameId; L.KEY = 'gd42_ai_learn_v1' + (id && id !== 'gd42' ? '_' + id : ''); }   // un almacén de aprendizaje POR JUEGO (antes BR/CC/Omaha compartían el de GD'42 en el mismo origen)
  store = storage !== undefined ? storage : (typeof localStorage !== 'undefined' ? localStorage : null); return L.load(); };
  L.load = () => { try { const t = store && store.getItem(L.KEY); if (t) { const o = JSON.parse(t); if (o && o.v === 1) L.state = Object.assign(L.state, o); } } catch (e) { /* sin almacenamiento */ } return L.state; };
  L.save = () => { try { if (store) store.setItem(L.KEY, JSON.stringify(L.state)); return true; } catch (e) { return false; } };
  L.reset = () => { L.state = { v: 1, sets: {}, opp: { german: { aggr: 0.5, n: 0 }, soviet: { aggr: 0.5, n: 0 } }, games: 0, log: [] }; L.cur = {}; if (AI) AI.sideW = {}; L.save(); };
  // Pesos medios del conjunto bando:nivel (inicial: nivel 3 = pesos entrenados offline; nivel 2 = DEFAULT_W)
  L.mean = (side, level) => { const s = L.state.sets[key(side, level)]; if (s) return Object.assign({}, AI.DEFAULT_W, s.w); return Object.assign({}, level === 3 ? (AI.sideBase && AI.sideBase[side] || AI.weights) : AI.DEFAULT_W); };
  // Adaptación al perfil del oponente (sólo nivel 3): rival agresivo -> más cobertura y menos riesgo de ataques propios
  L.adapt = (w, side, level) => { if (level < 3) return w; const o = L.state.opp[side === 'german' ? 'soviet' : 'german'], f = o.n >= 3 ? (o.aggr - 0.5) : 0, a = Object.assign({}, w);
    a.cover = clamp('cover', a.cover * (1 + 0.5 * f)); a.danger = clamp('danger', a.danger * (1 + 0.4 * f)); a.assault = clamp('assault', a.assault * (1 - 0.3 * f)); return a; };

  // Inicio de partida. levels = { german: 0|1|2|3, soviet: ... } (0 = humano). rng opcional (tests).
  L.begin = (st, levels, rng) => {
    rng = rng || Math.random; L.cur = {}; AI.sideW = {};
    for (const side of ['german', 'soviet']) { const lv = levels[side]; if (lv !== 2 && lv !== 3) continue;
      const base = L.mean(side, lv), explore = rng() < L.EXPLORE, eps = {}, w = Object.assign({}, base);
      if (explore) for (const k of L.KEYS) { eps[k] = gauss(rng); w[k] = clamp(k, base[k] * (1 + L.SIGMA[lv] * eps[k])); }
      L.cur[side] = { level: lv, base, w, eps, explore, init: L.strength(st, side), initEnemy: L.strength(st, side === 'german' ? 'soviet' : 'german') };
      AI.sideW[key(side, lv)] = L.adapt(w, side, lv); }
    return L.cur; };
  L.strength = (st, side) => Object.values(st.units).filter(u => u.side === side && !u.isMarker).reduce((a, u) => a + (u.steps || 0), 0);

  // Recompensa en [-1, 1]: 0.5·resultado + 0.5·(daño al enemigo − 0.6·daño propio)/fuerza inicial + progreso (soviético)
  L.reward = (winner, side, lossOwn, lossEnemy, initOwn, initEnemy, progress) => {
    const res = winner === 'draw' || !winner ? 0 : (winner === side ? 1 : -1);
    const shape = (lossEnemy / Math.max(1, initEnemy)) - 0.6 * (lossOwn / Math.max(1, initOwn)) + (side === 'soviet' ? 0.3 * (progress || 0) / 100 : 0);
    return Math.max(-1, Math.min(1, 0.5 * res + 0.5 * Math.max(-1, Math.min(1, shape * 2)))); };
  L.rewardFromState = (st, side, winner, progress) => { const c = L.cur[side], enemy = side === 'german' ? 'soviet' : 'german';
    return L.reward(winner, side, c.init - L.strength(st, side), c.initEnemy - L.strength(st, enemy), c.init, c.initEnemy, progress); };

  // Fin de partida: actualiza pesos medios y línea base. r = { german: recompensa, soviet: recompensa } (sólo bandos de la IA)
  L.end = (r) => {
    for (const side of Object.keys(L.cur)) { const c = L.cur[side], k = key(side, c.level); if (r[side] == null) continue;
      const s = L.state.sets[k] = L.state.sets[k] || { w: Object.assign({}, c.base), b: 0, n: 0, wins: 0 };
      if (c.explore && s.n > 0) { const adv = r[side] - s.b;                         // ventaja frente a la línea base
        for (const q of L.KEYS) { const step = L.LR[c.level] * Math.max(-1, Math.min(1, adv * 2)) * L.SIGMA[c.level] * c.eps[q]; s.w[q] = clamp(q, s.w[q] * (1 + step)); } }
      s.b = s.n === 0 ? r[side] : s.b + 0.2 * (r[side] - s.b); s.n++; if (r[side] > 0.25) s.wins++; L.state.log.push([side, c.level, +r[side].toFixed(3), c.explore ? 1 : 0]);
      if (L.state.log.length > 200) L.state.log.shift(); }
    L.state.games++; L.save(); L.cur = {}; AI.sideW = {}; return L.summary(); };

  // Perfil del oponente: llamar al comienzo de la Action Phase de la IA (el rival acaba de jugar la suya)
  L.observe = (st, aiSide) => { const foe = aiSide === 'german' ? 'soviet' : 'german', us = Object.values(st.units).filter(u => u.side === foe && u.hex && u.steps > 0 && !u.isMarker); if (us.length < 3) return;
    const act = us.filter(u => u.status && (u.status.moved || u.status.assaulted)).length / us.length, o = L.state.opp[foe];
    o.aggr = o.n === 0 ? act : o.aggr + Math.max(0.05, 1 / (o.n + 1)) * (act - o.aggr); o.n++; };
  L.summary = () => { const o = {}; for (const [k, s] of Object.entries(L.state.sets)) o[k] = { partidas: s.n, victorias: s.wins, base: +s.b.toFixed(2), pesos: Object.fromEntries(Object.entries(s.w).map(([a, b]) => [a, +b.toFixed(2)])) }; return { partidas: L.state.games, conjuntos: o, oponente: L.state.opp }; };
  if (typeof module !== 'undefined') module.exports = L; else root.GDLearn = L;
})(typeof self !== 'undefined' ? self : this);
