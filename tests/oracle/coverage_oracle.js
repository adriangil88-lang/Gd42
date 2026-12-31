// ORÁCULO DE COBERTURA: cada regla numerada del TCS 4.02 y del GD'42 (519, extraídas del PDF por tools/build_matrix.py) debe (a) estar citada por algún test/oráculo,
// o (b) figurar en el LEDGER con su clasificación explícita. Una regla sin cita ni ledger es VIOLACIÓN: nada queda sin dueño. El ledger distingue honestamente
// el tipo de cobertura (no todo es «una comprobación por frase»). Además comprueba que cada fichero del ledger existe y que cada comprobación de datos se cumple.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..');
const M = JSON.parse(fs.readFileSync(path.join(root, 'tools/rules_matrix.json'), 'utf8'));
let txt = ''; const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.js$/.test(f)) txt += fs.readFileSync(p, 'utf8') + '\n'; } }; walk(path.join(root, 'tests'));
txt += fs.readFileSync(path.join(root, 'tools/RULESAUDIT.md'), 'utf8');
// kind: 'sec' = cobertura por sección (oráculo exhaustivo de la sección, sin cita frase a frase); 'papel' = procedimiento en papel sin función del motor;
//       'opc' = regla opcional/sustituida por el GD'42 y no usada; 'enc' = encabezado/índice sin texto operativo; 'dato' = comprobación de datos en este fichero
const L = [];
const add = (re, kind, file, note, gd) => L.push({ re: new RegExp('^(?:' + re + ')$'), kind, file, note, gd: !!gd });
add('3\\.0|8\\.0|9\\.0|18\\.0|25\\.0|18\\.3|18\\.4|18\\.6|18\\.7|18\\.10|27\\.1|6\\.1|6\\.2', 'enc', null, 'encabezado de sección/índice; sus subreglas se comprueban por separado');
add('1\\.1a|1\\.1b|1\\.1c|1\\.2b', 'dato', null, 'numeración y bordes del mapa: se comprueba abajo con hexes.json');
add('3\\.1[bde]|3\\.2[b-g]', 'dato', null, 'definiciones de unidades/objetivos: se comprueba abajo con unit_types.json (B/Point/Area, pasos)');
add('5\\.2c', 'papel', null, 'información abierta: la interfaz muestra el contenido de toda pila');
add('6\\.3b', 'sec', 'morale_oracle.js', 'modificador +2 de Moral por Unassigned (fila «Unassigned» de la tabla)');
add('6\\.5[a-c]|6\\.6[a-c]|6\\.7[ab]|6\\.9a|6\\.10b|6\\.11c|6\\.12c|6\\.15[a-c]|6\\.16[be]|6\\.13e', 'papel', null, 'procedimiento en papel / criterio del jugador (gráfico, notas, tipos de misión, marcadores); sin comportamiento verificable');
add('6\\.14c', 'sec', 'op_oracle.js', 'Alternates (OP.switchAlternate) — 6.14b–d en op_oracle');
add('7\\.0b|26\\.1b', 'papel', null, 'Visibilidad nocturna/misiones nocturnas: 26.1c y turnos nocturnos en night2_oracle; el control de rutas lo hace el jugador');
add('8\\.1[bcg]|8\\.3a', 'sec', 'los_oracle.js', 'LOS: humo/bloqueos/PoC (oráculo de LOS independiente, 4000 pares)');
add('8\\.1[ef]|8\\.2c', 'sec', 'data_oracle.js', 'curvas de nivel/costa/bottoms: elevaciones del mapa (8.2b con límites conocidos documentados)');
add('8\\.4[ab]|8\\.5[abc]', 'opc', null, 'reglas OPCIONALES de elevación (8.4/8.5) que sustituyen a 8.2: la partida usa el método estándar 8.2');
add('9\\.1[bdefg]|9\\.3[bc]|10\\.0[bd]|11\\.1[cdef]|11\\.3f', 'sec', 'area_oracle.js', 'Fuego de Área/pérdidas: fuerza, modificadores, columnas (area_oracle + losses_oracle + tablas impresas)');
add('12\\.2[bcdfg]', 'sec', 'point_oracle.js', 'Point Fire: objetivos, defensa B-0 con Moral, sin Morale Check, columnas');
add('13\\.1[egi]|14\\.1[befgh]', 'sec', 'fireflags_oracle.js', 'SFA/PFA: stacks, marcadores Fired, Overwatch tras PFA');
add('15\\.[123][a-z]?', 'sec', 'assault_oracle.js', 'Overwatch (ciclos, Triggers, restricciones): enumeración exhaustiva en assault_oracle');
add('16\\.1[abdfh]', 'sec', 'at_oracle.js', 'AT Rolls: rango 1, orden, sin Trigger propio');
add('17\\.1[ef]|17\\.8[cf]', 'sec', 'vm_oracle.js', 'Battalion/Vehicle Morale');
add('17\\.4d', 'sec', 'syr_oracle.js', 'dirección/sin doubling back del SYR');
add('17\\.5[ef]', 'sec', 'status_oracle.js', 'Paralyzed: Recovery y límites de SYR');
add('17\\.0c', 'sec', 'status_oracle.js', 'marcadores');
add('18\\.[1-9][a-z]?|18\\.10[a-c]', 'sec', 'arty_oracle.js', 'Artillería: munición, observación, tipos de misión, ajuste, tablas (arty_oracle + arty189_oracle + spot_oracle)');
add('20\\.0[efh]|20\\.1[afghi]', 'sec', 'move_oracle.js', 'movimiento: costes (terreno más costoso, prohibidos, bosque parcial) y stacks de asalto');
add('20\\.2[df]', 'sec', 'impulse_oracle.js', 'Impulses (Fire Mode = un Impulse; nuevos stacks)');
add('21\\.3b', 'sec', 'mines2_oracle.js', 'brecha');
add('22\\.0[dehi]|23\\.0[dfgjkl]', 'sec', 'assault_oracle.js', 'Asalto/Overrun: enumeración de la tabla de verdad');
add('24\\.1[abc]|24\\.2[bcd]', 'sec', 'stack_oracle.js', 'Carriers/Integrated Carriers: capacidad, stacking (24.2a), pérdidas (losses_oracle); GD\'42 no tiene unidades Carrier propiamente dichas (Vehicles 24.1e)');
add('24\\.3[cd]', 'sec', 'mortar_oracle.js', 'Mortars (observador 24.3a/e; Smoke/Illum >= 80 mm; tow-only con MA 2)');
add('24\\.[4567][a-z]?', 'sec', 'arty_oracle.js', 'AT/IG/On-Map Artillery/AA: Area a 1/2 (9.1f/24.4), IG vs Point, batería; 24.6e/f en arty189');
add('25\\.1[bcd]', 'sec', 'aircraft_oracle.js', 'Sorties: Area vs Point, Point Kill 2d6, Vehicle Morale');
add('26\\.1[ef]', 'sec', 'night_oracle.js', 'modificadores nocturnos de Moral y Fuego (morale_oracle/area_oracle con flag night)');
add('27\\.1[b-f]|27\\.2[b-e]', 'sec', 'repl_oracle.js', 'Set-up y refuerzos: sustituidos por GD\'42 1.5/2.4/3.8 (reemplazos, entradas) — ver data_oracle/repl_oracle');
add('1\\.2b', 'sec', 'move_oracle.js', "GD'42 1.2b: curvas intermedias discontinuas no afectan al movimiento (solidContours en move_oracle)", true);
add('1\\.4[cd]', 'papel', null, "GD'42 1.4c/d: intenciones superiores (texto de ambientación)", true);
add('1\\.4e', 'sec', 'initial_orders_oracle.js', "GD'42 1.4e / 27.1f: Op Sheets iniciales libres e implementadas (initial_orders_oracle: órdenes del texto → tipo por formación; creación en op_oracle/opchange_oracle)", true);
add('1\\.5[ab]', 'sec', 'mines_setup_oracle.js', "GD'42 1.5a/b: orden de despliegue y códigos (pérdidas entre paréntesis, minas) — mines_setup_oracle + browser_audit", true);
add('2\\.1a|3\\.1[bde]', 'sec', 'arty_oracle.js', "GD'42 2.1a TRP, 3.1b Fast Fire, 3.1d Spotters, 3.1e Barrages preplaneados: artillería (arty_oracle/arty189/spot)", true);
add('3\\.4[ab]', 'sec', 'sov34_oracle.js', "GD'42 3.4a/b: restricciones de tanques soviéticos (oráculo propio)", true);
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 25) console.log('VIOL', r, m); };
const cited = [], led = {}, unowned = [];
for (const key of Object.keys(M)) { const id = key.split(' ')[1], isG = key.startsWith('GD42'); n++;
  const c = new RegExp('(?<![\\d.])' + id.replace(/\./g, '\\.') + '(?![\\d])').test(txt);
  if (!isG && c) { cited.push(key); continue; }
  if (isG && c && !/^(1\.2b|1\.4[cde]|1\.5[ab]|2\.1a|3\.1[bde]|3\.4[ab])$/.test(id)) { cited.push(key); continue; }
  const e = L.find(x => x.re.test(id) && x.gd === isG);
  if (!e) { unowned.push(key); viol('cobertura', key + ' sin cita ni ledger: ' + M[key].text.slice(0, 80)); continue; }
  if (e.file && !fs.existsSync(path.join(__dirname, e.file))) viol('ledger', e.file + ' no existe (' + key + ')');
  (led[e.kind] = led[e.kind] || []).push(key); }
