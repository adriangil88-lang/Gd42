// ORÁCULO 1.4e / 27.1f: Op Sheets iniciales. «Todas las Op Sheets creadas antes de empezar juegan implementadas», «las órdenes históricas son sólo informativas; el jugador es libre de crear las suyas, de cualquier tipo».
// El texto «Orders:» de cada escenario (PDF) se re-analiza aquí y se compara con las Op Sheets históricas propuestas por OP.initialSheets (formaciones citadas → su tipo; resto → Attack soviético / Prepared Defense alemán).
const fs = require('fs'), path = require('path');
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const Hm = require('../../web/src/engine/hexmap.js'), D = require('../../web/src/engine/deploy.js'), HXs = require('../../web/assets/hexes.json'), mp = Hm.build(HXs, require('../../web/assets/elev.json'));
const G = require('../../web/src/engine/state.js'), O = require('../../web/src/engine/opsheet.js'), R = require('../../web/assets/roster.json'), T = require('../../web/assets/unit_types.json'), GD = require('../../web/assets/gd42_data.json');
const txt = fs.readFileSync(path.join(__dirname, 'data/gd42_scenarios.txt'), 'utf8').replace(/\r/g, '').split('\n');
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
// bloques por escenario y «Orders:» por bando (texto)
const starts = []; txt.forEach((l, i) => { const m = /^4\.(\d{1,2}) (?=[A-Z])/.exec(l); if (m && txt.slice(i, i + 12).some(x => /^First Turn:/.test(x))) starts.push(['4.' + m[1], i]); });
const orders = {}; starts.forEach(([id, i], k) => { const b = txt.slice(i, k + 1 < starts.length ? starts[k + 1][1] : txt.length); orders[id] = {}; let side = null, inO = false, cur = null;
  for (const l of b) { if (/^Soviet Information:/.test(l)) side = 'soviet'; else if (/^German Information:/.test(l)) side = 'german'; else if (/^Orders:/.test(l)) { inO = true; cur = []; orders[id][side] = cur; continue; } else if (/^(Victory|German Information|Soviet Information|Set up|Artillery|Ammunition)/.test(l)) inO = false;
    if (inO) { const t = l.trim(); if (t.startsWith('•')) cur.push(t.replace(/^•\s*/, '')); else if (t && cur.length) cur[cur.length - 1] += ' ' + t; } } });
const expectType = (txts, formKey, side) => { // independiente: tipo según el texto para una formación dada
  let def = side === 'german' ? 'Prep.Defense' : 'Attack'; for (const o of txts || []) { const m = /^(.+?)\s+-\s+(.*)$/.exec(o.replace(/\s+/g, ' ')); const ty = /hasty/i.test(o) ? 'Hasty Defense' : /prepared/i.test(o) ? 'Prep.Defense' : 'Attack';
    if (!m) { def = ty; continue; } const names = m[1].split('/').map(x => x.trim().toLowerCase().replace(/\btb\b/, 'tank bde').replace(/\bmb\b/, 'mech bde').replace(/\brifle\b/, 'rd').replace(/[^a-z0-9]/g, '')); if (names.some(nm => formKey.includes(nm))) return ty; } return def; };
for (const id of Object.keys(R.scenarios)) { if (!orders[id]) continue; for (const side of ['german', 'soviet']) { const st = G.newGame(R, T, id, { seed: 1 }); D.autoDeploy(st, mp, HXs, require('../../web/assets/victory.json').towns, () => 0.5, {}); const sc = GD.scenarios.find(s => s.id === id);
    const hist = O.historicalTypes(sc[side].orders, side); const outs = O.initialSheets(st, side, { types: hist }); const sheets = O.sheets(st, side); n++;
    if (!sheets.length) { viol('27.1f-sin-hojas', id + ' ' + side); continue; }
    const seen = new Set(); for (const sh of sheets) { n++; if (!sh.implemented) viol('27.1f-no-implementada', `${id} ${side} ${sh.name}`); for (const u of sh.units) { if (seen.has(u)) viol('6.1-unidad-en-2-hojas', id + ' ' + u); seen.add(u); const un = st.units[u]; const fk = (un.formation || '').split('/').slice(0, 3).map(x => x.toLowerCase().replace(/[^a-z0-9]/g, '')).join('/'); n++;
        const want = expectType(orders[id][side], fk, side); if (sh.type !== want) viol('1.4e-tipo', `${id} ${side} ${u} (${un.formation}) hoja ${sh.type}, el texto dice ${want}: ${JSON.stringify(orders[id][side])}`); } }
    if (side === 'soviet') { /* 1.4g(1) + errata ítem 4: independiente (regex propios sobre formation_key del roster) */
      const key = f => /\/185 RD\/1319 RR/.test(f) ? 'R1319' : /\/114 RB/.test(f) ? 'R114' : /\/(1 Gd Tank Bde|49 Tank Bde)/.test(f) ? 'GT49' : /\/(1|3|10) Mech Bde/.test(f) ? 'M' + /\/(1|3|10) Mech Bde/.exec(f)[1] : /39 TR$|35 AT Rgt/.test(f) ? 'free' : '?';
      n++; if (sheets.length > 6) viol('1.4g(1)-máx6', `${id}: ${sheets.length} hojas soviéticas implementadas (máx. 6)`);
      const used = new Set(); for (const sh of sheets) { n++; const ks = new Set(sh.units.map(u => key(st.units[u].formation || ''))); ks.delete('free'); const arr = [...ks]; const mots = new Set(), trs = new Set();
        for (const u of sh.units) { const f = st.units[u].formation || ''; if (/\/(1|3|10) Mech Bde/.test(f)) (/ TR$/.test(f) ? trs : mots).add(f); }
        const legal = arr.length === 1 || (arr.includes('GT49') && arr.every(k => k === 'GT49' || /^M/.test(k)) && mots.size <= 1 && trs.size <= 1); if (!legal || arr.includes('?')) viol('1.4g(1)-formación', `${id}: hoja ${sh.name} mezcla ${arr}`);
        const k0 = arr.length > 1 ? 'GT49' : arr[0]; if (used.has(k0)) viol('1.4g(1)-duplicada', `${id}: dos hojas implementadas de ${k0}`); used.add(k0); } }
    const on = Object.values(st.units).filter(u => u.side === side && u.hex && u.steps > 0 && !u.isMarker && !u.battery); const miss = on.filter(u => !seen.has(u.uid)).length; n++; if (miss > on.length * 0.15) viol('27.1f-cobertura', `${id} ${side}: ${miss}/${on.length} unidades sin Op Sheet`); } }
// mutación: sin sensibilidad a las órdenes el oráculo debe fallar (se comprueba en el pipeline con MUT=1)
console.log(`initial_orders_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
