// Omaha: omh_breach.js contra el texto literal de OMH 2.4/2.5 (pdftotext) y las Tablas 1/2 de M2–M4.
const B = require('../../web/src/engine/omh_breach.js'), fs = require('fs'), cp = require('child_process'), D = '../../data_games/omaha/';
const S = require(D + 'scenarios_main.json'), SH = require(D + 'shingle.json');
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const txt = cp.execSync('pdftotext /home/claude/games_src/pdf/0ec161c9-OMH_Rules.pdf -', { maxBuffer: 1 << 26 }).toString().replace(/\s+/g, ' ');
const q = (s, w) => chk('texto literal: ' + (w || s), txt.includes(s));
q('1-4: Mines and Wire'); q('5: Wire Only'); q('6: No Obstacle'); q('No pill box exists within range and LOS'); q('A US Tank, of any type, is at or within 3 hexes of the breach hexside'); q('No German unit, of any type, is at or within 5 hexes of the breach hexside'); q('at the rate of one unit (counter) per turn per breach'); q('Only infantry units may clear wire only hexes'); q('+2 MP cost to cross these hexsides'); q('1/2 the movement allowance of the first crossing unit');
// 2.4a
const o = { 1: 'mines+wire', 2: 'mines+wire', 3: 'mines+wire', 4: 'mines+wire', 5: 'wire', 6: 'clear' }; for (const d of Object.keys(o)) chk('obstáculo dado ' + d, B.testObstacle(+d) === o[d]);
chk('coste alambre: mitad de la MA', B.wireClearCost(6) === 3 && B.wireClearCost(4) === 2);
// 2.5a: las 16 combinaciones de condiciones; solo se abre con las cuatro a la vez
let ok = true; for (let m = 0; m < 16; m++) { const pb = m & 1 ? 0 : 1, sec = m & 2 ? [true, true] : [true, false], tank = m & 4 ? 3 : 4, ger = m & 8 ? 6 : 5; const r = B.canOpenBreach({ pbInRangeLOS: pb, securityHexesOccupied: sec, usTankDist: tank, germanMinDist: ger }); if (r.ok !== (m === 15)) ok = false; } chk('16 combinaciones: solo abre con las 4 condiciones', ok);
chk('sin tanque US → no abre; sin alemanes → cuenta como >5', !B.canOpenBreach({ pbInRangeLOS: 0, securityHexesOccupied: [true], usTankDist: null, germanMinDist: null }).ok && B.canOpenBreach({ pbInRangeLOS: 0, securityHexesOccupied: [true], usTankDist: 0, germanMinDist: null }).ok);
chk('límites exactos: tanque a 3 sí, a 4 no; alemán a 5 no, a 6 sí', B.canOpenBreach({ pbInRangeLOS: 0, securityHexesOccupied: [true], usTankDist: 3, germanMinDist: 6 }).ok && !B.canOpenBreach({ pbInRangeLOS: 0, securityHexesOccupied: [true], usTankDist: 4, germanMinDist: 6 }).ok && !B.canOpenBreach({ pbInRangeLOS: 0, securityHexesOccupied: [true], usTankDist: 3, germanMinDist: 5 }).ok);
chk('sin círculos amarillos localizados → no se abre (LEDGER, no se supone cumplida)', !B.canOpenBreach({ pbInRangeLOS: 0, securityHexesOccupied: [], usTankDist: 1, germanMinDist: 9 }).ok);
chk('2.5b: un vehículo por turno por brecha', B.vehiclePassAllowed(0) && !B.vehiclePassAllowed(1));
chk('shingle: vehículo sin brecha = imposible; otros +2; con brecha 0', B.shingleCrossCost(true, false) === Infinity && B.shingleCrossCost(false, false) === 2 && B.shingleCrossCost(true, true) === 0 && B.shingleCrossCost(false, true) === 0);
chk('7 sitios de brecha en el mapa', SH.huecos_brecha.length === 7);
// Tablas 1/2: cada dado 1..6 cubierto exactamente una vez y texto del libro
for (const k of ['M2_landings', 'M3_dday_eastern', 'M4_dday_central']) for (const t of ['table1_d6', 'table2_d6']) { let c = 0; for (let d = 1; d <= 6; d++) if (B.d6Table(S[k].alemán[t], d)) c++; chk(k + ' ' + t + ' cubre 1..6', c === 6); }
const e = { M2_landings: [1, 'Ersatz', 3, 'Pio', 4, 'PJ', 6, '915'], M3_dday_eastern: [1, 'Pio', 3, 'PJ', 6, '915'], M4_dday_central: [1, 'Ersatz', 3, 'PJ', 6, '915'] };
for (const k of Object.keys(e)) for (let i = 0; i < e[k].length; i += 2) chk(k + ' Tabla 2 dado ' + e[k][i] + ' → ' + e[k][i + 1], B.d6Table(S[k].alemán.table2_d6, e[k][i]).includes(e[k][i + 1]));
chk('Tabla 1 dado 4 → 2/916; 5 → Flak; 6 → sin efecto', /2\/916/.test(B.d6Table(S.M2_landings.alemán.table1_d6, 4)) && /Flak/.test(B.d6Table(S.M2_landings.alemán.table1_d6, 5)) && /sin efecto/.test(B.d6Table(S.M2_landings.alemán.table1_d6, 6)));
chk('mutación: umbral del tanque 4 es detectado', B.canOpenBreach({ pbInRangeLOS: 0, securityHexesOccupied: [true], usTankDist: 4, germanMinDist: 6 }).ok === false);
console.log('LEDGER BR: círculos amarillos (Breach Security Hexes) sin localizar → ninguna brecha puede abrirse hasta tenerlos; 3 de 7 sitios sin símbolo; redondeo de la mitad de MA para limpiar alambre no está en el libro; artillería (4.5) y "road moved" por cruzar la brecha sin conectar al motor.');
console.log('omaha_breach_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
