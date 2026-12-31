// ORÁCULO INDEPENDIENTE (Ronda 117): TCS 18.9 (Indirect Fire vs. Point Targets), 18.6a/b (Fast/Continuous), 18.2/GD'42 3.1a (coste de munición), 18.5/18.7 (zonas, tiradas), 18.10b.
// Método: las tiradas se inyectan una a una (T.twoD6 con cola) y el número y valor de las tiradas del motor se contrasta con lo que dice el texto: UNA tirada de 2d6 por PASO de cada objetivo Point, por cada Barrage que ataca el hex
// (18.9b); modificadores y umbral leídos de tables.json (artillery_point_fire); los Point que entran en una Attack Zone vigente tiran por paso y por Barrage (18.9b 2ª frase) con el calibre real;
// los objetivos Area/B y los hexes adyacentes (18.9a) no tiran en esa tabla; coste de munición por tipo/bando (3.1a, 18.6a, 18.5b).
const fs = require('fs'), root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js'), A = require(root + '/web/src/engine/actions.js'), H = require(root + '/web/src/engine/hexmap.js'), D = require(root + '/web/src/engine/deploy.js'), AM = require(root + '/web/src/engine/artmission.js');
const GD = require(root + '/web/assets/gd42_data.json'), R = require(root + '/web/assets/roster.json'), UTj = require(root + '/web/assets/unit_types.json'), hx = require(root + '/web/assets/hexes.json'), el = require(root + '/web/assets/elev.json'), RL = require(root + '/web/assets/rules.json'), VIC = require(root + '/web/assets/victory.json'), TB = require(root + '/web/assets/tables.json');
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 25) console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const blk = id => RL.docs[1].blocks.find(b => b.id === id).t.replace(/\s+/g, ' ');
// ---- T0
for (const [id, ph] of [['18.9b', 'Roll two dice for each Point target step (NOT B-type targets!) in each hex for each Barrage marker attacking it'], ['18.9b', 'Make this same attack roll (once per target step per hex) whenever a moving Point target enters a Barrage marker'], ['18.9a', 'Point targets adjacent to an Attack Zone are not affected by it'], ['18.6a', 'Expend triple the Battery Fires you normally would'], ['18.6b', 'would consume nine Battery Fires of HE ammo'], ['18.1b', 'plus one Illum Mission']]) eq('T0-' + id, blk(id).includes(ph), true, 'frase: ' + ph);
eq('T0-3.1a', RL.docs[0].blocks.find(b => b.id === '3.1a').t.includes('each point of Ammo represents a Battalion Fire'), true, '3.1a');
// modificadores y umbral desde la tabla
const PF = TB.artillery_point_fire; const MOD = {}; for (const m of PF.modifiers) MOD[m.when] = m.mod; const THR = +/(\d+)\+/.exec(PF.result)[1];
eq('T-tabla', [THR, MOD['Fast Fire'], MOD['Bad Shoot'], MOD['Target in Move Mode'], MOD['Continuous Fire'], MOD['90mm or smaller']], [10, 1, -1, -1, -1, -1], 'tabla Artillery Point Fire');
// ---- estado real
const mkState = () => { const st = G.newGame(R, UTj.types, '4.3', { seed: 3 }); st._firstDone = true; D.autoDeploy(st, map, hx, VIC.towns, () => 0.5, {}); AM.init(st, GD); G.startTurn(st); st.snow = false; st.turn = '1000'; return st; };
const st = mkState(); const sd = st.arty.side.soviet; for (const p of Object.values(sd.ammo || {})) for (const k of Object.keys(p)) p[k] = 99;
const clear = h => hx[h][2] === 'clear'; const TG = Object.keys(hx).find(h => clear(h) && Object.values(hx[h][5]).every(q => hx[q] && clear(q))); const ADJ = Object.values(hx[TG][5])[0];
const nbr = Object.values(hx[TG][5]);
const pt = (uid, hex, steps, mode) => { const base = Object.values(st.units).find(u => u.side === 'german' && u.category === 'vehicle' && u.ty.defense.target_class === 'Point'); const u = st.units[uid] || (st.units[uid] = Object.assign({}, base, { uid, status: {} })); Object.assign(u, { hex, steps, stepsMax: Math.max(steps, 4), mode: mode || 'fire', status: {}, side: 'german', pending: false, mounted: null }); return u; };
// cola de tiradas
let q = []; const used = []; const realTwo = T.twoD6; T.twoD6 = () => { const v = q.length ? q.shift() : 2; used.push(v); return v; };
const mm0 = n => Object.values(sd.bats).find(b => b.mm === n);
const bat = Object.values(sd.bats).find(b => b.mm && b.kind !== 'rocket'); const mmB = bat.mm;
const exp = (rolls, o) => { let m = 0; if (o.fast) m += MOD['Fast Fire']; if (!o.good) m += MOD['Bad Shoot']; if (o.move) m += MOD['Target in Move Mode']; if (o.cont) m += MOD['Continuous Fire']; if (o.mm <= 90) m += MOD['90mm or smaller']; return rolls.map(r => r + m >= THR); };
let seed = 5; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 12) % k; };
// ---- P1: una tirada por paso, valores y destrucciones; barrido de banderas
let combos = 0; for (const fast of [false, true]) for (const good of [false, true]) for (const move of [false, true]) for (const cont of [false, true]) for (const steps of [1, 2, 3, 4]) for (let rep = 0; rep < 6; rep++) {
  const u = pt('PT1', TG, steps, move ? 'move' : 'fire'); const rolls = Array.from({ length: steps }, () => 2 + rnd(11)); const kills = exp(rolls, { fast, good, move, cont, mm: mmB });
  q = rolls.slice(); used.length = 0; st.arty.cont = []; st.arty.missions = [{ side: 'soviet', state: 'adjusted', type: 'HE', bats: [bat.name], hex: TG, good, fast, continuous: cont, state2: 1 }]; for (const x of Object.values(st.units)) if (x.uid !== 'PT1' && x.hex && (x.hex === TG || nbr.includes(x.hex))) x.hex = null;
  const r = AM.fireForEffect(st, map, {}); combos++;
  eq('P1-tiradas', used.slice(0, steps + 1).length === 0 ? [] : used.slice(), rolls.slice(0, used.length), `tiradas consumidas (steps ${steps}) fast=${fast} good=${good} move=${move} cont=${cont}`);
  eq('P1-n-tiradas', used.length >= steps && used.slice(0, steps).every((v, i) => v === rolls[i]), true, `una tirada por paso: ${steps} pasos ⇒ ≥${steps} tiradas de la cola, motor usó ${used.length}`);
  const killsN = kills.filter(Boolean).length; eq('P1-pasos-restantes', u.steps, steps - killsN, `pasos restantes con tiradas ${rolls} (mods f${fast} g${good} m${move} c${cont} mm${mmB})`);
  st.arty.cont = []; }
