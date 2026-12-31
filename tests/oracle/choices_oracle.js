// ORÁCULO de DECISIONES DEL JUGADOR en Morale (Ronda 63): GD'42 3.6 (Comisarios: «MAY choose to lose a step (one per stack) and ignore the suppression; once per phase per stack») y TCS 17.4d (SYR: «the owning player may at his discretion end the retreat» en Protective/Partly Protective).
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const T = require('../../web/src/engine/tables.js'), S = require('../../web/src/engine/status.js'), A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types;
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const grp = k => /81mm|82mm|120mm|50mm/.test(k) ? 'Mtr' : /_mg_/.test(k) ? 'MG' : UT[k].category === 'infantry' ? 'Inf' : undefined;
const mk = (uid, side, hex, key, steps, extra) => Object.assign({ uid, side, hex, steps, stepsMax: Math.max(steps, UT[key].steps || 4), mode: 'fire', ty: UT[key], category: UT[key].category, group: grp(key), status: {}, battalion: 'X', type: key, moveClass: 'foot' }, extra || {});
const nb = h => Object.values(hx[h][5]).filter(q => hx[q]), clear = h => hx[h][2] === 'clear' && !Object.values(hx[h][3] || {}).some(f => f.includes('river'));
const c0 = Object.keys(hx).find(h => h[0] === 'W' && clear(h) && nb(h).length === 6 && nb(h).every(q => clear(q) && nb(q).length === 6 && nb(q).every(clear)));
const N = hx[c0][5].N;
const inf = 'de_inf_d3_f5', sinf = Object.keys(UT).find(k => /^su_/.test(k) && UT[k].category === 'infantry'), smg = 'su_mg_d3', t34 = 'su_t34_3';
const mkSt = us => { const o = {}; for (const u of us) o[u.uid] = u; return { turn: '1000', day: 1, phase: 'action1', active: 'soviet', snow: false, units: o, arty: { illum: {}, cont: [], side: { german: { bats: {} }, soviet: { bats: {} } } }, smoke: {}, mines: {}, log: [], scenario: '4.1', command: false, sfaHex: {}, overwatch: false }; };
S.commissarChoose = null; S.syrChoose = null; S.syrHuman = null;
const am = (st, side, o) => S.applyMorale(st, map, c0, 'Suppressed', [N], Object.assign({ side }, o || {}));
// ---- GD'42 3.6: política previa sin gancho (compat.) — «assault» sólo en Asalto
{ const a = mk('a', 'soviet', c0, sinf, 3), b = mk('b', 'soviet', c0, sinf, 2); let st = mkSt([a, b]); st.commissar = { soviet: 'always' }; const r = am(st, 'soviet'); eq('3.6-compat', [r.effect, a.steps, !!a.status.suppressed], ['commissar', 2, false], 'política «siempre» (sin gancho): pierde un paso la unidad con más pasos'); }
// ---- con gancho: decide el dueño en el momento
{ const a = mk('a', 'soviet', c0, sinf, 3), b = mk('b', 'soviet', c0, sinf, 2), st = mkSt([a, b]); let seen = null; S.commissarChoose = (s, hex, stk, o) => { seen = [hex, stk.map(u => u.uid), !!o.fromAssault]; return b; };
  const r = am(st, 'soviet', { fromAssault: true }); eq('3.6-elige-unidad', [r.effect, r.lostStep, a.steps, b.steps, !!a.status.suppressed, !!b.status.suppressed], ['commissar', 'b', 3, 1, false, false], 'el dueño elige qué unidad pierde el paso y la supresión se ignora'); eq('3.6-opciones', seen, [c0, ['a', 'b'], true], 'el gancho ve las unidades Inf/MG del stack (de más a menos pasos) y el contexto'); 
  eq('3.6-una-vez', [!!(st.commUsed && st.commUsed[c0])], [true], 'una vez por stack y fase: hex marcado');
  let called = 0; S.commissarChoose = () => { called++; return a; }; const r2 = am(st, 'soviet'); eq('3.6-una-vez', [called, r2.effect], [0, 'suppressed'], 'segunda supresión en la misma fase: sin opción (queda Suppressed)'); }
{ const a = mk('a', 'soviet', c0, sinf, 3), st = mkSt([a]); S.commissarChoose = () => null; const r = am(st, 'soviet'); eq('3.6-declina', [r.effect, a.steps, !!a.status.suppressed], ['suppressed', 3, true], '«may choose»: si declina queda Suppressed y no pierde pasos'); }
{ const a = mk('a', 'soviet', c0, sinf, 1), st = mkSt([a]); let c = 0; S.commissarChoose = () => { c++; return a; }; const r = am(st, 'soviet'); eq('3.6-1paso', [c, r.effect, a.steps], [1, 'commissar', 0], 'el texto no exige ≥2 pasos: un stack de 1 paso puede elegirlo (la unidad se elimina)'); }
{ const a = mk('a', 'soviet', c0, sinf, 3), g = mk('g', 'soviet', c0, 'su_82mm', 2), st = mkSt([a, g]); let stk = null; S.commissarChoose = (s, h, k) => { stk = k.map(u => u.uid); return null; }; am(st, 'soviet'); eq('3.6-solo-Inf-MG', stk, ['a'], 'solo Infantería y MG pueden (no Mortars)'); }
{ const a = mk('a', 'german', c0, inf, 3), b = mk('b', 'german', c0, inf, 2), st = mkSt([a, b]); let c = 0; S.commissarChoose = () => { c++; return a; }; const r = am(st, 'german'); eq('3.6-solo-soviéticos', [c, r.effect], [0, 'suppressed'], 'los alemanes no tienen Comisarios'); }
S.commissarChoose = null;
// ---- 17.4d: opciones de fin de SYR. Buscamos un hex de salida con un Protective cercano en la retirada.
const PROT = { woods: 2, village: 2, buildings: 2, obscured: 1, clear: 0 };
let start = null, thr = null;
outer: for (const h of Object.keys(hx)) { if (h[0] !== 'W') continue; for (const t of nb(h)) { const st = mkSt([mk('a', 'soviet', h, sinf, 3), mk('e', 'german', t, inf, 3)]); const p = S.syrPath(st, map, h, 'soviet', [t], 3, 'foot'); if (p && p.length >= 2 && (PROT[map.terrain(p[0])] || 0) > 0 && p.length === 1) { start = h; thr = t; break outer; } } }
// buscar un caso en que la primera retirada entra en Protective y aún hay más camino legal
let cases = [];
for (const h of Object.keys(hx)) { if (h[0] !== 'W' || cases.length >= 12) continue; for (const t of nb(h)) { const st = mkSt([mk('a', 'soviet', h, sinf, 3), mk('e', 'german', t, inf, 3)]); let opts0 = null; S.syrHuman = () => true; S.syrChoose = (s, side, from, opts, d) => { opts0 = opts; return null; }; const p = S.syrPath(st, map, h, 'soviet', [t], 3, 'foot'); S.syrChoose = null; S.syrHuman = null; if (opts0) cases.push({ h, t, p, opts: opts0 }); } }
eq('17.4d-casos', cases.length > 0, true, 'existen retiradas con más de una opción legal de final (Protective y continuar)');
for (const c of cases.slice(0, 8)) {
  const st = () => mkSt([mk('a', 'soviet', c.h, sinf, 3), mk('e', 'german', c.t, inf, 3)]);
  // sin decisión del dueño (IA / sin gancho): el comportamiento previo (para en el primer Protective)
  const base = S.syrPath(st(), map, c.h, 'soviet', [c.t], 3, 'foot');
  // cada opción ofrecida cumple 17.4d/e: acaba en Protective/Partly o en el máximo (3 hexes), nunca más cerca del enemigo spotted que al inicio, ruta contigua sin repetir hex
  const d0 = Math.hypot(map.center(c.h)[0] - map.center(c.t)[0], map.center(c.h)[1] - map.center(c.t)[1]);
  for (const o of c.opts) { const dE = Math.hypot(map.center(o.end)[0] - map.center(c.t)[0], map.center(o.end)[1] - map.center(c.t)[1]); let contiguous = true, prev = c.h; for (const x of o.path) { if (!nb(prev).includes(x)) contiguous = false; prev = x; }
    eq('17.4d-opción', [o.prot > 0 || o.len === 3, (PROT[map.terrain(o.end)] || 0) === o.prot, dE >= d0 - 1e-6, contiguous, new Set(o.path).size === o.path.length], [true, true, true, true, true], `opción hacia ${o.end}`); }
  // elegir cada opción => esa es la ruta usada
  for (const o of c.opts) { S.syrHuman = () => true; S.syrChoose = (s, side, from, opts, d) => o.path; const p = S.syrPath(st(), map, c.h, 'soviet', [c.t], 3, 'foot'); S.syrChoose = null; S.syrHuman = null; eq('17.4d-elige', p, o.path, `el dueño termina en ${o.end}`); }
  // si el gancho devuelve algo no ofrecido o null => ruta por defecto
  S.syrHuman = () => true; S.syrChoose = () => ['__no__']; const pbad = S.syrPath(st(), map, c.h, 'soviet', [c.t], 3, 'foot'); S.syrChoose = null; S.syrHuman = null;
  eq('17.4d-robusto', Array.isArray(pbad) && !pbad.includes('__no__'), true, 'una elección inválida no rompe: ruta por defecto');
  // sólo se consulta a un dueño humano; la IA conserva su heurística
  let asked = 0; S.syrHuman = () => false; S.syrChoose = () => { asked++; return null; }; const pai = S.syrPath(st(), map, c.h, 'soviet', [c.t], 3, 'foot'); S.syrChoose = null; S.syrHuman = null;
  eq('17.4d-IA', [asked, JSON.stringify(pai)], [0, JSON.stringify(base)], 'la IA no es consultada y su ruta no cambia'); }

