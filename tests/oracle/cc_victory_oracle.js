// Oráculo independiente de las condiciones de victoria de Canadian Crucible (victory_cc.js): casos sintéticos por escenario + umbrales
// contra el texto del reglamento (CC_Rules_SP) + mutaciones. LEDGER: límites fijados.
const fs = require('fs'), path = require('path');
const V = require('../../web/src/engine/victory.js'); require('../../web/src/engine/victory_cc.js');
const data = JSON.parse(fs.readFileSync(path.join(__dirname, '../../web/assets/games/cc/victory.json')));
V.load(data);
let n = 0, bad = 0; const viol = m => { bad++; console.log('VIOL', m); }, ok = (c, m) => { n++; if (!c) viol(m); };
const T = n => data.towns.find(t => t.name === n).hexes;
const Hm = require('../../web/src/engine/hexmap.js'), GD = '../../web/assets/games/cc/';
const map = Hm.build(JSON.parse(fs.readFileSync(path.join(__dirname, GD + 'hexes.json'))), JSON.parse(fs.readFileSync(path.join(__dirname, GD + 'elev.json'))));
const mk = (sc, o = {}) => { const st = { scenario: sc, units: {}, control: {}, day: o.day || '8 Jun', turn: o.turn || '1600', ccInit: {} }; return st; };
let k = 0; const add = (st, side, hex, steps = 3, init = 3, cat = 'infantry') => { const u = { uid: 'u' + (++k), side, hex, steps, category: cat, isMarker: false }; st.units[u.uid] = u; st.ccInit[u.uid] = init; return u; };
const ctl = (st, town, side) => { for (const h of T(town)) st.control[h] = side; };
const ev = st => V.evaluate(st, map, data);
// 5.1: pasos alemanes 30/31/45/46; canadienses 10/11/25/26
for (const [g, w, t] of [[30, 'german', 'mayor'], [31, 'german', 'menor'], [45, 'german', 'menor'], [46, 'draw', '']]) { const st = mk('5.1'); ctl(st, 'Norrey', 'german'); add(st, 'german', '1.01', 0, g); const r = ev(st); ok(r.winner === w && (!t || r.text.includes(t)), '5.1 alemán loss ' + g + ' → ' + r.text); }
for (const [c, w, t] of [[10, 'soviet', 'mayor'], [11, 'soviet', 'menor'], [25, 'soviet', 'menor'], [26, 'draw', '']]) { const st = mk('5.1'); ctl(st, 'Norrey', 'soviet'); add(st, 'soviet', '1.01', 0, c); const r = ev(st); ok(r.winner === w && (!t || r.text.includes(t)), '5.1 canadiense loss ' + c + ' → ' + r.text); }
// 5.2
{ const base = () => { const st = mk('5.2'); ctl(st, 'Putot', 'german'); add(st, 'german', '11.28', 3, 3); return st; };
  ok(ev(base()).winner === 'german', '5.2 mayor alemana');
  let st = base(); add(st, 'soviet', '6.20', 3, 3); ok(ev(st).winner === 'soviet', '5.2 canadiense a 3 hexes de 6.17 impide'); const s2 = base(); add(s2, 'soviet', '6.21', 3, 3); ok(ev(s2).winner === 'german', '5.2 canadiense a 4 hexes de 6.17 no impide'); }
{ const st = mk('5.2'); ctl(st, 'Putot', 'german'); add(st, 'german', '11.28', 3, 3); add(st, 'soviet', '6.17', 3, 3); ok(ev(st).winner === 'soviet', '5.2 canadiense en 6.17'); }
{ const st = mk('5.2'); ctl(st, 'Putot', 'german'); add(st, 'german', '11.28', 3, 3); add(st, 'soviet', '11.26', 3, 3); ok(/menor/.test(ev(st).text), '5.2 canadiense a 2 de 11.28 impide la mayor pero no la menor'); const s2 = mk('5.2'); ctl(s2, 'Putot', 'german'); add(s2, 'german', '11.28', 3, 3); add(s2, 'soviet', '11.25', 3, 3); ok(ev(s2).winner === 'german', '5.2 canadiense a 3 de 11.28 no cuenta'); }
{ const st = mk('5.2'); ctl(st, 'Putot', 'german'); ok(/menor/.test(ev(st).text), '5.2 sin alemán en 11.28: sólo menor'); const s2 = mk('5.2'); add(s2, 'german', '11.28', 3, 3); ok(ev(s2).winner === 'soviet', '5.2 sin Putot'); }
{ const mk2 = (n, g) => { const st = mk('5.2'); const hs = T('Putot'); for (const h of hs.slice(0, n)) st.control[h] = 'german'; add(st, 'german', '1.01', 0, g); return st; };
  ok(/menor/.test(ev(mk2(5, 25)).text), '5.2 menor: 5 hexes de Putot y 25 pasos'); ok(ev(mk2(4, 25)).winner === 'soviet', '5.2 4 hexes no bastan'); ok(ev(mk2(5, 26)).winner === 'soviet', '5.2 26 pasos no bastan');
  const s3 = mk2(5, 10); add(s3, 'soviet', '6.17', 3, 3); ok(ev(s3).winner === 'soviet', '5.2 menor exige puente despejado'); }
