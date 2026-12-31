// Artillería CC: munición/baterías por escenario contra el TEXTO (CC_Rules_SP «Artillería/Munición») y CC 3.2.a (control de fuego alemán) con tiradas forzadas.
const fs = require('fs'), path = require('path'), T = require('../../web/src/engine/tables.js'), Cl = require('../../web/src/engine/clock.js'), AM = require('../../web/src/engine/artmission.js');
const txt = fs.readFileSync('/home/claude/games_src/pdf/216dd0d9-CC_Rules_SP.txt', 'utf8').replace(/\s+/g, ' ');
const D = JSON.parse(fs.readFileSync(path.join(__dirname, '../../web/assets/games/cc/gd42_data.json'))), R = JSON.parse(fs.readFileSync(path.join(__dirname, '../../web/assets/games/cc/roster.json')));
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('VIOL', m); } };
// T0: cada cifra de munición aparece en el texto del reglamento con su calibre («105mm: 35 HE, 15 Humo»)
const word = { Smk: '(Humo|Smoke)', Ill: 'Illum', HE: 'HE' };
for (const e of D.scenarios) { if (/Hist/.test(e.id)) continue; for (const side of ['german', 'soviet']) for (const [mm, a] of Object.entries((e[side] || {}).ammo || {})) for (const [k, v] of Object.entries(a)) { if (!v) continue;
  const re = new RegExp(mm.replace('mm', '\\s*mm') + ':[^•]{0,90}?\\b' + v + ' ' + word[k]); ok(re.test(txt), `T0 ${e.id} ${side} ${mm} ${k}=${v} no está en el texto`); } }
// Baterías: todos los escenarios con marcadores y sin 14th/19th salvo 5.3 y 5.8
for (const sid of ['5.1', '5.2', '5.3', '5.4', '5.5', '5.6', '5.7', '5.8']) { const sc = R.scenarios[sid]; for (const side of ['german', 'soviet']) ok((sc[side].artillery || []).length > 0, `${sid} ${side} sin artillería`);
  const has1419 = sc.soviet.artillery.some(a => /^(14th|19th)/.test(a.battery)); ok(has1419 === (sid === '5.3' || sid === '5.7'), `${sid}: 14th/19th sólo en 5.3 y 5.7`); }
// CC 3.2.a con dados forzados
const st = (sc, day, turn) => ({ scenario: sc, day, turn, arty: {} }); let force = 1; T.d6 = () => force;
Cl.config('cc'); const fc = (sc, day, turn, r) => { force = r; return AM.ccFireControl(st(sc, day, turn)); };
ok(fc('5.1', '8 Jun', '0400', 3).canFire === false, '0300-1000 con 3 no dispara'); ok(fc('5.1', '8 Jun', '0400', 4).canFire && fc('5.1', '8 Jun', '0400', 4).noFast, '4 dispara sin fast/battalion');
ok(fc('5.2', '8 Jun', '1000', 3).canFire === false, '1000 incluida en etapa 1'); ok(fc('5.2', '8 Jun', '1020', 2).canFire === false && fc('5.2', '8 Jun', '1020', 3).canFire && !fc('5.2', '8 Jun', '1020', 3).noFast, 'tras 1000: 3-6');
ok(fc('5.4', '8 Jun', '2200', 2).canFire === false && fc('5.4', '8 Jun', '2200', 3).canFire, '5.4 de 2200 a 2400'); ok(fc('5.4', '9 Jun', '0400', 1) === null, '5.4 sin regla de madrugada');
ok(fc('5.5', '9 Jun', '1300', 1) === null && fc('5.6', '10 Jun', '0400', 1) === null, '5.5/5.6 sin regla'); ok(fc('5.8', '11 Jun', '1400', 2).canFire === false, '5.8 en vigor (explícito)');
// CC 3.3: -2 a las tiradas AT alemanas hasta las 1700 del 8 Jun (sólo CC, sólo alemanes)
{ const AT = require('../../web/src/engine/atroll.js'), A = require('../../web/src/engine/actions.js'); const map = { hexes: {} }, S0 = (d, t) => ({ day: d, turn: t, units: {}, snow: false });
  const f = (side, d, t) => { try { return A.atFlags(S0(d, t), { terrain: () => 'Open', neighbors: () => [] }, '1.01', side, [], { status: {}, ty: {} }).ccGerAT; } catch (e) { return 'ERR ' + e.message; } };
  ok(f('german', '8 Jun', '1640') === true, '3.3 alemán 1640'); ok(f('german', '8 Jun', '1700') === false, '3.3 termina a las 1700'); ok(f('soviet', '8 Jun', '1000') === false, '3.3 no afecta al canadiense'); ok(f('german', '9 Jun', '1000') === false, '3.3 sólo el 8 Jun');
  ok(AT.modifier({ ccGerAT: true }) === -2 && AT.modifier({}) === 0, '3.3 modificador -2'); }