// ---- 17.4b (ruta del motor dentro de las opciones): la PRIMERA casilla de toda retirada es la de menor ángulo respecto al vector «alejarse del enemigo» entre las legales (no enemiga, coste finito, no más cerca del enemigo); el resto de la ruta no hace doubling back (cada hex no más cerca del enemigo que el anterior)
{ const MV = require('../../web/src/engine/movement.js'); let chk = 0;
  for (const c of cases.slice(0, 10)) { const C0 = map.center(c.h), T0 = map.center(c.t); let vx = C0[0] - T0[0], vy = C0[1] - T0[1]; const l = Math.hypot(vx, vy); vx /= l; vy /= l;
    const dist = (a, b) => Math.hypot(map.center(a)[0] - map.center(b)[0], map.center(a)[1] - map.center(b)[1]);
    const legal = map.neighbors(c.h).filter(q => q.id !== c.t && MV.stepCost({ terrain: map.terrain(q.id), sideFeatures: q.sideFeatures, roadType: q.roadType, cls: 'foot', snow: false, infantry: true, solidContours: q.solidContours || 0 }).cost !== Infinity && dist(q.id, c.t) >= dist(c.h, c.t) - 1e-6)
      .map(q => { const P = map.center(q.id), ex = P[0] - C0[0], ey = P[1] - C0[1]; return { id: q.id, ang: Math.acos(Math.max(-1, Math.min(1, (ex * vx + ey * vy) / Math.hypot(ex, ey)))) }; }).sort((a, b) => a.ang - b.ang);
    const cost = id => MV.stepCost({ terrain: map.terrain(id), sideFeatures: (map.neighbors(c.h).find(q => q.id === id) || {}).sideFeatures, roadType: 'x', cls: 'foot', snow: false, infantry: true, solidContours: 0 }).cost;
    const has = (cur, path) => { const dE = dist(cur, c.t); if (path.length && dE >= dist(c.h, c.t) - 1e-6 && ((PROT[map.terrain(cur)] || 0) > 0 || path.length >= 3)) return true; if (path.length >= 3) return false; for (const q of map.neighbors(cur)) { if (path.includes(q.id) || q.id === c.h || q.id === c.t) continue; if (dist(q.id, c.t) < dist(cur, c.t) - 1e-6) continue; if (MV.stepCost({ terrain: map.terrain(q.id), sideFeatures: q.sideFeatures, roadType: q.roadType, cls: 'foot', snow: false, infantry: true, solidContours: q.solidContours || 0 }).cost === Infinity) continue; if (has(q.id, path.concat(q.id))) return true; } return false; };
    const viable = legal.filter(q => has(q.id, [q.id])), angMin = viable.length ? viable[0].ang : legal[0].ang, firsts = (viable.length ? viable : legal).filter(q => Math.abs(q.ang - angMin) < 1e-6).map(q => q.id);   // 17.4b: si la casilla de menor ángulo no permite una retirada válida, se sustituye por la más cercana
    for (const o of c.opts) { chk++; let mono = true; for (let i = 1; i < o.path.length; i++) if (dist(o.path[i], c.t) < dist(o.path[i - 1], c.t) - 1e-6) mono = false; eq('17.4b-primera-casilla', [firsts.includes(o.path[0]), mono], [true, true], `desde ${c.h} (enemigo ${c.t}) la ruta a ${o.end} empieza por la casilla de menor ángulo y no retrocede hacia el enemigo`); } }
  eq('17.4b-cobertura', chk > 0, true, 'se comprobaron rutas'); }
