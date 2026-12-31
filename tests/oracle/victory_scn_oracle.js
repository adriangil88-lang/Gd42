// ORÁCULO DE VICTORIA POR ESCENARIO (GD'42 4.0–4.10). Reimplementa desde el TEXTO del PDF (tests/oracle/data/gd42_scenarios.txt, "Victory Determination" y
// "Victory Levels / Shifts / Village Limits") la condición de victoria de cada escenario, sin usar victory.js, y la compara con V.evaluate sobre estados aleatorios.
// Las agrupaciones de aldea se recalculan desde hexes.json (hexsides) y la tabla de niveles se re-analiza del texto.
const fs = require('fs'), path = require('path');
const txt = fs.readFileSync(path.join(__dirname, 'data/gd42_scenarios.txt'), 'utf8').replace(/\r/g, '');
const HX = require('../../web/assets/hexes.json'), VD = require('../../web/assets/victory.json');
const Hm = require('../../web/src/engine/hexmap.js'), V = require('../../web/src/engine/victory.js'), map = Hm.build(HX, require('../../web/assets/elev.json'));
V.load(VD);
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 40) console.log('VIOL', r, m); };
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, pick = a => a[Math.floor(rnd() * a.length)];
// ---- texto: tabla de niveles
const lv = {}; for (const m of txt.matchAll(/^(\d+) (?:No|Dec)\s+(\S+) (\S+) (\S+) (\S+) (\S+)$/gm)) { const day = { 29: '29 Nov', 30: '30 Nov', 1: '1 Dec', 2: '2 Dec', 3: '3 Dec', 4: '4 Dec' }[+m[1]]; lv[day] = [m[2], m[3], m[4], m[5], m[6]]; }
if (Object.keys(lv).length !== 6) viol('niveles', 'no se leyeron 6 filas: ' + Object.keys(lv));
const colOf = (day, vp) => lv[day].findIndex(r => { const q = /^(\d+)(?:-(\d+))?(\+)?$/.exec(r); const lo = +q[1], hi = q[3] ? 1e9 : q[2] ? +q[2] : lo; return vp >= lo && vp <= hi; });
const NAMES = ['Germ Mjr', 'Germ Mnr', 'Draw', 'Sov Mnr', 'Sov Mjr'];
// ---- aldeas desde hexes.json (grupo de hexes contiguos con terreno village)
const nb = h => Object.values(HX[h][5]);
const vil = h => { const out = new Set([h]), q = [h]; while (q.length) { const c = q.pop(); for (const x of nb(c)) if (HX[x] && HX[x][2] === 'village' && !out.has(x)) { out.add(x); q.push(x); } } return [...out]; };
const T = {}; VD.towns.forEach(t => T[t.name] = t);
const group = name => vil(T[name].hex);
const BR = VD.bridges.Bogoroditskoe;
// texto: la aldea de Karskaya tiene ≥4 hexes (el alemán gana con 4)
const kg = group('Karskaya'); n++; if (kg.length < 4) viol('4.2', 'Karskaya tiene ' + kg.length + ' hexes, el texto exige poder mantener 4');
// ---- estados aleatorios
const mk = (sc, day) => ({ scenario: sc, day, turn: '1600', units: {}, control: {} });
const setCtl = (st, hs, s) => hs.forEach(h => st.control[h] = s);
const randOwner = () => pick(['german', 'soviet', 'german', 'soviet', undefined]);
const sovAll = names => names.every(nm => group(nm).every(h => st_.control[h] === 'soviet'));
let st_;
for (let it = 0; it < 4000; it++) {
  const day = pick(Object.keys(lv));
  // 4.2
  { const st = st_ = mk('4.2', day); for (const h of kg) st.control[h] = pick(['german', 'soviet', 'german', 'soviet', undefined, 'soviet']);
    if (it % 4 === 0) setCtl(st, kg, 'soviet'); if (it % 4 === 1) { const c = Math.floor(rnd() * 3) + 3; kg.forEach((h, i) => st.control[h] = i < c ? 'german' : 'soviet'); }
    const s = kg.filter(h => st.control[h] === 'soviet').length, g = kg.filter(h => st.control[h] === 'german').length, exp = s === kg.length ? 'soviet' : g >= 4 ? 'german' : 'draw';
    n++; const r = V.evaluate(st, map); if (r.winner !== exp) viol('4.2', JSON.stringify({ exp, got: r.winner, s, g })); }
  // 4.1
  { const st = mk('4.1', day); const o = pick(['german', 'soviet', null]), part = pick([0, 1]); BR.forEach((h, i) => { if (o && (i === 0 || !part)) st.units['u' + i] = { uid: 'u' + i, side: o, hex: h, steps: 1, category: 'infantry' }; });
    if (o && part) st.units.z = { uid: 'z', side: o === 'german' ? 'soviet' : 'german', hex: BR[1], steps: 1, category: 'infantry' };
    if (it % 5 === 0) st.units.dead = { uid: 'dead', side: 'soviet', hex: BR[0], steps: 0, category: 'infantry' };
    const exp = !o ? 'draw' : (!part ? o : 'draw'); n++; const r = V.evaluate(st, map); if (r.winner !== exp) viol('4.1', JSON.stringify({ exp, got: r.winner, o, part })); }
  // 4.5
  { const st = mk('4.5', day); const bo = pick(['german', 'soviet']), vo = pick(['german', 'soviet']), mixed = rnd() < .3; BR.forEach((h, i) => st.control[h] = mixed && i ? (bo === 'german' ? 'soviet' : 'german') : bo);
    const vg = group('Bogoroditskoe'); setCtl(st, vg, vo); const exp = (!mixed && bo === vo) ? bo : 'draw'; n++; const r = V.evaluate(st, map); if (r.winner !== exp) viol('4.5', JSON.stringify({ exp, got: r.winner, bo, vo, mixed })); }
  // 4.9 y 4.8 (pueblos)
  for (const [sc, names] of [['4.9', ['Gorovatka', 'Shernosekovo', 'Novaya Boyarshchina', 'Martinovo', 'Korenevka']]]) { const st = st_ = mk(sc, day);
    for (const nm of names) setCtl(st, group(nm), rnd() < .8 ? 'soviet' : pick(['german', undefined]));
    const exp = sovAll(names) ? 'soviet' : 'german'; n++; const r = V.evaluate(st, map); if (r.winner !== exp) viol(sc, JSON.stringify({ exp, got: r.winner })); }
  // niveles (4.3, 4.4, 4.7, 4.10): VP de los pueblos soviéticos + desplazamientos
  for (const sc of ['4.3', '4.4', '4.7', '4.10']) { const st = mk(sc, day); st.units = {}; let vp = 0;
    for (const t of VD.towns) { const g = group(t.name); const s = rnd() < .5; setCtl(st, g, s ? 'soviet' : 'german'); if (s) vp += t.vp; }
    for (const h of BR) st.control[h] = pick(['german', 'soviet']); const bonus = sc === '4.3' && BR.every(h => st.control[h] === 'german') && group('Bogoroditskoe') ? 3 : 0;
    // 4.3: «control de ambos lados del puente» → el motor usa bridgeOwner; el control de los hexes del puente se asigna aquí
    const vk = pick([0, 10, 74, 75, 90]); let left = vk, i = 0; while (left > 0) { const stp = Math.min(left, 3); st.units['v' + i] = { uid: 'v' + i, side: 'soviet', category: 'vehicle', hex: null, steps: 0, stepsMax: stp }; left -= stp; i++; }
    const ex = pick([0, 0, 1, 2]); const keys = ['A/1 Bde', 'B/2 Bde', 'C/3 Bde']; st.exited = []; let nEx = 0; for (let k = 0; k < ex; k++) { const inf = pick([10, 24, 25, 30]); st.exited.push({ uid: 'x' + k, key: keys[k], inf }); if (inf >= 25) nEx++; }
    let idx = colOf(day, Math.max(0, vp - bonus)); idx = Math.max(0, Math.min(4, idx - ((vk >= 75 ? 1 : 0) - nEx)));
    const exp = NAMES[idx].startsWith('Germ') ? 'german' : NAMES[idx].startsWith('Sov') ? 'soviet' : 'draw'; n++; const r = V.evaluate(st, map);
    if (r.winner !== exp) viol(sc, JSON.stringify({ day, vp, bonus, vk, nEx, exp, got: r.winner, level: r.level })); }
}
// ---- 4.6: texto «Germans must hold Gorovatka and no Soviet tanks east of the Korenevka stream (runs off map at S28.00)»
{ // el arroyo: cadena de hexsides 'stream' desde S28.00 recalculada aquí
  const seen = new Set(['S28.00']), q = ['S28.00']; while (q.length) { const c = q.pop(); const sd = HX[c][3] || {}; for (const d of Object.keys(sd)) if ((sd[d] || []).includes('stream')) { const x = HX[c][5][d]; if (x && !seen.has(x)) { seen.add(x); q.push(x); } } }
  const eng = V.creek(map); n++; const engIds = new Set(eng.map ? eng.map(p => p.id || p[2] || p) : []); if (seen.size < 5) viol('4.6-arroyo', 'la cadena de arroyo desde S28.00 tiene sólo ' + seen.size + ' hexes');
  const gor = group('Gorovatka'), osi = group('Osinovka'), smN = group('Smolkovo (N)'), smS = group('Smolkovo (S)');
  const east = Object.keys(HX).find(h => V.eastOfCreek(map, h)); n++; if (!east) viol('4.6', 'ningún hex al este del arroyo');
  for (let it = 0; it < 1500; it++) { const st = mk('4.6', '29 Nov'); const so = rnd() < .6, go = pick(['german', 'soviet', undefined]);
    setCtl(st, osi, so ? 'soviet' : 'german'); setCtl(st, smN, so ? 'soviet' : pick(['german', 'soviet'])); setCtl(st, smS, so ? 'soviet' : 'german'); setCtl(st, gor, go);
    const unitInGor = rnd() < .5; if (unitInGor) st.units.g = { uid: 'g', side: 'soviet', hex: gor[0], steps: 1, category: 'infantry' };
    const tank = pick([null, 'T-34', 'T-70', 'KV-1']), dead = tank && rnd() < .3; if (tank) st.units.t = { uid: 't', side: 'soviet', hex: east, steps: dead ? 0 : 1, category: 'vehicle', ty: { weapon_label: tank } };
    const sov = osi.concat(smN, smS).every(h => st.control[h] === 'soviet') && unitInGor;
    const ger = gor.every(h => st.control[h] === 'german') && !(tank && !dead); const exp = sov ? 'soviet' : ger ? 'german' : 'draw'; n++; const r = V.evaluate(st, map);
    if (r.winner !== exp) viol('4.6', JSON.stringify({ exp, got: r.winner, so, go, unitInGor, tank, dead })); } }
