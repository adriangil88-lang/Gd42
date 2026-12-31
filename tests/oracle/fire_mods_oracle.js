// ORÁCULO estático de modificadores «otros» de la Fire Table (Ronda 57), uno a uno, sobre A.fireArea0 / A.firePoint reales.
// Esperados escritos a mano desde la tabla «Other Modifiers» (TCS 4.02 p.3) + 19.3b (Smoke Barrage) + 26.1/26.2 (reloj/iluminación) + 24.x/11.4 (zonas).
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types;
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, tabla ${JSON.stringify(exp)}`); };
const mk = (uid, side, hex, key, steps, extra) => Object.assign({ uid, side, hex, steps, stepsMax: Math.max(steps, UT[key].steps || 4), mode: 'fire', ty: UT[key], category: UT[key].category, group: /81mm/.test(key) ? 'Mtr' : undefined, status: {}, battalion: 'X', type: key }, extra || {});
const nb = h => Object.values(hx[h][5]).filter(q => hx[q]), clear = h => hx[h][2] === 'clear' && !Object.values(hx[h][3] || {}).some(f => f.includes('river'));
const c0 = Object.keys(hx).find(h => h[0] === 'W' && clear(h) && nb(h).length === 6 && nb(h).every(q => clear(q) && nb(q).length === 6 && nb(q).every(clear)));
const N = hx[c0][5].N, NE = hx[c0][5].NE, S2 = hx[c0][5].S;
const inf = 'de_inf_d3_f5', sinfK = Object.keys(UT).find(k => /^su_/.test(k) && UT[k].category === 'infantry'), t34 = 'su_t34_3';
const R = { rollF: 33, rollM: 11, noSfaLimit: true };
// escenario base: alemán en N (rango 1) dispara a ruso en c0; mod = (st, firer, target) => cambia el estado
const other = (turn, mod, o) => { const f = mk('f', 'german', N, inf, 3), t = mk('t', 'soviet', c0, sinfK, 3); const st = { turn, day: 1, phase: 'action1', active: 'german', snow: false, units: { f, t }, arty: { illum: {}, cont: [] }, smoke: {}, mines: {}, log: [], scenario: '4.1', command: false, sfaHex: {}, overwatch: false };
  if (mod) mod(st, f, t); const r = A.fireArea0(st, map, ['f'], c0, Object.assign({}, R, o || {})); return r && r.ok ? r.shifts.other : 'sin disparo'; };
const day = '1000';
eq('base', other(day), 0, 'día, sin modificadores');
// --- Smoke (−1, «Both»): hex objetivo / hex del firer / adyacente a Smoke Barrage (19.3b) / normal adyacente no cuenta
eq('Smoke', other(day, st => { st.smoke[c0] = [{ kind: 'normal', level: 1, owner: 'german', turn: day }]; }), -1, 'humo en el hex objetivo');
eq('Smoke', other(day, st => { st.smoke[N] = [{ kind: 'normal', level: 1, owner: 'german', turn: day }]; }), -1, 'humo en el hex del firer');
eq('Smoke', other(day, st => { st.smoke[NE] = [{ kind: 'barrage', level: 2, owner: 'german', turn: day }]; }), -1, '19.3b: adyacente a Smoke Barrage = humo');
eq('Smoke', other(day, st => { st.smoke[NE] = [{ kind: 'normal', level: 1, owner: 'german', turn: day }]; }), 0, 'humo normal adyacente: sin efecto');
eq('Smoke', other(day, st => { st.smoke[c0] = [{ kind: 'normal', level: 1 }, { kind: 'barrage', level: 2 }]; }), -1, '19.1a: varios marcadores, sin efecto adicional');
// --- Arty Attack Zone (−2, «Both»): Battery = 1 hex; Battalion (varios Bats o Bat de tipo battalion) = hex + 6 adyacentes (tabla de tamaños); Rocket = 1 hex
const zst = cont => ({ turn: day, units: {}, arty: { illum: {}, cont, side: { german: { bats: { b1: { kind: 'battery' }, b2: { kind: 'battery' } } }, soviet: { bats: { s1: { kind: 'battalion' }, r1: { kind: 'rocket' } } } } }, smoke: {} });
const zone = (cont, hex, userHex) => A.zoneSmoke(zst(cont), map, [mk('f', 'german', userHex || N, inf, 3)], hex).az;
eq('Zona', zone([{ side: 'german', bats: ['b1'], hex: c0 }], c0), true, 'objetivo en la Zona (batería)');
eq('Zona', zone([{ side: 'german', bats: ['b1'], hex: N }], c0), true, 'firer en la Zona');
eq('Zona', zone([{ side: 'german', bats: ['b1'], hex: NE }], c0), false, 'batería en hex adyacente: zona de 1 hex');
eq('Zona', zone([{ side: 'german', bats: ['b1', 'b2'], hex: NE }], c0), true, 'batallón (2 baterías): el objetivo adyacente está en la Zona (7 hexes)');
eq('Zona', zone([{ side: 'soviet', bats: ['s1'], hex: NE }], c0), true, 'batallón soviético de 1 unidad (kind battalion): 7 hexes');
eq('Zona', zone([{ side: 'soviet', bats: ['r1'], hex: NE, type: 'Rocket' }], c0), false, 'Rocket: sólo su hex');
eq('Zona', zone([{ side: 'german', bats: ['b1', 'b2'], hex: S2 }], c0), true, 'batallón centrado en S2 incluye c0');
eq('Zona', zone([], c0), false, 'sin misiones continuas');
eq('Zona', other(day, st => { st.arty = zst([{ side: 'german', bats: ['b1'], hex: c0 }]).arty; }, { rollF: 11 }), -2, 'Fire Table: objetivo en Zona = −2 (tirada 11: sin SYR)');
eq('Zona', other(day, st => { st.arty = zst([{ side: 'german', bats: ['b1', 'b2'], hex: NE }]).arty; }, { rollF: 11 }), -2, 'Fire Table: batallón adyacente = −2');
eq('Zona', other(day, st => { st.arty = zst([{ side: 'german', bats: ['b1'], hex: NE }]).arty; }, { rollF: 11 }), 0, 'Fire Table: batería adyacente = 0');
// --- Reloj (26.x): Night −2; Night+Illuminated −1; Twilight −1; Dawn/Dusk/Day 0
for (const [t, exp, w] of [['0100', -2, 'Night 0100'], ['0500', -2, 'Night 0500'], ['1700', -2, 'Night 1700'], ['2400', -2, 'Night 2400'], ['0600', -1, 'Twilight 0600'], ['1600', -1, 'Twilight 1600'], ['0700', 0, 'Dawn 0700'], ['1500', 0, 'Dusk 1500'], ['0720', 0, 'Day 0720'], ['1440', 0, 'Day 1440']]) eq('Reloj', other(t), exp, w);
eq('Iluminación', other('1900', st => { st.arty.illum = { [c0]: { r: 5 } }; }), -1, 'Night + hex iluminado (Illum a 0)');
eq('Iluminación', other('1900', st => { st.arty.illum = { [S2]: { r: 5 } }; }), -1, 'Illum a 1 hex (radio 5)');
eq('Iluminación', other('1900', st => { st.arty.illum = { [c0]: { r: 5 } }; st.smoke[c0] = [{ kind: 'normal', level: 1 }]; }), -2, 'Night iluminado + Smoke = −1 −1');
eq('Iluminación', other(day, st => { st.arty.illum = { [c0]: { r: 5 } }; }), 0, 'Illum de día no cuenta');
// --- Target: Road moving +2; All Suppressed/Paralyzed −2 salvo rango 0; P-2+ −2 (sólo Low-Trajectory Area)
eq('Road', other(day, (st, f, t) => { t.status.roadMoving = true; }), 2, 'objetivo moviéndose por carretera');
eq('AllSupp', other(day, (st, f, t) => { t.status.suppressed = true; }), -2, 'todos los objetivos Suppressed');
eq('AllSupp', other(day, (st, f, t) => { t.status.paralyzed = true; }), -2, 'todos Paralyzed');
eq('AllSupp', other(day, (st, f, t) => { t.status.suppressed = true; const t2 = mk('t2', 'soviet', c0, sinfK, 2); st.units.t2 = t2; }), 0, 'sólo uno de dos Suppressed: sin modificador');
eq('AllSupp', other(day, (st, f, t) => { t.status.suppressed = true; f.hex = c0; }), 0, 'rango 0: «Not at range 0» (nota 3)');
eq('P2+', other(day, (st, f, t) => { st.units.v = mk('v', 'soviet', c0, t34, 1); }), -2, 'T-34 (P-4) en el hex, firers de Baja Trayectoria');
// --- Firer: cualquier firer Suppressed/Paralyzed −2
eq('FirerSupp', other(day, (st, f) => { f.status.suppressed = true; }), -2, 'firer Suppressed');
eq('FirerSupp', other(day, (st, f) => { f.status.paralyzed = true; }), 'sin disparo', 'firer Paralyzed no puede disparar (17.5)');
// --- combinaciones: la suma es exacta
eq('Suma', other('1900', st => { st.smoke[c0] = [{ kind: 'normal', level: 1 }]; }), -3, 'Night −2, Smoke −1');
eq('Suma', other('1900', (st, f, t) => { st.smoke[c0] = [{ kind: 'normal', level: 1 }]; t.status.roadMoving = true; f.status.suppressed = true; }), -3, 'Night −2, Smoke −1, Road +2, Firer Supp −2');
console.log('fire_mods_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
