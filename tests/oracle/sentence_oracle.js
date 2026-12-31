// ORÁCULO frase a frase de reglas que sólo tenían cobertura por sección: 20.2f, 17.1e, 24.3c, 24.5b, 24.7 (datos), 18.2a. Esperados escritos a mano desde el texto.
const A = require('../../web/src/engine/actions.js'), G = require('../../web/src/engine/state.js'), H = require('../../web/src/engine/hexmap.js');
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types, map = H.build(hx, el);
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 25) console.log('VIOL', r, m); };
const eq = (r, a, b, m) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) viol(r, m + ' obtenido ' + JSON.stringify(a) + ' esperado ' + JSON.stringify(b)); };
// ---- 20.2f: pila nueva => Impulses gastados = el máximo de la pila; cada Vehicle sigue pudiendo 3 en total
const noRiver = h => !Object.values(hx[h][3] || {}).some(f => f.includes('river')); // el fixture no debe depender de cruzar el Luchessa (vehículos no lo cruzan sin puente)
const open = Object.keys(hx).filter(h => hx[h][2] === 'clear' && h[0] === 'W' && Object.keys(hx[h][5]).length === 6 && noRiver(h) && Object.values(hx[h][5]).every(noRiver)).slice(0, 120);
for (const h0 of open) for (const [ia, ib] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
  const dest = hx[h0][5].S; if (!dest || hx[dest][2] !== 'clear') continue;
  const mk = (uid, imp) => ({ uid, side: 'german', hex: h0, steps: 1, stepsMax: 1, mode: 'move', ty: UT.su_t60_3, category: 'vehicle', ma: 30, imp, mpUsed: 0, status: {} });
  const a = mk('a', ia), b = mk('b', ib), st = { turn: '1000', day: 1, units: { a, b }, arty: { illum: {}, cont: [] }, smoke: {}, snow: false };
  const mates = A.stackMates(st, 'a'); eq('20.2f', mates.map(u => u.uid), ['b'], 'compañeros de pila');
  const r = A.moveStack(st, map, ['a', 'b'], dest, { impK: 1 }); eq('20.2f', r, true, 'moveStack');
  const m = Math.max(ia, ib); eq('20.2f', [a.imp, b.imp, a.hex, b.hex], [m + 1, m + 1, dest, dest], `pila ${ia}/${ib}`);
  // sin moverse juntos: cada uno conserva su cuenta
  const a2 = mk('a', ia), b2 = mk('b', ib), st2 = { turn: '1000', day: 1, units: { a: a2, b: b2 }, arty: { illum: {}, cont: [] }, smoke: {}, snow: false };
  A.move(st2, map, 'a', dest, { impK: 1 }); eq('20.2f', [a2.imp, b2.imp], [ia + 1, ib], 'sin moverse juntos no se igualan');
  // tercer Impulse imposible si el máximo ya es 3
  const c = mk('a', 3), d = mk('b', 0), st3 = { turn: '1000', day: 1, units: { a: c, b: d }, arty: { illum: {}, cont: [] }, smoke: {}, snow: false };
  const before = c.hex; eq('20.2a/f', [A.moveStack(st3, map, ['a', 'b'], dest, { impK: 1 }), c.hex, d.imp], [false, before, 0], 'pila con 3 Impulses gastados no puede moverse más (y se deshace la igualación)'); }
// ---- 17.1e: formación con alguna unidad en Attack Op Sheet implementada con misión de ataque (no reserva) no tira para reducir Battalion Morale
for (const [type, reserve, impl, expRoll] of [['Attack', false, true, false], ['Attack', true, true, true], ['Attack', false, false, true], ['Hasty Defense', false, true, true], ['Move', false, true, true]]) {
  const st = { turn: '1000', units: { a: { uid: 'a', moraleGroup: 'B1', moraleKind: 'inf' }, b: { uid: 'b', moraleGroup: 'B1', moraleKind: 'inf' } }, bm: { B1: { inf: 2, other: 0, counted: 0 } }, vm: {}, opsheets: { german: [{ id: 's', side: 'german', implemented: impl, state: 'open', type, units: ['a'], reserve: reserve ? ['a'] : [] }], soviet: [] } };
  const r = G.hourlyMorale(st, [1]); eq('17.1e', r.bn.length === 1, expRoll, `${type} reserva=${reserve} implementada=${impl}`); }
