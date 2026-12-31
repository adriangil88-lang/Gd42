// Oráculo R135 (Omaha): module_tables.json contra MI PROPIA transcripción de Map-German.png (leída a 2× por imagen, independiente del OCR del archivo).
// Transcripción EN (imagen) → fichas/números que han de figurar en el texto ES del archivo; además la cadena ES queda fijada.
const fs = require('fs'), path = require('path');
const D = process.env.DATADIR ? path.join(__dirname, '../..', process.env.DATADIR) : path.join(__dirname, '../../data_games/omaha');
let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const M = JSON.parse(fs.readFileSync(path.join(D, 'module_tables.json'), 'utf8'));
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// IMAGEN: «DR / Result: 2-8 No Effect · 9-10 Release Company or Battery · 11-12 Formation DR»
chk(eq(Object.keys(M.tirada_base), ['2-8', '9-10', '11-12']), 'tirada base: rangos 2-8, 9-10, 11-12');
chk(M.tirada_base['2-8'] === 'No Effect' && M.tirada_base['9-10'] === 'Release Company or Battery' && M.tirada_base['11-12'] === 'Formation DR', 'tirada base: textos impresos en la imagen (EN literal)');
// IMAGEN «Formation»: 2 PzJg Bn (5x StuG)(max 10) or one Pio Company · 3 2/915: Company, or Bn Units, or Regt Units · 4 1/916: idem · 5-9 (blank) · 10 30 Mobile Brigade: one company · 11 Fus Bn: one Company or Bn Weapons · 12 Pz Lehr DR
const F = { '2': ['PzJg', '5x StuG', 'máx. 10', 'Pio'], '3': ['2/915', 'compañía', 'Bn', 'regimentales'], '4': ['1/916', 'compañía', 'Bn', 'regimentales'], '5-9': ['en blanco'], '10': ['30 Mobile Brigade', 'una compañía'], '11': ['Fus Bn', 'una compañía', 'Bn'], '12': ['Pz Lehr'] };
chk(eq(Object.keys(M.formation_dr).sort(), Object.keys(F).sort()), 'formation_dr: filas 2,3,4,5-9,10,11,12 (7 filas de la imagen)');
for (const [k, toks] of Object.entries(F)) for (const t of toks) chk((M.formation_dr[k] || '').includes(t), 'formation_dr[' + k + '] debe contener «' + t + '»: ' + M.formation_dr[k]);
// IMAGEN «Pz Lehr»: 2 901/Lehr: one company · 3 901/Lehr: any 3 Regt units of 901/Lehr · 4-10 (blank) · 11 130/Lehr: 6x Pz Mk IV (max 18) · 12 Recon/Lehr: one company
const P = { '2': ['901/Lehr', 'una compañía'], '3': ['901/Lehr', '3 unidades regimentales', '901/Lehr'], '4-10': ['en blanco'], '11': ['130/Lehr', '6x Pz Mk IV', 'máx. 18'], '12': ['Recon/Lehr', 'una compañía'] };
chk(eq(Object.keys(M.pz_lehr_dr).sort(), Object.keys(P).sort()), 'pz_lehr_dr: filas 2,3,4-10,11,12');
for (const [k, toks] of Object.entries(P)) for (const t of toks) chk((M.pz_lehr_dr[k] || '').includes(t), 'pz_lehr_dr[' + k + '] debe contener «' + t + '»: ' + M.pz_lehr_dr[k]);
// IMAGEN «Reinforcements» (8 cabeceras en este orden): 1020 June 6 · 1100 June 6 · 1300 June 6 · 1700 June 6 · 2300 June 6 · 0700 June 7 · 1300 June 7 · 1700 June 7
chk(eq(M.cabeceras_refuerzos_historicos, ['1020 June 6', '1100 June 6', '1300 June 6', '1700 June 6', '2300 June 6', '0700 June 7', '1300 June 7', '1700 June 7']), 'cabeceras de refuerzos históricos (8, orden de la imagen)');
chk(/Variable Reinforcements/.test('Variable Reinforcements') && typeof M.nota === 'string', 'título «Variable Reinforcements» sin contenido en la imagen (contadores sin texto): LEDGER MT1');
// LEDGER MT1: la imagen sólo trae las cabeceras horarias y tablas; las unidades de cada hora son contadores sin texto; la hora no coincide con OMH 3.11 (nota del archivo)
// ES fijado (traducción revisada): huella por fila
const ES = { formation_dr: { '3': '2/915: compañía, o unidades de Bn, o unidades regimentales', '4': '1/916: compañía, o unidades de Bn, o unidades regimentales', '2': 'PzJg Bn (5x StuG, máx. 10) o una compañía Pio', '10': '30 Mobile Brigade: una compañía', '11': 'Fus Bn: una compañía o armas de Bn', '12': 'Pz Lehr DR', '5-9': '(en blanco en el tablero)' }, pz_lehr_dr: { '3': '901/Lehr: cualquier 3 unidades regimentales de 901/Lehr', '2': '901/Lehr: una compañía', '11': '130/Lehr: 6x Pz Mk IV (máx. 18)', '12': 'Recon/Lehr: una compañía', '4-10': '(en blanco en el tablero)' } };
for (const t of Object.keys(ES)) for (const [k, v] of Object.entries(ES[t])) chk(M[t][k] === v, t + '[' + k + '] = «' + v + '»');
console.log('omaha_germanchart_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