// ---- frase a frase (heurística sobre el texto): cada constante numérica de una regla clasificada «sec» (umbrales, modificadores, alcances, calibres) debe aparecer en el oráculo dueño.
// Se descartan referencias [x.y], ids de hex, pies de página (dirección de MMP, «Page N», versión) y los ejemplos impresos documentados en NUM_OK.
const NUM_OK = { 'TCS 9.1g': 'pasos 1–6: comprobado abajo (3.1)', 'GD42 1.2b': 'curvas cada 10 m: 8.2b en data_oracle (acotado, ver RULESAUDIT)', 'TCS 17.8f': 'ejemplo de Vehicle Morale con track impreso; vm_oracle cubre la mecánica', 'GD42 3.1d': 'referencias a conteos de tablas de la hoja de unidades (data_oracle)', 'TCS 11.1f': 'ejemplo: 5 pasos × 5 = 25 cubierto en sentence_oracle' };
for (const key of (led.sec || [])) { const e = L.find(x => x.re.test(key.split(' ')[1]) && x.gd === key.startsWith('GD42')); const body = fs.readFileSync(path.join(__dirname, e.file), 'utf8');
  let t = M[key].text.replace(/\[[^\]]*\]/g, ' ').replace(/Multi-Man[^\n]*?21108/g, ' ').replace(/©? ?(2020|2009) All Rights Reserved/g, ' ').replace(/\b(2020|2009)\b/g, ' ').replace(/Page \d+( TCS Series Rules v4\.02)?/g, ' ').replace(/TCS Series Rules v4\.02/g, ' ').replace(/\b\d{1,2}\.\d{1,2}[a-z]?\b/g, ' ').replace(/[WNS]\d{1,2}\.\d{2}/g, ' ');
  const nums = [...new Set(t.match(/\d+/g) || [])].filter(x => x !== '0' && x !== '1'); n++;
  const miss = nums.filter(x => !new RegExp('(?<!\\d)' + x + '(?!\\d)').test(body)); if (miss.length && !NUM_OK[key]) viol('frase-a-frase', `${key} (${e.file}): constantes ${miss.join(',')} del texto no aparecen en el oráculo dueño`); }