// ---- 24.3c: Mortar de 3"/80 mm o más puede disparar Smoke/Illum en lugar de SFA; menor no
for (const [mm, exp] of [[60, false], [81, true], [82, true], [120, true]]) { const u = { group: 'Mtr', mode: 'fire', steps: 1, status: {}, ty: { fire: { range: 8 }, weapon_label: mm + 'mm Mortar' } }; eq('24.3c', A.canIndirectSmoke(u), exp, mm + 'mm'); }
{ const u = { group: 'Mtr', mode: 'fire', steps: 1, status: { fired: true }, ty: { fire: { range: 8 }, weapon_label: '82mm Mortar' } }; eq('24.3c', A.canIndirectSmoke(u), false, 'mortero ya disparó'); }
// ---- 24.7: los AA Guns son objetivos B-0 (datos): todo arma «AA» con defensa B-0
for (const k in UT) { const t = UT[k]; if (t.category === 'weapon' && /\bAA\b/.test(t.weapon_label || '')) eq('24.7', t.defense && t.defense.label, 'B-0', k + ' defensa'); }
// ---- 24.5b: IG de 100 mm o más ataca además un Point en el hex objetivo (Artillery Point Fire Table), nunca a más de 14 hexes, con -1 a 8–14 hexes
{ const walk = (h, k) => { let c = h; for (let i = 0; i < k; i++) { const nx = hx[c][5].S; if (!nx) return null; c = nx; } return c; }, plain = Object.keys(hx).filter(h => hx[h][2] === 'clear' && h[0] === 'W' && Object.keys(hx[h][5]).length === 6);
  const mk = (uid, side, hex, ty, o) => Object.assign({ uid, side, hex, steps: 2, stepsMax: 2, mode: 'fire', ty, category: ty.category, ma: 0, imp: 0, status: {} }, o);
  for (const d of [4, 7, 8, 12, 14, 15]) { let done = 0; for (const h0 of plain) { if (done >= 6) break; const th = walk(h0, d); if (!th || !hx[th] || !A.los(h0, th, map, {}).clear) continue;
    for (const [mm, tyk] of [[105, 'de_art105_4'], [75, 'de_art105_4']]) { const ty = Object.assign({}, UT[tyk], { weapon_label: mm + 'mm' });
      const g = mk('g', 'german', h0, ty, { group: 'IG' }), t = mk('t', 'soviet', th, UT.su_t60_3, {}), i = mk('i', 'soviet', th, UT.su_smg, { mode: 'fire' });
      const st = { turn: '1000', day: 1, units: { g, t, i }, arty: { illum: {}, cont: [] }, smoke: {}, snow: false, command: false };
      const r = A.fireArea0(st, map, ['g'], th, { rollF: 33, rollM: 11, rollP: 9, noSfaLimit: true }); if (!r || r.ok === false) continue; done++;
      const ip = r.igPoint || r.rep && r.rep.igPoint;
      const should = mm >= 100 && d <= 14, exp = 9 + (d >= 8 ? -1 : 0) + (mm <= 90 ? -1 : 0);
      eq('24.5b', !!(ip && ip.length), should, `IG ${mm}mm d${d} ataque Point`); if (should && ip && ip.length) eq('24.5b', ip[0].modified, exp, `IG ${mm}mm d${d} modificador`); } } } }