// 5.3
for (const [c, w] of [[15, 'soviet'], [16, 'soviet'], [30, 'soviet'], [31, 'draw'], [50, 'draw'], [51, 'german']]) { const st = mk('5.3'); ctl(st, 'Putot', 'soviet'); add(st, 'soviet', '1.01', 0, c); const r = ev(st); ok(r.winner === w, '5.3 loss ' + c + ' → ' + r.text); }
{ const st = mk('5.3'); ctl(st, 'Putot', 'german'); ok(ev(st).winner === 'german', '5.3 sin control de Putot'); }
// 5.4
{ const st = mk('5.4'); ctl(st, 'Bretteville', 'german'); ok(/mayor/.test(ev(st).text), '5.4 mayor'); const s2 = mk('5.4'); const hs = T('Bretteville'); for (const h of ['30.25'].concat(hs.filter(h => h !== '30.25').slice(0, 6))) s2.control[h] = 'german'; ok(/menor/.test(ev(s2).text), '5.4 menor 30.25+6'); const s3 = mk('5.4'); for (const h of ['30.25'].concat(hs.filter(h => h !== '30.25').slice(0, 5))) s3.control[h] = 'german'; ok(ev(s3).winner === 'soviet', '5.4 30.25+5 no basta'); const s4 = mk('5.4'); for (const h of hs.filter(h => h !== '30.25').slice(0, 8)) s4.control[h] = 'german'; ok(ev(s4).winner === 'soviet', '5.4 sin 30.25 no basta'); }
// 5.5
{ const st = mk('5.5'); ctl(st, 'Norrey', 'german'); ok(/mayor/.test(ev(st).text), '5.5 mayor'); add(st, 'soviet', T('Norrey')[0], 3, 3); ok(/menor/.test(ev(st).text), '5.5 menor con canadiense dentro'); const s2 = mk('5.5'); ok(ev(s2).winner === 'soviet', '5.5 canadiense'); }
// 5.6
{ const st = mk('5.6'); ctl(st, 'Norrey', 'german'); add(st, 'german', '1.01', 0, 25); ok(/mayor/.test(ev(st).text), '5.6 mayor 25'); const s2 = mk('5.6'); ctl(s2, 'Norrey', 'german'); add(s2, 'german', '1.01', 0, 26); add(s2, 'soviet', '30.20', 3, 3); ok(ev(s2).winner === 'soviet', '5.6 26 pasos: ni mayor (≤25) ni menor (≤15) → canadiense'); const s6 = mk('5.6'); add(s6, 'german', '1.01', 0, 15); ok(/menor/.test(ev(s6).text), '5.6 menor: 15 pasos y sin canadienses a 3 de 39.11'); const s3 = mk('5.6'); add(s3, 'german', '1.01', 0, 15); add(s3, 'soviet', '39.14', 3, 3); ok(ev(s3).winner === 'soviet', '5.6 canadiense a 3 hexes de 39.11'); const s4 = mk('5.6'); add(s4, 'german', '1.01', 0, 16); ok(ev(s4).winner === 'soviet', '5.6 16 pasos no es menor'); const s5 = mk('5.6'); ctl(s5, 'Norrey', 'german'); add(s5, 'soviet', '39.10', 3, 3); ok(!/mayor/.test(ev(s5).text), '5.6 canadiense al sur de xx.15 impide mayor'); }
{ const s5 = mk('5.6'); ctl(s5, 'Norrey', 'german'); add(s5, 'soviet', '39.15', 3, 3); ok(/mayor/.test(ev(s5).text), '5.6 canadiense EN la fila 15 no está al sur'); }
// 5.7: tabla
for (const [g, lv] of [[3, 'Mayor alemana'], [2, 'Menor alemana'], [1, 'Menor canadiense'], [0, 'Mayor canadiense']]) { const st = mk('5.7', { day: '8 Jun', turn: '1200' }); ['Norrey', 'Bretteville', 'Putot'].slice(0, g).forEach(t => ctl(st, t, 'german')); const r = ev(st); ok(r.level === lv, '5.7 ' + g + ' pueblos → ' + r.level); }
{ const st = mk('5.7', { day: '9 Jun', turn: '0600' }); ['Norrey', 'Bretteville', 'Putot'].forEach(t => ctl(st, t, 'german')); ok(ev(st).level === 'Abrumadora alemana', '5.7 mayor alemana tras 0600 9 Jun'); const s2 = mk('5.7', { day: '9 Jun', turn: '0540' }); ['Norrey', 'Bretteville', 'Putot'].forEach(t => ctl(s2, t, 'german')); ok(ev(s2).level === 'Mayor alemana', '5.7 antes de 0600'); s2.ccEmergencyReserve = true; ok(ev(s2).level === 'Abrumadora alemana', '5.7 reserva de emergencia sube'); const s3 = mk('5.7'); ['Norrey', 'Bretteville'].forEach(t => ctl(s3, t, 'german')); for (let i = 0; i < 40; i++) add(s3, 'german', '1.01', 0, 1, 'vehicle'); ok(ev(s3).level === 'Menor canadiense', '5.7 40 pasos de vehículos bajan una fila'); const s4 = mk('5.7'); ['Norrey', 'Bretteville'].forEach(t => ctl(s4, t, 'german')); for (let i = 0; i < 39; i++) add(s4, 'german', '1.01', 0, 1, 'vehicle'); ok(ev(s4).level === 'Menor alemana', '5.7 39 pasos no bajan'); }
// 5.8
{ const st = mk('5.8'); for (const h of ['17.05', '16.02']) st.control[h] = 'soviet'; st.ccExited = { inf: 2, tankSteps: 5 }; ok(ev(st).winner === 'german', '5.8 sin control de los hexes adyacentes → alemana'); for (const h of ['17.05', '16.02']) for (const nb of map.neighbors(h)) st.control[nb.id || nb] = 'soviet'; ok(ev(st).winner === 'soviet', '5.8 salidas + control completo → canadiense'); st.ccExited = { inf: 2, tankSteps: 4 }; ok(ev(st).winner === 'german', '5.8 4 pasos de tanques no bastan'); st.ccExited = { inf: 1, tankSteps: 5 }; ok(ev(st).winner === 'german', '5.8 1 sección no basta'); }
// T0: umbrales contra el texto del reglamento
const txt = fs.readFileSync('/home/claude/games_src/pdf/216dd0d9-CC_Rules_SP.txt', 'utf8').replace(/\s+/g, ' ');
if (txt.length > 1000) for (const re of [/perder 30 o menos pasos/, /perder 45 o menos pasos/, /perder 25 o menos pasos/, /perder 10 o menos pasos/, /der 15 o menos pasos/, /der 16.30 pasos/, /pierden 31.50 steps/, /seis hexes más/, /40\+ pasos/, /0600 del 9 de Junio/, /25 ó menos pasos/, /Perder 25 o menos pasos/, /Controlar 5 hexes/, /15 ó menos pasos/]) ok(re.test(txt), 'T0 texto no encontrado: ' + re);
else console.log('T0 omitido (sin texto)');
// LEDGER (límites)
const LEDGER = ['CDB (5.5) aproximado por el pueblo', 'línea xx.15 = filas <15', 'salida 5.8 por contador st.ccExited sin zonas de entrada', 'Putot hexes sin verificar', '5.1 sin nivel cuando ningún umbral se cumple → empate', 'reserva de emergencia 5.7 = st.ccEmergencyReserve sin UI'];
console.log('LEDGER', LEDGER.length); console.log('cc_victory_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
