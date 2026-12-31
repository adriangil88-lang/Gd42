// ORÁCULO METAMÓRFICO DE FUEGO (Ronda 87): propiedades de FIRE.area / FIRE.point (9.0–12.0) que deben cumplirse SIEMPRE, con el motor real y sin recalcular el resultado esperado.
//  A1 más fuerza de fuego nunca baja la columna;  A2 más cerca nunca baja la columna (por clase);  A3 terreno Billiard≥Open≥Partly≥Protective y postura Move≥Fire≥Dug In;  A4 objetivo no spotted nunca sube la columna respecto a spotted;
//  A5 más pasos en el hex objetivo nunca baja la columna;  A6 penalizadores (noche, humo, zona de artillería, tirador suprimido, objetivo todo suprimido, P-2+) nunca suben y bonificadores (movimiento por carretera, fuego cruzado) nunca bajan;
//  A7 contabilidad: net = suma de desplazamientos, col = recorte(base+net, 0..19), fuera de tabla ⇒ No Effect, morale ⇔ resultado ≠ No Effect, pasos = los del resultado;  A8 gravedad no decreciente con la tirada a igual escenario;
//  P1 más pasos P nunca baja la columna;  P2 mayor diferencial nunca baja la columna y -5 o peor no se permite (y todo lo peor tampoco);  P3 alcance Close ≥ Nominal ≥ Long;  P4 mismos A3/A4/A6 en fuego puntual;  P5 pointColumnForSteps: monotona, la columna más baja cuya etiqueta contiene n, ningún n≥1 sin columna;
//  L1 areaLossSplit: reparte exactamente n, primer paso 1, defensor ≥ atacante y diferencia ≤1.
// Potencia: cada propiedad con ≥ N cambios estrictos de columna.
const T = require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json')), F = require('../../web/src/engine/fire.js');
let seed = 87; const rnd = n => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 12) % n, pick = a => a[rnd(a.length)]; let n = 0, bad = 0; const chk = (r, ok, m) => { n++; if (!ok) { bad++; if (bad < 14) console.log('VIOL', r, m); } };
const ps = {}; const pw = (k, c) => { if (c) ps[k] = (ps[k] || 0) + 1; };
const TER = ['Billiard Table', 'Open', 'Partly Protective', 'Protective'], POS = ['Move', 'Fire', 'Dug In'], CLS = ['inf', 'low', 'high', 'mortar'];
const sev = r => r === 'No Effect' ? 0 : r === 'Morale Check' ? 1 : 1 + +/^-(\d)/.exec(r)[1];
const rf = () => { const c = pick(CLS); return { cls: c, strength: rnd(40), steps: 1 + rnd(8), range: rnd(12) }; };
const scen = () => { const fs = Array.from({ length: 1 + rnd(3) }, rf); return { fs, tg: { terrain: pick(TER), posture: pick(POS), steps: 1 + rnd(22), spotted: !!rnd(2), artyOrMortar: !rnd(4) }, mods: {} }; };
const A = (s, o = {}) => F.area(o.fs || s.fs, o.tg || s.tg, o.mods || s.mods, o.roll == null ? 55 : o.roll);
const eff = r => r.col + (r.offTable ? r.shifts.net + r.baseCol - r.col : 0); // columna sin recortar por abajo (fuera de tabla = valor negativo)
const raw = r => r.baseCol + r.shifts.net;
for (let i = 0; i < 3000; i++) { const s = scen(), r0 = A(s);
  // A7 contabilidad
  chk('A7-net', r0.shifts.net === r0.shifts.terrain + r0.shifts.range + r0.shifts.stacking + r0.shifts.other, JSON.stringify(r0.shifts));
  chk('A7-col', r0.col === Math.max(0, Math.min(19, raw(r0))), `base ${r0.baseCol} net ${r0.shifts.net} col ${r0.col}`); chk('A7-fuera', !r0.offTable || (raw(r0) < 0 && r0.result === 'No Effect' && r0.steps === 0 && !r0.morale), JSON.stringify(r0));
  if (!r0.offTable) { chk('A7-morale', r0.morale === (r0.result !== 'No Effect'), r0.result); chk('A7-pasos', r0.steps === (sev(r0.result) >= 2 ? sev(r0.result) - 1 : 0), `${r0.result}/${r0.steps}`); }
  // A1 fuerza
  const s1 = { ...s, fs: s.fs.map((f, k) => k ? f : { ...f, strength: f.strength + 1 + rnd(30) }) }, r1 = A(s1); chk('A1-fuerza', raw(r1) >= raw(r0), `${raw(r0)}→${raw(r1)}`); pw('A1', raw(r1) > raw(r0));
  // A2 alcance (más cerca)
  const k = rnd(s.fs.length), nr = Math.max(0, s.fs[k].range - 1 - rnd(3)), s2 = { ...s, fs: s.fs.map((f, j) => j === k ? { ...f, range: nr } : f) }, r2 = A(s2); chk('A2-alcance', r2.shifts.range >= r0.shifts.range && raw(r2) >= raw(r0) - (r2.strength !== r0.strength ? 99 : 0), `rango ${s.fs[k].range}→${nr}: ${r0.shifts.range}→${r2.shifts.range}`); pw('A2', r2.shifts.range > r0.shifts.range);
  // A3 terreno/postura (mejor para el atacante = índice menor)
  const ti = TER.indexOf(s.tg.terrain), pi = POS.indexOf(s.tg.posture);
  if (ti > 0) { const r = A(s, { tg: { ...s.tg, terrain: TER[ti - 1] } }); chk('A3-terreno', r.shifts.terrain >= r0.shifts.terrain, `${TER[ti - 1]} vs ${s.tg.terrain}`); pw('A3t', r.shifts.terrain > r0.shifts.terrain); }
  if (pi > 0) { const r = A(s, { tg: { ...s.tg, posture: POS[pi - 1] } }); chk('A3-postura', r.shifts.terrain >= r0.shifts.terrain, `${POS[pi - 1]} vs ${s.tg.posture}`); pw('A3p', r.shifts.terrain > r0.shifts.terrain); }
  // A4 spotted
  const rsp = A(s, { tg: { ...s.tg, spotted: true } }), rus = A(s, { tg: { ...s.tg, spotted: false } }); chk('A4-spotted', rsp.shifts.terrain >= rus.shifts.terrain, `${rsp.shifts.terrain} < ${rus.shifts.terrain}`); pw('A4', rsp.shifts.terrain > rus.shifts.terrain);
  // A5 pasos del objetivo
  const r5 = A(s, { tg: { ...s.tg, steps: s.tg.steps + 1 + rnd(8) } }); chk('A5-pasos', r5.shifts.stacking >= r0.shifts.stacking, `${s.tg.steps}: ${r0.shifts.stacking}→${r5.shifts.stacking}`); pw('A5', r5.shifts.stacking > r0.shifts.stacking);
  // A6 modificadores
  for (const m of ['night', 'smoke', 'artyZone', 'firerSuppressed', 'allSuppressed', 'p2plus', 'twilight', 'illuminated']) { const r = A(s, { mods: { ...s.mods, [m]: true } }); chk('A6-penaliza-' + m, r.shifts.other <= r0.shifts.other && raw(r) <= raw(r0), `${m}: ${r0.shifts.other}→${r.shifts.other}`); pw('A6-' + m, r.shifts.other < r0.shifts.other); }
  for (const m of ['roadMoving', 'crossFire']) { const r = A(s, { mods: { ...s.mods, [m]: true } }); chk('A6-bonifica-' + m, r.shifts.other >= r0.shifts.other && raw(r) >= raw(r0), `${m}`); pw('A6-' + m, r.shifts.other > r0.shifts.other); }
  { const ra = A(s, { mods: { night: true, smoke: true, artyZone: true, artillery: true } }); chk('A6-artillería-ignora-noche/humo/zona', ra.shifts.other === 0 || ra.shifts.other === (s.mods.roadMoving ? 2 : 0), `${ra.shifts.other}`); }
  // A8 tirada
  let prevS = -1; for (const roll of [11, 16, 24, 31, 36, 42, 46, 51, 56, 61, 66]) { const r = A(s, { roll }); chk('A8-tirada', sev(r.result) >= prevS, `roll ${roll}: ${r.result}`); if (sev(r.result) > prevS && prevS >= 0) pw('A8', true); prevS = sev(r.result); } }
