// ORÁCULO INDEPENDIENTE (Ronda 121): TCS 19.x Humo a nivel de INTEGRACIÓN (distinto de smoke_oracle.js, que prueba el módulo aislado).
// Método: (1) geometría: tríos a–m–b alineados en las 6 direcciones del mapa real; se compara A.los con/sin humo (19.1a: bloquea hexes intermedios, se ve hacia dentro/fuera; 19.3b: los hexes adyacentes a un Smoke Barrage cuentan como que contienen Smoke);
// (2) coste: A.reach (19.1c +1 MP al entrar en hex con humo, también adyacente a Barrage; varios marcadores no suman); (3) calendario de retirada con el flujo REAL G.nextPhase/G.beginAction comparado con un
// modelo del texto 19.2 (Clean Up: retirar nivel 1 y luego bajar nivel 2 a 1; Mortar/IG: al inicio de la Action Phase de su dueño del turno siguiente); (4) 19.1b agua; (5) Sortie fracasa en humo (25.2).
const root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const A = require(root + '/web/src/engine/actions.js'), G = require(root + '/web/src/engine/state.js'), X = require(root + '/web/src/engine/smoke.js'), MV = require(root + '/web/src/engine/movement.js'), LR = require('./los_oracle.js'), { map } = LR, hx = map.hexes;
const R = require(root + '/web/assets/roster.json'), UT = require(root + '/web/assets/unit_types.json'), RL = require(root + '/web/assets/rules.json');
let n = 0, bad = 0; const eq = (r, g, e, w) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; if (bad < 25) console.log('VIOL', r, w, 'motor', JSON.stringify(g), 'texto', JSON.stringify(e)); } };
const blk = id => RL.docs[1].blocks.find(b => b.id === id).t.replace(/\s+/g, ' ');
for (const [id, ph] of [['19.1a', 'multiple Smoke markers in the same hex give no additional effect'], ['19.1a', 'Units can always see into or out of a hex containing Smoke'], ['19.1c', 'Smoke adds +1MP'], ['19.2', 'first remove all Level 1 Smoke Barrage markers, then flip all Level 2'], ['19.3b', 'Treat all hexes adjacent to a Smoke Barrage marker as also containing a regular Smoke marker']]) eq('T0-' + id, blk(id).includes(ph), true, ph);
const nb = h => hx[h][5]; const ids = Object.keys(hx); let seed = 7; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 12) % k; };
const stBase = () => ({ turn: '0900', day: 'x', units: {}, smoke: {}, arty: null, snow: false }); const smoke = (st, h, kind, owner, lvl) => X.place(st, h, kind, owner, 'clear', lvl || 2);
// ---- (1) LOS
let trios = 0;
for (let i = 0; i < 3000 && trios < 300; i++) { const a = ids[rnd(ids.length)]; const dirs = Object.keys(nb(a)); const d = dirs[rnd(dirs.length)]; const m = nb(a)[d]; if (!m || !hx[m]) continue; const b = nb(m)[d]; if (!b || !hx[b]) continue; if (['woods', 'buildings', 'village'].some(t => [a, m, b].some(x => hx[x][2] === t))) continue;
  const st = stBase(); A.bind(st); const base = A.los(a, b, map, {}); if (!base.clear) continue; trios++;
  const set = f => { const s2 = stBase(); A.bind(s2); f(s2); return A.los(a, b, map, {}); };
  eq('L1-normal-en-medio', set(s => smoke(s, m, 'normal', 'german')).clear, false, `${a}-${m}-${b}`);
  eq('L1b-varios-marcadores-igual', set(s => { smoke(s, m, 'normal', 'german'); smoke(s, m, 'normal', 'soviet'); smoke(s, m, 'barrage', 'german', 1); }).clear, false, 'varios marcadores: mismo efecto');
  eq('L2-extremo-a', set(s => smoke(s, a, 'normal', 'german')).clear, true, 'se ve fuera de un hex con humo'); eq('L2b-extremo-b', set(s => smoke(s, b, 'normal', 'soviet')).clear, true, 'se ve dentro de un hex con humo');
  eq('L3-barrage-en-medio', set(s => smoke(s, m, 'barrage', 'german', 2)).clear, false, 'Barrage en el hex intermedio');
  const adjM = Object.values(nb(m)).filter(x => x && hx[x] && x !== a && x !== b && !Object.values(nb(a)).includes(x) && !Object.values(nb(b)).includes(x));
  if (adjM.length) eq('L4-adyacente-a-barrage-cuenta-como-humo', set(s => smoke(s, adjM[0], 'barrage', 'soviet', 1)).clear, false, `m adyacente a Barrage en ${adjM[0]}`);
  const farA = Object.values(nb(a)).filter(x => x && hx[x] && x !== m && !Object.values(nb(m)).includes(x) && !Object.values(nb(b)).includes(x));
  if (farA.length) eq('L5-extremo-adyacente-a-barrage-ve', set(s => smoke(s, farA[0], 'barrage', 'soviet', 2)).clear, true, 'a (con humo equivalente) sigue viendo; el trazado no cruza otros hexes con humo'); }
