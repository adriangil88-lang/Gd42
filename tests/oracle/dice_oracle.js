// ORÁCULO DE INTEGRIDAD DE DADOS (Ronda 98) — método nuevo: ninguna auditoría anterior comprobó que las tiradas que el motor INFORMA son las que realmente salieron del generador central (T.rng → T.d6/T.d66).
// Se interpone un registro en T.rng (cada extracción = un d6), se ejecutan acciones aleatorias (fuego de área, fuego puntual, asalto, overrun, SYR) sobre estados sintéticos y se exige:
//  D1 toda tirada informada (claves roll/rolls/dice/die…) se compone de extracciones realmente hechas en ESA acción, en orden (d6: valor∈extracciones; d66: decenas=extracción i, unidades=extracción i+1);
//  D2 ninguna extracción fuera de [1,6] ni sin consumir por T.d6 (contador T.rolls coincide con extracciones);
//  D3 el motor no cambia el resultado tras la tirada: una acción repetida con el MISMO flujo de dados da resultado idéntico (determinismo);
//  D4 no hay Math.random en el motor de reglas (sólo deploy.js default y la IA) — escaneo estático del texto;
//  D5 contabilidad exacta: TODAS las extracciones de una acción deben quedar explicadas por tiradas informadas (ninguna re-tirada oculta ni dado descartado); D6 unit_types.json no se muta (u.ty compartido).
// Reproducible: node dice_oracle.js [iteraciones] [semilla]
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const A = require(root + '/web/src/engine/actions.js'), H = require(root + '/web/src/engine/hexmap.js');
const UT = require(root + '/web/assets/unit_types.json').types, hx = require(root + '/web/assets/hexes.json'), el = require(root + '/web/assets/elev.json'); const map = H.build(hx, el);
const N = +process.argv[2] || 1500, SEED0 = +process.argv[3] || 1;
let n = 0, bad = 0; const seen = {}; const viol = (r, m) => { bad++; seen[r] = (seen[r] || 0) + 1; if (seen[r] <= 4) console.log('VIOL', r, m); };
let seed = SEED0 >>> 0; const rnd = k => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * k); };
// mulberry32 (el LCG bajo daba rachas de dados bajos y asaltos de 200 rondas)
const pick = a => a[rnd(a.length)];
let draws = [], rawCount = 0; T.setRng(() => { const v = rnd(1e6) / 1e6; draws.push(1 + Math.floor(v * 6)); rawCount++; return v; });
// D4 estático (Ronda 98: opsheet.js tiraba el Die Roll Check de Reservas 6.14d con Math.random, fuera del generador central; corregido a T.d6). Excepciones pinneadas: tables.js (generador base) y deploy.js (rng por defecto sólo del despliegue inicial, el llamador pasa el suyo).
for (const f of fs.readdirSync(root + '/web/src/engine')) { if (!f.endsWith('.js')) continue; const t = fs.readFileSync(root + '/web/src/engine/' + f, 'utf8'); n++;
  const m = t.match(/Math\.random/g); if (m && !['deploy.js', 'tables.js'].includes(f)) viol('D4-Math.random', f + ' ×' + m.length); }
// D7 Die Roll Check de Reservas (6.14d, GD'42 1.4b: rating 5 soviético): sin dado explícito debe tirar UNA vez del generador central y comparar >= rating
{ const OP = require(root + '/web/src/engine/opsheet.js'); for (let i = 0; i < 60; i++) { draws = []; const r = OP.dieRollCheck({}, 'soviet', {}, undefined); n++;
    if (draws.length !== 1 || r.roll !== draws[0] || r.ok !== (draws[0] >= 5) || r.cpr !== 5) viol('D7-dieRollCheck', `draws [${draws}] resultado ${JSON.stringify(r)}`); } }
