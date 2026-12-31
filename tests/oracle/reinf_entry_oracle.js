// ORÁCULO Ronda 108: entrada de refuerzos (TCS 27.2 + GD'42 1.5c + TCS 20.0c/20.2/21.2/19.1c). Independiente: costes leídos de tables.json (gd42_terrain_effects) y del texto de reglas; no usa MV.stepCost.
const root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js'), A = require(root + '/web/src/engine/actions.js'), H = require(root + '/web/src/engine/hexmap.js'), AI = require(root + '/web/src/ai/ai.js');
const R = require(root + '/web/assets/roster.json'), UTj = require(root + '/web/assets/unit_types.json'), hx = require(root + '/web/assets/hexes.json'), el = require(root + '/web/assets/elev.json'), VJ = require(root + '/web/assets/victory.json'), TB = require(root + '/web/assets/tables.json');
const fs = require('fs'); const rules = JSON.stringify(JSON.parse(fs.readFileSync(root + '/web/assets/rules.json', 'utf8')));
const map = H.build(hx, el); let n = 0, bad = 0; const seen = {}; const viol = (r, m) => { bad++; seen[r] = (seen[r] || 0) + 1; if (seen[r] <= 3) console.log('VIOL', r, m); }, ok = (r, c, m) => { n++; if (!c) viol(r, m); };
ok('T0', /by paying MPs to enter the first hex/.test(rules) && /cannot shift to a different entry area/.test(rules) && /1\/3 of their Movement Points \(or 1 Vehicle impulse\)/.test(rules) && /pay two additional movement points to enter a Minefield hex/.test(rules) && /always spend its entire movement allowance to move one hex/.test(rules), 'frases de reglas citadas presentes');
// tabla de costes (tables.json) → número
const rows = TB.gd42_terrain_effects.rows, row = nm => rows.find(r => r.terrain === nm);
const val = (nm, cls, snow) => { const c = row(nm)[cls]; const s = snow ? c.snow : c.normal; return s === 'ot' ? val('Clear', cls, snow) : +s; };
const TERR = { clear: 'Clear', woods: 'Forest', buildings: 'Buildings', village: 'Village' };
const sides = ['german', 'soviet'];
// O1: coste de entrada = coste del terreno del hex para la clase de movimiento (sin carretera: no hay hexside desde fuera del mapa) [+2 Minefield 21.2] [+1 Smoke 19.1c]
const areas = Object.keys(VJ.entry_areas); let checked = 0;
const st0 = G.newGame(R, UTj.types, '4.4', { seed: 1 });
const mkU = (cls, side, ma) => ({ uid: 'x', side, category: cls === 'foot' ? 'infantry' : 'vehicle', moveClass: cls === 'foot' ? null : cls, ma, steps: 3, stepsMax: 3, status: {}, mode: 'move', pending: null });
for (const snow of [false, true]) for (const a of areas) for (const h of G.entryHexes(hx, a)) for (const cls of ['foot', 'tracked', 'wheeled']) { const u = mkU(cls, 'german', 12); const st = { snow, units: { x: u }, mines: {}, smoke: {}, arty: {} };
  const e = val(TERR[hx[h][2]], cls, snow), got = A.reinfEntryCost(st, map, u, h); checked++; ok('O1-coste', got === e, `${a} ${h} ${cls} snow=${snow}: motor ${got}, tabla ${e}`);
  st.mines[h] = { owner: 'soviet', breach: false }; const gm = A.reinfEntryCost(st, map, u, h); ok('O1-mina', gm === e + 2, `${h} mina: ${gm} vs ${e + 2}`);
  delete st.mines[h]; }
// O2: admisión (27.2a/f + 20.0c): con MP sin gastar siempre se puede pagar UN hex (cualquiera que sea el coste, no prohibido); con menos MP que el coste, no
{ const h = G.entryHexes(hx, 'NE').find(x => hx[x][2] === 'woods') || G.entryHexes(hx, 'NE')[0]; for (const cls of ['foot', 'tracked', 'wheeled']) { const st = { snow: false, units: {}, mines: {}, smoke: {}, arty: {} }; const c = A.reinfEntryCost(st, map, mkU(cls, 'german', 3), h);
    const full = mkU(cls, 'german', Math.max(1, c - 1)); ok('O2-todo-el-MA', A.reinfCanEnter(st, map, full, h) === true, `${cls} MA ${full.ma} < coste ${c} con MA sin gastar debe poder entrar (20.0c)`);
    const part = mkU(cls, 'german', c + 5); part.mpUsed = c + 5 - (c - 0.5 > 0 ? c - 0.5 : 0); ok('O2-parcial-no', c < 1 || A.reinfCanEnter(st, map, part, h) === false, `${cls} con ${c - 0.5} MP restantes < coste ${c}: no entra`);
    const ex = mkU(cls, 'german', c + 5); ex.mpUsed = 5; ok('O2-justo', A.reinfCanEnter(st, map, ex, h) === true, `${cls} con MP restantes = coste: entra`); } }
