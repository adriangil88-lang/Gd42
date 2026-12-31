// Oráculo R156 — fugas de reglas GD'42 al bando 'soviet' interno de CC/BR: los Impulsos de vehículos soviéticos (GD'42 3.4a/3.4b) sólo valen en GD'42.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..'); let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const A = require(path.join(ROOT, 'web/src/engine/actions.js')), Cl = require(path.join(ROOT, 'web/src/engine/clock.js'));
const mk = (hex, kind) => ({ uid: 'v', side: 'soviet', category: 'vehicle', hex, status: { impKind: kind } });
for (const [cfg, gd] of [['gd42', true], ['cc', false], ['br', false]]) { Cl.config(cfg);
  chk(A.sovGD() === gd, cfg + ': sovGD=' + gd);
  const r1 = A.sovVehicleFire([mk('1.1', 'move')], []); chk(gd ? !!r1 && /3\.4b/.test(r1) : r1 === null, cfg + ': disparar tras mover (3.4b) ' + (gd ? 'prohibido' : 'permitido'));
  const r2 = A.sovVehicleFire([mk('1.1'), mk('2.2')], []); chk(gd ? !!r2 && /3\.4a/.test(r2) : r2 === null, cfg + ': combinar fuego de hexes distintos (3.4a) ' + (gd ? 'prohibido' : 'permitido'));
  const v = mk('1.1'); A.sovVehicleFire([v], []); chk(gd ? v.status.impKind === 'fire' : v.status.impKind === undefined, cfg + ': marca de Impulso de fuego ' + (gd ? 'sí' : 'no')); }
// GD'42 3.6 Comisarios: sólo GD'42
{ const S = require(path.join(ROOT, 'web/src/engine/status.js')), Hm = require(path.join(ROOT, 'web/src/engine/hexmap.js')); const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/' + f), 'utf8')); const map = Hm.build(J('hexes.json'), J('elev.json'));
  for (const [cfg, gd] of [['gd42', true], ['cc', false], ['br', false]]) { Cl.config(cfg); const h = Object.keys(map.hexes)[200];
    const st = { turn: '1000', day: '8 Jun', units: { a: { uid: 'a', side: 'soviet', hex: h, steps: 2, stepsMax: 2, group: 'Inf', category: 'infantry', status: {}, ty: { defense: {} } } }, commissar: { soviet: 'always' }, commUsed: {} };
    let r; try { r = S.applyMorale(st, map, h, 'Suppressed', [], { side: 'soviet', fromAssault: false }); } catch (e) { r = { err: e.message }; }
    chk(S.commissarsApply() === gd, cfg + ': commissarsApply=' + gd); chk(gd ? (r && r.effect === 'commissar') : !(r && r.effect === 'commissar') && st.units.a.steps === 2, cfg + ': comisario ' + (gd ? 'sí' : 'NO') + ' (' + JSON.stringify(r).slice(0, 80) + ')'); } }
// Reemplazos diarios de las 0300 (GD'42 2.4): sólo GD'42
{ const P = require(path.join(ROOT, 'web/src/engine/replace.js')); for (const [cfg, gd] of [['gd42', true], ['cc', false], ['br', false]]) { Cl.config(cfg); chk(P.due({ turn: '0300', day: '8 Jun' }) === gd, cfg + ': reemplazos de las 0300 ' + (gd ? 'sí' : 'no')); chk(P.due({ turn: '0400', day: '8 Jun' }) === false, cfg + ': otras horas no'); chk(P.due({ turn: '0300', day: '8 Jun', replDay: '8 Jun' }) === false, cfg + ': ya hechos hoy no'); } }
// Retirada voluntaria de Minefields (GD'42 1.5e): sólo GD'42
for (const [cfg, gd] of [['gd42', true], ['cc', false], ['br', false]]) { Cl.config(cfg); const st = { mines: { '5.5': { real: true } }, active: 'german', phase: 'command', units: {} };
  chk(A.removableMines(st, null, 'german').length === (gd ? 1 : 0), cfg + ': minas retirables alemán ' + (gd ? 1 : 0)); chk(A.removableMines(st, null, 'soviet').length === 0 || gd, cfg + ': minas retirables soviético 0 fuera de GD\'42');
  const r = A.removeMine(st, null, 'german', '5.5'); chk(gd ? r.ok === true : r.ok === false && !!st.mines['5.5'], cfg + ': removeMine ' + (gd ? 'permitido' : 'rechazado')); }