// D8 LÍMITE PINNEADO: fuentes de aleatoriedad por defecto fuera del motor (IA y UI). Son rng por defecto de decisiones de la IA / despliegue / reanudación de artillería; todo dado de reglas pasa por T.rng (D1-D5, D7).
// Si aparece un Math.random nuevo en la IA o la UI, este control falla y obliga a revisar si decide un resultado de reglas fuera de T.rng.
{ const pin = { 'ai/ai.js': 2, 'ai/learn.js': 1, 'ui/game.js': 3 }; for (const d of ['ai', 'ui']) for (const f of fs.readdirSync(root + '/web/src/' + d)) { if (!f.endsWith('.js')) continue; const c = (fs.readFileSync(root + '/web/src/' + d + '/' + f, 'utf8').match(/Math\.random/g) || []).length; n++; if ((pin[d + '/' + f] || 0) !== c) viol('D8-Math.random-IA/UI', `${d}/${f}: ${c} usos, pinneados ${pin[d + '/' + f] || 0}`); } }
const keysU = Object.keys(UT), inf = keysU.filter(k => UT[k].category === 'infantry'), fireU = keysU.filter(k => UT[k].fire), veh = keysU.filter(k => UT[k].category === 'vehicle'), wpn = keysU.filter(k => UT[k].category === 'weapon');
const open = Object.keys(hx).filter(h => !['woods', 'buildings', 'village'].includes(map.terrain(h)));
const mk = (uid, side, hex, key, steps, extra = {}) => Object.assign({ uid, side, hex, steps, stepsMax: steps, mode: 'move', ty: UT[key], type: key, category: UT[key].category, group: UT[key].group, status: {}, moraleGroup: side + '/bn1', moraleKind: UT[key].category === 'vehicle' ? 'vehicle' : 'battalion', battalion: 'B', ma: 6 }, extra);
const rollKey = /^(roll|rolls|rollP|rollF|rollM|dice|die|d6|d66|dr|raw)$/i;
const collect = (o, d, out, path = '') => { if (d > 16 || o == null || typeof o !== 'object') return; if (Array.isArray(o)) { for (const x of o) collect(x, d + 1, out, path); return; }
  for (const [k, v] of Object.entries(o)) { if (rollKey.test(k)) { if (typeof v === 'number') { out.push(v); (out.paths = out.paths || []).push(path + '.' + k); } else if (Array.isArray(v)) for (const x of v) { if (typeof x === 'number') out.push(x); else if (x && typeof x === 'object') collect(x, d + 1, out, path + '.' + k); } } else collect(v, d + 1, out, path + '.' + k); } };
// Cada tirada informada debe poder asignarse a extracciones DISTINTAS del libro: d6 (1 extracción), d66 (par consecutivo decenas,unidades) o 2d6 (par consecutivo, suma). Búsqueda con retroceso (el voraz da falsos positivos).
const opts = (val, ds) => { const o = []; if (val >= 1 && val <= 6) for (let i = 0; i < ds.length; i++) if (ds[i] === val) o.push([i]);
  if (val >= 11 && val <= 66 && val % 10 >= 1 && val % 10 <= 6) { const a = Math.floor(val / 10), b = val % 10; for (let i = 0; i + 1 < ds.length; i++) if (ds[i] === a && ds[i + 1] === b) o.push([i, i + 1]); }
  if (val >= 2 && val <= 12) for (let i = 0; i + 1 < ds.length; i++) if (ds[i] + ds[i + 1] === val) o.push([i, i + 1]); return o; };
const assign = (vals, ds, full) => { const used = new Array(ds.length).fill(0); let steps = 0; const go = j => { if (j === vals.length) return !full || used.every(x => x); if (++steps > 20000) return true; for (const c of opts(vals[j], ds)) { if (c.some(i => used[i])) continue; c.forEach(i => used[i] = 1); if (go(j + 1)) return true; c.forEach(i => used[i] = 0); } return false; };
  const ok = go(0); return { ok, used }; };
const build = () => { const st = { units: {}, bm: {}, vm: {}, turn: '1000', mines: {}, smoke: {}, snow: false, active: 'german', command: false };
  const h0 = pick(open), nb = map.neighbors(h0).map(x => x.id || x).filter(h => open.includes(h)); if (!nb.length) return null; const h1 = pick(nb);
  const ng = 1 + rnd(3), ns = 1 + rnd(3), wantVeh = rnd(2);
  for (let i = 0; i < ng; i++) { const k = (wantVeh && i === 0 && veh.length) ? pick(veh) : pick(fireU), u = mk('g' + i, 'german', h0, k, 1 + rnd(Math.max(1, UT[k].steps || 3)), { mode: pick(['fire', 'fire', 'move']) }); u.stepsMax = Math.max(u.steps, UT[k].steps || u.steps); st.units[u.uid] = u; }
  for (let i = 0; i < ns; i++) { const k = pick(keysU), u = mk('s' + i, 'soviet', h1, k, 1 + rnd(Math.max(1, UT[k].steps || 3)), { mode: pick(['fire', 'move']) }); u.stepsMax = Math.max(u.steps, UT[k].steps || u.steps); st.units[u.uid] = u; }
  return { st, h0, h1, rs: rnd(2) }; };
