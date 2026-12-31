// ORÁCULO INDEPENDIENTE (Ronda 116): GD'42 1.5b «Set Up Codes» — bajas de Set up entre paréntesis (#): tipo indicado (Infantry incluye SMG, no MG), reparto a elección del dueño (sustituye a TCS 27.1e),
// unidades eliminadas fuera del juego y sin contar para Battalion/Vehicle Morale; resto de unidades a plena fuerza (27.1d).
// Método: (1) frases del texto; (2) las bajas se re-leen del TEXTO de escenarios (gd42_scenarios.txt) y se comparan con las del roster (misma multiconjunto por escenario);
// (3) para TODOS los escenarios y líneas: el estado de G.newGame tiene exactamente las bajas del texto sobre la selección de tipo calculada con campos independientes del roster (category/group/weapon_label), 
// nada más cambia, ninguna ficha a 0 pasos en el estado ni en las listas de despliegue; (4) la API de reparto (G.setupLossSet): validación (suma exacta, enteros, ≤ pasos, unidades ajenas) con estado intacto al rechazar,
// aceptación de repartos aleatorios y de los dos de la IA, reversibilidad, listas de despliegue y moral recalculados; (5) IA: probabilidad ligada al peso aprendido; (6) LEDGER.
const fs = require('fs'), root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js'), AI = require(root + '/web/src/ai/ai.js');
const R = require(root + '/web/assets/roster.json'), UT = require(root + '/web/assets/unit_types.json').types, RL = require(root + '/web/assets/rules.json');
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 25) console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
// ---- T0
const t15b = RL.docs[0].blocks.find(b => b.id === '1.5b').t.replace(/\s+/g, ' ');
for (const ph of ['steps of the type indicated may be removed in any manner desired', 'The Infantry designation includes SMG but not MG units', 'Units which are eliminated in this process do NOT count towards Battalion or Vehicle Morale', 'Players may assign step losses in any manner desired within the given formation (this supersedes TCS rule 27.1e)', 'all formations have a Battalion or Vehicle Morale of 0 at the start of each scenario'])
  eq('T0-1.5b', t15b.includes(ph), true, 'frase: ' + ph);
const t27 = RL.docs[1].blocks.find(b => b.id === '27.1e').t.replace(/\s+/g, ' '); eq('T0-27.1e', /spread losses as equally as possible/.test(t27), true, '27.1e (supeditada por 1.5b)');
// ---- texto de escenarios: multiconjunto de bajas por escenario
const txt = fs.readFileSync(root + '/tests/oracle/data/gd42_scenarios.txt', 'utf8').replace(/\r/g, '');
const heads = [...txt.matchAll(/^4\.(\d+) /gm)].map(m => ({ id: '4.' + m[1], i: m.index })).filter(h => R.scenarios[h.id]); const blocks = {}; heads.forEach((h, k) => { blocks[h.id] = txt.slice(h.i, k + 1 < heads.length ? heads[k + 1].i : txt.length).replace(/-\n(?=[a-z])/g, '').replace(/\s+/g, ' '); });
const textLoss = id => [...blocks[id].matchAll(/-(\d+)x([A-Za-z0-9\-]+)/g)].map(m => m[1] + 'x' + m[2].replace(/s$/, '')).sort();
const rosterLoss = id => { const o = []; for (const sd of ['german', 'soviet']) for (const ln of ((R.scenarios[id][sd] || {}).units || [])) for (const l of ln.losses || []) o.push(l[0] + 'x' + String(l[1]).replace(/s$/, '')); return o.sort(); };
let nl = 0; for (const id of Object.keys(R.scenarios)) { if (!blocks[id] || /^4\.(4|7|10)$/.test(id)) continue; eq('X1-texto-vs-roster', rosterLoss(id), textLoss(id), `escenario ${id}: bajas del roster = bajas del texto`); nl += rosterLoss(id).length; }
eq('X1-hay-bajas', nl > 40, true, 'se auditan > 40 bajas');
// ---- clasificación independiente del tipo
const byUid = Object.fromEntries(R.units.map(r => [r.uid, r]));
const isType = (r, label) => { const t = label.replace(/s$/, ''); if (t === 'Inf') return r.category === 'infantry'; if (t === 'MG') return r.group === 'MG'; if (t === 'AT') return r.group === 'AT'; return r.category === 'vehicle' && r.weapon_label === t; };
// ---- estado inicial para todos los escenarios
let lines = 0; for (const id of Object.keys(R.scenarios)) { const st = G.newGame(R, UT, id, { withArrivals: true }); const ents = st.setupLoss || [];
  for (const side of ['german', 'soviet']) (R.scenarios[id][side] || {}).units.forEach((ln, li) => { const L = ln.losses || []; if (!L.length) { for (const u of ln.uids) { const x = st.units[u]; if (x) eq('X2-intacta', x.steps, byUid[u].steps_max, `${id} ${u} sin bajas: plena fuerza (27.1d)`); } return; }
    lines++; const pool = {}; for (const [k, label] of L.map(l => [l[0], l[1]])) { const sel = ln.uids.filter(u => isType(byUid[u], label)), tot = sel.reduce((a, u) => a + byUid[u].steps_max, 0);
      const e = ents.find(x => x.side === side && x.line === ln.line && x.kind === label); eq('X3-entrada', !!e, true, `${id} ${side} «${ln.line.slice(0, 30)}» ${k}x${label}: hay entrada de baja`); if (!e) continue;
      eq('X3-selección', e.uids.slice().sort(), sel.slice().sort(), `${id} ${label}: unidades afectadas = las del tipo (Inf incluye SMG/Eng, no MG)`);
      eq('X3-suficiente', tot >= k, true, `${id} ${label}: hay pasos suficientes (${tot} ≥ ${k})`); eq('X3-n', e.n, k, `${id} ${label}: nº de pasos a quitar`);
      const removed = sel.reduce((a, u) => a + byUid[u].steps_max - (st.units[u] ? st.units[u].steps : 0), 0); eq('X3-total', removed, k, `${id} ${side} ${label}: pasos quitados`); for (const u of sel) pool[u] = 1; }
    for (const u of ln.uids) if (!pool[u] && st.units[u]) eq('X3-otros-intactos', st.units[u].steps, byUid[u].steps_max, `${id} ${u}: tipo no citado a plena fuerza`);
    const dl = st.deploy[side].find(d => d.line === ln.line); eq('X3-despliegue', dl.uids.every(u => st.units[u] && st.units[u].steps > 0), true, `${id}: línea de despliegue sin fichas a 0 pasos`); });
  for (const u of Object.values(st.units)) if (!u.isMarker && u.steps != null && u.steps <= 0 && !(u.pending)) eq('X4-sin-cero', u.steps > 0, true, `${id} ${u.uid}: ficha a 0 pasos en el estado`); }