// ---- 11.1f: Vehicle, gun y On-Map Artillery multi-paso: Area Fire = pasos × Fire (ej.: Tiger de 5 pasos P-5 => 25)
for (const k in UT) { const t = UT[k]; if (!t.fire || !/^(vehicle|artillery_onmap)$/.test(t.category) && !/^(weapon)$/.test(t.category)) continue; for (let st_ = 1; st_ <= (t.steps || 1); st_++) { const u = { uid: 'x', category: t.category, group: t.category === 'weapon' && /AT|IG|AA/.test(t.weapon_label || '') ? undefined : undefined, steps: st_, stepsMax: t.steps || 1, ty: t, mode: 'fire', status: {} }; const f = require('../../web/src/engine/actions.js').firer(u, 1); if (t.category !== 'weapon') eq('11.1f', f.strength, t.fire.strength * st_, `${k} ${st_} pasos`); } }
// ---- 12.2g: ejemplo impreso: Panther (P-5) vs dos Sherman (P-3), Open, alcance Long (+0): columna 4 +2 = 6; con 65 pierde 1 paso; con 66, ambos pierden 1 (el resultado es -2 steps)
{ const F = require('../../web/src/engine/fire.js'); const x65 = F.point(1, 5, 3, { terrain: 'Open', posture: 'Fire', spotted: true }, 'Long', {}, 65), x66 = F.point(1, 5, 3, { terrain: 'Open', posture: 'Fire', spotted: true }, 'Long', {}, 66);
  eq('12.2g', [x65.baseCol >= 0, x65.shifts.differential, x65.shifts.terrain, x65.shifts.range, x65.colLabel, x65.kills, x66.kills], [true, 2, 0, 0, '6', 1, 2], 'ejemplo Panther'); }
// ---- 24.5b/24.6b: el JUGADOR elige el Point de cada cañón (todas las elecciones antes de disparar); cada paso de un contador multi-paso es un cañón
{ const walk = (h, k) => { let c = h; for (let i = 0; i < k; i++) { const nx = hx[c][5].S; if (!nx) return null; c = nx; } return c; }, plain = Object.keys(hx).filter(h => hx[h][2] === 'clear' && h[0] === 'W' && Object.keys(hx[h][5]).length === 6);
  const mk = (uid, side, hex, ty, o) => Object.assign({ uid, side, hex, steps: ty.steps || 1, stepsMax: ty.steps || 1, mode: 'fire', ty, category: ty.category, ma: 0, imp: 0, status: {} }, o);
  let done = 0; for (const h0 of plain) { if (done >= 12) break; const th = walk(h0, 4); if (!th || !hx[th] || !A.los(h0, th, map, {}).clear) continue;
    for (const gunSteps of [1, 2, 3]) for (const pick of ['t60', 't34', null]) {
      const ty = Object.assign({}, UT.de_art105_4, { weapon_label: '105mm' }), g = mk('g', 'german', h0, ty, { group: 'IG', steps: gunSteps, stepsMax: 3 });
      const t60 = mk('t60', 'soviet', th, UT.su_t60_3, { steps: 3, stepsMax: 3 }), t34 = mk('t34', 'soviet', th, UT.su_t34_4, { steps: 4, stepsMax: 4 }), i = mk('i', 'soviet', th, UT.su_smg, {});
      const st = { turn: '1000', day: 1, units: { g, t60, t34, i }, arty: { illum: {}, cont: [] }, smoke: {}, snow: false, command: false }; let offered = null, calls = 0;
      A.igPicker = pick ? (s_, who, cands, gun) => { calls++; offered = cands.map(c => c.uid).sort(); return cands.find(c => c.uid === pick); } : undefined;
      const r = A.fireArea0(st, map, ['g'], th, { rollF: 33, rollM: 11, rollP: 12, noSfaLimit: true }); A.igPicker = undefined; if (!r || r.ok === false) continue; done++;
      const ip = r.igPoint || []; const guns = gunSteps; // artillery_onmap: un cañón por paso
      eq('24.6b', ip.length <= guns && ip.length >= 1, true, `cañones ${guns}: tiradas ${ip.length}`);
      if (pick) { eq('24.5b', offered, ['t34', 't60'], 'el jugador ve todos los Point del hex'); eq('24.5b', calls, guns, 'una elección por cañón (antes de disparar)'); eq('24.5b', ip[0].target, pick, 'ataca el Point elegido'); }
      else eq('24.5b', ip[0].target, 't34', 'por defecto el más valioso'); } } }
console.log(`sentence_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