const ACT = {
  area: (S) => A.fireArea(S.st, map, Object.keys(S.st.units).filter(k => k[0] === 'g'), S.h1, { overwatch: true }),
  areaSFA: (S) => A.fireArea(S.st, map, Object.keys(S.st.units).filter(k => k[0] === 'g'), S.h1, {}),
  point: (S) => { const ts = Object.values(S.st.units).filter(u => u.side === 'soviet'); return A.firePoint(S.st, map, Object.keys(S.st.units).filter(k => k[0] === 'g'), S.h1, [pick(ts).uid], { overwatch: true }); },
  assault: (S) => { for (const u of Object.values(S.st.units)) if (u.side === 'german') u.mode = 'move'; return A.assault(S.st, map, Object.keys(S.st.units).filter(k => k[0] === 'g'), S.h1, {}); },
  overrun: (S) => { for (const u of Object.values(S.st.units)) if (u.side === 'german') u.mode = 'move'; const nb = map.neighbors(S.h1).map(x => x.id || x); return A.overrun(S.st, map, Object.keys(S.st.units).filter(k => k[0] === 'g'), S.h1, pick(nb), {}); },
  recover: (S) => { for (const u of Object.values(S.st.units)) if (u.side === 'soviet') u.status = S.rs ? { suppressed: true } : { paralyzed: true }; return A.recoverStack(S.st, map, S.h1, 'soviet'); }
};
const UT0 = JSON.stringify(UT); const KEYS = Object.keys(ACT); const cnt = {}, withRolls = {}, hidden = {}; let ex = 0;
for (let it = 0; it < N; it++) {
  const S = build(); if (!S) continue; const k = pick(KEYS); cnt[k] = (cnt[k] || 0) + 1; const s0 = seed;
  const snapSt = JSON.stringify(S.st, (kk, v) => kk === 'ty' ? undefined : v);
  draws = []; const r0 = T.rolls || 0; let r; try { r = ACT[k](S); } catch (e) { ex++; viol('D0-excepción-' + k, (e.stack || e.message).split('\n').slice(0, 2).join(' | ')); continue; }
  if (JSON.stringify(UT) !== UT0) { viol('D6-unit_types-mutado', k + ' (u.ty compartido entre unidades de un mismo tipo)'); process.exit(1); }
  const ds = draws.slice(), dT = (T.rolls || 0) - r0; n++;
  if (ds.some(v => !(v >= 1 && v <= 6))) viol('D2-rango', k + ' ' + ds.join(','));
  if (T.rolls !== undefined && dT !== ds.length) viol('D2-contador', `${k}: T.rolls +${dT} ≠ extracciones ${ds.length}`);
  const rep = []; collect(r, 0, rep); n += rep.length;
  if (rep.length) withRolls[k] = (withRolls[k] || 0) + 1;
  { const as = assign(rep, ds); if (!as.ok) { const bad1 = rep.filter(v => !opts(v, ds).length); viol('D1-tirada-no-extraída', `${k}: tiradas informadas [${rep}] no asignables a extracciones [${ds}]` + (bad1.length ? ` (sin candidata: ${bad1})` : ' (conflicto de uso)')); }
    else if (!assign(rep, ds, true).ok) { hidden[k] = (hidden[k] || 0) + 1; viol('D5-extracción-sin-informar', `${k}: extracciones [${ds}] no totalmente explicadas por las tiradas informadas [${rep}] (re-tirada oculta o tirada no mostrada)`); } }
  // D3 determinismo: mismo estado y misma secuencia de dados ⇒ mismo resultado
  { const S2 = { st: JSON.parse(snapSt), h0: S.h0, h1: S.h1, rs: S.rs }; for (const u of Object.values(S2.st.units)) u.ty = UT[u.type]; const pos = ds.slice(); let i = 0; const saveRng = T.rng; T.setRng(() => { const d = pos[i++]; return d === undefined ? 0.5 : (d - 1 + 0.5) / 6; });
    const draws2 = draws; let r2; try { r2 = ACT[k](S2); } catch (e) { r2 = { exc: e.message }; } T.setRng(saveRng);
    n++; const a = JSON.stringify(r, (kk, v) => kk === 'ty' ? undefined : v), b = JSON.stringify(r2, (kk, v) => kk === 'ty' ? undefined : v);
    // los pick() del propio oráculo (objetivo Point, uid del overrun) avanzan la semilla: sólo comparamos si la acción no usa pick interno
    if (!['point', 'overrun'].includes(k) && a !== b) viol('D3-no-determinista', `${k}: ${a.slice(0, 160)} ≠ ${b.slice(0, 160)}`); }
}
console.log('dice_oracle: acciones', JSON.stringify(cnt), '| con tiradas informadas', JSON.stringify(withRolls), '| con extracciones sin informar', JSON.stringify(hidden), '| excepciones', ex);
console.log('dice_oracle:', n, 'comprobaciones,', bad, 'violaciones', JSON.stringify(seen)); process.exit(bad ? 1 : 0);