// ---- 4.8: «Soviets must hold Travino, Voronino, Boevka, Lapkovo, Bolshie Merkushi, and the forest around N08.05» (bosque = hexes de bosque a ≤2 saltos de N8.05, contiguos)
{ const out = new Set(['N8.05']); let fr = ['N8.05']; for (let d = 0; d < 2; d++) { const nx = []; for (const c of fr) for (const x of nb(c)) if (HX[x] && HX[x][2] === 'woods' && !out.has(x)) { out.add(x); nx.push(x); } fr = nx; }
  const forest = [...out], names = ['Travino', 'Voronino', 'Boevka', 'Lapkovo', 'Bolshie Merkushi']; n++; if (forest.length < 3) viol('4.8-bosque', 'bosque N08.05 con ' + forest.length + ' hexes');
  for (let it = 0; it < 1500; it++) { const st = st_ = mk('4.8', '29 Nov'); for (const nm of names) setCtl(st, group(nm), rnd() < .9 ? 'soviet' : 'german'); for (const h of forest) st.control[h] = rnd() < .9 ? 'soviet' : pick(['german', undefined]);
    const exp = sovAll(names) && forest.every(h => st.control[h] === 'soviet') ? 'soviet' : 'german'; n++; const r = V.evaluate(st, map); if (r.winner !== exp) viol('4.8', JSON.stringify({ exp, got: r.winner })); } }
console.log(`victory_scn_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