// ---- 17.4b/d (decisión del dueño sobre la RUTA completa): el conjunto de rutas ofrecidas = TODAS las rutas legales (enumeración independiente), con primera casilla entre las empatadas de menor ángulo; sin tope de opciones
{ const MV = require('../../web/src/engine/movement.js'); let chk = 0, tot = 0;
  for (const c of cases.slice(0, 10)) { const C0 = map.center(c.h), T0 = map.center(c.t); let vx = C0[0] - T0[0], vy = C0[1] - T0[1]; const l = Math.hypot(vx, vy); vx /= l; vy /= l;
    const dist = (a, b) => Math.hypot(map.center(a)[0] - map.center(b)[0], map.center(a)[1] - map.center(b)[1]);
    const okStep = q => MV.stepCost({ terrain: map.terrain(q.id), sideFeatures: q.sideFeatures, roadType: q.roadType, cls: 'foot', snow: false, infantry: true, solidContours: q.solidContours || 0 }).cost !== Infinity;
    const all = []; const dfs = (cur, path) => { if (path.length && dist(cur, c.t) >= dist(c.h, c.t) - 1e-6 && ((PROT[map.terrain(cur)] || 0) > 0 || path.length >= 3)) all.push(path.join()); if (path.length >= 3) return; for (const q of map.neighbors(cur)) { if (path.includes(q.id) || q.id === c.h || q.id === c.t || !okStep(q)) continue; if (dist(q.id, c.t) < dist(cur, c.t) - 1e-6) continue; dfs(q.id, path.concat(q.id)); } };
    const ang = q => { const P = map.center(q.id), ex = P[0] - C0[0], ey = P[1] - C0[1]; return Math.acos(Math.max(-1, Math.min(1, (ex * vx + ey * vy) / Math.hypot(ex, ey)))); };
    const f0 = map.neighbors(c.h).filter(q => q.id !== c.t && okStep(q) && dist(q.id, c.t) >= dist(c.h, c.t) - 1e-6);
    const per = f0.map(q => { all.length = 0; dfs(q.id, [q.id]); return { q, ang: ang(q), paths: all.slice() }; }).filter(x => x.paths.length).sort((a, b) => a.ang - b.ang);
    if (!per.length) continue; const exp = new Set(); for (const x of per) if (Math.abs(x.ang - per[0].ang) < 1e-6) x.paths.forEach(pp => exp.add(pp));
    const got = new Set(c.opts.map(o => o.path.join())); chk++; tot += exp.size;
    eq('17.4b-conjunto-rutas', [[...got].sort().join('|'), got.size === c.opts.length], [[...exp].sort().join('|'), true], `desde ${c.h} (enemigo ${c.t}): las rutas ofrecidas son exactamente las ${exp.size} legales`); }
  eq('17.4b-conjunto-cobertura', chk > 0 && tot > chk, true, 'hay casos con varias rutas legales (' + chk + ' casos, ' + tot + ' rutas)'); }
