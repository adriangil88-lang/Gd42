// ORÁCULO (Ronda 120): INTEGRIDAD DE REFERENCIAS al guardar/cargar. Toda estructura guardada en st (informes, logs, st.lastMove…) que contenga una unidad VIVA (misma referencia que st.units[uid]) se desdobla al
// serializar: la copia cargada ya no se actualiza con la unidad real (brtHit, steps, status…). Método: se ejecutan comprobaciones de morale reales y se verifica que ningún resultado conserva la referencia viva
// (M.check → checker); y el mismo recorrido de alias que usa run_oracle5 (M4) sobre un estado con st.lastMove construido con el informe.
const root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const M = require(root + '/web/src/engine/morale.js'), G = require(root + '/web/src/engine/state.js'), R = require(root + '/web/assets/roster.json'), UT = require(root + '/web/assets/unit_types.json');
let n = 0, bad = 0; const eq = (r, g, e, w) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; console.log('VIOL', r, w, JSON.stringify(g), JSON.stringify(e)); } };
const alias = st => { const seen = new Map(), sh = []; (function w(o, p, d) { if (!o || typeof o !== 'object' || d > 12) return; if (seen.has(o)) { if (o.uid !== undefined && o.status) sh.push(seen.get(o) + ' <> ' + p); return; } seen.set(o, p); for (const k of Object.keys(o)) { if (k === 'ty' || k === '__types') continue; w(o[k], p + '.' + k, d + 1); } })(st, 'st', 0); return sh; };
for (const id of Object.keys(R.scenarios)) { const st = G.newGame(R, UT.types, id, { seed: 3 }); const us = Object.values(st.units).filter(u => u.category === 'infantry').slice(0, 3);
  for (const u of us) { u.printed = u.printed || 3; u.stepsLost = u.stepsLost || 0; }
  for (let r = 0; r < 12; r++) { const res = M.check(us, r % 3, {}, 1 + (r % 6)); eq('A1-sin-referencia-viva', us.includes(res.checker), false, `${id} r${r}`); eq('A1b-uid', res.checker.uid, M.checker(us, r % 3).uid, 'la instantánea identifica la unidad');
    st.lastMove = { log: [{ moraleCheck: res }], stopped: 'x' }; us[0].status = Object.assign(us[0].status || {}, { brtHit: true }); eq('A2-sin-alias', alias(st), [], `${id} r${r}`);
    const back = JSON.parse(JSON.stringify(st)); us[0].status.brtHit = false; eq('A3-copia-no-ve-estado-vivo', back.lastMove.log[0].moraleCheck.checker.status, undefined, 'la copia guardada no arrastra el status de la unidad'); } }
// ---- A4: toda la API de moral que devuelve informes guardables (S.applyMorale) no incluye unidades vivas (Surrender devolvía las unidades)
{ const D = require(root + '/web/src/engine/deploy.js'), VIC = require(root + '/web/assets/victory.json'), S = require(root + '/web/src/engine/status.js'), H = require(root + '/web/src/engine/hexmap.js'), hxj = require(root + '/web/assets/hexes.json'), elj = require(root + '/web/assets/elev.json'); const map = H.build(hxj, elj);
  for (const id of Object.keys(R.scenarios).slice(0, 4)) for (const res of ['Surrender', 'Suppressed', 'Paralyzed', 'SYR', 'No Effect']) { const st = G.newGame(R, UT.types, id, { seed: 4 }); st._firstDone = true; D.autoDeploy(st, map, hxj, VIC.towns, () => 0.5, {}); const us = Object.values(st.units).filter(u => u.side === 'soviet' && u.hex && u.steps > 0); if (us.length < 2) continue;
    const hex = us[0].hex; let out; try { out = S.applyMorale(st, map, hex, res, [hex], { side: 'soviet' }); } catch (e) { out = { err: String(e.message) }; }
    const live = new Set(Object.values(st.units)); const hasLive = o => { const seen = new Set(); let f = false; (function w(x, d) { if (!x || typeof x !== 'object' || seen.has(x) || d > 20 || f) return; seen.add(x); if (live.has(x)) { f = true; return; } for (const k of Object.keys(x)) w(x[k], d + 1); })(o, 0); return f; };
    eq('A4-' + res, hasLive(out), false, `${id}: applyMorale('${res}') no devuelve unidades vivas`); } }
console.log(`alias_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
