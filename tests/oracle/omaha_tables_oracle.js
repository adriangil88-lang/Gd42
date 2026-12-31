// Omaha O4b: tablas (data_games/omaha/tables.json) transcritas de las imágenes del módulo. Autocomprobación estructural + celdas fijadas.
const T = require('../../data_games/omaha/tables.json');
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const b6 = s => +s[0] * 6 + +s[1] - 7;                       // 11..66 -> 0..35
const rng = s => s === '-' ? null : (s.includes('..') ? s.split('..').map(b6) : [b6(s), b6(s)]);
const A = T.areafire; chk('15 columnas', A.cols.length === 15);
const order = ['No Effect', 'Morale Check', '-1 Step', 'One Die x1/2', 'Two Dice x1/2', 'Three Dice x1/2'];
for (const r of order) chk('fila ' + r + ' 15 celdas', A.rows[r].length === 15);
for (let c = 0; c < 15; c++) {                                    // cada columna: los rangos de 11..66 son contiguos y crecientes, empiezan en 11 y acaban en 66
  const rs = order.map(r => rng(A.rows[r][c])).filter(Boolean); let prev = -1, ok = true;
  const first = rs[0]; for (const [lo, hi] of rs) { if (lo > hi || lo !== prev + 1) ok = false; prev = hi; }
  chk('columna ' + A.cols[c] + ' cubre 11..66 sin huecos ni solapes (' + rs.map(x => x.join('-')).join(',') + ')', ok && prev === 35 && (first[0] === 0 || A.rows['No Effect'][c] === '-'));
}
// monotonía: a más fuego, el borde de «sin efecto» nunca sube; el de -1 Step nunca sube
const hi = r => A.rows[r].map(s => { const x = rng(s); return x ? x[1] : -1; });
const lo = r => A.rows[r].map(s => { const x = rng(s); return x ? x[0] : 99; });
const nonInc = a => a.every((v, i) => i === 0 || v <= a[i - 1]);
chk('techo de No Effect no sube con el fuego', nonInc(hi('No Effect').map(v => v < 0 ? -1 : v)));
chk('suelo de -1 Step no sube con el fuego', nonInc(lo('-1 Step')));
// celdas leídas a ojo (T0)
const cell = (r, c) => A.rows[r][A.cols.indexOf(c)];
chk('<1 No Effect 11..53', cell('No Effect', '<1') === '11..53'); chk('4 Morale 41..51', cell('Morale Check', '4') === '41..51'); chk('8-9 -1 Step 36..55', cell('-1 Step', '8-9') === '36..55');
chk('51-75 No Effect 11 / MC 12', cell('No Effect', '51-75') === '11' && cell('Morale Check', '51-75') === '12'); chk('76-100 sin No Effect', cell('No Effect', '76-100') === '-');
chk('26-50 3 dados 62..66', cell('Three Dice x1/2', '26-50') === '62..66');
chk('rango +4 en hex, -3 a 6+', A.mod_range['in hex'] === 4 && A.mod_range['6+'] === -3); chk('terreno Billiard +2/-1', A.mod_terrain.Billiard[0] === 2 && A.mod_terrain.Billiard[1] === -1);
chk('minas por fuerza MP+2 área 18', A.minefield['by force'].mp === 2 && A.minefield['by force'].area === 18);
// PointFire
const P = T.pointfire; const ks = ['+4', '+3', '+2', '+1', '0', '-1', '-2', '-3', '-4']; chk('9 filas × 9 columnas × 3 rangos', ks.every(k => P.rows[k] && P.rows[k].length === 9 && P.rows[k].every(c => c.length === 3)));
const pv = v => v === 'P' ? 99 : b6(v);
chk('valores válidos 11..66 o P', ks.every(k => P.rows[k].every(c => c.every(v => v === 'P' || (/^[1-6][1-6]$/.test(v))))));
chk('Close ≤ Nominal ≤ Long en cada celda', ks.every(k => P.rows[k].every(c => pv(c[0]) <= pv(c[1]) && pv(c[1]) <= pv(c[2]))));
chk('más difícil hacia la derecha (menos diferencial)', ks.every(k => P.rows[k].every((c, i) => i === 0 || c.every((v, j) => pv(v) >= pv(P.rows[k][i - 1][j])))));
chk('más difícil hacia abajo (menos modificador)', ks.every((k, r) => r === 0 || P.rows[k].every((c, i) => c.every((v, j) => pv(v) >= pv(P.rows[ks[r - 1]][i][j])))));
chk('celdas T0: +4/+5 = 12,16,42; 0/0 = 33,41,56; -2/-2 = 66,P,P; -4/-1 = 66,P,P', P.rows['+4'][0].join() === '12,16,42' && P.rows['0'][4].join() === '33,41,56' && P.rows['-2'][6].join() === '66,P,P' && P.rows['-4'][5].join() === '66,P,P');
chk('modificadores T0: Billiard +3, Open +2, Protective -1, SFA +2, overwatch road +2', P.mod_terrain.Billiard === 3 && P.mod_terrain.Open === 2 && P.mod_terrain.Protective === -1 && P.mod_firer.SFA === 2 && P.mod_target['overwatch vs road moving'] === 2);
chk('artillería puntual 11+, AT roll 10+', P.artillery_point.kill === 11 && P.at_roll.kill === 10);
// Morale
const M = T.morale, mord = ['No Effect', 'Suppressed', 'Paralyzed', 'SYR', 'Surrender']; chk('13 columnas × 5 filas', M.cols.length === 13 && mord.every(r => M.rows[r].length === 13));
for (let c = 0; c < 13; c++) { const rs = mord.map(r => rng(M.rows[r][c])).filter(Boolean); let prev = -1, ok = true; for (const [lo, hi] of rs) { if (lo > hi || lo !== prev + 1) ok = false; prev = hi; } chk('moral col ' + M.cols[c] + ' cubre 11..66 (' + rs.map(x => x.join('-')).join(',') + ')', ok && prev === 35 && rs[0][0] === 0 || (ok && prev === 35 && rs[0][0] > 0 && M.rows['No Effect'][c] === '-')); }
chk('moral más alta = más fácil sin efecto', M.rows['No Effect'].every((s, i, a) => i === 0 || (rng(s) ? rng(s)[1] : -1) <= (rng(a[i - 1]) ? rng(a[i - 1])[1] : -1)));
chk('T0 col 7: 11..14 / 15..43 / 44..55 / 56..65 / 66', ['11..14', '15..43', '44..55', '56..65', '66'].every((v, i) => M.rows[mord[i]][6] === v));
chk('T0 col 13+: sin NE/Supp; Par 11..23, SYR 24..41, Sur 42..66', M.rows['No Effect'][12] === '-' && M.rows.Suppressed[12] === '-' && M.rows.Paralyzed[12] === '11..23' && M.rows.SYR[12] === '24..41' && M.rows.Surrender[12] === '42..66');
chk('modificadores morale: dug in -2, crossfire +2, paralyzed +1', M.modifiers['una o más unidades del hex DUG IN'] === -2 && M.modifiers['CROSSFIRE (11.2)'] === 2 && M.modifiers['unidad que chequea ya PARALYZED'] === 1);
chk('SYR: ≤8→3 hex; 9-11→4 hex -1 paso; 12-14→5 hex -2 pasos; ≥15 se desintegra', M.syr.results[0].retreat === 3 && M.syr.results[1].retreat === 4 && M.syr.results[2].steps === -2 && M.syr.results[3].disintegrates);
// Command
const C = T.command; const pr = ['1 or less', '2', '3', '4', '5', '6', '7-8', '9 or more']; chk('8 filas × 6 bandas', pr.length === 8 && pr.every(k => C.prep_rows[k].length === 6) && Object.values(C.prep_bands).every(b => b.length === 6));
const cv = v => v === 'np' ? 99 : v;
chk('prep: más turnos → umbral menor o igual', pr.every(k => C.prep_rows[k].every((v, i, a) => i === 0 || cv(v) <= cv(a[i - 1]))));
chk('prep: más tamaño/prep → umbral mayor o igual', pr.every((k, r) => r === 0 || C.prep_rows[k].every((v, i) => cv(v) >= cv(C.prep_rows[pr[r - 1]][i]))));
chk('prep T0: 1 o menos = 10,8,6,4,3,3; 9 o más = np,np,12,11,10,9', C.prep_rows['1 or less'].join() === '10,8,6,4,3,3' && C.prep_rows['9 or more'].join() === 'np,np,12,11,10,9');
const bandsOk = b => b.every((x, i) => { const lo = parseInt(x), prevHi = i ? parseInt(b[i - 1].split('-')[1]) : 0; return lo === prevHi + 1; });
chk('bandas de turnos contiguas', Object.values(C.prep_bands).every(bandsOk));
const wr = s => s.split('-').map(Number).length === 1 ? [+s, +s] : s.split('-').map(Number);
for (let c = 0; c < 4; c++) { let prev = 1, ok = true; for (const k of ['Mist', 'Clear', 'Light Rain', 'Heavy Rain']) { const [lo, hi] = wr(C.weather[k][c]); if (lo !== prev + 1) ok = false; prev = hi; } chk('tiempo ' + C.weather.times[c] + ' contiguo 2..' + prev, ok && (prev === 12 || prev === 14)); }
chk('aire: 6-8 1xA-20, 11-12 4xA-20; visibilidad 12/5/2; pesos 3/2/1', C.airpower['6-8'] === '1xA-20' && C.airpower['11-12'] === '4xA-20' && C.visibility.Mist === 12 && C.visibility['Light Rain'] === 5 && C.visibility['Heavy Rain'] === 2 && C.weighted_turns['direct fires'] === 1 && C.weighted_turns['unassigned and no direct fires'] === 3);
// Adjustment
const AD = T.adjustment; const nat = Object.keys(AD.bands['<=3']); chk('3 bandas × 4 nacionalidades × 4 resultados', Object.keys(AD.bands).length === 3 && Object.values(AD.bands).every(b => Object.keys(b).length === 4 && Object.values(b).every(r => r.length === 4)));
const fix = s => s.replace(/^17/, '21');                          // anomalía impresa (ver LEDGER AD)
for (const band of Object.keys(AD.bands)) for (const k of nat) { const r = AD.bands[band][k]; let prev = -1, ok = true;
  for (let i = 0; i < 4; i++) { const s = fix(r[i]); let lo, hi; if (s.endsWith('+')) { lo = b6(s.slice(0, -1)); hi = 35; } else if (s.includes('..')) { [lo, hi] = s.split('..').map(b6); } else { lo = hi = b6(s); } if (lo !== prev + 1 || lo > hi) ok = false; prev = hi; }
  chk('ajuste ' + band + ' ' + k + ' cubre 11..66', ok && prev === 35); }