// ---- Fuego puntual ----
const tg = () => ({ terrain: pick(TER), posture: pick(POS), spotted: !!rnd(2) }), P = (st, dm, df, t, rc, mods, roll = 55) => F.point(st, dm, df, t, rc, mods || {}, roll), RC = ['Close', 'Nominal', 'Long'];
for (let i = 0; i < 2000; i++) { const st = 1 + rnd(30), sm = 1 + rnd(12), df = rnd(8), t = tg(), rc = pick(RC), r0 = P(st, sm, df, t, rc);
  if (r0.allowed) { chk('P-net', r0.shifts.net === r0.shifts.differential + r0.shifts.terrain + r0.shifts.range + r0.shifts.other, JSON.stringify(r0.shifts)); chk('P-col', r0.col === Math.max(0, Math.min(19, r0.baseCol + r0.shifts.net)), JSON.stringify(r0)); chk('P-muertes', r0.kills === (sev(r0.result) >= 2 ? sev(r0.result) - 1 : 0), `${r0.result}/${r0.kills}`); }
  const r1 = P(st + 1 + rnd(5), sm, df, t, rc); if (r0.allowed && r1.allowed) { chk('P1-pasos', r1.baseCol >= r0.baseCol, `${r0.baseCol}→${r1.baseCol}`); pw('P1', r1.baseCol > r0.baseCol); }
  const r2 = P(st, sm + 1, df, t, rc); chk('P2-diferencial', (r0.allowed ? r2.allowed : true) && (!r0.allowed || r2.shifts.differential >= r0.shifts.differential), 'dif'); if (r0.allowed) pw('P2', r2.shifts.differential > r0.shifts.differential); if (!r0.allowed) pw('P2-no-permitido', true);
  const ri = RC.indexOf(rc); if (ri > 0 && r0.allowed) { const r = P(st, sm, df, t, RC[ri - 1]); chk('P3-alcance', r.shifts.range >= r0.shifts.range, `${RC[ri - 1]} vs ${rc}`); pw('P3', r.shifts.range > r0.shifts.range); }
  if (r0.allowed) { const ti = TER.indexOf(t.terrain); if (ti > 0) { const r = P(st, sm, df, { ...t, terrain: TER[ti - 1] }, rc); chk('P4-terreno', r.shifts.terrain >= r0.shifts.terrain, 'terr'); pw('P4t', r.shifts.terrain > r0.shifts.terrain); }
    const a = P(st, sm, df, { ...t, spotted: true }, rc), b = P(st, sm, df, { ...t, spotted: false }, rc); chk('P4-spotted', a.shifts.terrain >= b.shifts.terrain, 'spot'); pw('P4s', a.shifts.terrain > b.shifts.terrain);
    for (const m of ['night', 'smoke', 'artyZone', 'firerSuppressed', 'allSuppressed']) { const r = P(st, sm, df, t, rc, { [m]: true }); chk('P4-penaliza-' + m, r.shifts.other < r0.shifts.other, m); } for (const m of ['roadMoving', 'crossFire']) { const r = P(st, sm, df, t, rc, { [m]: true }); chk('P4-bonifica-' + m, r.shifts.other > r0.shifts.other, m); } } }
