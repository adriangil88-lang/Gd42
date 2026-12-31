// Omaha: omh_reinf.js contra las tablas de escenario y del módulo, recorriendo las 11 tiradas de 2d6.
const R = require('../../web/src/engine/omh_reinf.js'), D = '../../data_games/omaha/';
const S = require(D + 'scenarios_main.json'), M = require(D + 'module_tables.json');
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
// Esperado independiente (escrito a mano desde el texto del libro/escenario)
const exp = {
  M1_sixth_of_june: r => r <= 8 ? 'none' : r <= 10 ? 'release' : 'formationDR',
  M5_getting_inland: r => r <= 8 ? 'none' : r <= 10 ? 'release' : 'formationDR',
  M9_panzer_truppen: r => r <= 6 ? 'none' : r <= 9 ? 'release' : 'formationDR',
  M3_dday_eastern: r => r <= 9 ? 'none' : r === 10 ? 'T1' : 'T2',
  M4_dday_central: r => r <= 9 ? 'none' : r === 10 ? 'T1' : 'T2',
};
for (const k of Object.keys(exp)) for (let r = 2; r <= 12; r++) { const e = R.variableEffect(S[k].alemán.tabla_variable, r); const got = e.effect === 'table' ? 'T' + e.table : e.effect; chk(k + ' tirada ' + r + ' → ' + exp[k](r), got === exp[k](r)); }
// M2: el libro imprime 2-9 y 9-10 (anomalía): el motor debe detectar el solape en el 9 en vez de elegir en silencio
let thrown = false; try { R.variableEffect(S.M2_landings.alemán.tabla_variable, 9); } catch (e) { thrown = true; }
chk('M2: tirada 9 es ambigua (solape impreso) → el motor lo señala', thrown);
for (const r of [2, 8, 10, 11, 12]) chk('M2 tirada ' + r + ' resoluble', (() => { try { return R.variableEffect(S.M2_landings.alemán.tabla_variable, r).effect !== 'unknown'; } catch (e) { return false; } })());
// Formation DR: filas del tablero
const f = { 2: 'PzJg', 3: '2/915', 4: '1/916', 10: '30 Mobile', 11: 'Fus Bn' };
for (const r of Object.keys(f)) chk('Formation DR ' + r, new RegExp(f[r].replace('/', '\\/')).test(R.formationDR(M, +r).unit || ''));
chk('Formation DR 12 → Pz Lehr DR', R.formationDR(M, 12).next === 'pz_lehr');
for (let r = 5; r <= 9; r++) chk('Formation DR ' + r + ' en blanco (LEDGER)', R.formationDR(M, r).blank === true);
chk('Pz Lehr DR 2 → 901/Lehr compañía; 3 → 3 unidades regimentales; 11 → 130/Lehr; 12 → Recon', /901\/Lehr: una compañía/.test(R.pzLehrDR(M, 2).unit) && /cualquier 3/.test(R.pzLehrDR(M, 3).unit) && /130\/Lehr/.test(R.pzLehrDR(M, 11).unit) && /Recon/.test(R.pzLehrDR(M, 12).unit));
for (let r = 4; r <= 10; r++) chk('Pz Lehr DR ' + r + ' en blanco (LEDGER)', R.pzLehrDR(M, r).blank === true);
// Cobertura: Formation DR cubre 2..12 sin solapes
let cov = true; for (let r = 2; r <= 12; r++) { try { R.formationDR(M, r); R.pzLehrDR(M, r); } catch (e) { cov = false; } } chk('ambas tablas cubren 2..12 sin solapes', cov);
// Mutación: cambiar un rango en M1 debe romper la comprobación
const orig = S.M1_sixth_of_june.alemán.tabla_variable; const mut = { '2-7': 'No Effect', '8-10': 'Company/Battery Release', '11-12': 'Variable Reinforcement' };
chk('mutación detectada (M1 con 2-7)', R.variableEffect(mut, 8).effect !== exp.M1_sixth_of_june(8));
console.log('LEDGER RF: filas en blanco del tablero (Formation DR 5-9, Pz Lehr 4-10) sin regla; qué compañía/batería se libera (Company/Battery Release) y Tablas 1/2 de M2–M4 (contenido) sin conectar al motor; M2 solape en 9 sin resolver; la tabla del módulo es OCR.');
console.log('omaha_reinf_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