// Observadores de morteros (GD'42 3.2: sólo ve el propio mortero o adyacentes): sólo GD'42; BR (EE.UU.) usa el general 24.3a
{ const Hm = require(path.join(ROOT, 'web/src/engine/hexmap.js')); const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/cc/' + f), 'utf8')); const map = Hm.build(J('hexes.json'), J('elev.json')); const nb = h => map.neighbors(h).map(e => e.id || e); const c = '29.28', t = nb(c)[0];
  const stv = { turn: '1200', day: '8 Jun', snow: false, units: {} }; const o2 = Object.keys(J('hexes.json')).find(h => A.dist(map, h, c) === 2 && A.canSee(stv, map, h, t) && A.los(h, t, map, {}).clear);
  for (const [cfg, gd] of [['gd42', true], ['cc', false], ['br', false]]) { Cl.config(cfg); const st = { turn: '1200', day: '8 Jun', snow: false, units: { m: { uid: 'm', side: 'soviet', name: 'X Mtr', formation: 'F/Bn', hex: c, steps: 1, status: {}, group: 'Mtr' }, o: { uid: 'o', side: 'soviet', name: 'X Inf', formation: 'F/Bn', hex: o2, steps: 1, status: {}, category: 'infantry' } } };
    const obs = A.mortarObservers(st, map, st.units.m, t).map(u => u.uid); chk(gd ? !obs.includes('o') : obs.includes('o'), cfg + ': observador a 2 hexes ' + (gd ? 'NO' : 'SÍ') + ' vale (' + obs + ')'); } }
// CC 3.2.c: 12 SS Flak (88): moral 3 como el resto de AT/AA, no 6 de la artillería de tablero; el AA no consume munición (el arma on-map no tiene reserva de munición)
{ const R = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/cc/roster.json'), 'utf8')), UT = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/cc/unit_types.json'), 'utf8')).types; Cl.config('cc');
  const fl = R.units.filter(u => /12Flak/.test(u.name)); chk(fl.length === 8, '8 fichas 12Flak 88mm (' + fl.length + ')');
  for (const r of fl) { const u = { category: r.category, group: r.group, ty: UT[r.type_key] }; chk(A.printedMorale(u) === 3, r.uid + ': moral impresa 3 (no 6)'); }
  chk(A.printedMorale({ category: 'artillery_onmap', ty: { defense: {} } }) === 6, 'artillería de tablero: moral 6'); }
// lo alemán nunca restringido
Cl.config('gd42'); chk(A.sovVehicleFire([{ side: 'german', category: 'vehicle', hex: '1.1', status: { impKind: 'move' } }], []) === null, 'alemanes sin restricción');
const src = fs.readFileSync(path.join(ROOT, 'web/src/engine/actions.js'), 'utf8'); chk((src.match(/A\.sovGD\(\)/g) || []).length >= 3, 'las 3 rutas (setMode, sovVehicleFire, move) usan sovGD');
console.log("LEDGER SOV: (1) 1.5e retirada de minefields del soviet sólo en su Action Phase sigue en CC/BR (falta regla propia); (2) resto de fugas side===soviet en ai/ui/victory/opsheet pendiente de revisión caso a caso; ya corregidas: 3.4a/b vehículos, 3.6 Comisarios, 2.4 reemplazos 0300.");
console.log('cc_sovleak_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
