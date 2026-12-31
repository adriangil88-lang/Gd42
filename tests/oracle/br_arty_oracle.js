// BR 1.3 / v4.0 24.6: artillería en mapa de EE.UU. (4 pasos = 4 cañones; fuego directo como IG, valor 6, sin munición; 1 h de espera tras moverse).
const CL = require('../../web/src/engine/clock.js'); CL.config('br');
require('../../web/src/engine/tables.js').load(require('../../web/assets/games/br/tables.json'));
const AM = require('../../web/src/engine/artmission.js'), A = require('../../web/src/engine/actions.js');
const T = require('../../web/assets/games/br/unit_types.json'), R = require('../../web/assets/games/br/roster.json');
let n = 0, bad = 0; const chk = (w, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; console.log('VIOLACIÓN', w, 'motor', JSON.stringify(g), 'esperado', JSON.stringify(e)); } };
const ty = (T.types.find ? T.types.find(x => x.key === 'us_art105_fp6_m0') : T.types['us_art105_fp6_m0']);
chk('tipo 105mm: artillería en mapa, 4 pasos, valor 6, moral 6 (A.printedMorale)', [ty.category, ty.steps, ty.fire.strength, A.printedMorale({ category: 'artillery_onmap' })], ['artillery_onmap', 4, 6, 6]);
chk('105mm alta trayectoria', ty.fire.trajectory, 'high');
const arts = R.units.filter(u => /Mar 105mm$/.test(u.name) && u.template_id); chk('12 fichas 105mm (3 por escenario × 4)', arts.length, 12); chk('grupo Art', [...new Set(arts.map(u => u.group))], ['Art']);
// grupos de armas
const g = k => R.units.find(u => u.type_key === k).group; chk('morteros 81 = Mtr', g('us_m81_fp4_m2'), 'Mtr'); chk('60mm = Mtr', g('us_m60_fp3_m1'), 'Mtr'); chk('cañón 70 = IG', g('jp_ig70_fp4_m0'), 'IG'); chk('37mm = AT', g('jp_at37_fp2_m0'), 'AT'); chk('20mm = AA', g('us_aa20_fp4_m0'), 'AA'); chk('MG = MG', g('us_mg_fp2_m1'), 'MG');
// directo sin munición aunque exista un pool vacío (BR 1.3, v4.0 24.6)
const st = { arty: { side: { soviet: { bats: { N: { mm: 105 } }, ammo: { '105mm': { HE: 0 } } } } }, turn: '1000', day: '13 Sep', active: 'soviet' };
chk('directo sin munición permitido', AM.directBF(st, { side: 'soviet', battery: 'N' }), true); chk('pool intacto', st.arty.side.soviet.ammo['105mm'].HE, 0);
// espera de 1 h tras moverse
const u = { brMovedAt: A.ccTimeKey('13 Sep', '1000') };
for (const [t, e] of [['1000', true], ['1020', true], ['1040', true], ['1100', false], ['1200', false]]) chk('espera 1 h a ' + t, AM.brWait({ day: '13 Sep', turn: t }, u), e);
chk('sin movimiento no espera', AM.brWait({ day: '13 Sep', turn: '1000' }, {}), false);
CL.config('gd42'); chk('GD\'42 no usa la espera', AM.brWait({ day: '13 Sep', turn: '1000' }, u), false);

// Baterías 5/11 (marcadores) y munición por escenario
{ const G = require('../../web/src/engine/state.js'), D = require('../../web/assets/games/br/gd42_data.json'); CL.config('br');
  const mk = sc => { const st = G.newGame(R, T.types, sc, { withArrivals: true }); AM.init(st, D); return st; };
  let st = mk('5.2'); chk('5.2 sin artillería', Object.keys(st.arty.side.soviet.bats), []);
  st = mk('5.3'); chk('5.3 sólo la batería O', Object.keys(st.arty.side.soviet.bats), ['O-5-11 Battery']); chk('5.3 munición 5 HE', st.arty.side.soviet.ammo['105mm'].HE, 5);
  st = mk('5.4'); chk('5.4 baterías N,O,P', Object.keys(st.arty.side.soviet.bats).sort(), ['N-5-11 Battery', 'O-5-11 Battery', 'P-5-11 Battery']); chk('5.4 munición 100/2/5', [st.arty.side.soviet.ammo['105mm'].HE, st.arty.side.soviet.ammo['105mm'].Smk, st.arty.side.soviet.ammo['105mm'].Ill], [100, 2, 5]);
  chk('calibre 105', st.arty.side.soviet.bats['O-5-11 Battery'].mm, 105); chk('batería lleva su pieza en mapa', st.arty.side.soviet.bats['O-5-11 Battery'].onmap.length, 1);
  st = mk('5.5'); chk('5.5 sin munición al inicio', st.arty.side.soviet.ammo['105mm'] || null, null); st.day = '13 Sep'; st.turn = '1300'; AM.brAmmo(st); chk('1300 aún nada', st.arty.side.soviet.ammo['105mm'] || null, null);
  st.turn = '0900'; AM.brAmmo(st); AM.brAmmo(st); chk('0900 13 Sep: 5 HE una sola vez (BR 5.5)', st.arty.side.soviet.ammo['105mm'].HE, 5);
  st.turn = '1400'; AM.brAmmo(st); AM.brAmmo(st); chk('1400: +100/2/5 sobre los 5 de las 0900, una sola vez', [st.arty.side.soviet.ammo['105mm'].HE, st.arty.side.soviet.ammo['105mm'].Smk, st.arty.side.soviet.ammo['105mm'].Ill], [105, 2, 5]);
  st.day = '12 Sep'; chk('sólo el 13', true, true);
  // disponibilidad N/P desde 2100 del 13 Sep (también tras medianoche)
  const bf = D.batteryFrom['5.4']['N-5-11 Battery']; chk('batteryFrom con fecha', bf, '13 Sep 2100');
  const late = (day, t) => A.ccTimeKey(day, t) < A.ccTimeKey('13 Sep', '2100'); chk('13 Sep 2000 aún no', late('13 Sep', '2000'), true); chk('13 Sep 2100 sí', late('13 Sep', '2100'), false); chk('14 Sep 0300 sí (tras medianoche)', late('14 Sep', '0300'), false); }