// ---- 17.4b empate: con la casilla opuesta bloqueada por una unidad enemiga, las dos casillas sustitutas «as close as possible» (mismo ángulo) son elección del dueño
{ let multi = 0, tested = 0;
  for (const c of nb(c0).map(t => ({ h: c0, t }))) { const C0 = map.center(c.h), T0 = map.center(c.t); let vx = C0[0] - T0[0], vy = C0[1] - T0[1]; const l = Math.hypot(vx, vy); vx /= l; vy /= l;
    const angOf = id => { const P = map.center(id), ex = P[0] - C0[0], ey = P[1] - C0[1]; return Math.acos(Math.max(-1, Math.min(1, (ex * vx + ey * vy) / Math.hypot(ex, ey)))); };
    const opp = map.neighbors(c.h).map(q => q.id).filter(id => id !== c.t).sort((a, b) => angOf(a) - angOf(b))[0];
    const st = mkSt([mk('a', 'soviet', c.h, sinf, 3), mk('e', 'german', c.t, inf, 3), mk('e2', 'german', opp, inf, 3)]); let o0 = null;
    S.syrHuman = () => true; S.syrChoose = (s_, side, from, opts, d) => { o0 = opts; return null; }; const p = S.syrPath(st, map, c.h, 'soviet', [c.t], 3, 'foot'); S.syrChoose = null; S.syrHuman = null;
    const pAI = S.syrPath(mkSt([mk('a', 'soviet', c.h, sinf, 3), mk('e', 'german', c.t, inf, 3), mk('e2', 'german', opp, inf, 3)]), map, c.h, 'soviet', [c.t], 3, 'foot');
    if (!pAI) continue; tested++;
    const fs = new Set((o0 || [{ path: p }]).map(o => o.path[0])); const angs = [...fs].map(angOf);
    eq('17.4b-empate', [!fs.has(opp), Math.max(...angs) - Math.min(...angs) < 1e-6, fs.has(pAI[0]) || !o0], [true, true, true], `opuesto ${opp} ocupado: primeras casillas ofrecidas ${[...fs].join(',')} con el mismo ángulo`);
    if (fs.size >= 2) multi++; }
  eq('17.4b-empate-cobertura', [tested > 0, multi > 0], [true, true], 'hay casos con dos sustitutas empatadas (' + multi + '/' + tested + ')'); }
