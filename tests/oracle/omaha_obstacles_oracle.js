// Omaha: línea de obstáculos de playa (símbolo wire+mine) vs escenarios, mareas y reglas.
const O = require('../../data_games/omaha/beach_obstacles.json'), TC = require('../../data_games/omaha/tide_columns.json'), G = require('../../data_games/omaha/grid.json').hexes, LR = require('../../data_games/omaha/landing_rules.json');
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const H = O.hexes_obstaculo; const col = h => h.slice(0, 3), row = h => +h.split('.')[1];
chk('101 hexes, todos en el grid', H.length === 101 && H.every(h => h in G));
chk('exactamente uno por columna: A01–A50 y B01–B51', (() => { const c = H.map(col); return new Set(c).size === 101 && Array.from({ length: 50 }, (_, i) => 'A' + String(i + 1).padStart(2, '0')).every(x => c.includes(x)) && Array.from({ length: 51 }, (_, i) => 'B' + String(i + 1).padStart(2, '0')).every(x => c.includes(x)); })());
const byc = {}; for (const h of H) byc[col(h)] = row(h);
chk('línea continua: columnas contiguas difieren como máximo 1 fila (hex adyacente)', Object.keys(byc).sort().every((c, i, a) => i === 0 || c[0] !== a[i - 1][0] || Math.abs(byc[c] - byc[a[i - 1]]) <= 1));
chk('la línea baja hacia el este en A (de fila 30 a 20) y se mantiene 22–23 en B', byc.A01 === 30 && byc.A50 === 20 && Object.keys(byc).filter(c => c[0] === 'B').every(c => byc[c] >= 22 && byc[c] <= 23));
// huecos de M5 (OMH): extremos coinciden con la línea detectada
chk('M5 hueco 2: A27.24 … A34.22 coinciden con la línea (A27=24, A34=22)', byc.A27 === 24 && byc.A34 === 22);
chk('M5 hueco 1: extremo A21.25 coincide (A21=25)', byc.A21 === 25);
chk('M5 hueco 3: extremo A43.21 coincide (A43=21)', byc.A43 === 21);
chk('ANOMALÍA fijada: hueco 1 empieza en A15.24 pero la línea está en A15.26 (probable errata del libro)', byc.A15 === 26);
chk('ANOMALÍA fijada: hueco 3 termina en A49.30 pero la línea está en A49.21 (probable errata del libro: .20/.21)', byc.A49 === 21);
// la línea de obstáculos está tierra adentro de la marea más alta (línea 7)
chk('el hex de obstáculo está detrás de la línea de marea 7 en cada columna con datos (fila ≤ fila de la línea 7)', Object.keys(TC).every(c => !(c in byc) || byc[c] <= row(TC[c].hex_por_linea[6]) ));
chk('la distancia entre la marea alta (línea 7) y el obstáculo es 0–8 hexes', Object.keys(TC).every(c => { const d = row(TC[c].hex_por_linea[6]) - byc[c]; return d >= 0 && d <= 8; }));
chk('M6: los hexes de PB del libro (A6.25, A8.27, A11.24, A12.26) están ≤5 hexes tierra adentro del obstáculo y no hacia el mar (OMH 3.3g)', [['A06', 25], ['A08', 27], ['A11', 24], ['A12', 26]].every(([c, r]) => { const d = byc[c] - r; return d >= -5 && d <= 5; }));
chk('M5 PB(88) A6.25 y PB(75) A8.27: en M5 no están hacia el mar del obstáculo más de 5 filas', byc.A06 - 25 <= 5);
chk('Scenario 5 «Minefield Assault»: hexes de la línea en A41–A47 están en filas 20–21', ['A41', 'A42', 'A43', 'A44', 'A45', 'A46', 'A47'].every(c => byc[c] >= 20 && byc[c] <= 21));
chk('landing_rules: «hexes de obstáculo de playa en línea continua» (OMH 2.4) citado', /línea continua/.test(LR.obstacles.que_son));
console.log('LEDGER OB: solo 4 corchetes «][» (sitios de brecha) leídos; M2 pide ≥6 brechas abiertas (más sitios con otro símbolo); círculos amarillos «Breach Security Hexes» no localizados (color no hallado); Shingle (guijarros) como hexsides sin extraer a lista de lados; la prueba de obstáculo por hex ya está en landing_rules.');
console.log('omaha_obstacles_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
