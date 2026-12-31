// ORÁCULO DE EQUIVALENCIA DE REANUDACIÓN A NIVEL DE ACCIÓN (Ronda 96) — método nuevo: tras CADA acción aleatoria sobre una partida real se guarda la partida (serialize), se recarga (deserialize) y
// la SIGUIENTE acción —idéntica, con los mismos argumentos y la misma semilla de dados— se ejecuta sobre la copia recargada y sobre el original (en orden aleatorio). Exige:
//  Q1 mismo valor devuelto · Q2 misma excepción (o ninguna) · Q3 estado final idéntico (serialize) · Q4 el original no depende de nada fuera del guardado (cachés/estado de módulo/Math.random):
//  «guardar y cargar no cambia la partida» (GD'42: la partida debe poder pausarse y reanudarse sin alterar ninguna regla ni resultado).
// Cubre acciones del jugador (modo, mover, fuego de área/puntual, asalto, overrun, montar, desmontar, humo, brecha, SYR, mover pila, recuperar), artillería (AM.place/resolve), aviación (Y.place/resolve), fases y turnos.
const root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js'), A = require(root + '/web/src/engine/actions.js'), H = require(root + '/web/src/engine/hexmap.js'), D = require(root + '/web/src/engine/deploy.js'), AM = require(root + '/web/src/engine/artmission.js'), Y = require(root + '/web/src/engine/aircraft.js'), SV = require(root + '/web/src/ui/saves.js'), Cl = require(root + '/web/src/engine/clock.js');
const GD = require(root + '/web/assets/gd42_data.json'), R = require(root + '/web/assets/roster.json'), UTj = require(root + '/web/assets/unit_types.json'), hx = require(root + '/web/assets/hexes.json'), el = require(root + '/web/assets/elev.json');
const map = H.build(hx, el); const NOP = +process.argv[2] || 150, SEED0 = +process.argv[3] || 1; const types = UTj.types;
let n = 0, bad = 0, ex = 0; const seen = {}; const viol = (r, m) => { bad++; seen[r] = (seen[r] || 0) + 1; if (seen[r] <= 3) console.log('VIOL', r, m); };
let seed = SEED0; const rnd = k => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 12) % k; const pick = (a, r) => a[(r || rnd)(a.length)];
const mk = s => { let x = s >>> 0; return () => (x = (x * 1664525 + 1013904223) >>> 0) / 4294967296; };
G.initChoice = () => 'first'; const MR = Math.random; const live = st => Object.values(st.units).filter(u => !u.isMarker && u.hex && u.steps > 0);
const near = (st, u, k) => live(st).filter(e => e.side !== u.side && A.dist(map, u.hex, e.hex, 12) <= k);
const hexes = Object.keys(hx);
// cada acción recibe (st, uid, rr) donde rr es el generador local sembrado: todas las elecciones salen de rr
const ACT = {
  setMode: (st, u, rr) => A.setMode(st, u.uid, pick(['fire', 'move'], q => Math.floor(rr() * q)), undefined),
  move: (st, u, rr) => { const r = A.reach(st, map, u.uid) || {}; const hs = Object.keys(r); return A.move(st, map, u.uid, hs.length ? hs[Math.floor(rr() * hs.length)] : hexes[Math.floor(rr() * hexes.length)]); },
  fireArea: (st, u, rr) => { const e = near(st, u, 12); if (!e.length) return 'skip'; const t = e[Math.floor(rr() * e.length)]; const mates = live(st).filter(x => x.side === u.side && x.hex === u.hex); return A.fireArea(st, map, mates.slice(0, 1 + Math.floor(rr() * mates.length)).map(x => x.uid), t.hex, {}); },
  firePoint: (st, u, rr) => { const e = near(st, u, 12); if (!e.length) return 'skip'; const t = e[Math.floor(rr() * e.length)]; return A.firePoint(st, map, [u.uid], t.hex, [t.uid], {}); },
  assault: (st, u) => { const e = near(st, u, 1); if (!e.length) return 'skip'; const mates = live(st).filter(x => x.side === u.side && x.hex === u.hex); return A.assault(st, map, mates.map(x => x.uid), e[0].hex, {}); },
  overrun: (st, u, rr) => { const e = near(st, u, 1); if (!e.length) return 'skip'; const nb = Object.values(map.hexes[e[0].hex][5] || {}).filter(q => map.hexes[q]); return A.overrun(st, map, [u.uid], e[0].hex, nb.length ? nb[Math.floor(rr() * nb.length)] : e[0].hex, {}); },
  mount: (st, u, rr) => { const cs = live(st).filter(x => x.side === u.side && x.uid !== u.uid && (x.category === 'carrier' || x.category === 'vehicle')); if (!cs.length) return 'skip'; return A.mount(st, u.uid, cs[Math.floor(rr() * cs.length)].uid); },
  dismount: (st, u) => A.dismount(st, u.uid), recover: (st, u) => A.recoverStack(st, map, u.hex, u.side),
  smoke: (st, u, rr) => A.indirectSmoke(st, map, u.uid, hexes[Math.floor(rr() * hexes.length)], rr() < 0.5 ? 'Smoke' : 'Illum'),
  breach: (st, u) => A.breach(st, map, u.uid, u.hex, {}), syr: (st, u) => A.voluntarySYR(st, map, u.hex, u.side),
  moveStack: (st, u, rr) => { const m = live(st).filter(x => x.side === u.side && x.hex === u.hex && x.category === 'vehicle'); if (m.length < 2) return 'skip'; return A.moveStack(st, map, m.map(x => x.uid), hexes[Math.floor(rr() * hexes.length)], {}); },
  artPlace: (st, u, rr) => { if (!st.arty) return 'skip'; const names = Object.keys(st.arty.side[u.side].bats); if (!names.length) return 'skip'; const o = u; const nb = map.neighbors(o.hex); o.mode = 'fire'; return AM.place(st, map, { side: u.side, bats: [names[Math.floor(rr() * names.length)]], type: rr() < 0.7 ? 'HE' : 'Smoke', hex: nb[Math.floor(rr() * nb.length)].id, observer: o.uid }); },
  artResolve: (st) => st.arty ? AM.resolve(st, map, {}) : 'skip',
  airPlace: (st, u, rr) => { if (!st.air) return 'skip'; st.air.pool[u.side === 'german' ? 'german' : 'soviet'][u.side === 'german' ? 'Ju-87' : 'IL-2'] = 1; const e = near(st, u, 12); return Y.place(st, map, { side: u.side, type: u.side === 'german' ? 'Ju-87' : 'IL-2', hex: e.length ? e[0].hex : u.hex, mode: 'area' }); },
  airResolve: (st) => st.air ? Y.resolve(st, map, types, {}) : 'skip',
  endPhase: (st) => { A.endActionPhase(st, st.active); return G.nextPhase(st) === st ? 'ph' : 'ph'; },
};
const KEYS = Object.keys(ACT), W = { setMode: 3, move: 8, fireArea: 5, firePoint: 3, assault: 2, overrun: 1, mount: 1, dismount: 1, recover: 1, smoke: 1, breach: 1, syr: 1, moveStack: 1, artPlace: 2, artResolve: 2, airPlace: 1, airResolve: 1, endPhase: +process.env.EP || 2 };
const bag = []; for (const k of KEYS) for (let i = 0; i < W[k]; i++) bag.push(k);
const SS = require(root + '/web/src/engine/status.js');
const run = (st, k, uid, s1) => { A.bind(st); T.setRng(mk(s1)); Math.random = mk(s1 + 99991); let out, err = null; try { const u = st.units[uid]; out = ACT[k](st, u, mk(s1 + 7)); } catch (e) { err = String(e.message); } Math.random = MR; return { out: JSON.stringify(out === undefined ? null : out), err }; };
let cntOK = 0, cntSkip = 0;
for (const sc of ['4.1', '4.2', '4.3', '4.5']) {
  seed = SEED0 * 7919 + sc.charCodeAt(2); const st = G.newGame(R, types, sc, { seed: SEED0 }); st._firstDone = true; T.setRng(() => rnd(1e6) / 1e6);
  try { D.autoDeploy(st, map, hx, require(root + '/web/assets/victory.json').towns, () => rnd(1e6) / 1e6, {}); AM.init(st, GD); Y.init(st, GD, sc); G.startTurn(st); } catch (e) { viol('Q1-arranque', sc + e.message); continue; }
  A.bind(st); let lastT = null;
  for (let i = 0; i < NOP; i++) { const k = pick(bag), tag = `${sc}#${i}:${k}`; if (st.turn !== lastT) { lastT = st.turn; try { Y.startTurn(st, []); } catch (e) { } }
    const us = live(st); if (!us.length) break; const u = (st.active && rnd(4) ? pick(us.filter(x => x.side === st.active).concat(us.slice(0, 1))) : pick(us)); if (!rnd(6)) { const q = rnd(2); if (q) SS.suppress(st, u.hex, u.side); else SS.paralyze(st, u.hex, u.side); }
    const s1 = 1 + rnd(1e6), txt = SV.serialize(st), clone = SV.deserialize(txt, types), cloneFirst = !!rnd(2); let a, b;
    if (cloneFirst) { a = run(clone, k, u.uid, s1); b = run(st, k, u.uid, s1); } else { b = run(st, k, u.uid, s1); a = run(clone, k, u.uid, s1); }
    A.bind(st); n++;
    if (a.out === '"skip"') { cntSkip++; continue; } cntOK++;
    if (a.err !== b.err) viol('Q2-excepción-distinta', `${tag}: clon «${a.err}» vs original «${b.err}»`);
    else if (a.out !== b.out) viol('Q1-valor-distinto', `${tag}: clon ${a.out.slice(0, 200)} vs original ${b.out.slice(0, 200)}`);
    const canon = o => JSON.stringify(JSON.parse(SV.serialize(o)), (k, v) => (v && typeof v === 'object' && !Array.isArray(v)) ? Object.fromEntries(Object.keys(v).sort().map(q => [q, v[q]])) : v); const x = canon(clone), y = canon(st); n++; if (x !== y) { let d = 0; while (d < x.length && x[d] === y[d]) d++; viol('Q3-estado-distinto-' + k, `${tag} (${cloneFirst ? 'clon' : 'orig'} primero) pos ${d}: clon «${x.slice(Math.max(0, d - 70), d + 70)}» vs orig «${y.slice(Math.max(0, d - 70), d + 70)}»`); }
    if (a.err) ex++; } }
console.log(`fuzz_resume_oracle: ${n} comparaciones (${cntOK} acciones ejecutadas, ${cntSkip} omitidas por precondición; ${ex} con excepción idéntica); ${bad} violaciones`, JSON.stringify(seen)); process.exit(bad ? 1 : 0);