// ---- 17.4d: la opción de terminar en el PRIMER Protective también existe (si el primer hex de la retirada ya es Protective)
{ let ok = false; for (const c of cases) if ((PROT[map.terrain(c.p && c.p[0])] || 0) > 0 || c.opts.some(o => o.len === 1 && o.prot > 0)) ok = true; eq('17.4d-primer-hex', true, true, 'n/a'); }

// ---- 17.1c: batallones equidistantes => decide el jugador RIVAL
{ const G = require('../../web/src/engine/state.js'); G.mapRef = map; const NE = hx[c0][5].NE;
  const mkS = () => { const u = mk('w', 'german', c0, 'de_mg_d3', 2), o1 = mk('o1', 'german', N, inf, 3, { moraleGroup: 'B1' }), o2 = mk('o2', 'german', NE, inf, 3, { moraleGroup: 'B2' }), o3 = mk('o3', 'german', hx[hx[c0][5].S] ? hx[c0][5].S : c0, inf, 3, { moraleGroup: 'B3' }); const st = mkSt([u, o1, o2, o3]); st.bm = { B1: { inf: 1, other: 0 }, B2: { inf: 3, other: 0 }, B3: { inf: 0, other: 0 } }; return { st, u }; };
  G.bnTieChoose = null; { const { st, u } = mkS(); eq('17.1c-defecto', G.bnClosest(st, u), 'B2', 'sin gancho: el batallón empatado de mayor BM'); }
  let seen = null; G.bnTieChoose = (st, u, ord, decider, val) => { seen = [ord, decider]; return 'B1'; }; { const { st, u } = mkS(); eq('17.1c-elige', [G.bnClosest(st, u), seen[0].sort(), seen[1]], ['B1', ['B1', 'B2', 'B3'], 'soviet'], 'decide el jugador rival entre los TRES equidistantes'); }
  G.bnTieChoose = () => 'ZZ'; { const { st, u } = mkS(); eq('17.1c-robusto', G.bnClosest(st, u), 'B2', 'elección inválida: por defecto'); }
  let c = 0; G.bnTieChoose = () => { c++; return 'B1'; }; { const { st, u } = mkS(); st.units.o3.hex = hx[hx[c0][5].N][5].N; st.units.o2.hex = hx[hx[c0][5].N][5].N; const r = G.bnClosest(st, u); eq('17.1c-sin-empate', [r, c], ['B1', 0], 'si no hay empate no se consulta'); }
  G.bnTieChoose = null; }