// P2: -5 o peor no permitido; todo lo peor tampoco
for (let d = -12; d <= 12; d++) { const sm = d >= 0 ? 1 + d : 1, df = d >= 0 ? 1 : 1 - d, r = P(5, sm, df, { terrain: 'Open', posture: 'Fire', spotted: true }, 'Nominal'); chk('P2-umbral', r.allowed === (sm - df >= -4), `diferencial ${sm - df} permitido=${r.allowed}`); pw('P2-no-permitido', !r.allowed); }
// P5 pointColumnForSteps
{ const cols = T.data.fire_table.columns, lab = T.data.fire_table.p_fire_steps_label_by_column; let pv = -1; for (let k = 1; k <= 40; k++) { const c = F.pointColumnForSteps(k); chk('P5-existe', c >= 0 && c < 20, `n=${k}→${c}`); chk('P5-monótona', c >= pv, `n=${k}: ${pv}→${c}`); if (c > pv) pw('P5', true); pv = c; const l = lab[cols[c]], m = /^(\d+)(?:-(\d+))?(\+)?$/.exec(l), lo = +m[1], hi = m[3] ? Infinity : m[2] ? +m[2] : lo; chk('P5-etiqueta-contiene', k >= lo && k <= hi, `n=${k} col ${cols[c]} etiqueta ${l}`); chk('P5-más-baja', !cols.slice(0, c).some(x => { const l2 = lab[x]; if (!l2) return false; const m2 = /^(\d+)(?:-(\d+))?(\+)?$/.exec(l2), a = +m2[1], b = m2[3] ? Infinity : m2[2] ? +m2[2] : a; return k >= a && k <= b; }), `n=${k}`); }
  let thrown = false; try { F.pointColumnForSteps(0); } catch (e) { thrown = true; } chk('P5-0-pasos', F.pointColumnForSteps(0) < 0 || thrown, '0 pasos'); }
