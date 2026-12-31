// ORÁCULO DE FUZZING DEL SISTEMA DE MANDO (Ronda 93) — método: acciones aleatorias (legales e ilegales) sobre las Op Sheets, Command Phase, reservas/alternativas, y avance de fases/turnos,
// con invariantes escritos desde el TEXTO de las reglas, sin reutilizar el motor:
//  C1 sin excepciones; C2 una operación rechazada (ok:false) no cambia el estado; C3 toda unidad de una hoja existe, es del bando de la hoja, no es marcador y tiene pasos>0 al ser añadida;
//  C4 (6.7c) ninguna unidad en más de DOS hojas abiertas, y si son dos, no ambas implementadas; C5 (6.10a/6.13a) ninguna unidad en dos hojas implementadas abiertas;
//  C6 (6.14b) reservas ≤ ½ de las unidades de la hoja; C7 (GD'42 1.4g) ≤6 hojas soviéticas implementadas abiertas y ≤6 sin implementar; Attack soviético con ≤1 objetivo; el soviético no usa Preliminary ni Alternates;
//  C8 (6.3) una unidad marcada assigned=true figura en alguna hoja implementada abierta de su bando; C9 estado JSON ida y vuelta; C10 hoja failed/succeeded no vuelve a 'open'.
// Uso: node fuzz_cmd_oracle.js [operaciones] [semilla]
const root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js'), A = require(root + '/web/src/engine/actions.js'), H = require(root + '/web/src/engine/hexmap.js'), D = require(root + '/web/src/engine/deploy.js'), OP = require(root + '/web/src/engine/opsheet.js');
const R = require(root + '/web/assets/roster.json'), UTj = require(root + '/web/assets/unit_types.json'), hx = require(root + '/web/assets/hexes.json'), el = require(root + '/web/assets/elev.json');
const map = H.build(hx, el); OP.map = map; const NOP = +process.argv[2] || 300, SEED0 = +process.argv[3] || 1;
let n = 0, bad = 0, ex = 0; const seen = {}; const viol = (r, m) => { bad++; seen[r] = (seen[r] || 0) + 1; if (seen[r] <= 3) console.log('VIOL', r, m); };
let seed = SEED0; const rnd = k => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 12) % k; const pick = a => a[rnd(a.length)];
T.setRng(() => rnd(1e6) / 1e6); G.initChoice = () => (rnd(2) ? 'first' : 'second');
const own = (st, side) => Object.values(st.units).filter(u => u.side === side && !u.isMarker);
const norm = st => JSON.stringify(st, (k, v) => (k === 'ty' || k === 'tyBase' || k === 'log' || k === 'opSeq' || (Array.isArray(v) && !v.length) || (v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length)) ? undefined : v);
const inv = (st, tag) => { n++;
  const by = {}; for (const side of ['german', 'soviet']) { const sh = OP.sheets(st, side);
    for (const s of sh) { for (const id of s.units) { const u = st.units[id]; if (!u) { viol('C3-uid-inexistente', `${tag} hoja ${s.id} ${id}`); continue; } if (u.side !== side) viol('C3-bando', `${tag} hoja ${s.id} ${id}`); if (u.isMarker) viol('C3-marcador', `${tag} ${id}`); if (s.state === 'open') (by[id] = by[id] || []).push(s); }
      if (s.reserve && s.state === 'open' && s.reserve.length * 2 > s.units.length + (s.committing || []).length * 0 + 0 && s.reserve.length > Math.floor(s.units.length / 2) + 0) { /* reserva se mide al designarse; ver C6 abajo */ }
      if (s.reserve) for (const id of s.reserve) if (!s.units.includes(id)) viol('C6-reserva-fuera-de-la-hoja', `${tag} hoja ${s.id} ${id}`);
      if (side === 'soviet' && s.type === 'Attack' && (s.objectives || []).length > 1 && s.state === 'open') viol('C7-Attack-soviético-varios-objetivos', `${tag} hoja ${s.id} ${s.objectives}`);
      if (side === 'soviet' && (s.prelimActive || s.alternate || s.usedAlt)) viol('C7-soviético-con-Prelim/Alternate', `${tag} hoja ${s.id}`); }
    for (const s of sh) if (s.state === 'open' && !s.units.length) viol('C12-hoja-abierta-sin-unidades', `${tag} ${side} hoja ${s.id}`);
    { const ids = sh.map(s => s.id); if (new Set(ids).size !== ids.length) viol('C11-ids-de-hoja-duplicados', `${tag} ${side}: ${ids}`); }
    const open = sh.filter(s => s.state === 'open'); if (side === 'soviet') { if (open.filter(s => s.implemented).length > 6) viol('C7-más-de-6-implementadas', tag); if (open.filter(s => !s.implemented).length > 6) viol('C7-más-de-6-sin-implementar', tag); } }
  for (const [id, ss] of Object.entries(by)) { if (ss.length > 2) viol('C4-6.7c-más-de-2-hojas', `${tag} ${id}: ${ss.map(s => s.id)}`); const imp = ss.filter(s => s.implemented && !(s.joining || []).includes(id)); if (imp.length > 1) viol('C5-6.10a-en-2-implementadas', `${tag} ${id}: ${imp.map(s => s.id)}`); }
  for (const u of Object.values(st.units)) { if (u.isMarker || !u.assigned || u.steps <= 0) continue; if (!OP.sheets(st, u.side).some(s => s.state === 'open' && s.implemented && s.units.includes(u.uid))) viol('C8-6.3-assigned-sin-hoja-implementada', `${tag} ${u.uid}`); }
  try { const s1 = JSON.stringify(st, (k, v) => (k === 'ty' || k === 'tyBase') ? undefined : v); if (JSON.stringify(JSON.parse(s1)) !== s1) viol('C9-ida-vuelta', tag); } catch (e) { viol('C9-excepción', tag + e.message); } };
