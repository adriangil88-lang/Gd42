// ORÁCULO INDEPENDIENTE (Ronda 118): TCS 18.10b Overwatch tras una Artillery Mission on-map. Texto: «this fire offers a Fire-based Overwatch Trigger at ONE hex containing an On-Map Artillery unit that participated in the Mission.
// Conduct this Fire-based Overwatch AFTER the Artillery Mission has been executed. If ... Continuous Fire Mission, and, because of this Overwatch Fire, fewer than two non-Suppressed/non-Paralyzed steps remain, remove the Continuous Fire Barrage marker.»
// Método: A.owCycle se sustituye por un espía que registra (hex, lado, orden respecto a la resolución del fuego) y aplica bajas/supresiones programadas; se barren todos los escenarios con batería on-map, combinaciones de
// unidades participantes/no participantes, hex del Trigger (picker), Continuous o no, y pasos restantes 0..4 con/sin Suppressed.
const root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js'), A = require(root + '/web/src/engine/actions.js'), AM = require(root + '/web/src/engine/artmission.js');
const R = require(root + '/web/assets/roster.json'), UT = require(root + '/web/assets/unit_types.json'), D = require(root + '/web/assets/gd42_data.json'), RL = require(root + '/web/assets/rules.json');
const map = require('./los_oracle.js').map; let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 25) console.log('VIOL', r, m); }, eq = (r, g, e, w) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) viol(r, `${w}: motor ${JSON.stringify(g)}, texto ${JSON.stringify(e)}`); };
const t = RL.docs[1].blocks.find(b => b.id === '18.10b').t.replace(/\s+/g, ' ');
for (const ph of ['at one hex containing an On-Map Artillery unit that participated in the Mission', 'after the Artillery Mission has been executed', 'fewer than two non-Suppressed/ non-Paralyzed steps remain, remove the Continuous Fire Barrage marker']) eq('T0', t.includes(ph), true, ph);
let seed = 11; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 12) % k; };
const origOW = A.owCycle, origPick = A.owTrigPicker; let spy = null;
A.owCycle = (st, mp, side, hex, kind) => { const r = spy ? spy(st, side, hex, kind) : null; return r; };
let scen = 0, withBat = 0;
for (const id of Object.keys(R.scenarios)) {
  const st0 = G.newGame(R, UT.types, id, { seed: 2 }); AM.init(st0, D); const gb = Object.values(st0.arty.side.german.bats).filter(b => b.onmap.length >= 1); scen++; if (!gb.length) continue; withBat++;
  for (let rep = 0; rep < 12; rep++) {
    const st = G.newGame(R, UT.types, id, { seed: 2 }); AM.init(st, D); st.snow = false; st.overwatch = true; const sd = st.arty.side.german; const bs = Object.values(sd.bats).filter(x => x.onmap.length >= 1).slice(0, 2 + (rep % 2)); const b = bs[0]; const us = [].concat(...bs.map(x => x.onmap)).map(i => st.units[i]);
    const cont = !!(rep & 1), choose = (rep >> 1) % 3; const hexes = Object.keys(map.hexes).slice(300, 330);
    // reparto: participantes (Fire Mode, sin Fired/Suppressed/Paralyzed) y no participantes (Move Mode, Fired, Suppressed, Paralyzed)
    const kind = us.map(() => rnd(5)); us.forEach((u, i) => { u.hex = hexes[i % 4]; u.steps = 1 + rnd(3); u.mode = 'fire'; u.status = {}; u.pending = false; if (kind[i] === 1) u.mode = 'move'; if (kind[i] === 2) u.status.fired = true; if (kind[i] === 3) u.status.suppressed = true; if (kind[i] === 4) u.status.paralyzed = true; });
    const part = us.filter(u => u.mode === 'fire' && !u.status.fired && !u.status.suppressed && !u.status.paralyzed); const nonPart = us.filter(u => !part.includes(u)); const before = nonPart.map(u => JSON.stringify([u.status, u.hex, u.steps]));
    st.arty.missions = [{ side: 'german', state: rep >= 6 && rep % 3 === 0 ? 'noshoot' : 'adjusted', type: 'HE', bats: bs.map(x => x.name), hex: hexes[10], good: true, continuous: cont }]; st.arty.cont = [];
    const calls = []; const ph = part.map(u => u.hex); const dist = [...new Set(ph)];
    let ffeDone = false; const oFFE = AM.fireForEffect; AM.fireForEffect = (...a) => { const r = oFFE(...a); ffeDone = true; return r; };
    const kill = rnd(3), supp = rnd(2) === 1; spy = (st_, side, hex, k) => { calls.push({ side, hex, k, after: ffeDone }); const tgt = part.filter(u => u.hex === hex); let rem = kill; for (const u of tgt) { while (rem > 0 && u.steps > 0) { u.steps--; rem--; } } if (supp) tgt.forEach(u => { u.status.suppressed = true; }); return { from: 'x' }; };
    A.owTrigPicker = choose === 0 || dist.length < 2 ? undefined : (st_, side, hs) => { calls.picker = hs.slice(); return hs[hs.length - 1]; };
    try { AM.resolve(st, map, { rolls: [], choose: m => m.origHex }); } finally { AM.fireForEffect = oFFE; }
    if (!part.length) { eq('O0-sin-participantes', calls.length, 0, `${id} rep${rep}: sin unidad participante no hay Trigger`); continue; }
    eq('O1-un-solo-trigger', calls.length, 1, `${id} rep${rep}: UN Trigger por misión`); if (!calls.length) continue;
    eq('O2-después-de-ejecutar', calls[0].after, true, `${id}: OW tras ejecutar la misión`); eq('O3-fire-based', calls[0].k, 'fire', 'tipo Fire-based'); eq('O4-lado', calls[0].side, 'german', 'lado que dispara');
    eq('O5-hex-participante', ph.includes(calls[0].hex), true, `${id} rep${rep}: el hex del Trigger contiene una unidad que participó (hex ${calls[0].hex}, participantes ${ph})`);
    if (choose && dist.length > 1) { eq('O6-elige-jugador', calls[0].hex, dist[dist.length - 1], 'el hex lo elige el jugador (picker)'); eq('O6b-lista-ofrecida', (calls.picker || []).slice().sort(), dist.slice().sort(), 'el picker recibe sólo hexes de participantes'); }
    else eq('O6c-sin-picker', calls[0].hex, dist[0], 'sin elección posible: el primero');
    eq('O7-no-participantes-intactos', nonPart.map(u => JSON.stringify([u.status, u.hex, u.steps])), before, `${id} rep${rep}: las unidades que no participaron no se marcan Fired ni cambian`);
    eq('O8-participantes-fired', part.filter(u => u.steps > 0).every(u => u.status.fired), true, 'los que dispararon quedan Fired');
    if (cont && st.arty.missions[0].state === 'noshoot') eq('O9b-noshoot-sin-barrage', st.arty.cont.length, 0, 'No Shoot: no hay Barrage continuo que conservar');
    else if (cont) { const left = part.filter(u => u.steps > 0 && !u.status.suppressed && !u.status.paralyzed).reduce((a, u) => a + u.steps, 0); const present = st.arty.cont.some(c => c.side === 'german' && c.bats.includes(b.name));
      eq('O9-continuous', present, left >= 2, `${id} rep${rep}: pasos activos restantes ${left} ⇒ Continuous ${left >= 2 ? 'permanece' : 'se retira'}`); }
    else eq('O10-no-continuous', st.arty.cont.some(c => c.bats.includes(b.name)), false, 'misión no continua: sin marker permanente'); } }
A.owCycle = origOW; A.owTrigPicker = origPick;
eq('cobertura', withBat > 0, true, `escenarios con batería on-map: ${withBat}/${scen}`);
const LEDGER = [['L1', 'Las unidades que participan se determinan con los criterios de 24.6e en el momento de resolver (Fire Mode, sin Fired/Suppressed/Paralyzed, no recién llegadas).'], ['L2', 'La IA elige el hex del Trigger con el peso de agresión (≥1: el hex con menos pasos propios).'], ['L4', "Una misión No Shoot también ofrece el Trigger de Overwatch (la batería «dispara» la misión aunque no llegue a impactar; 18.7 devuelve la munición pero la misión se ejecutó)."], ['L3', 'Con red el hex es el primero participante (como el resto de ganchos de red).']];
console.log(`arty_ow_oracle: ${n} comprobaciones, ${bad} violaciones; LEDGER ${LEDGER.length} límites fijados`); process.exit(bad ? 1 : 0);
