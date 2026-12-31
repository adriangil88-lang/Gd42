// ORÁCULO METAMÓRFICO DE TABLAS DE FUEGO Y MORAL (Ronda 86): propiedades que deben cumplirse SIEMPRE en la Fire Table (9.0-13.0) y la Morale Table (17.2), consultadas a través del motor (tables.js), sin recalcular el resultado esperado:
//  F1 totalidad: cada columna × cada tirada d66 válida (36) da exactamente un resultado conocido;  F2 gravedad no decreciente con la tirada;  F3 gravedad no decreciente con la columna (más fuerza de fuego nunca es mejor para el objetivo);
//  F4 dominancia estocástica: P(gravedad ≥ k) no decrece de columna a columna y la pérdida esperada de pasos tampoco;  F5 areaColumn: toda fuerza entera 0..300 cae en una columna, monótona, sin huecos, rangos de la etiqueta coherentes;
//  F6 d66: sólo existen 36 tiradas y cada columna las cubre todas exactamente una vez;  F7 pasos por columna: el máximo de pasos crece con la columna (Fire) y 'Surrender' sólo aparece desde la columna 7 (Morale);
//  M1..M4 análogas para la Morale Table y moraleColumn (monótona, saturada en 1 y 13).
// Potencia: cada propiedad debe ejercitarse con cambios estrictos de gravedad (contador).
const T = require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
let n = 0, bad = 0; const chk = (r, ok, m) => { n++; if (!ok) { bad++; if (bad < 14) console.log('VIOL', r, m); } };
const D66 = []; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) D66.push(a * 10 + b);
const sevF = r => r === 'No Effect' ? 0 : r === 'Morale Check' ? 1 : (m => m ? 1 + +m[1] : NaN)(/^-(\d) steps?$/.exec(r));
const MS = ['No Effect', 'Suppressed', 'SYR', 'Paralyzed', 'Surrender']; const sevM = r => MS.indexOf(r);
const ps = { F2: 0, F3: 0, F4: 0, F5: 0, M2: 0, M3: 0, M4: 0 }; const NC = T.data.fire_table.columns.length, MC = T.data.morale_table.columns.length;
// ---- Fire Table ----
const F = []; for (let c = 0; c < NC; c++) { F[c] = D66.map(r => T.fireResult(c, r)); chk('F1-totalidad', F[c].every(x => x != null && !isNaN(sevF(x))), `col ${c}: ${JSON.stringify(F[c])}`); }
for (let c = 0; c < NC; c++) { for (let i = 1; i < 36; i++) { const a = sevF(F[c][i - 1]), b = sevF(F[c][i]); chk('F2-tirada', b >= a, `col ${c}: tirada ${D66[i - 1]}→${D66[i]} gravedad ${a}→${b}`); if (b > a) ps.F2++; } }
for (let c = 1; c < NC; c++) for (let i = 0; i < 36; i++) { const a = sevF(F[c - 1][i]), b = sevF(F[c][i]); chk('F3-columna', b >= a, `tirada ${D66[i]}: col ${c - 1}→${c} gravedad ${a}→${b}`); if (b > a) ps.F3++; }
const steps = c => F[c].reduce((s, x) => s + Math.max(0, sevF(x) - 1), 0) / 36, mc = c => F[c].filter(x => sevF(x) >= 1).length / 36;
for (let c = 1; c < NC; c++) { chk('F4-esperanza-pasos', steps(c) >= steps(c - 1) - 1e-12, `col ${c - 1}→${c}: ${steps(c - 1)}→${steps(c)}`); chk('F4-P(≥moral)', mc(c) >= mc(c - 1) - 1e-12, `col ${c}`); if (steps(c) > steps(c - 1) + 1e-12) ps.F4++;
  for (let k = 0; k <= 10; k++) { const p = x => F[x].filter(r => sevF(r) >= k).length; chk('F4-dominancia', p(c) >= p(c - 1), `col ${c} k=${k}: ${p(c - 1)}→${p(c)}`); } }
chk('F7-máx-pasos-crece', (() => { let m = -1; for (let c = 0; c < NC; c++) { const x = Math.max(...F[c].map(sevF)); if (x < m) return false; m = x; } return true; })(), 'el máximo de gravedad decrece con la columna');
chk('F7-col0-sin-pasos', Math.max(...F[0].map(sevF)) <= 2, 'la columna 0 no debería pasar de -1 step'); chk('F7-última-col-máx', Math.max(...F[NC - 1].map(sevF)) >= 10, 'la columna 101+ llega a -9 steps');
// F5 areaColumn
const lab = T.data.fire_table.columns; let prev = -1;
for (let s = 0; s <= 300; s++) { const c = T.areaColumn(s); chk('F5-rango', Number.isInteger(c) && c >= 0 && c < NC, `fuerza ${s}→${c}`); chk('F5-monótona', c >= prev, `fuerza ${s}: ${prev}→${c}`); if (c > prev) ps.F5++; chk('F5-sin-huecos', c - prev <= 1, `fuerza ${s} salta ${prev}→${c}`); prev = c;
  const m = /^(\d+)(?:-(\d+))?(\+)?$/.exec(lab[c]), lo = +m[1], hi = m[3] ? Infinity : m[2] ? +m[2] : lo; chk('F5-etiqueta', s >= lo && s <= hi, `fuerza ${s} en col ${lab[c]}`); }
