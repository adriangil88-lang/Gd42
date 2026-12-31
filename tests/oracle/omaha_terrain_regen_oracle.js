// Ronda 131 — terrain.json de Omaha (mutación: 59/60 valores vivos: medidas por hex/lado y tintas). Oráculo de REGENERACIÓN: la canalización omh_terrain.py → omh_terrain2.py → omh_shingle.py
// se vuelve a ejecutar sobre Map-Omaha.png y su salida debe ser IDÉNTICA al archivo versionado (ni un valor retocado a mano); el archivo se restaura siempre al terminar.
const fs = require('fs'), cp = require('child_process'), path = require('path'); const root = path.join(__dirname, '../..'), F = ['terrain.json', 'shingle.json', 'shingle_scores.json'].map(f => path.join(root, 'data_games/omaha', f));
const bak = F.map(f => fs.readFileSync(f, 'utf8')); let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
try { for (const s of ['omh_terrain', 'omh_terrain2', 'omh_shingle']) cp.execSync(`python3 -I ${root}/tools/tcs_games/${s}.py`, { cwd: root, stdio: 'pipe', timeout: 120000 });
  const now = F.map(f => JSON.parse(fs.readFileSync(f, 'utf8'))), was = bak.map(b => JSON.parse(b));
  chk('terrain.json regenerado idéntico', JSON.stringify(now[0]) === JSON.stringify(was[0])); chk('shingle.json regenerado idéntico', JSON.stringify(now[1]) === JSON.stringify(was[1])); chk('shingle_scores.json regenerado idéntico', JSON.stringify(now[2]) === JSON.stringify(was[2]));
  chk('6353 hexes y 4967 lados con rasgos', [Object.keys(was[0].hexes).length, Object.keys(was[0].edges).length].join() === '6353,4967');
  // mutación: un valor alterado no coincidiría con el regenerado
  const m = JSON.parse(bak[0]); m.hexes['A01.35'].stip = 0.5; n++; if (JSON.stringify(m) === JSON.stringify(now[0])) { bad++; console.log('mutación NO detectada'); } }
finally { F.forEach((f, i) => fs.writeFileSync(f, bak[i])); }
console.log('LEDGER OM-TR: es una prueba de REPRODUCIBILIDAD (sin retoques manuales), no una medida independiente: las medidas por hex (stip, bld, river, prim, sec, hedge, slope, shingle…) siguen viniendo de los mismos scripts; omaha_terrain contrasta rasgos vistos a ojo en superposiciones.');
console.log('omaha_terrain_regen_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
