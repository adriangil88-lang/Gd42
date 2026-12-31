// Ronda 79: repara defectos de extracción en web/assets/rules.json detectados por tests/oracle/rulestext_oracle.js (idempotente sobre /tmp/rules.bak = original).
const fs = require('fs'), f = 'web/assets/rules.json', R = JSON.parse(fs.readFileSync(process.argv[2] || f, 'utf8')); const tcs = R.docs.find(d => d.id === 'tcs'), gd = R.docs.find(d => d.id === 'gd');
const get = (d, id, nth = 0) => d.blocks.filter(b => b.id === id)[nth], del = (d, b) => d.blocks.splice(d.blocks.indexOf(b), 1);
// 1) referencias cruzadas partidas en un bloque falso
{ const a = get(tcs, '18.1b'), b = get(tcs, '24.6', 0); if (b.t.startsWith('On-Map')) { a.t += ' 24.6 ' + b.t; del(tcs, b); } }
{ const a = get(gd, '1.4g'), b = get(gd, '6.14a'); if (b) { a.t += ' 6.14a ' + b.t; del(gd, b); } }
{ const a = get(tcs, '8.5c'), b = get(tcs, '8.5b', 1); if (b) { a.t += ' 8.5b ' + b.t; del(tcs, b); } }
// 2) 12.0/12.1: «subject to normal rules of PFAs…» pertenece a 12.0; 12.1 queda como encabezado «Point Fire Modifiers»
{ const p = get(tcs, '12.0'), m = get(tcs, '12.1'), i = m.t.indexOf('normal rules of PFAs'); if (i > 0) { p.t += ' ' + m.t.slice(i); m.t = 'Point Fire Modifiers'; } }
// 3) 11.4: continuación («or more …») e ilustración estaban en 12.1a; el ejemplo es de 12.1a
{ const c = get(tcs, '11.4'), a = get(tcs, '12.1a'), i = a.t.indexOf('\nor more'), j = a.t.indexOf('\nExample:'), k = a.t.indexOf('\nIllustration:');
  if (i > 0) { c.t = c.t.replace(/\nTCS Series Rules v4\.02[\s\S]*$/, '') + ' ' + a.t.slice(i + 1, j) + a.t.slice(k); a.t = a.t.slice(0, i) + a.t.slice(j, k); } }
// 3b) 8.5c: el ejemplo «D-G: …PoC 3.07 has | a base elevation of 20m…» cruza de página y pdftotext lo emite desordenado: el párrafo final va justo antes de «a base elevation of 20m»
{ const c = get(tcs, '8.5c'), P = c.t.split('\n'), last = P[P.length - 1], j = P.findIndex(x => x.startsWith('a base elevation of 20m'));
  if (last.startsWith('D-G: D is at 20m') && j > 0 && j < P.length - 1) { P.pop(); P[j] = last + ' ' + P[j]; c.t = P.join('\n'); } }
// 4) pies de página incrustados (no son texto de reglas); el bloque 0 de GD'42 es la portada y conserva «The Gamers, Inc.»
for (const d of R.docs) for (const b of d.blocks) { if (d.id === 'gd' && b.id === '0') continue; b.t = b.t.replace(/\n?(TCS Series Rules v4\.02|The Gamers, Inc\.?)[ \t]*/g, m => m.startsWith('\n') ? ' ' : '').replace(/ {2,}/g, ' ').replace(/ \n/g, '\n').trim(); }
// 5) orden natural por número de sección (la numeración del reglamento es secuencial; la extracción por columnas la había desordenado)
const key = id => { const m = id.match(/^(\d+)\.(\d+)([a-z]*)$/); return m ? [+m[1], +m[2], m[3]] : null; };
for (const d of R.docs) { const B = d.blocks, ks = B.map((b, i) => [key(b.id), i]); const sorted = B.map((b, i) => ({ b, i, k: key(b.id) })).filter(x => x.k).sort((x, y) => x.k[0] - y.k[0] || x.k[1] - y.k[1] || (x.k[2] < y.k[2] ? -1 : x.k[2] > y.k[2] ? 1 : 0) || x.i - y.i); let s = 0; d.blocks = B.map(b => key(b.id) ? sorted[s++].b : b); }
// 6) categoría (c) = la de su sección principal (la mayoría de bloques de ese nº de sección con c que empieza por él)
for (const d of R.docs) { const cnt = {}; for (const b of d.blocks) { const k = key(b.id), m = (b.c || '').match(/^(\d+)\./); if (k && m && +m[1] === k[0]) { cnt[k[0]] = cnt[k[0]] || {}; cnt[k[0]][b.c] = (cnt[k[0]][b.c] || 0) + 1; } }
  for (const b of d.blocks) { const k = key(b.id); if (k && cnt[k[0]]) b.c = Object.entries(cnt[k[0]]).sort((x, y) => y[1] - x[1] || y[0].length - x[0].length)[0][0]; } }
fs.writeFileSync(f, JSON.stringify(R));
console.log('rules.json reparado:', R.docs.map(d => d.id + ' ' + d.blocks.length).join(', '));
