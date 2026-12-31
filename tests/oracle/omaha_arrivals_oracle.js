// Omaha: omh_arrivals.js contra el plan histórico (scenarios_main), tables.landing.boats_available y el texto del reglamento.
const A = require('../../web/src/engine/omh_arrivals.js'), cp = require('child_process'), D = '../../data_games/omaha/';
const P = require(D + 'scenarios_main.json').plan_historico_desembarco, T = require(D + 'tables.json').landing.boats_available;
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const txt = cp.execSync('pdftotext /home/claude/games_src/pdf/0ec161c9-OMH_Rules.pdf -', { maxBuffer: 1 << 26 }).toString().replace(/\s+/g, ' ');
// Totales por ola (conteo independiente directamente sobre el JSON) contra boats_available (hoja del módulo)
const times = ['0640', '0740', '1000'];
times.forEach((t, i) => { const tot = A.boatTotals(P, t); for (const c of ['LCA', 'Rhino', 'LCT', 'Dukw']) { let raw = 0; for (const b of Object.keys(P.olas[t])) for (const e of P.olas[t][b]) if (!e.nota && e.boat === c) raw += e.n; chk(t + ' ' + c + ' = ' + raw + ' (expansión = suma)', (tot[c] || 0) === raw); } });
// boats_available lista 0640/0740/0940: la ola «1000» del plan es la hoja «0940» (LEDGER nombre de hora)
chk('LCA 0640 = 12, 0740 = 29 coincide con boats_available', A.boatTotals(P, '0640').LCA === T.LCA[0] && A.boatTotals(P, '0740').LCA === T.LCA[1]);
chk('LCA ola 1000 = ' + A.boatTotals(P, '1000').LCA + ' vs boats_available[0940] = ' + T.LCA[2], A.boatTotals(P, '1000').LCA === T.LCA[2]);
chk('Dukw y Rhino por ola coinciden con boats_available', [0, 1, 2].every(i => (A.boatTotals(P, times[i]).Dukw || 0) === T.Dukw[i] && (A.boatTotals(P, times[i]).Rhino || 0) === T.Rhino[i] && (A.boatTotals(P, times[i]).LCT || 0) === T.LCT[i]));
// Grupos de lancha: 1,2 o 3 LCA; el total de LCA se conserva
let okG = true; for (const t of times) { let s = 0; for (const b of A.beaches(P, t)) for (const g of A.boatGroups(P, t, b)) { if (g.boat === 'LCA') { if (g.n < 1 || g.n > 3) okG = false; s += g.n; } } if (s !== A.boatTotals(P, t).LCA) okG = false; } chk('grupos de lancha ≤3 y conservan el total de LCA', okG);
chk('Fox Green 0640: 4 LCA, I/3/16 y L/3/16 con 2 cada una', A.wave(P, '0640', 'Fox Green').filter(x => x.load === 'I/3/16').length === 2 && A.wave(P, '0640', 'Fox Green').filter(x => x.load === 'L/3/16').length === 2);
chk('Dog Red 0640 solo F/2/116 (2 LCA); 0740 4 compañías × 2', A.wave(P, '0640', 'Dog Red').length === 2 && A.wave(P, '0740', 'Dog Red').length === 8);
chk('notas DD: C/741 en Fox Green y B/741 en Easy Red', A.notes(P, '0640').length === 2 && /C\/\s?741/.test(A.notes(P, '0640')[0].nota));
chk('beaches 1000: solo Easy Red y Easy Green', A.beaches(P, '1000').sort().join() === 'Easy Green,Easy Red');
chk('ola inexistente → vacía', A.wave(P, '0800', 'Easy Red').length === 0 && A.beaches(P, '0800').length === 0);
// Transportes: 1000..2100 cada hora, cadena completa
const tr = { '1000': '3/115', '1100': '1/18', '1200': '3/18', '1400': 'A/745', '1500': '62 Arm FA', '1700': 'C/745', '1800': '1/26', '1900': '2/26', '2000': '3/26', '2100': 'Rgt troops/26' };
for (const h of Object.keys(tr)) chk('transporte ' + h + ' contiene ' + tr[h], (A.transport(P, h) || '').includes(tr[h]));
chk('transportes 1000..2100: 12 horas sin huecos', Array.from({ length: 12 }, (_, i) => A.transport(P, String(1000 + i * 100))).every(Boolean));
chk('7 de junio: 7 elementos', P['7_jun'].length === 7);
// El libro menciona estas unidades en el desembarco histórico
for (const u of ['741', '635', '197']) chk('texto OMH menciona ' + u, txt.includes(u));
chk('mutación: quitar una LCA de la ola cambia el total y se detecta', (() => { const c = JSON.parse(JSON.stringify(P)); c.olas['0640']['Fox Green'][0].n--; return A.boatTotals(c, '0640').LCA !== T.LCA[0]; })());
console.log('LEDGER AR: la ola impresa «1000» corresponde a la hoja «0940» de boats_available; 65 LCA necesarias vs 64 en el módulo; cargas (texto libre) sin enlazar a contadores concretos (necesita unit_names/valores); orden de las 7 unidades del 7 de junio libre; qué hora de marea usa cada ola (0640→línea 2, 0740→3, 1000→6).');
console.log('omaha_arrivals_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
