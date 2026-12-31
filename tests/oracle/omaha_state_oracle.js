// Omaha: simula la fase de desembarco histórica (0640→1000, 6 Jun) con dados sembrados y comprueba invariantes de conservación y posición.
const S = require('../../web/src/engine/omh_state.js'), A = require('../../web/src/engine/omh_arrivals.js'), D = '../../data_games/omaha/';
const P = require(D + 'scenarios_main.json').plan_historico_desembarco, B = require(D + 'beach_map.json'), C = require(D + 'tide_columns.json'), G = require(D + 'grid.json');
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const mk = seed => { let s = seed >>> 0; const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); return { d6: () => 1 + Math.floor(r() * 6) }; };
const run = (seed, pb) => { const st = S.create({ plan: P, beachMap: B, tideCols: C }, { pillboxes: pb }); const rng = mk(seed); for (let i = 0; i < 40; i++) { S.resolveWave(st, rng); if (st.t === '1000') break; S.nextTurn(st); } return st; };
// Total de lanchas esperado (independiente: suma directa del plan)
let planBoats = 0; for (const t of ['0640', '0740', '1000']) for (const b of Object.keys(P.olas[t])) for (const e of P.olas[t][b]) if (!e.nota) planBoats += e.n;
let landedBoats = 0, allHexOk = true, allSectorOk = true, firstLast = true;
for (let seed = 1; seed <= 200; seed++) {
  const st = run(seed, 15);
  const l = st.landed.reduce((s, x) => s + x.n, 0), sk = st.sunk.length, off = st.offmap.reduce((s, x) => s + x.n, 0);
  if (l + sk + off !== planBoats) chk('seed ' + seed + ' conservación: ' + l + '+' + sk + '+' + off + ' ≠ ' + planBoats, false);
  for (const x of st.landed) { if (!G.hexes[x.hex]) allHexOk = false; if (!B.sectores.includes(x.sector)) allSectorOk = false; }
  if (st.t !== '1000') firstLast = false; landedBoats += l;
}
chk('200 partidas sembradas: lanchas hundidas + fuera de mapa + desembarcadas = total del plan (' + planBoats + ')', n === 0 || bad === 0);
chk('todos los hexes de desembarco existen en la rejilla', allHexOk); chk('todos los sectores de llegada son reales', allSectorOk); chk('el reloj llega a 1000 en todas las partidas', firstLast);
chk('el plan tiene más de 100 lanchas', planBoats > 100);
// Supervivencia: con PB 0-5 (−1) mueren menos lanchas que con 21+ (+2), promedio sobre 200 partidas
const mean = pb => { let s = 0; for (let k = 1; k <= 200; k++) s += run(k, pb).sunk.length; return s / 200; };
const m0 = mean(3), m1 = mean(10), m2 = mean(25); chk('más pill boxes ⇒ más lanchas hundidas (' + m0.toFixed(2) + ' < ' + m1.toFixed(2) + ' < ' + m2.toFixed(2) + ')', m0 < m1 && m1 < m2);
// Una ola solo se resuelve una vez
const st = S.create({ plan: P, beachMap: B, tideCols: C }, { pillboxes: 10 }); const r1 = S.resolveWave(st, mk(5)); const r2 = S.resolveWave(st, mk(5)); chk('0640 se resuelve una vez', r1.length > 0 && r2.length === 0);
// El hex corresponde a la hora de la ola: 0640 → línea 2, 0740 → 3, 1000 → 6
const sA = run(7, 10); const lines = {}; for (const x of sA.landed) lines[x.w] = x.line; chk('líneas de marea 0640→2, 0740→3, 1000→6', lines['0640'] === 2 && lines['0740'] === 3 && lines['1000'] === 6);
// Dukw/LCT/Rhino: no forman grupo → cada barca tiene su propia dispersión (n=1)
chk('lanchas no-LCA aterrizan de una en una', sA.landed.filter(x => x.boat !== 'LCA').every(x => x.n <= 1));
// Mutación: si la supervivencia siempre fallara, la conservación aún se cumpliría pero habría 0 desembarcos → comprobable
const always = S.create({ plan: P, beachMap: B, tideCols: C }, { pillboxes: 100 }); S.resolveWave(always, { d6: () => 6 }); chk('mutación: tiradas 12 con PB 100 hunden las LCA/Rhino/LCT (hay hundidas)', always.sunk.length > 0);
console.log('LEDGER ST2: un dado de dispersión y otro de columna POR GRUPO de lancha (el libro no dice si por lancha); clase de Dukw I/II sin leer de la carga; tiradas de supervivencia por lancha; pill boxes restantes se pasan como número (no se descuentan aún); cargas sin enlazar a contadores.');
console.log('omaha_state_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