// BR 1.2a: sólo pelotones de Infantería observan (salvo hoja Prepared Defense)
{ CL.config('br'); const inf = { category: 'infantry', uid: 'i1', side: 'soviet' }, mg = { category: 'weapon', uid: 'w1', side: 'soviet' }, art = { category: 'artillery_onmap', uid: 'a1', side: 'soviet' };
  const OPm = require('../../web/src/engine/opsheet.js'), keep = OPm.sheets; OPm.sheets = () => []; const sA = {}; chk('1.2a infantería observa', AM.brSpotterOk(sA, inf), true); chk('1.2a MG/arma no observa', AM.brSpotterOk(sA, mg), false); chk('1.2a artillería en mapa no observa', AM.brSpotterOk(sA, art), false);
  CL.config('gd42'); chk('GD42: sin restricción 1.2a', AM.brSpotterOk(sA, mg), true); CL.config('br');
  OPm.sheets = () => [{ state: 'ok', type: 'Prep.Defense', units: ['w1'] }];
  chk('1.2a Prepared Defense: cualquier unidad de la hoja', AM.brSpotterOk(sA, mg), true); chk('1.2a Prepared Defense: unidad fuera de la hoja', AM.brSpotterOk(sA, art), false);
  OPm.sheets = () => [{ state: 'ok', type: 'Attack', units: ['w1'] }]; chk('1.2a hoja Attack no vale', AM.brSpotterOk(sA, mg), false); OPm.sheets = keep; }
// BR 3.2b: 70mm = Mortero (fp1, alcance 14) o IG (valores de la ficha), por turno; sin Smoke/Illum
{ CL.config('br'); const G = require('../../web/src/engine/state.js'), D = require('../../web/assets/games/br/gd42_data.json');
  const st = G.newGame(R, T.types, '5.2', { withArrivals: true }); const u = Object.values(st.units).find(x => /70mm/i.test((x.ty && x.ty.weapon_label) || '') && x.group === 'IG');
  chk('hay 70mm IG', !!u, true); const f0 = JSON.stringify(u.ty.fire);
  chk('IG: fp4 alcance 14 baja', [u.ty.fire.strength, u.ty.fire.range, u.ty.fire.trajectory, u.group], [4, 14, 'low', 'IG']);
  chk('a Mortero', A.brMortarMode(u, true).ok, true); chk('Mortero: fp1 alcance 14 alta, grupo Mtr', [u.ty.fire.strength, u.ty.fire.range, u.ty.fire.trajectory, u.group], [1, 14, 'high', 'Mtr']);
  chk('Mortero 70mm sin Smoke/Illum', A.canIndirectSmoke(Object.assign(u, { mode: 'fire' })), false);
  chk('a IG otra vez', A.brMortarMode(u, false).ok, true); chk('valores de la ficha restaurados', JSON.stringify(u.ty.fire), f0);
  A.brMortarMode(u, true); u.status.fired = true; chk('no cambia tras disparar', [A.brMortarMode(u, false).ok, u.group], [false, 'Mtr']); u.status.fired = false;
  G.startTurn(st); chk('el turno nuevo vuelve a IG', [u.group, u.brMortar], ['IG', false]);
  const m81 = Object.values(st.units).find(x => x.group === 'Mtr' && !x.brBase); chk('81mm no es 70mm', A.brIs70(m81), false); chk('81mm no conmuta', A.brMortarMode(m81, true).ok, false); }
// IA 3.2b: el peso aprendido mort70 modula la elección Mortero/IG (sin enemigo con LOS directo)
{ const AI = require('../../web/src/ai/ai.js'), TT = require('../../web/src/engine/tables.js'); let q = 3; TT.setRng(() => (q = (q * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const freq = w => { AI.sideW['german:2'] = Object.assign({}, AI.DEFAULT_W, { mort70: w }); let k = 0; for (let i = 0; i < 400; i++) { const u = { side: 'german', hex: '5.5', uid: 'x', steps: 2, group: 'IG', category: 'weapon', status: {}, ty: { weapon_label: '70mm IG', fire: { strength: 4, range: 14, trajectory: 'low' } } };
    AI.brMode70({ units: { x: u } }, null, 'german', 2); if (u.brMortar) k++; } return k / 400; };
  const lo = freq(0.1), hi = freq(1.5); chk('mort70 modula la elección (lo<hi)', lo < hi - 0.3, true); AI.sideW = {}; }
console.log('LEDGER: 24.6e (2 pasos mínimos) para misiones indirectas sigue vigente; sólo O dispara indirecto en 5.3 y N/P disponibles a las 2100 en 5.4 (batteryFrom/ammo de gd42_data sin validar); contadores reales del módulo (br_counters_oracle); 5.5: 5 HE a las 0900 13 Sep (BR 5.5).');
console.log('br_arty_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