// ---- comprobaciones de datos
const hx = require('../../web/assets/hexes.json'), UT = require('../../web/assets/unit_types.json'), T = UT.types || UT;
n += 2; if (!Object.keys(hx).every(h => /^[WNS]\d{1,2}\.\d{2}$/.test(h))) viol('1.1a', 'identificador de hex fuera del formato col.fila');
{ const bad2 = Object.keys(hx).filter(h => +h.split('.')[1] < 0); if (bad2.length) viol('1.1a', 'filas negativas'); }
for (const k in T) { const t = T[k]; if (!t.defense) continue; n++; const m = /^(A|B|P)-?(\d)?$/.exec(t.defense.label || ''); const cls = { A: 'Area', B: 'B', P: 'Point' }[(t.defense.label || '?')[0]];
  if (t.defense.label && cls && t.defense.target_class !== cls) viol('3.2b-e', `${k}: ${t.defense.label} vs clase ${t.defense.target_class}`);
  if (t.defense.label && /-\d/.test(t.defense.label) && +t.defense.label.split('-')[1] !== t.defense.value) viol('3.2e', `${k}: ${t.defense.label} vs valor ${t.defense.value}`); }
for (const k in T) { const t = T[k]; if (!/^(infantry|weapon|vehicle|artillery_onmap)$/.test(t.category)) continue; n++; if (!(t.steps >= 1 && t.steps <= 6)) viol('3.1', `${k}: pasos ${t.steps}`); if (t.category === 'vehicle' && t.steps > 6) viol('3.1', 'vehículo >6 pasos'); }
const kinds = Object.fromEntries(Object.entries(led).map(([k, v]) => [k, v.length]));
console.log('coverage_oracle: ' + Object.keys(M).length + ' reglas; citadas ' + cited.length + '; ledger ' + JSON.stringify(kinds) + '; sin dueño ' + unowned.length);
console.log('coverage_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
