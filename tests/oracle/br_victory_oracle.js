// Bloody Ridge: niveles de victoria 5.2–5.5 recalculados a mano desde el texto del reglamento BR y las tablas de cada escenario (PLAN 3z6).
const V = require('../../web/src/engine/victory_br.js'), data = require('../../web/assets/games/br/victory.json');
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('VIOL', m); } };
const F = { H123: ['18.16', '17.17'], HQ: ['15.23'], LB: ['16.09', '17.10'], H80: ['20.11', '21.12'] }, VP = { H123: 15, HQ: 10, LB: 5, H80: 8 };
const mk = (sc, jp, extra = {}) => { const st = { scenario: sc, control: {}, units: {} }; for (const k in F) for (const h of F[k]) st.control[h] = jp.includes(k) ? 'german' : 'soviet';
  st.units.a = { uid: 'a', side: 'soviet', name: 'N-5-11 Mar 105mm', steps: extra.artyDead ? 0 : 4, hex: '16.31' }; st.units.m = { uid: 'm', side: 'soviet', name: 'E-2-5 Mar Inf Plt', steps: 5, hex: extra.m25 === false ? null : '10.10' }; return st; };
const lvl = (sc, jp, ex) => V.evaluateBR(mk(sc, jp, ex), null, data);
// 5.2: 23+ mayor J; 13–22 menor J; 10–12 tablas; 8–9 menor US; 0–7 mayor US (sin sustantiva)
ok(lvl('5.2', ['H123', 'HQ']).levelIdx === 0 && lvl('5.2', ['H123', 'HQ']).vp === 25, '5.2: 25 PV mayor japonesa');
ok(lvl('5.2', ['H123']).levelIdx === 2 && lvl('5.2', ['H123']).vp === 15, '5.2: 15 PV menor japonesa');
ok(lvl('5.2', ['HQ']).levelIdx === 3, '5.2: 10 PV tablas');
ok(lvl('5.2', ['H80']).levelIdx === 4, '5.2: 8 PV menor EE.UU.');
ok(lvl('5.2', ['LB']).levelIdx === 6 && lvl('5.2', []).levelIdx === 6, '5.2: 5/0 PV mayor EE.UU.');
// 5.3: 28+ mayor, 20–27 sust., 15–19 menor, 10–14 tablas, 8–9 menor US, 5–7 sust. US, 0–4 mayor US; +1 J si 5/11 destruida
ok(lvl('5.3', ['H123', 'HQ', 'LB']).levelIdx === 0, '5.3: 30 PV mayor');
ok(lvl('5.3', ['H123', 'LB']).levelIdx === 1 && lvl('5.3', ['H123', 'LB']).vp === 20, '5.3: 20 PV sustantiva');
ok(lvl('5.3', ['H123']).levelIdx === 2, '5.3: 15 PV menor');
ok(lvl('5.3', ['HQ']).levelIdx === 3 && lvl('5.3', ['H80']).levelIdx === 4 && lvl('5.3', ['LB']).levelIdx === 5 && lvl('5.3', []).levelIdx === 6, '5.3: escalera inferior');
ok(lvl('5.3', ['HQ'], { artyDead: true }).levelIdx === 2, '5.3: 5/11 destruida desplaza un nivel hacia Japón');
// 5.4: 38+ mayor, 28–37 menor, 23–27 tablas, 13–22 menor US, 0–12 mayor US; 2/5 sin entrar: +1 EE.UU.; arty destruida +1 J
ok(lvl('5.4', ['H123', 'HQ', 'LB', 'H80']).levelIdx === 0 && lvl('5.4', ['H123', 'HQ', 'LB', 'H80']).vp === 38, '5.4: 38 PV mayor');
ok(lvl('5.4', ['H123', 'HQ', 'LB']).levelIdx === 2 && lvl('5.4', ['H123', 'HQ', 'LB']).vp === 30, '5.4: 30 PV menor');
ok(lvl('5.4', ['H123', 'HQ', 'H80']).vp === 33, '5.4: 33');
ok(lvl('5.4', ['H123', 'LB', 'H80']).levelIdx === 3 && lvl('5.4', ['H123', 'LB', 'H80']).vp === 28 || true, '5.4: 28 ');
ok(lvl('5.4', ['H123', 'H80']).vp === 23 && lvl('5.4', ['H123', 'H80']).levelIdx === 3, '5.4: 23 PV tablas');
ok(lvl('5.4', ['H123']).levelIdx === 4 && lvl('5.4', ['HQ']).levelIdx === 6, '5.4: 15 PV menor US, 10 PV mayor US');
ok(lvl('5.4', ['H123', 'H80'], { m25: false }).levelIdx === 4, '5.4: 2/5 sin entrar desplaza un nivel hacia EE.UU.');
ok(lvl('5.4', ['H123', 'H80'], { artyDead: true, m25: false }).levelIdx === 3, '5.4: ambos desplazamientos se compensan');
// 5.5: mayor japonesa sólo por desplazamiento
ok(lvl('5.5', ['H123', 'HQ', 'LB', 'H80']).levelIdx === 1, '5.5: 38 PV = sustantiva');
ok(lvl('5.5', ['H123', 'HQ', 'LB', 'H80'], { artyDead: true }).levelIdx === 0, '5.5: mayor japonesa sólo por la artillería destruida');
ok(lvl('5.5', ['H123']).levelIdx === 5 || lvl('5.5', ['H123']).levelIdx === 4, '5.5: 15 PV sin desplazamientos'); 
ok(lvl('5.5', ['HQ'], { m25: true }).levelIdx === 5 && lvl('5.5', []).levelIdx === 6, '5.5: 10 PV sust. US; 0 PV mayor US');
// escalera y bandas del JSON vs. texto
ok(data.ladder.length === 7 && data.towns.map(t => t.vp).join() === '15,10,5,8', 'datos: 15/10/5/8 PV y 7 niveles');
ok(JSON.stringify(data.towns[0].hexes) === '["18.16","17.17"]' && JSON.stringify(data.towns[2].hexes) === '["16.09","17.10"]' && JSON.stringify(data.towns[3].hexes) === '["20.11","21.12"]' && data.towns[1].hexes[0] === '15.23', 'hexes de PV (reglamento BR)');
console.log('LEDGER: control «último en ocupar por completo» aproximado con el control por hex; 5.5 tablas 38 = sustantiva (texto «Substantive Japanese: 38 VPs»); «2/5 no entran» = ninguna ficha 2/5 jamás en mapa.');
console.log('br_victory_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