// CC 2.10 Pioneers (sólo canadienses «Eng»): +1 AT por paso y cuenta doble en la fuerza de asalto
{ const A = require('../../web/src/engine/actions.js'), AT = require('../../web/src/engine/atroll.js'), F = require('../../web/src/engine/fire.js');
  const mk = (n, side) => ({ name: n, side, category: 'infantry', steps: 3, ty: { fire: { strength: 4, range: 6, firer_class: 'A', trajectory: 'low' } } });
  ok(A.isPio(mk('SPT-RR-7 Eng', 'soviet')) === true, '2.10 Eng canadiense es Pio'); ok(A.isPio(mk('A-RR-7 Inf', 'soviet')) === false, '2.10 infantería normal no'); ok(A.isPio(mk('2-12Pio Inf', 'german')) === false, '2.10 sólo canadiense');
  ok(AT.modifier({ ccPio: true }) === 1, '2.10 +1 AT'); ok(A.firer(mk('SPT-RR-7 Eng', 'soviet'), 0).pio === true, '2.10 firer.pio');
  if (!T.data) T.data = JSON.parse(fs.readFileSync(path.join(__dirname, '../../web/assets/games/cc/tables.json')));
  const tg = { terrain: 'Open', posture: 'Move', steps: 3, spotted: true }, sOf = f => F.area([f], tg, {}, 7).strength, base = { cls: 'inf', strength: 4, steps: 3, range: 0 };
  ok(sOf(Object.assign({ pio: true }, base)) - sOf(base) === 3, '2.10 pasos pioneer cuentan doble en asalto (+3 sobre 3 pasos)'); }
// CC 2.1.b / 3.1.b: calificación de preparación (Op Sheets)
{ const OP = require('../../web/src/engine/opsheet.js'); const U = { a: { name: '2-I-26PG Inf' }, b: { name: '15-25PG Inf' }, c: { name: '9-III-25PG MG' } }, S = (d, t) => ({ day: d, turn: t, units: U });
  ok(OP.ccRating(S('8 Jun', '0620'), 'soviet', []) === 5 && OP.ccRating(S('8 Jun', '1300'), 'soviet', []) === 5 && OP.ccRating(S('8 Jun', '1320'), 'soviet', []) === 4, '2.1.b canadiense 5 hasta 1300, luego 4');
  ok(OP.ccRating(S('8 Jun', '1200'), 'german', ['a']) === 6 && OP.ccRating(S('8 Jun', '1220'), 'german', ['a']) === 5 && OP.ccRating(S('9 Jun', '1000'), 'german', ['a']) === 5, '3.1.b alemana 6 hasta 1200, luego 5');
  ok(OP.ccRating(S('8 Jun', '0620'), 'german', ['b', 'c']) === 3 && OP.ccRating(S('9 Jun', '1000'), 'german', ['b']) === 3 && OP.ccRating(S('8 Jun', '0620'), 'german', ['a', 'b']) === 6, '3.1.b 25º SS = 3 (sólo hojas enteras de 25º)'); }
console.log('LEDGER: hoja mixta con 25º SS usa la calificación general (interpretación); 3.2.a se levanta a las 0100 del 9 Jun (lectura del texto; el escenario 5.8 la declara en vigor); pre-anotado entrante pasa a No Shoot (sin pre-anotado alemán en CC); 2.4.a 14th/19th bloqueados hasta implementar pre-anotado CC (1.2.b); 3.2.b Werfer, VET naval/aviación, 3.2.c ≤1 hex común, ammo Flak AA, 5.1 «12th Regt no después de 0620», 7/III 150mm (munición lo indica; lista 3.2 dice 105mm) pendientes.');
console.log('cc_artillery_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