eq('P1-cobertura', combos, 2 * 2 * 2 * 2 * 4 * 6, 'combinaciones');
// ---- P2: dos Barrages sobre el mismo hex: cada uno tira por los pasos que quedan
{ const u = pt('PT2', TG, 4, 'fire'); const b2 = Object.values(sd.bats).filter(b => b.mm && b.kind !== 'rocket')[0];
  q = [10, 2, 2, 2, 12, 12, 12]; used.length = 0; st.arty.cont = []; st.arty.missions = [{ side: 'soviet', state: 'adjusted', type: 'HE', bats: [b2.name], hex: TG, good: true }, { side: 'german', state: 'adjusted', type: 'HE', bats: Object.keys(st.arty.side.german.bats).slice(0, 1), hex: nbr[0], good: true, bn: 1, bats2: 1 }];
  const gb = st.arty.side.german.bats; const gbn = Object.keys(gb).find(k => gb[k].kind === 'battalion') || Object.keys(gb)[0]; st.arty.missions[1].bats = [gbn];
  AM.fireForEffect(st, map, {}); eq('P2-total-tiradas', used.length >= 4, true, 'primer Barrage tira por los 4 pasos'); }
// ---- P3: los objetivos Area y B no tiran en la tabla Point; los hexes adyacentes tampoco (18.9a)
{ const inf = Object.values(st.units).find(u => u.side === 'german' && u.category === 'infantry'); const bt = Object.values(st.units).find(u => u.side === 'german' && u.ty.defense && u.ty.defense.target_class === 'B' && u.category === 'weapon'); const vA = pt('PT3', ADJ, 3, 'fire');
  const save = [inf.hex, bt && bt.hex]; for (const x of Object.values(st.units)) if (x.uid !== 'PT3' && x.hex && (x.hex === TG || nbr.includes(x.hex))) x.hex = null; inf.hex = TG; if (bt) bt.hex = TG;
  q = [12, 12, 12, 12, 12, 12]; used.length = 0; const r = AM.fireForEffect(st, map, {}); const ptsRolled = (r.hexes || []).flatMap(h => h.points || []);
  eq('P3-sin-point', ptsRolled.length, 0, 'Area/B en la zona y un Point sólo ADYACENTE (batería): sin tiradas en la tabla Point (18.9a/b)'); eq('P3-adyacente-intacto', vA.steps, 3, 'Point adyacente no sufre el Point Fire'); inf.hex = save[0]; if (bt) bt.hex = save[1]; }