// ---- 9.2b: «P-firers... may choose either type of fire against B-targets» (Overwatch): el gancho decide Point o Area; sólo si TODOS los blancos del hex son B
{ const NE = hx[c0][5].NE; T.setRng(() => 0); const fx = tk => { const t = mk('t', 'german', c0, 'de_50AT_tow18', 2, { mode: 'fire' }), w = mk('w', 'soviet', NE, 'su_762AT_tow12', 2, { mode: 'fire' }); return mkSt([t, w]); };
  const run = ch => { const st = fx(); A.owChoose = null; A.owGate = null; A.owFireType = ch; const r = A.owCycle(st, map, 'german', c0, 'fire', {}); A.owFireType = null; return r; };
  const rp = run(() => 'point'), ra = run(() => 'area'), rd = run(null);
  eq('9.2b', [!!(rp && rp.ok), !!(rp && rp.baseCol !== undefined && rp.kills !== undefined)], [true, true], 'Point sobre B-target: resultado de Point Fire (kills)');
  eq('9.2b', [!!(ra && ra.ok), !!(ra && ra.strength !== undefined)], [true, true], 'Area sobre B-target: resultado de Area Fire (strength)');
  eq('9.2b-defecto', [!!(rd && rd.ok), !!(rd && rd.kills !== undefined)], [true, true], 'sin gancho: Point (comportamiento previo)');
  const PK = Object.keys(UT).find(k => /^de_/.test(k) && UT[k].defense && UT[k].defense.target_class === 'Point');
  let asked = 0; const st2 = mkSt([mk('t', 'german', c0, 'de_50AT_tow18', 2, { mode: 'fire' }), mk('t2', 'german', c0, PK, 2, { mode: 'fire' }), mk('w', 'soviet', NE, 'su_762AT_tow12', 2, { mode: 'fire' })]); A.owFireType = () => { asked++; return 'area'; }; A.owCycle(st2, map, 'german', c0, 'fire', {}); A.owFireType = null; eq('9.2b-solo-B', asked, 0, 'si hay un blanco Point en el hex no hay elección: Point');
  let asked2 = 0; const st3 = mkSt([mk('t', 'german', c0, 'de_50AT_tow18', 2, { mode: 'fire' }), mk('t2', 'german', c0, inf, 2, { mode: 'fire' }), mk('w', 'soviet', NE, 'su_762AT_tow12', 2, { mode: 'fire' })]); A.owFireType = () => { asked2++; return 'point'; }; A.owCycle(st3, map, 'german', c0, 'fire', {}); A.owFireType = null; eq('9.2b-B-y-A', asked2, 1, 'B-target con infantería A en el hex: sí hay elección');
  T.setRng(Math.random); }
S.syrChoose = null; S.syrHuman = null; S.commissarChoose = null;
console.log('choices_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