eq('L-cobertura', trios >= 200, true, 'tríos probados: ' + trios);
// ---- (2) coste de entrada: Dijkstra PROPIO (coste de paso base de A.entryCost por arista + 1 si el hex destino contiene humo o es adyacente a un Barrage, regla 19.1c/19.3b) frente a A.reach del motor
const sm = (st, h) => { const has = x => (st.smoke[x] || []).length > 0; if (has(h)) return true; return Object.values(nb(h)).some(q => q && st.smoke[q] && [].concat(st.smoke[q]).some(k => k.kind === 'barrage')); };
const myReach = (st, u, ma) => { const best = { [u.hex]: 0 }, q = [[0, u.hex]]; while (q.length) { q.sort((x, y) => x[0] - y[0]); const [d, id] = q.shift(); if (d > best[id]) continue; for (const nn of map.neighbors(id)) { const c = MV.stepCost({ terrain: map.terrain(nn.id), sideFeatures: nn.sideFeatures, roadType: nn.roadType, cls: 'foot', snow: false, infantry: true, solidContours: nn.solidContours || 0 }).cost; if (c === Infinity) continue; const nd = d + c + (sm(st, nn.id) ? 1 : 0); if (nd <= ma && (best[nn.id] === undefined || nd < best[nn.id])) { best[nn.id] = nd; q.push([nd, nn.id]); } } } return best; };
let cc = 0, cmp = 0; for (let i = 0; i < 400 && cc < 40; i++) { const a = ids[rnd(ids.length)]; if (hx[a][2] !== 'clear') continue; cc++;
  for (const variant of [0, 1, 2, 3]) { const st = stBase(); const u = { uid: 'u1', side: 'german', hex: a, steps: 1, mode: 'move', ma: 12, mpUsed: 0, status: {}, category: 'infantry', ty: { weapon_label: 'x', defense: { target_class: 'Area' } } }; st.units = { u1: u }; st.mines = {}; A.bind(st);
    const reg = Object.keys(map.hexes).filter(h => LR.hexD(a, h) <= 4); const k = variant === 0 ? 0 : 2 + rnd(5); for (let z = 0; z < k; z++) { const h = reg[rnd(reg.length)]; if (h !== a) smoke(st, h, rnd(2) ? 'barrage' : 'normal', rnd(2) ? 'german' : 'soviet', 1 + rnd(2)); if (variant === 3 && h !== a) smoke(st, h, 'normal', 'soviet'); }
    const mine = myReach(st, u, 12), eng = A.reach(st, map, 'u1', {}); for (const h of reg) { if (h === a) continue; cmp++; eq('C-reach', eng[h], mine[h], `${a}→${h} variante ${variant}`); } } }
