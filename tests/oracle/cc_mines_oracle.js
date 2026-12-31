// Minas CC (4.1.f): cantidades y hexes de victory.json contra el TEXTO del reglamento; la colocación en partida se comprueba con cc_play_probe (m0).
const fs = require('fs'), path = require('path');
const txt = fs.readFileSync('/home/claude/games_src/pdf/CC_Rules_SP_columns.txt', 'utf8').replace(/\s+/g, ' ');
const V = JSON.parse(fs.readFileSync(path.join(__dirname, '../../web/assets/games/cc/victory.json')));
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('VIOL', m); } };
const tot = {}; for (const [k, l] of Object.entries(V.mines)) tot[k] = l.reduce((a, e) => a + (e.hexes ? e.hexes.length : e.n), 0);
ok(tot['5.1'] === 3 && /3 Minefields A 3 de cualquier C Coy Inf/.test(txt), '5.1 3 minas a 3 de C Coy Inf');
ok(tot['5.2'] === 5 && /En o adyacente a Putot CDB: • 5 Minefields/.test(txt), '5.2 5 minas en/adyacentes a Putot CDB');
ok(/Minefields in 6\.17, 7\.19, 10\.18, 14\.18 and 15\.18/.test(txt) && JSON.stringify(V.mines['5.2 (Hist.)'][0].hexes) === JSON.stringify(['6.17', '7.19', '10.18', '14.18', '15.18']), '5.2 hist hexes fijos');
for (const h of ['6.17: Minefield \\(breached\\)', '7.19: Minefield \\(breached\\)', '10.18: Minefield', '14.18: Minefield \\(breached\\)', '15.18: Minefield']) ok(new RegExp(h).test(txt), '5.3 texto ' + h);
ok(JSON.stringify(V.mines['5.3'][0].breach) === JSON.stringify(['6.17', '7.19', '14.18']) && tot['5.3'] === 5, '5.3 brechas 6.17,7.19,14.18');
ok(tot['5.4'] === 3 && /3 Minefields \(A 3 de cualquier B Coy/.test(txt), '5.4 3 minas a 3 de B Coy Inf');
ok(tot['5.5'] === 4 && /A 3 de cualquier C Coy RR Inf: • 4 Minefields/.test(txt), '5.5 4 minas a 3 de C Coy RR');
ok(tot['5.6'] === 6 && /Libremente dentro de Norrey CDB: • FGH • 6 Minefields/.test(txt), '5.6 6 minas libres en Norrey CDB');
ok(tot['5.7'] === 10 && /A tres de cualquier infantería: • 3 Minefields/.test(txt) && /2 Minefields Dentro de Putot CDB/.test(txt) && /A 1 ó en Putot CDB: • 5 Minefields/.test(txt), '5.7 3 + 2 + 5 minas');
ok(!V.mines['5.8'] && !V.mines['5.6 (Hist.)'], '5.8 sin minas');
console.log('LEDGER: posición exacta elegida por el motor (más al sur dentro de lo que permite el texto); el 5.7 histórico opcional (3 a 3 de C Coy RR + 2 a 3 de 41.23) no se modela; sin tope de marcadores en CC.');
console.log('cc_mines_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