// O3: SW soviético: 1/3 de MP (o 1 Vehicle Impulse); resto de entradas: MA completo. El coste del primer hex SE PAGA también para vehículos.
{ const sw = G.entryHexes(hx, 'SW'), h = sw[0]; for (const cls of ['foot', 'tracked']) for (const [area, side] of [['SW', 'soviet'], ['NE', 'german'], ['SW', 'german']]) { const ma = 12; const st = G.newGame(R, UTj.types, '4.4', { seed: 2 }); const u = Object.assign(mkU(cls, side, ma), { uid: 'zz', pending: area }); st.units.zz = u; const eh = G.entryHexes(hx, area)[0];
    const c = A.reinfEntryCost(st, map, u, eh); G.place(st, 'zz', eh); A.reinfCharge(st, map, u, eh); const sw1 = area === 'SW' && side === 'soviet';
    const exp = Math.min(ma, (sw1 ? ma - Math.round(ma / 3) : 0) + c); ok('O3-mp-gastados', u.mpUsed === exp, `${cls} ${side}/${area}: mpUsed ${u.mpUsed} esperado ${exp}`);
    ok('O3-impulsos', cls === 'foot' || (sw1 ? (u.imp || 0) === 2 : (u.imp || 0) === 0), `${cls} ${side}/${area}: imp ${u.imp}`);
    u.hex = eh; u.pending = null; const r = A.reach(st, map, 'zz', {}); const left = ma - u.mpUsed, tot = Math.max(...Object.values(r).concat(0)); const budget = sw1 ? Math.round(ma / 3) - c : left;
    const far = Object.values(r).filter(v => v > budget + 1e-9 && !(budget < 0)).length; ok('O3-sin-exceso', far === 0 || (cls === 'tracked' && sw1), `${cls} ${side}/${area}: hay hexes alcanzables por encima del MP restante (${budget})`); } }
// O4: 1.5c el área de entrada no cambia: la IA sólo coloca en hexes del área asignada (sin desplazarla 10 hexes como en 27.2b)
{ for (const sc of ['4.4']) { const st = G.newGame(R, UTj.types, sc, { seed: 3 }); const V = require(root + '/web/src/engine/victory.js'); st.day = st.day || 1; for (const side of sides) { for (const u of Object.values(st.units)) if (u.side === side && !u.isMarker && !u.hex && u.steps > 0) u.pending = u.pending || (side === 'german' ? 'SE' : 'NE'); const pend = Object.fromEntries(G.pendingFor(st, side).map(u => [u.uid, u.pending])); const placed = AI.placeArrivals(st, map, side, hx, [], () => 0.5);
      for (const id of placed) { const u = st.units[id]; ok('O4-área', u.hex && G.entryHexes(hx, pend[id]).includes(u.hex), `${id} colocado en ${u.hex}, área ${pend[id]}`); ok('O4-coste', (u.mpUsed || 0) > 0 || !u.ma, `${id}: no pagó el primer hex`); } ok('O4-algo', placed.length > 0, side + ': la IA no colocó nada'); } } }
// O5: peligros de la entrada (Minefield 21.0b, Attack Zone 18.8c): mina en el hex de entrada ⇒ ataca; sin mina ⇒ no
{ for (const k of ['mina', 'sin']) { const st = G.newGame(R, UTj.types, '4.4', { seed: 4 }); const u = Object.values(st.units).find(x => x.side === 'german' && x.category === 'infantry' && !x.hex && !x.isMarker); const eh = G.entryHexes(hx, 'SE')[0]; u.pending = 'SE'; st.mines = st.mines || {}; if (k === 'mina') st.mines[eh] = { owner: 'soviet', breach: false }; else delete st.mines[eh];
    G.place(st, u.uid, eh); A.reinfCharge(st, map, u, eh); u.pending = null; u.mode = 'move'; st.overwatch = false; const log = A.reinfHazards(st, map, u.uid); ok('O5-' + k, log.some(e => e.step === 'mines') === (k === 'mina'), `${k}: log ${JSON.stringify(log).slice(0, 120)}`); } }
// O6: Soviet SW sólo recibe entradas con la regla del 1/3; ninguna otra zona la aplica (texto: «Soviet units entering at entry area SW»)
{ const stp = G.newGame(R, UTj.types, '4.4', { seed: 5 }); for (const u of Object.values(stp.units)) if (u.side === 'german') ok('O6-sw-alemán', u.pending !== 'SW', u.uid); }
console.log(`reinf_entry_oracle: ${n} comprobaciones (${checked} entradas), ${bad} violaciones`, JSON.stringify(seen)); process.exit(bad ? 1 : 0);