chk('F5-negativa', T.areaColumn(-3) === 0 && T.areaColumn(1000) === NC - 1, 'saturación');
// F6 d66
chk('F6-36', D66.length === 36 && new Set(D66).size === 36, 'd66'); const rollsRanges = (tab, col) => D66.filter(r => T.fireResult(col, r) != null).length; for (let c = 0; c < NC; c++) chk('F6-cobertura-exacta', rollsRanges(null, c) === 36, `col ${c}`);
// ---- Morale Table ----
const MCol = []; for (let v = 1; v <= 13; v++) { MCol[v] = D66.map(r => T.moraleResult(v, r)); chk('M1-totalidad', MCol[v].every(x => sevM(x) >= 0), `valor ${v}: ${JSON.stringify(MCol[v])}`); }
for (let v = 1; v <= 13; v++) for (let i = 1; i < 36; i++) { const a = sevM(MCol[v][i - 1]), b = sevM(MCol[v][i]); chk('M2-tirada', b >= a, `valor ${v}: ${D66[i - 1]}→${D66[i]} ${a}→${b}`); if (b > a) ps.M2++; }
for (let v = 2; v <= 13; v++) for (let i = 0; i < 36; i++) { const a = sevM(MCol[v - 1][i]), b = sevM(MCol[v][i]); chk('M3-columna', b >= a, `tirada ${D66[i]}: valor ${v - 1}→${v} ${a}→${b}`); if (b > a) ps.M3++; }
for (let v = 2; v <= 13; v++) for (let k = 0; k < 5; k++) { const p = x => MCol[x].filter(r => sevM(r) >= k).length; chk('M4-dominancia', p(v) >= p(v - 1), `valor ${v} k=${k}`); if (p(v) > p(v - 1)) ps.M4++; }
for (let v = -5; v <= 20; v++) { const a = T.moraleColumn(v), b = T.moraleColumn(Math.min(13, Math.max(1, v))); chk('M-saturación', a === b || (v <= 1 && a === '1 or less') || (v >= 13 && a === '13+'), `valor ${v}→${a}`); chk('M-col-existe', T.data.morale_table.columns.includes(a), `valor ${v}→${a}`); }
for (let v = 1; v < 7; v++) chk('M-sin-Surrender<7', !MCol[v].includes('Surrender'), `valor ${v}`); chk('M-Surrender-desde-7', MCol[7].includes('Surrender') && MCol[13].filter(x => x === 'Surrender').length === 17, `Surrender en 13+ (42..46,51..56,61..66 = 17 de 36)`);
chk('M-13+-sin-NoEffect', !MCol[13].includes('No Effect'), '13+ nunca "No Effect"'); chk('M-1-sin-Paralyzed-peor', !MCol[1].includes('Surrender'), '1 or less');
// ---- Celda a celda (cierra el hueco que las propiedades no ven: desplazar una columna entera conserva la monotonía) ----
const parse = sp => { if (sp == null) return null; const m = /(\d+)(?:\.\.(\d+))?/.exec(String(sp)); return [+m[1], m[2] ? +m[2] : +m[1]]; };
const cell = (tab, resRows, key, roll) => { let hit = []; for (const [res, byc] of Object.entries(resRows)) { const r = parse(byc[key]); if (r && roll >= r[0] && roll <= r[1]) hit.push(res); } return hit; };
let cells = 0; for (let c = 0; c < NC; c++) D66.forEach((r, i) => { let h = cell(0, T.data.fire_table.rows_roll_ranges_by_column_index, lab[c], r); if (!h.length && lab[c] === '81-100' && r <= 23) h = ['-1 step']; chk('CELDA-fuego', h.length === 1 && F[c][i] === h[0], `col ${lab[c]} tirada ${r}: motor ${F[c][i]} vs tabla ${h}`); cells++; });
const mcols = T.data.morale_table.columns; for (let v = 1; v <= 13; v++) D66.forEach((r, i) => { const h = cell(0, T.data.morale_table.rows_roll_ranges_by_column, mcols[v - 1], r); chk('CELDA-moral', h.length === 1 && MCol[v][i] === h[0], `valor ${v} tirada ${r}: motor ${MCol[v][i]} vs tabla ${h}`); cells++; });
chk('CELDA-total', cells === 20 * 36 + 13 * 36, 'celdas ' + cells);
// ---- Fuego puntual (12.2e): etiquetas de "pasos = blancos destruidos" por columna ----
{ const pl = T.data.fire_table.p_fire_steps_label_by_column, ks = Object.keys(pl), rg = x => { const m = /^(\d+)(?:-(\d+))?(\+)?$/.exec(x); return [+m[1], m[3] ? Infinity : m[2] ? +m[2] : +m[1]]; };
  chk('PF-claves-son-columnas', ks.every(k => lab.includes(k)), JSON.stringify(ks)); let pv = [0, 0], cnt = 0;
  for (const c of lab) if (c in pl) { const r = rg(pl[c]); chk('PF-no-decrece', r[0] >= pv[0] && (r[1] >= pv[1]), `col ${c}: ${pl[c]} tras ${pv}`); if (r[0] > pv[0]) cnt++; pv = r; }
  chk('PF-estricto', cnt === ks.length, 'cada columna con etiqueta sube el rango de blancos'); chk('PF-sin-hueco', ks.every((k, i) => i === 0 || rg(pl[ks[i]])[0] === rg(pl[ks[i - 1]])[1] + 1 || ks[i - 1] === '4' && pl[k] === '2'), 'rangos contiguos');
  // LEDGER fijado (columnas con etiqueta impresa en la Fire Table, hoja p1; sin fuente independiente en texto: sólo detecta cambios)
  const PIN = { '4': '1', '7-8': '2', '11-13': '3', '14-16': '4', '17-20': '5', '21-25': '6', '26-32': '7-8', '33-40': '9-10', '41-50': '11-12', '51-64': '13-16', '65-80': '17-20', '81-100': '21-25', '101+': '26+' };
  chk('PF-ledger', JSON.stringify(pl) === JSON.stringify(PIN), JSON.stringify(pl)); chk('PF-nota', T.data.fire_table.p_fire_note === "Rule 12.2g: Point Fire column shifts use ALL columns of the table, not just columns that carry a P-fire step label. Example in 12.2: 1 P-firer starts at the '4' column.", T.data.fire_table.p_fire_note); }