eq('C-cobertura', cmp > 1500, true, 'comparaciones de coste: ' + cmp);
// ---- (3) calendario con el flujo real de turnos
{ const st = G.newGame(R, UT.types, '4.2', { seed: 5 }); A.bind(st); const phases = [];
  const snap = () => JSON.stringify(Object.keys(st.smoke || {}).sort().map(h => [h, (st.smoke[h] || []).map(m => m.kind[0] + m.level + m.owner[0]).join(',')]));
  const hA = ids[100], hB = ids[200], hC = ids[300], hD = ids[400]; st.smoke = {};
  // model: marcadores {h, kind, owner, level}. Eventos del turno: command, airArty, action(first), action(second), cleanup; el humo de Barrage lo coloca la A&A (turno T), el de Mortar/IG la Action Phase de su dueño (turno T)
  const model = []; const mod = { add: m => model.push(m), ev: e => { if (e.t === 'cleanup') { for (let i = model.length - 1; i >= 0; i--) if (model[i].kind === 'barrage' && model[i].level === 1) model.splice(i, 1); for (const m of model) if (m.kind === 'barrage' && m.level === 2) m.level = 1; } if (e.t === 'action') { for (let i = model.length - 1; i >= 0; i--) if (model[i].kind === 'normal' && model[i].owner === e.side && model[i].turn !== e.turn) model.splice(i, 1); } } };
  const msnap = () => JSON.stringify([...new Set(model.map(m => m.h))].sort().map(h => [h, model.filter(m => m.h === h).map(m => m.kind[0] + m.level + m.owner[0]).join(',')]));
  const tNow = () => st.turn;
  // turno 1: la A&A coloca barrage de ambos bandos y las Action Phases mortero/IG
  smoke(st, hA, 'barrage', 'german', 2); mod.add({ h: hA, kind: 'barrage', owner: 'german', level: 2 }); smoke(st, hB, 'barrage', 'soviet', 2); mod.add({ h: hB, kind: 'barrage', owner: 'soviet', level: 2 });
  const fa = st.first || 'german'; const sa = fa === 'german' ? 'soviet' : 'german'; const place = (h, side) => { smoke(st, h, 'normal', side); mod.add({ h, kind: 'normal', owner: side, level: 1, turn: tNow() }); };
  eq('F0', snap(), msnap(), 'estado inicial');
  for (let turn = 0; turn < 4; turn++) { const t0 = tNow(); for (const side of [fa, sa]) { st.active = side; G.beginAction(st); mod.ev({ t: 'action', side, turn: t0 }); eq('F1-inicio-AP-' + side, snap(), msnap(), `turno ${t0}, inicio de la Action Phase de ${side}`); place(side === 'german' ? hC : hD, side); eq('F2-colocado', snap(), msnap(), 'tras colocar humo de Mortar'); }
    A.endActionPhase && 0; const keep = JSON.stringify(st.smoke); G.endTurn(st); A.startTurn(st); mod.ev({ t: 'cleanup' }); eq('F3-Clean-Up-' + t0, snap(), msnap(), `tras la Clean Up Phase del turno ${t0}`); if (turn === 1) { smoke(st, hA, 'barrage', 'german', 2); mod.add({ h: hA, kind: 'barrage', owner: 'german', level: 2 }); } } }
// ---- (4)/(5)
eq('W-agua-no-humo', [X.place({ turn: '0900' }, 'a.1', 'normal', 'german', 'water'), X.place({ turn: '0900' }, 'a.1', 'barrage', 'german', 'lake')], [false, false], '19.1b: no se coloca Smoke en hex de agua');
eq('W-mapa-sin-agua', [...new Set(ids.map(h => hx[h][2]))].sort(), ['buildings', 'clear', 'village', 'woods'], 'el mapa del juego no tiene hexes de agua: 19.1b sólo aplica a la función de colocación (límite fijado)');
const LEDGER = [['L1', 'Mapa sin hexes de agua: 19.1b/«scatter a hex de agua = No Shoot» se verifica sólo en X.place.'], ['L2', 'El Clean Up del humo se ejecuta al iniciar el turno siguiente (A.startTurn) o al terminar el turno; entre ambos instantes no ocurre nada en el juego.'], ['L3', 'Trazado A–M–B en línea recta por centros de hex: sólo cruza M (las 6 direcciones).']];
console.log(`smoke_flow_oracle: ${n} comprobaciones, ${bad} violaciones; LEDGER ${LEDGER.length} límites fijados`); process.exit(bad ? 1 : 0);