chk('más alcance → peores resultados (Good Shoot sube)', nat.every(k => b6(AD.bands['<=3'][k][3].replace('+', '')) <= b6(AD.bands['4-6'][k][3].replace('+', '')) && b6(AD.bands['4-6'][k][3].replace('+', '')) <= b6(AD.bands['7+'][k][3].replace('+', ''))));
chk('T0 Other ≤3 = 11..22,23..26,31..44,45+; J/S 7+ Good = 66', AD.bands['<=3'].Other.join() === '11..22,23..26,31..44,45+' && AD.bands['7+']['Japanese, Soviets'][3] === '66');
chk('humo 1 no se coloca; sortie 3-6 / 4-6', AD.smoke_scatter['1'].startsWith('No se coloca') && AD.sortie_successful['3-6'].startsWith('Open') && AD.sortie_successful['4-6'] === 'Otros casos');
chk('fast fire x2 / x3', AD.barrage.fast_fire.firepower === 'x2' && AD.barrage.fast_fire.ammunition === 'x3');
chk('sortie point fire mods -2,-1,+2,-1', Object.values(AD.sortie_point_fire_mod).join() === '-2,-1,2,-1');
// Spotting
const SP = T.spotting; chk('spotting: Open 3 hexes, Protective solo adyacente', SP.movement_overwatch.target_infantry_or_weapons.Open === 3 && SP.movement_overwatch.target_infantry_or_weapons['Partly Protective o Protective'] === 'ADJACENT ONLY' && SP.movement_overwatch.target_vehicle_or_carrier === 'UNLIMITED');
chk('artillería puntual coincide entre PointFire y Spotting (11+, +1 150mm, -1 Bad Shoot)', SP.artillery_point_fire.kill === T.pointfire.artillery_point.kill && SP.artillery_point_fire.mod['150mm o más'] === 1 && SP.artillery_point_fire.mod['Bad Shoot'] === -1);
chk('conflicto documentado: AT roll 10+ (PointFire) vs 6+ (Spotting)', T.pointfire.at_roll.kill === 10 && SP.alt_at_roll.kill === 6 && /CONFLICTO/.test(SP.alt_at_roll.nota));
chk('modificadores de AT roll coinciden entre gráficos (-2 infantería, +2 protective)', T.pointfire.at_roll.mod['target stacked with infantry'] === -2 && SP.alt_at_roll.mod['target stacked with infantry'] === -2 && SP.alt_at_roll.mod.protective === 2);
// Landing
const LD = T.landing; chk('barcos: 5 tipos con clase y carga', ['LCA', 'Rhino', 'LCT', 'LCI', 'Dukw'].every(b => LD.boats[b] && LD.boats[b].max_load > 0));
chk('T0 cargas: LCA 9/cl1, Rhino 30/cl3, LCT 25/cl4, LCI 25/cl1, Dukw 5/cl2', LD.boats.LCA.max_load === 9 && LD.boats.Rhino.max_load === 30 && LD.boats.LCT.max_class === 4 && LD.boats.LCI.max_class === 1 && LD.boats.Dukw.max_class === 2);
chk('puntos de carga 1/2/5/6', Object.values(LD.load_points_per_step).join() === '1,2,5,6');
chk('un carro (6) cabe 4 veces en un LCT (25) y un cañón FA (5) cabe en un Dukw (5)', Math.floor(LD.boats.LCT.max_load / LD.load_points_per_step['Tank, SPA']) === 4 && LD.boats.Dukw.max_load === LD.load_points_per_step['FA (towed), Truck, Halftrack']);
chk('la clase IV solo cabe en LCT; clase III en Rhino/LCT', LD.boats.LCT.max_class >= 4 && ['LCA', 'LCI', 'Dukw', 'Rhino'].every(b => b === 'Rhino' ? LD.boats[b].max_class === 3 : LD.boats[b].max_class < 4));
chk('modificador de pill boxes -1,0,+1,+2', [LD.pb_modifier['0-5'], LD.pb_modifier['6-13'], LD.pb_modifier['14-20'], LD.pb_modifier['21+']].join() === '-1,0,1,2');
chk('supervivencia T0: LCA 2-12, LCT 2-11, Dukw I 2-8, Dukw II 2-5, DD 2-4', LD.survival.LCA.success === '2-12' && LD.survival.LCT.success === '2-11' && LD.survival['Dukw class I'].success === '2-8' && LD.survival['Dukw class II'].success === '2-5' && LD.survival['DD Tank'].success === '2-4');
chk('barcos disponibles: horas y 4 tipos × 3 olas', LD.boats_available.times.join() === '0640,0740,0940' && ['LCA', 'Rhino', 'LCT', 'Dukw'].every(b => LD.boats_available[b].length === 3) && LD.boats_available.LCA.join() === '12,29,24' && LD.boats_available.Dukw.join() === '0,15,12');
// Hoja de moral de batallón
const BS = T.bnmorale_sheet; chk('1.ª DIV: 9 batallones impresos; 29.ª: 5; 352.ª/Lehr: 12', BS['1st Infantry Division'].length === 9 && BS['29th Infantry Division'].length === 5 && BS['352nd Infantry Division / Panzer Lehr'].length === 12);
chk('compañías de 3 batallones tipo (A-D, E-H, I-M sin J)', BS['1st Infantry Division'].slice(0, 3).map(b => b.companies).join('|') === 'A,B,C,D + Bn Units|E,F,G,H + Bn Units|I,K,L,M + Bn Units');
chk('anomalía 18/26 RCT documentada', /26 RCT/.test(BS.anomalia_impresa));
console.log('LEDGER BN: la hoja de moral de batallón es un formulario en blanco: el valor inicial de moral de batallón de cada unidad no está en ningún archivo (OMH 4.1/9.0 y OMH_Lives); falta contrastar la regla de recuperación (Clean Up: «Recover Battalion Morale»).');
console.log('LEDGER LD: la tirada de supervivencia se lee «éxito 2-12 (LCA)» sobre 2D6 con el modificador de pill boxes aplicado a la tirada (OMH 2.1i: el modificador se SUMA a la tirada; cerrado); olas 1.ª/2.ª/3.ª = 0640/0740/0940 solo como disponibilidad base; falta el texto del sistema de desembarco (OMH 2.1–2.5).');
console.log('LEDGER SP: CONFLICTO entre gráficos: AT Roll Kill 10+ (PointFire.png) frente a Kill 6+ (Spotting.png) y el bloque Point Fire «6+ con -# alcance» frente a la matriz PointFire; sin resolver (el texto OMH/TCS v1.0 8.8/8.10 describe la matriz y una tabla de AT Roll por terreno/alcance); implementar solo tras decidir con la regla escrita.');
console.log('LEDGER AD: US ≤3 Scatter/Bad Shoot impresos 15..16 / 17..32 (17 no es un resultado d66; se lee como 21) → contrastar con OMH 2.x/TCS 10.x; Good Shoot 33+ del US a ≤3 hexes depende de esa lectura.');
console.log('LEDGER CM: el +1/+2 de lluvia junto a la columna 0700 sin contexto en la imagen (¿sobre la tirada si el tiempo previo era lluvia?) → contrastar con OMH 4.3; Command Rating de cada bando y tamaño de op sheet: reglas 6.6e / OMH 5.x.');
console.log('LEDGER MO: notas (1)/(2) del SYR (-1/-2 pasos, desintegración) no legibles en la imagen; moral de batallón: ver OMH_BnMorale.pdf (sin transcribir); "Sortie" y "Lighted areas" sin definición local.');
console.log('LEDGER PF: P = sin posibilidad de destruir (interpretación del gráfico; TCS v1.0 8.8 habla de 11 como máximo con dos dados); rango ≤2 hexes categoría propia (8.8a) NO aparece como fila en este gráfico → contrastar con OMH; «Partly Protective» sin modificador en el gráfico.');
console.log('LEDGER: significado exacto de «dados x1/2» (dividir la pérdida de pasos de los dados) se toma de la nota del gráfico y debe contrastarse con TCS v1.0 8.7.');
console.log('omaha_tables_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