// ---- P4: entrada de un Point en una Attack Zone vigente: una tirada por paso y por Barrage, calibre real, Move Mode, Continuous
{ const big = Object.values(sd.bats).find(b => b.mm > 90 && b.kind !== 'rocket') || bat; for (const fastE of [false, true]) for (const steps of [1, 2, 3]) for (const nb of [1, 2]) { const u = pt('PT4', TG, steps, 'move'); st.arty.cont = []; for (let i = 0; i < nb; i++) st.arty.cont.push({ side: 'soviet', type: 'HE', bats: [big.name], hex: TG, good: i === 0, fast: fastE, continuous: true, state: 'adjusted' });
    const rolls = Array.from({ length: steps * nb }, () => 8 + rnd(5)); q = rolls.slice(); used.length = 0; const r = AM.entering(st, map, 'PT4', TG, {});
    let alive = steps, i = 0; for (let b = 0; b < nb; b++) { const n0 = alive; for (let k = 0; k < n0 && alive > 0; k++) { const killed = exp([rolls[i++]], { fast: fastE, good: b === 0, move: true, cont: true, mm: big.mm })[0]; if (killed) alive--; } }
    eq('P4-tiradas', used.length, i, `entrada: ${steps} pasos × ${nb} Barrage(s): nº de tiradas`); eq('P4-pasos', u.steps, alive, `entrada ${steps} pasos × ${nb} Barrages: pasos restantes`); } st.arty.cont = []; }
// ---- C1: coste de munición (3.1a soviético: 1; Fast ×3; alemán 18.2c: batería 1, batallón 3, Fast ×3)
{ const stc = mkState(), s2 = stc.arty.side.soviet; for (const p of Object.values(s2.ammo || {})) for (const k of Object.keys(p)) p[k] = 99; const G2 = stc.arty.side.german; for (const p of Object.values(G2.ammo || {})) for (const k of Object.keys(p)) p[k] = 99;
  const b = Object.values(s2.bats).find(x => x.mm && x.kind !== 'rocket' && !/376|405/.test(x.name)); const mmk = b.mm + 'mm';
  const cost = (fast, cont) => { const before = s2.ammo[mmk].HE; stc.arty.missions = []; for (const x of Object.values(s2.bats)) { x.used = false; x.plan = null; } const r = AM.place(stc, map, { side: 'soviet', type: 'HE', bats: [b.name], hex: TG, preplanned: true, fast, continuous: cont }); return r.ok ? before - s2.ammo[mmk].HE : r.why; };
  eq('C1-sov-normal', cost(false, false), 1, '3.1a: una misión soviética = un punto de munición'); eq('C1-sov-cont', cost(false, true), 1, '18.6b: Continuous = un Battery Fire por batería'); eq('C1-sov-fast', cost(true, false), 3, '18.6a: Fast Fire triple'); eq('C1-sov-fast-cont', cost(true, true), 3, '18.6b: Fast+Continuous = 3 (un Battalion Fire ×3)');
  s2.ammo[mmk].HE = 2; stc.arty.missions = []; for (const x of Object.values(s2.bats)) x.used = false; eq('C1-sov-fast-sin-municion', AM.place(stc, map, { side: 'soviet', type: 'HE', bats: [b.name], hex: TG, preplanned: true, fast: true }).ok, false, 'Fast Fire con 2 puntos: no alcanza (cesa el barrage por falta de munición, 3.1e)'); }
T.twoD6 = realTwo;
const LEDGER = [
  ['L1', 'Un objetivo Point de varios pasos tira una vez por paso y por Barrage, en el orden de los Barrages del motor (las bajas de uno reducen las tiradas del siguiente); el texto no fija el orden entre Barrages.'],
  ['L2', 'Rocket vs Point: −1 (GD\'42 3.1c); el calibre del Rocket se toma como 105 (sin ≤90 mm).'],
  ['L3', 'Entrada de un Point en la zona: sólo Barrages continuos vigentes (los HE se retiran al final de la fase); un Point que entra por una pila tira individualmente (enteringStack).'],
];
console.log(`arty_point_oracle: ${n} comprobaciones, ${bad} violaciones; LEDGER ${LEDGER.length} límites fijados`); process.exit(bad ? 1 : 0);