eq('X3-cobertura', lines > 25, true, 'líneas con bajas auditadas');
// ---- API de reparto
let seed = 7; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 12) % k; };
const mk = uid => G.makeUnit(R.units.find(r => r.uid === uid), UT); const snap = st => JSON.stringify([Object.values(st.units).map(u => [u.uid, u.steps]).sort(), st.deploy, st.setupLoss.map(e => e.plan)]);
let st = G.newGame(R, UT, '4.8', { withArrivals: true });
for (const e0 of st.setupLoss.slice()) { const e = st.setupLoss.find(x => x.id === e0.id), tot = e.uids.reduce((a, u) => a + e.orig[u], 0);
  // rechazos con estado intacto
  const s0 = snap(st); const bads = [{}, Object.fromEntries(e.uids.slice(0, 1).map(u => [u, e.n + 1])), { 'XXX': e.n }, Object.fromEntries(e.uids.slice(0, 1).map(u => [u, -1])), Object.fromEntries(e.uids.slice(0, 1).map(u => [u, 0.5]))];
  for (const [i, p] of bads.entries()) { const r = G.setupLossSet(st, e.id, p, mk); eq('A1-rechazo' + i, [r.ok, snap(st) === s0], [false, true], `${e.id}: reparto inválido ${JSON.stringify(p).slice(0, 40)} rechazado sin cambios`); }
  if (e.uids.length > 1) for (const [i, p] of [{ [e.uids[0]]: e.n + 1, [e.uids[1]]: -1 }, { [e.uids[0]]: e.n + 0.5, [e.uids[1]]: -0.5 }, { [e.uids[0]]: 0.5, [e.uids[1]]: e.n - 0.5 }, { [e.uids[0]]: e.orig[e.uids[0]] + 1, [e.uids[1]]: e.n - e.orig[e.uids[0]] - 1 }].entries()) { if (Object.values(p).reduce((a, b) => a + b, 0) !== e.n) continue; const r = G.setupLossSet(st, e.id, p, mk); eq('A1-suma-buena-reparto-malo' + i, [r.ok, snap(st) === s0], [false, true], `${e.id}: suma n pero valor fuera de rango/no entero ${JSON.stringify(p).slice(0, 50)}`); }
  eq('A1-id', G.setupLossSet(st, 'nada', {}, mk).ok, false, 'baja inexistente rechazada');
  // repartos aleatorios válidos, spread y default
  const plans = [G.setupLossSpread(e.orig, e.uids, e.n), G.setupLossDefault(e.orig, e.uids, e.n)]; for (let k = 0; k < 6; k++) { const left = Object.assign({}, e.orig), p = {}; let m = e.n; while (m > 0) { const u = e.uids[rnd(e.uids.length)]; if (left[u] > 0) { left[u]--; p[u] = (p[u] || 0) + 1; m--; } } plans.push(p); }
  for (const [i, p] of plans.entries()) { const r = G.setupLossSet(st, e.id, p, mk); eq('A2-acepta', r.ok, true, `${e.id}: reparto ${i} válido aceptado ${r.why || ''}`);
    const dl = st.deploy[e.side][e.dep]; for (const u of e.uids) { const want = e.orig[u] - (p[u] || 0); eq('A2-pasos', [st.units[u] ? st.units[u].steps : 0, st.units[u] ? dl.uids.includes(u) : !dl.uids.includes(u)], [want, true].map((x, j) => j ? (want > 0 ? true : true) : x), `${e.id} ${u}: pasos y lista de despliegue`); if (want <= 0) eq('A2-eliminada', [!!st.units[u], dl.uids.includes(u)], [false, false], `${e.id} ${u}: eliminada fuera del juego`); }
    eq('A2-total', e.uids.reduce((a, u) => a + e.orig[u] - (st.units[u] ? st.units[u].steps : 0), 0), e.n, `${e.id}: total de bajas = n`);
    eq('A2-orden', dl.uids.filter(u => e.order.includes(u)), e.order.filter(u => dl.uids.includes(u)), `${e.id}: orden de la línea conservado`); }
  // moral de vehículos recalculada con las unidades que quedan
  for (const [k, v] of Object.entries(st.vm)) eq('A3-vm', v.steps, Object.values(st.units).filter(u => u.moraleKind === 'vehicle' && u.moraleGroup && G.vmKey(u) === k).reduce((a, u) => a + u.stepsMax, 0), `VM ${k}: pasos del formación = unidades que quedan`);
  eq('A3-bm', st.bm, {}, 'Battalion Morale 0 al empezar (1.5b 3)'); }
