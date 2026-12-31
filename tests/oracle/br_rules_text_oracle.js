// BR rules.json: cada regla clave del libro está presente, con su texto literal (T0 contra el PDF) y sin restos de pie de página.
const fs = require('fs'), cp = require('child_process'), R = require('../../web/assets/games/br/rules.json'), txt = cp.execFileSync('pdftotext', [__dirname + '/../../../games_src/pdf/523f738e-BR_Rules.pdf', '-'], { encoding: 'utf8' }).replace(/\s+/g, ' ');
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const b = Object.fromEntries(R.docs[0].blocks.map(x => [x.id, x.t])); const ids = ['1.1a', '1.2a', '1.5a', '1.5b', '2.1c', '2.2', '2.6', '3.2a', '3.2b', '3.3a', '3.4a', '3.4b', '3.4c'];
for (const i of ids) { chk('regla ' + i + ' presente', !!b[i]); const first = (b[i] || '').split(' ').slice(1, 9).join(' '); chk('regla ' + i + ' coincide con el PDF: «' + first + '»', txt.replace(/ﬁ/g, 'fi').includes(first.replace(/ﬁ/g, 'fi'))); }
chk('sin pie de página (reglas 1-4)', !R.docs[0].blocks.filter(x => /^[1-4]\./.test(x.id)).some(x => /Millersville|All Rights Reserved|Headquarters Drive/.test(x.t)));
chk('doc de cambios 4.0', R.docs[1].blocks.some(x => x.id === '2.2'));
console.log('LEDGER: rules.json BR extraído por pdftotext (orden de lectura de columnas); secciones 5.x (escenarios) condensadas; tablas gráficas no incluidas.');
console.log('br_rules_text_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
