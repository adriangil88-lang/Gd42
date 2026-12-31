// Oráculo R146 — IA de CC 1.4: decisión por peso aprendido (ccExit), sólo CC, respetando las condiciones del libro.
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '../..'); let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const A = require(path.join(ROOT, 'web/src/engine/actions.js')), Cl = require(path.join(ROOT, 'web/src/engine/clock.js')), AI = require(path.join(ROOT, 'web/src/ai/ai.js')), L = require(path.join(ROOT, 'web/src/ai/learn.js'));
const hx = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/cc/hexes.json'), 'utf8')); const map = { hexes: hx.hexes || hx, neighbors: () => [], terrain: () => ({}) };
chk(AI.DEFAULT_W.ccExit === 1 && JSON.stringify(L.LIMITS.ccExit) === '[0.1,2.5]', 'peso ccExit en DEFAULT_W y LIMITS');
chk(JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/br/ai_weights.json'), 'utf8')).weights.ccExit === 1 || /"ccExit": 1/.test(fs.readFileSync(path.join(ROOT, 'web/assets/games/br/ai_weights.json'), 'utf8')), 'ccExit en ai_weights BR');
const VD = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/cc/victory.json'), 'utf8')); require(path.join(ROOT, 'web/src/engine/victory.js')).load(VD);
const zA = A.ccZoneHexes(map, 'soviet', 'A');
const mk = () => ({ turn: '0600', day: 7, units: { u: { uid: 'u', side: 'soviet', hex: zA[0], steps: 3, ma: 4, mpUsed: 0, failing: true, rally: null, status: {}, category: 'infantry', name: 'A-RR-7 Inf' } } });
const run = (cc, r) => { Cl.config(cc); const st = mk(); A.reach = () => ({ [zA[0]]: 0 }); try { AI.moveUnit(st, map, st.units.u, [], 2, () => r); } catch (e) { return { st, err: e.message }; } return { st }; };
{ const o = run('cc', 0.0); chk(!o.err && o.st.units.u.offmap && !o.st.units.u.hex, 'IA con rng bajo designa y sale (' + (o.err || 'ok') + ')'); chk((o.st.ccRally || {}).soviet && o.st.ccRally.soviet.includes('A'), 'la IA designa Puntos de Reunión'); }
{ const o = run('cc', 0.99); chk(!o.err && !o.st.units.u.offmap && o.st.units.u.hex === zA[0], 'IA con rng alto no sale (decisión probabilística): ' + (o.err || '')); }
{ const o = run('gd42', 0.0); chk(!o.st.units.u.offmap && !(o.st.ccRally) && !o.st.ccRallyAI, 'sólo CC'); }
{ Cl.config('cc'); const st = mk(); st.ccRally = { soviet: ['A'] }; st.ccRallyAI = { soviet: true }; A.reach = () => ({ [zA[0]]: 0 }); AI.moveUnit(st, map, st.units.u, [], 2, () => 0.99); chk(!st.units.u.offmap, 'con Punto designado y rng alto, no sale siempre (peso)'); }
{ Cl.config('cc'); const st = mk(); A.reach = () => ({ [zA[0]]: 0 }); let k = 0; AI.moveUnit(st, map, st.units.u, [], 2, () => (k++ === 0 ? 0.0 : 0.99)); chk(!st.units.u.offmap && st.ccRally && st.ccRally.soviet, 'designar (rng bajo) pero no salir (rng alto): sólo designa'); }
console.log('LEDGER 1.4 IA: peso ccExit sin entrenar (1.0 por defecto); entrada: la IA entra por la zona más cercana al primer objetivo; no usa hojas de Movimiento a zona.');
console.log('cc_exitmap_ai_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