eq('P1-defecto', [G.setupLossDefault({ a: 2, b: 2, c: 2 }, ['a', 'b', 'c'], 3), G.setupLossSpread({ a: 2, b: 2, c: 2 }, ['a', 'b', 'c'], 3)], [{ c: 2, b: 1 }, { a: 1, b: 1, c: 1 }], 'política por defecto (últimas primero) y «parejo» (27.1e) sobre un caso de mano');
// ---- IA: probabilidad = peso aprendido
{ const e = st.setupLoss.find(x => x.uids.length > 3 && x.n > 1 && x.n < x.uids.reduce((a, u) => a + x.orig[u], 0)); const key = 'german:3', old = AI.sideW[key];
  const freq = w => { AI.sideW[key] = Object.assign({}, AI.DEFAULT_W, { lossSpread: w }); let x = 99, sp = 0, N = 4000; const o = T.rng; T.rng = () => (x = (x * 1664525 + 1013904223) >>> 0) / 4294967296; try { const spread = JSON.stringify(G.setupLossSpread(e.orig, e.uids, e.n)), def = JSON.stringify(G.setupLossDefault(e.orig, e.uids, e.n)); if (spread === def) return null; for (let i = 0; i < N; i++) { const p = JSON.stringify(AI.setupLossPlan(st, 'german', 3, e)); if (p === spread) sp++; else if (p !== def) viol('I1-plan', 'plan fuera de las dos políticas'); } } finally { T.rng = o; } return sp / N; };
  for (const w of [0, 0.25, 0.75, 1]) { const f = freq(w); n++; if (f !== null && Math.abs(f - w) > 0.03) viol('I1-prob', `peso ${w}: frecuencia ${f}`); }
  if (old) AI.sideW[key] = old; else delete AI.sideW[key]; }
const LEDGER = [
  ['L1', 'Reparto por defecto (sin decisión): últimas unidades de la línea primero (comportamiento histórico); no es la regla 27.1e (supeditada por 1.5b), sólo el valor inicial del popup.'],
  ['L2', 'Pool = unidades de la propia línea de despliegue del escenario (la «formation» dada); los corchetes [#] ya están resueltos en la selección de uids del roster (X1 compara con el texto).'],
  ['L3', 'Unidades eliminadas en el Set up no existen en el estado: no cuentan para BM/VM; un paso perdido en una unidad que sobrevive cuenta como «step loss» de esa unidad en 17.2 (el texto sólo exime a las eliminadas).'],
  ['L5', 'Mutantes equivalentes: ninguno pendiente (todos los de validación y arrivals detectados).'],
  ['L4', 'Ninguna línea con bajas es de refuerzo («enter»): el reparto no soporta llegadas (verificado en X3).'],
];
console.log(`setup_loss_oracle: ${n} comprobaciones, ${bad} violaciones; LEDGER ${LEDGER.length} límites fijados`); process.exit(bad ? 1 : 0);
