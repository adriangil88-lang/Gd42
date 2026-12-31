// BR TEM nota (1): «Units crossing a river are assumed to be in Billiard Table terrain if fired on because of a movement-based OW trigger.»
// Obligatorio (no es opción 15.2c del que dispara) y solo en río: el arroyo (stream) y el movimiento sin río no lo activan.
const cp = require('child_process'), fs = require('fs');
const T = require('../../web/src/engine/tables.js'); T.load(require('../../web/assets/games/br/tables.json'));
const A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js'), CL = require('../../web/src/engine/clock.js');
const hx = require('../../web/assets/games/br/hexes.json'), el = require('../../web/assets/games/br/elev.json'), UT = require('../../web/assets/games/br/unit_types.json').types;
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
CL.config('br'); const map = H.build(hx, el);
const mk = (uid, side, hex, key, steps, extra) => Object.assign({ uid, side, hex, steps, stepsMax: steps, mode: 'fire', ty: UT[key], category: UT[key].category, status: {}, battalion: 'X', type: key }, extra || {});
const mkSt = us => { const o = {}; for (const u of us) o[u.uid] = u; return { turn: '1000', day: 1, phase: 'action1', active: 'german', snow: false, units: o, arty: { illum: {}, cont: [], side: { german: { bats: {} }, soviet: { bats: {} } } }, smoke: {}, mines: {}, log: [], scenario: '5.2', command: false, sfaHex: {}, overwatch: {}, bridges: {} }; };
T.setRng(() => 0);
const jp = 'jp_plt_fp5_m2', us = 'us_plt_fp4_m1';
// Pares a→b con río (sin arroyo) y b selva; firer vecino de b (no vecino de a, para no depender de LOS a 'from')
const feat = (a, b) => { for (const [d, f] of Object.entries(hx[a][3])) if (hx[a][5][d] === b) return f; return []; };
let sample = null; for (const a of Object.keys(hx)) { for (const [d, f] of Object.entries(hx[a][3])) { if (!f.includes('river') || f.includes('stream')) continue; const b = hx[a][5][d]; if (!b || hx[b][2] !== 'woods') continue; const f2 = Object.values(hx[b][5]).find(q => hx[q] && q !== a && !Object.values(hx[a][5]).includes(q)); if (f2) { sample = { a, b, f: f2 }; break; } } if (sample) break; }
chk('hay un par a→b con río y selva', !!sample);
const run = (cfg, from, to, fx, hook) => { CL.config(cfg); const st = mkSt([mk('m', 'german', to, jp, 3, { mode: 'move' }), mk('f', 'soviet', fx, us, 3)]); let seen = null; const orig = A.fireArea; A.fireArea = function (s, m, ids, hex, o) { seen = A.terrOf(s, m, hex); return orig.apply(this, arguments); }; A.owChoose = null; A.owGate = null; A.owHexside = hook; let r; try { r = A.owCycle(st, map, 'german', to, 'move', { from, movedUid: 'm' }); } finally { A.fireArea = orig; A.owHexside = null; } return { r, seen }; };
const a = run('br', sample.a, sample.b, sample.f, () => false);
chk('BR, cruce de río por Overwatch de movimiento ⇒ terreno Billiard Table aunque el hex sea selva y el tirador «no quiera» (obligatorio)', a.seen === 'Billiard Table');
chk('el informe de fuego marca el lado: r.hexside = Billiard Table', a.r && a.r.hexside === 'Billiard Table');
// Sin río ⇒ terreno del hex (Partly Protective)
const nr = (() => { for (const a2 of Object.keys(hx)) for (const [d, b] of Object.entries(hx[a2][5])) { if (!hx[b] || hx[b][2] !== 'woods' || hx[a2][2] !== 'woods') continue; const f = (hx[a2][3] || {})[d] || []; if (f.length) continue; const f2 = Object.values(hx[b][5]).find(q => hx[q] && q !== a2 && !Object.values(hx[a2][5]).includes(q) && !(Object.values(hx[q][3] || {}).flat().length)); if (f2 && !Object.values(hx[b][3] || {}).flat().length) return { a: a2, b, f: f2 }; } return null; })();
chk('hay un par sin accidente de lado', !!nr);
const b = run('br', nr.a, nr.b, nr.f, () => false); chk('BR sin río ⇒ terreno del hex entrado (Partly Protective)', b.seen === 'Partly Protective');
// Arroyo ⇒ no activa la nota (stream = Open en TEC; el hex es selva Partly Protective; opción 15.2c del que dispara, aquí rechazada)
const st2 = (() => { for (const a2 of Object.keys(hx)) for (const [d, f] of Object.entries(hx[a2][3])) { if (!f.includes('stream') || f.includes('river')) continue; const b2 = hx[a2][5][d]; if (!b2 || hx[b2][2] !== 'woods') continue; const f2 = Object.values(hx[b2][5]).find(q => hx[q] && q !== a2 && !Object.values(hx[a2][5]).includes(q)); if (f2) return { a: a2, b: b2, f: f2 }; } return null; })();
if (st2) { const c = run('br', st2.a, st2.b, st2.f, () => false); chk('arroyo rechazado por el tirador ⇒ no es Billiard (sin nota (1))', c.seen === 'Partly Protective'); } else chk('(sin par con arroyo)', true);
// La regla es de BR: con la configuración de GD'42 el río sigue siendo opción 15.2c (rechazada ⇒ terreno del hex)
const g = run('gd42', sample.a, sample.b, sample.f, () => false); chk('GD\'42 (no BR): río sin obligación', g.seen !== 'Billiard Table');
// Y aceptándola, se aplica
const common = Object.values(hx[sample.b][5]).find(q => hx[q] && Object.values(hx[sample.a][5]).includes(q)); const g2 = run('gd42', sample.a, sample.b, common, () => true); chk('GD\'42 aceptando la opción 15.2c (tirador adyacente a ambos hexes) ⇒ Billiard Table', g2.seen === 'Billiard Table');
// Mutación: si no fuera obligatorio, el oráculo lo vería (rechazo del tirador ⇒ terreno del hex)
CL.config('gd42'); const m = run('gd42', sample.a, sample.b, sample.f, () => false); chk('mutación: sin la regla de BR el rechazo da terreno del hex (el test distingue)', m.seen !== a.seen);
CL.config('br');
console.log('LEDGER RV: el «asumido» de la nota (1) se aplica a TODO el fuego Overwatch provocado por el movimiento a través del lado de río (incluida la Return Fire, que usa kind=fire y no se ve afectada); no hay texto en el libro BR (el texto de 15.2c es del TCS 4.0 usado en rondas anteriores, no está en games_src); la nota está en la imagen BR_TEM_Tables.png (leída a ojo).');
console.log('br_river_ow_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
