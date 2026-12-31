// ORÁCULO DE «PRE-PLOT» DEL SET UP SOVIÉTICO (Ronda 105) — método nuevo: el Set up de cada escenario marca cada batería soviética «(w/ barrage pre-plot)» o «(no pre-plot)» (GD'42 4.1–4.10) y 3.1e/Order of Set Up
// («He must draw up ... any pre-planned Barrages before the German player sets up»). Se relee el TEXTO (gd42_scenarios.txt), con «combine X and Y» = unión, y se compara con roster/st.artillery y con el comportamiento real de AM.plot:
//   antes de empezar el escenario (pregame / primer turno, AM.plotStarted=false) una batería «no pre-plot» NO puede trazar barrage; las «w/ barrage pre-plot» sí; con el escenario empezado no hay distinción (rige la regla de las 6 horas).
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js'), AM = require(root + '/web/src/engine/artmission.js');
const R = require(root + '/web/assets/roster.json'), UT = require(root + '/web/assets/unit_types.json'), D = require(root + '/web/assets/gd42_data.json');
const map = require('./los_oracle.js').map;
const txt = fs.readFileSync(path.join(__dirname, 'data/gd42_scenarios.txt'), 'utf8').replace(/\r/g, '');
let n = 0, bad = 0; const seen = {}; const viol = (r, m) => { bad++; seen[r] = (seen[r] || 0) + 1; if (seen[r] <= 4) console.log('VIOL', r, m); };
const heads = [...txt.matchAll(/^4\.(\d+) /gm)].map(m => ({ id: '4.' + m[1], i: m.index })).filter(h => R.scenarios[h.id]);
const blk = {}; heads.forEach((h, k) => { blk[h.id] = txt.slice(h.i, k + 1 < heads.length ? heads[k + 1].i : txt.length).replace(/-\n(?=[a-z])/g, '').replace(/\s+/g, ' '); });
const own = {}, comb = {};
for (const id of Object.keys(blk)) { const t = blk[id], gi = t.search(/German Information:/), sov = gi >= 0 ? t.slice(0, gi) : t, am = /Artillery: (.*?) Ammunition:/.exec(sov);
  own[id] = am ? [...am[1].matchAll(/•\s*([\w-]+) (?:Art|Rkt|How)\s*\(([^)]*)\)/g)].map(m => ({ name: m[1] === '1-695' ? 'I-695' : m[1], mode: /^no pre-plot/i.test(m[2]) ? 'no' : /barrage pre-plot/i.test(m[2]) ? 'w' : '?' })) : null;
  const cm = /combine (?:as )?(4\.\d+) and (4\.\d+)/.exec(sov); comb[id] = cm ? [cm[1], cm[2]] : null; }
const expect = id => { if (own[id]) return own[id]; if (comb[id]) { const m = new Map(); for (const b of comb[id]) for (const x of expect(b)) m.set(x.name, x); return [...m.values()]; } return []; };
let plots = 0, refusedNo = 0, okW = 0;
for (const id of Object.keys(R.scenarios)) {
  const exp = expect(id); n++; if (!exp.length) viol('P0-sin-lista', id);
  const st = G.newGame(R, UT.types, id, { seed: 1 }); AM.init(st, D); const got = st.artillery.soviet;
  n++; if (new Set(got.map(b => b.battery)).size !== got.length) viol('P1-batería-duplicada', `${id}: ${got.map(b => b.battery)}`);
  n++; if (JSON.stringify(exp.map(x => x.name).sort()) !== JSON.stringify([...new Set(got.map(b => b.battery))].sort())) viol('P2-baterías', `${id}: texto ${exp.map(x => x.name)} vs motor ${got.map(b => b.battery)}`);
  for (const x of exp) { const g = got.find(b => b.battery === x.name); n++; const gm = !g ? '?' : /^no pre-plot/i.test(g.preplot || '') ? 'no' : /barrage pre-plot/i.test(g.preplot || '') ? 'w' : '?'; if (gm !== x.mode) viol('P3-dato-pre-plot', `${id} ${x.name}: texto ${x.mode}, dato «${g && g.preplot}»`); }
  // comportamiento: pregame / primer turno vs escenario empezado
  const f = R.scenarios[id].first.split(' '), first = { day: f.slice(1).join(' '), turn: f[0] };
  for (const mode of ['pregame', 'first', 'started']) for (const x of exp) { const s2 = G.newGame(R, UT.types, id, { seed: 1 }); AM.init(s2, D); s2.day = first.day; s2.turn = first.turn; s2.scnFirst = first; s2.phase = 'setup'; s2.pregame = mode === 'pregame';
    if (mode === 'started') { s2.turn = '0800'; s2.day = first.day; } s2.phase = mode === 'started' ? 'airArty' : 'setup';
    const hex = Object.keys(map.hexes)[700], startT = mode === 'started' ? '1600' : '0900';
    const r = AM.plot(s2, map, { side: 'soviet', bats: [x.name], hex, start: startT, startDay: first.day, duration: 1 }); plots++; n++;
    const refusedByNo = !r.ok && /no pre-plot/.test(r.why || '');
    const want = mode !== 'started' && x.mode === 'no';
    if (refusedByNo !== want) viol('P4-AM.plot', `${id} ${x.name} (${x.mode}) en ${mode}: ${JSON.stringify(r).slice(0, 140)}`); if (want && refusedByNo) refusedNo++; if (!want && r.ok) okW++; }
}
console.log(`preplot_oracle: ${Object.keys(R.scenarios).length} escenarios | plots intentados ${plots} (rechazos «no pre-plot» ${refusedNo}, aceptados ${okW})`);
if (!refusedNo || !okW) viol('Z0-cobertura', 'alguna rama no se ejercitó');
// L1 LÍMITE PINNEADO (interpretación): «(w/ barrage pre-plot)» = la batería PUEDE trazar un barrage al empezar (la elección sigue siendo del jugador, 3.1e); «(no pre-plot)» (463 en 4.1/4.2/4.3/4.4) = no puede antes de empezar el escenario; después rige sólo la regla de 6 horas.
// L2 LÍMITE PINNEADO: «combine 4.1 and 4.2» (4.4) = unión de baterías (463 una sola vez); 4.7 lista las suyas (todas «w/ barrage pre-plot»).
console.log('preplot_oracle:', n, 'comprobaciones,', bad, 'violaciones', JSON.stringify(seen)); process.exit(bad ? 1 : 0);