// L1 reparto de pérdidas
for (let k = 0; k <= 60; k++) { const s = F.areaLossSplit(k); chk('L1-suma', s.first + s.defender + s.attacker === k, `n=${k}: ${JSON.stringify(s)}`); if (k > 0) { chk('L1-primero', s.first === 1, `n=${k}`); chk('L1-def≥atq', s.defender >= s.attacker && s.defender - s.attacker <= 1, `n=${k}: ${JSON.stringify(s)}`); } else chk('L1-cero', s.first === 0 && s.defender === 0 && s.attacker === 0, 'n=0'); }
// ---- Aditividad y descomposición (valores de la tabla 'other_modifiers' leídos de los datos, no del motor) ----
{ const OM = T.data.other_modifiers, val = (side, w) => OM[side].find(x => x.when === w).mod, base = { terrain: 'Open', posture: 'Fire', steps: 5, spotted: true }, one = { cls: 'inf', strength: 10, steps: 4, range: 3 };
  const oth = (mods, fs = [one]) => F.area(fs, base, mods, 55).shifts.other;
  const EXP = { night: val('target', 'Night'), illuminated: val('target', 'Illuminated or Twilight'), twilight: val('target', 'Illuminated or Twilight'), roadMoving: val('target', 'Road moving'), allSuppressed: val('target', 'All Suppressed or Paralyzed'), p2plus: val('target', 'P-2+ target in hex'), firerSuppressed: val('firer', 'Any Suppressed or Paralyzed'), crossFire: val('firer', 'Cross fire [11.4]'), artyZone: val('both', 'Arty Attack Zone'), smoke: val('both', 'Smoke') };
  for (const [m, e] of Object.entries(EXP)) { chk('ADD-valor-' + m, oth({ [m]: true }) === e, `${m}: motor ${oth({ [m]: true })} vs tabla ${e}`); chk('ADD-valor-punto-' + m, F.point(5, 5, 5, { terrain: 'Open', posture: 'Fire', spotted: true }, 'Nominal', { [m]: true }, 55).shifts.other === (m === 'p2plus' ? 0 : e), `punto ${m} (p2plus: nota 4, sólo Area Fire de trayectoria baja)`); }
  const all = Object.keys(EXP).filter(m => m !== 'twilight'); chk('ADD-suma', oth(Object.fromEntries(all.map(m => [m, true]))) === all.reduce((a, m) => a + EXP[m], 0) - (0), 'todos a la vez = suma de la tabla');
  chk('ADD-artillería', oth({ night: true, smoke: true, artyZone: true, illuminated: true, artillery: true }) === 0 && oth({ roadMoving: true, crossFire: true, artillery: true }) === EXP.roadMoving + EXP.crossFire, 'artillería ignora noche/humo/zona (nota 1)');
  chk('ADD-allSuppressed-rango0', oth({ allSuppressed: true }, [{ ...one, range: 0 }]) === 0 && oth({ allSuppressed: true }, [{ ...one, range: 0 }, { ...one, range: 1 }]) === EXP.allSuppressed, 'nota 3: no a alcance 0');
  chk('ADD-p2plus-sólo-trayectoria-baja', oth({ p2plus: true }, [{ ...one, cls: 'mortar' }]) === 0 && oth({ p2plus: true }, [{ ...one, cls: 'high' }]) === 0 && oth({ p2plus: true }, [{ ...one, cls: 'low' }]) === EXP.p2plus, 'nota 4');
  // alcance: el grupo recibe el mínimo de los individuales (11.3c, el que más favorece al defensor)
  for (let i = 0; i < 400; i++) { const fs = Array.from({ length: 2 + rnd(3) }, rf), g = F.area(fs, base, {}, 55).shifts.range, ind = fs.map(f => F.area([f], base, {}, 55).shifts.range); chk('ADD-alcance-mínimo', g === Math.min(...ind), `grupo ${g} vs individuales ${ind}`); pw('ADD-alc', new Set(ind).size > 1); }
  // fuerza: alcance 0 suma pasos; alcance 1 suma ½ de pasos (11.3d); redondeo único (1.4)
  for (let st = 1; st <= 12; st++) for (const k of [0, 3, 10, 25]) { const f = r => F.area([{ cls: 'inf', strength: k, steps: st, range: r }], base, {}, 55).strength; chk('ADD-r0', f(0) === f(2) + st, `pasos ${st}: ${f(0)} vs ${f(2)}`); chk('ADD-r1', f(1) === Math.floor(f(2) + st / 2 + 0.5), `pasos ${st}: ${f(1)} vs ${f(2)}+${st}/2`); pw('ADD-fz', f(1) > f(2)); }
  { const f = (r, c) => F.area([{ cls: c, strength: 7, steps: 6, range: r }], base, {}, 55).strength; for (const c of ['low', 'high', 'mortar']) chk('ADD-sólo-infantería-suma-pasos-' + c, f(0, c) === 7 && f(1, c) === 7, c); }
  // varios tiradores: redondeo una sola vez (½ + ½ = 1)
  chk('ADD-redondeo-único', F.area([{ cls: 'inf', strength: 0, steps: 1, range: 1 }, { cls: 'inf', strength: 0, steps: 1, range: 1 }], base, {}, 55).strength === 1 && F.area([{ cls: 'inf', strength: 0, steps: 1, range: 1 }], base, {}, 55).strength === 1, '1.4'); }
const MIN = { A1: 100, A2: 100, A3t: 50, A3p: 50, A4: 50, A5: 50, 'A6-night': 100, 'A6-smoke': 100, 'A6-artyZone': 100, 'A6-firerSuppressed': 100, 'A6-p2plus': 20, 'A6-roadMoving': 100, 'A6-crossFire': 100, A8: 100, P1: 100, P2: 100, 'P2-no-permitido': 20, P3: 100, P4t: 50, P4s: 50, P5: 5, 'ADD-alc': 50, 'ADD-fz': 20 };
for (const [k, v] of Object.entries(MIN)) chk('potencia-' + k, (ps[k] || 0) >= v, `${k} sólo ${ps[k] || 0} cambios estrictos (mín ${v})`);
console.log(`fire_meta_oracle: ${n} comprobaciones, ${bad} violaciones (potencia ${JSON.stringify(ps)})`); process.exit(bad ? 1 : 0);
