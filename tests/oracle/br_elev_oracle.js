// BR: alturas del terreno (niveles ×10 m). Verifica la escala con el texto de las reglas, la elevación por tinte con una segunda medición independiente y la coherencia del motor (elev.json).
const fs = require('fs'), cp = require('child_process'), R = __dirname + '/../../', D = R + 'data_games/br/', A = R + 'web/assets/games/br/';
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const txt = cp.execSync('pdftotext /home/claude/games_src/pdf/523f738e-BR_Rules.pdf -', { maxBuffer: 1 << 26 }).toString().replace(/\s+/g, ' ');
const tcs = fs.readFileSync('/home/claude/games_src/pdf/25228677-TCS_v10_Rules.txt', 'utf8').replace(/\s+/g, ' ');
chk('BR 3.2a: espotter nocional de 10 m («clear hexes at 10m or higher»)', /notional spotter is considered to be 10m in height/.test(txt) && /clear hexes at 10m or higher/.test(txt));
chk('TCS 8.4b: edificios/árboles suman 20 metros a la elevación del terreno', /add 20 meters to the ground elevation/.test(tcs));
const E = JSON.parse(fs.readFileSync(D + 'terrain_elev.json', 'utf8')), EV = JSON.parse(fs.readFileSync(A + 'elev.json', 'utf8')), HX = JSON.parse(fs.readFileSync(A + 'hexes.json', 'utf8'));
const lv = k => E[k] || 0;
// Escala: etiquetas impresas 10/20/30/40 en el mapa (curvas) ⇒ nivel × 10 m, niveles 0..4
chk('niveles solo 0..4 y en hexes del motor', Object.keys(E).every(k => HX[k] && E[k] >= 1 && E[k] <= 4));
chk('elev.json = 10 m × nivel en los 1033 hexes', Object.keys(HX).length === 1033 && Object.keys(HX).every(k => EV[k][0] === 10 * lv(k)));
// Contornos (lados hacia hex de distinto nivel): recálculo independiente desde la adyacencia
let okC = true; for (const k of Object.keys(HX)) { const adj = HX[k][5]; const cs = Object.keys(adj).filter(d => lv(adj[d]) !== lv(k)).sort(); if (JSON.stringify(cs) !== JSON.stringify([...EV[k][1]].sort())) okC = false; } chk('lados de curva de nivel = vecinos de distinto nivel (1033 hexes × 6 lados)', okC);
// Hill 123: cumbre de 40 m (etiquetas 30/40 impresas en el mapa) y hex bajo la etiqueta 15 (hex 18.16)
chk('Hill 123: 18.16 = 40 m (tinte más oscuro, dentro de la curva «40»)', EV['18.16'][0] === 40 && EV['17.17'][0] === 30);
chk('el aeródromo (Henderson Field/hangares, cols ≤9 filas ≥29) está a 0 m', Object.keys(HX).filter(k => +k.split('.')[0] <= 9 && +k.split('.')[1] >= 29).every(k => EV[k][0] === 0));
chk('decoración (compás sobre 24.30) a 0 m', EV['24.30'][0] === 0);
// Segunda medición independiente: tinte plano en un entorno de 15×15 px del centro de cada hex
const out = JSON.parse(cp.execSync('python3 ' + R + 'tools/tcs_games/br_elev_check.py', { maxBuffer: 1 << 24 }).toString());
chk('tinte puro bajo el punto central coincide con el nivel en ' + out.puros_ok + ' hexes y en 0 discrepancias', out.puros_mal.length === 0 && out.puros_ok >= 250);
// Reproducibilidad: volver a calcular da el mismo archivo
const before = fs.readFileSync(D + 'terrain_elev.json', 'utf8'); cp.execSync('python3 ' + R + 'tools/tcs_games/br_elev2.py', { maxBuffer: 1 << 24 }); chk('recalcular desde la imagen da el mismo terrain_elev.json', fs.readFileSync(D + 'terrain_elev.json', 'utf8') === before);
cp.execSync('python3 ' + R + 'tools/tcs_games/br_assemble.py', { maxBuffer: 1 << 24 });
// Mutación: cambiar el nivel de un hex pura debe ser detectado por la segunda medición
const pure = out.puros_lista.find(x => x[1] === 1)[0]; const k0 = pure, save = E[k0]; E[k0] = 3; fs.writeFileSync(D + 'terrain_elev.json', JSON.stringify(E)); let mut = false; try { const o2 = JSON.parse(cp.execSync('python3 ' + R + 'tools/tcs_games/br_elev_check.py', { maxBuffer: 1 << 24 }).toString()); mut = o2.puros_mal.length > 0; } finally { E[k0] = save; fs.writeFileSync(D + 'terrain_elev.json', before); }
chk('mutación (un hex de 10 m pasa a 30 m) detectada', mut);
const F = JSON.parse(fs.readFileSync(D + 'elev2.json', 'utf8')).fuente; const near = Object.keys(F).filter(k => HX[k] && /^cercano/.test(F[k])).length;
console.log('LEDGER EL: ' + near + ' hexes tienen su punto central sobre una curva de nivel, un camino o la trama de selva: se les asigna el tinte plano MÁS CERCANO (≤30 px); sin reglas escritas de desempate en TCS/BR para un centro sobre la curva. ' + (1033 - out.puros_ok - near) + ' hexes se deciden por la región entre curvas (trama de selva sobre ladera) y no por tinte puro.');
console.log('br_elev_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