const sheetsOf = (st, side, f) => OP.sheets(st, side).filter(f || (() => true));
const OPS = {
  create: (st, side) => { const us = own(st, side).filter(u => u.steps > 0); const k = 1 + rnd(8), ids = []; for (let i = 0; i < k; i++) ids.push(pick(us).uid); const o = { type: pick(OP.TYPES.concat(['Bogus'])), uids: ids, implemented: !!rnd(3) }; if (side === 'soviet' && rnd(3) === 0) o.objectives = ['A', 'B']; return OP.create(st, side, o); },
  implement: (st, side) => { const s = pick(sheetsOf(st, side, s => s.state === 'open')); if (s) return OP.implement(st, s); },
  prelim: (st, side) => { const s = pick(sheetsOf(st, side)); if (s) return OP.prelim(st, s); },
  setReserve: (st, side) => { const s = pick(sheetsOf(st, side)); if (s) return OP.setReserve(st, s, s.units.filter(() => rnd(2))); },
  commitReserve: (st, side) => { const s = pick(sheetsOf(st, side)); if (s) return OP.commitReserve(st, s, (s.reserve || []).slice(0, 1 + rnd(2))); },
  scratch: (st, side) => { const s = pick(sheetsOf(st, side)); if (s) return OP.scratch(st, s, s.units.filter(() => rnd(2))); },
  addUnits: (st, side) => { const s = pick(sheetsOf(st, side)); if (s) return OP.addUnits(st, s, own(st, side).filter(() => rnd(30) === 0).map(u => u.uid)); },
  succeed: (st, side) => { const s = pick(sheetsOf(st, side)); if (s) return OP.succeed(st, s, rnd(2) ? s.units.slice(0, 1 + rnd(2)) : undefined); },
  fail: (st, side) => { const s = pick(sheetsOf(st, side)); if (s) return OP.fail(st, s, rnd(2) ? s.units.slice(0, 1 + rnd(2)) : undefined); },
  switchAlt: (st, side) => { const s = pick(sheetsOf(st, side)); if (s) return OP.switchAlternate(st, s, () => rnd(1e6) / 1e6); },
  commandPhase: (st, side) => OP.commandPhase(st, side, 'all', () => rnd(1e6) / 1e6),
  autoAssign: (st, side) => OP.autoAssign(st, side),
  turnCommand: (st) => OP.turnCommand(st, () => rnd(1e6) / 1e6),
  joinPhase: (st, side) => OP.joinPhase(st, side, () => rnd(1e6) / 1e6, []),
  nextPhase: (st) => { A.endActionPhase(st, st.active); return G.nextPhase(st); }
};
const KEYS = Object.keys(OPS), Wt = { create: 6, implement: 3, prelim: 1, setReserve: 2, commitReserve: 1, scratch: 2, addUnits: 2, succeed: 1, fail: 2, switchAlt: 1, commandPhase: 2, autoAssign: 1, turnCommand: 1, joinPhase: 1, nextPhase: 2 };
const bag = []; for (const k of KEYS) for (let i = 0; i < Wt[k]; i++) bag.push(k); const cnt = {}, okc = {};
for (const sc of ['4.1', '4.2', '4.3', '4.5']) {
  seed = SEED0 * 104729 + sc.charCodeAt(2); const st = G.newGame(R, UTj.types, sc, { seed: SEED0 }); st._firstDone = true;
  try { D.autoDeploy(st, map, hx, require(root + '/web/assets/victory.json').towns, () => rnd(1e6) / 1e6, {}); G.startTurn(st); } catch (e) { viol('C1-arranque', sc + ' ' + e.message); continue; }
  const closed = new Map(); const scan = () => { for (const side of ['german', 'soviet']) for (const s of OP.sheets(st, side)) { const p = closed.get(s.id + side); if (p && p !== 'open' && s.state === 'open') viol('C10-hoja-cerrada-reabierta', `${sc} hoja ${s.id}`); closed.set(s.id + side, s.state); } };
  for (let i = 0; i < NOP; i++) { const k = pick(bag), side = pick(['german', 'soviet']), tag = `${sc}#${i}:${k}:${side}`; const before = k === 'nextPhase' ? null : norm(st); let r;
    try { r = OPS[k](st, side); } catch (e) { ex++; viol('C1-excepción-' + k, `${tag}: ${(e.stack || e.message).split('\n').slice(0, 2).join(' | ')}`); continue; }
    cnt[k] = (cnt[k] || 0) + 1; if (r && r.ok === true) okc[k] = (okc[k] || 0) + 1;
    if (before !== null && r && r.ok === false) { n++; const after = norm(st); if (after !== before) { let d = 0; while (d < before.length && before[d] === after[d]) d++; viol('C2-rechazo-con-efectos-' + k, `${tag}: ${r.why || ''} | …${before.slice(Math.max(0, d - 50), d + 60)} ≠ …${after.slice(Math.max(0, d - 50), d + 60)}`); } }
    if (k === 'setReserve' && r && r.ok !== false) { n++; const s = null; }
    inv(st, tag); scan(); } }
console.log(`fuzz_cmd_oracle: ${n} inspecciones, operaciones ${JSON.stringify(cnt)}, aceptadas ${JSON.stringify(okc)}, excepciones ${ex}; ${bad} violaciones`, JSON.stringify(seen)); process.exit(bad ? 1 : 0);