// ---- Metadatos descriptivos: coherencia interna (cabeceras = columnas; bloque 'uncertain' = regla 81-100) y huella fijada del resto ----
{ const f = T.data.fire_table, m = T.data.morale_table, u = f.uncertain[0], crypto = require('crypto'), dig = o => crypto.createHash('sha256').update(JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, x) => (a[x] = v[x], a), {}) : v)).digest('hex').slice(0, 16);
  chk('META-cabecera-columnas', JSON.stringify(f.headers.a_fire_columns) === JSON.stringify(f.columns), 'headers.a_fire_columns ≠ columns'); chk('META-cabecera-pfire', JSON.stringify(f.headers.p_fire_steps_label_by_column) === JSON.stringify(f.p_fire_steps_label_by_column), 'headers.p_fire ≠ p_fire_steps_label');
  chk('META-uncertain-columna', u.column === '81-100' && u.best_reading.startsWith('-1 step'), JSON.stringify(u)); chk('META-uncertain-tiradas', JSON.stringify(u.rolls_without_printed_result) === JSON.stringify(['11', '12', '13', '14', '15', '16', '21', '22', '23']), 'rolls');
  chk('META-uncertain-coincide-con-motor', D66.filter(r => r <= 23).map(r => String(r)).join() === u.rolls_without_printed_result.join() && D66.filter(r => r <= 23).every(r => T.fireResult(lab.indexOf('81-100'), r) === '-1 step'), 'celdas inciertas');
  chk('META-moral-ref-reglas', Object.keys(m.result_meaning_refs).join() === MS.slice(1).join() && m.rules_ref === '17.2', 'refs moral');
  chk('META-huella-fuego', dig({ s: f.source, r: f.rules_ref, b: f.blank_means, sem: f.result_semantics, uc: f.uncertain }) === '5d3756e2b11a4d06', 'huella meta fuego ' + dig({ s: f.source, r: f.rules_ref, b: f.blank_means, sem: f.result_semantics, uc: f.uncertain }));
  chk('META-huella-moral', dig({ s: m.source, r: m.rules_ref, v: m.morale_value, ro: m.roll, b: m.blank_means, rf: m.result_meaning_refs }) === '61c9227fafc5f052', 'huella meta moral ' + dig({ s: m.source, r: m.rules_ref, v: m.morale_value, ro: m.roll, b: m.blank_means, rf: m.result_meaning_refs })); }
for (const [k, v] of Object.entries(ps)) chk('potencia-' + k, v >= 10, `la propiedad ${k} sólo se ejercitó ${v} veces`);
console.log(`tables_meta_oracle: ${n} comprobaciones, ${bad} violaciones (cambios estrictos ${JSON.stringify(ps)})`); process.exit(bad ? 1 : 0);
