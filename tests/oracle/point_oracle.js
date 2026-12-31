// ORÁCULO INDEPENDIENTE del Point Fire (TCS 4.02 §12 + hoja impresa «Fire Resolution» p.3 + GD'42 Terrain Effects Chart). Integración sobre A.firePoint (estado completo mínimo, con Overwatch para saltar los permisos
// de fase). Las tablas están transcritas a mano de las imágenes del vmod (TCS4Tables copy-3 y GD42_terrain.png), sin leer tables.json ni F.point.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js'), XS = require('../../web/src/engine/smoke.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types;
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
// --- transcripción impresa ---
const GD_COMBAT = { clear: 'Open', woods: 'Partly Protective', buildings: 'Partly Protective', village: 'Protective' };   // GD42_terrain.png: Clear Open, Forest Partially Protective, Buildings Partially Protective, Village Protective
const TTP = { 'Billiard Table': { Move: 2, Fire: 0, 'Dug In': -1 }, Open: { Move: 0, Fire: -2, 'Dug In': -2 }, 'Partly Protective': { Move: -2, Fire: -5, 'Dug In': -4 }, Protective: { Move: -3, Fire: -6, 'Dug In': -5 } };
// OJO: cada celda impresa es «spotted / negrita unspotted-low-trajectory»; Point Fire es siempre spotted (14.1a) → primer valor:
const TTP_SPOT = { 'Billiard Table': { Move: 4, Fire: 2, 'Dug In': -1 }, Open: { Move: 2, Fire: 0, 'Dug In': -2 }, 'Partly Protective': { Move: 0, Fire: -2, 'Dug In': -4 }, Protective: { Move: -1, Fire: -3, 'Dug In': -5 } };
const RANGE = { Close: 5, Nominal: 3, Long: 0 };
const DIFF = d => d >= 3 ? 3 : { 2: 2, 1: 1, 0: 0, '-1': -2, '-2': -4, '-3': -8, '-4': -12 }[d];   // ≤ −5: no permitido (tabla impresa)
const PSTEPS = [[1, 1, 4], [2, 2, 7], [3, 3, 10], [4, 4, 11], [5, 5, 12]]; // se reconstruye abajo desde la fila impresa
// columnas impresas (A-Fire) y la fila P-Fire Steps: etiqueta bajo la columna (índice) — leída de la imagen
const COLS = ['0', '1', '2', '3', '4', '5', '6', '7-8', '9-10', '11-13', '14-16', '17-20', '21-25', '26-32', '33-40', '41-50', '51-64', '65-80', '81-100', '101+'];
const PROW = { 4: [1, 1], 7: [2, 2], 9: [3, 3], 10: [4, 4], 11: [5, 5], 12: [6, 6], 13: [7, 8], 14: [9, 10], 15: [11, 12], 16: [13, 16], 17: [17, 20], 18: [21, 25], 19: [26, Infinity] };
// ¡atención!: en la imagen el 3 está bajo «11-13» (columna 9), 4 bajo «14-16» (10), 5 bajo «17-20» (11), 6 bajo «21-25» (12) — se corrige aquí con la posición real de la imagen
const PCOL = steps => { const POS = [[4, 1, 1], [7, 2, 2], [9, 3, 3], [10, 4, 4], [11, 5, 5], [12, 6, 6], [13, 7, 8], [14, 9, 10], [15, 11, 12], [16, 13, 16], [17, 17, 20], [18, 21, 25], [19, 26, 1e9]]; for (const [c, lo, hi] of POS) if (steps >= lo && steps <= hi) return c; return -1; };
let seed = 777; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, pick = a => a[Math.floor(rnd() * a.length)];
const pKeys = Object.keys(UT).filter(k => UT[k].fire && UT[k].fire.firer_class === 'P'), tKeys = Object.keys(UT).filter(k => UT[k].defense && ['Point', 'B'].includes(UT[k].defense.target_class) && UT[k].category !== 'infantry');
const mk = (uid, side, hex, key, steps) => ({ uid, side, hex, steps, stepsMax: Math.max(steps, 4), mode: 'fire', ty: UT[key], category: UT[key].category, status: {}, battalion: 'X', type: key });
const byTerr = {}; for (const h of Object.keys(hx)) (byTerr[hx[h][2]] = byTerr[hx[h][2]] || []).push(h);
const ring = (h, r) => { const o = []; const q = [[h, 0]], seen = new Set([h]); while (q.length) { const [c, d] = q.shift(); if (d >= 1) o.push([c, d]); if (d < r) for (const nb of Object.values(hx[c][5])) if (!seen.has(nb)) { seen.add(nb); q.push([nb, d + 1]); } } return o; };
const TURNS = [['1000', 'Day'], ['1600', 'Twilight'], ['2000', 'Night']];
let skipped = 0;
for (const h of Object.keys(hx)) { n++; if (A.terrainClass(hx[h][2]) !== GD_COMBAT[hx[h][2]]) { viol('GD42-TEC', `${h} ${hx[h][2]}: esperado ${GD_COMBAT[hx[h][2]]} motor ${A.terrainClass(hx[h][2])}`); break; } }
for (let it = 0; it < 60000; it++) {
  const tt = pick(['clear', 'clear', 'woods', 'buildings', 'village']), th = pick(byTerr[tt]); const pk = pick(pKeys), tk = pick(tKeys), R = UT[pk].fire.range;
  const cand = ring(th, Math.min(2 * R, 9)); if (!cand.length) continue; const [fh, d] = pick(cand); if (fh[0] !== th[0]) continue;   // costura entre hojas (W/N/S): la distancia por adyacencia y la de la retícula difieren en 46 de 631 708 pares (ver RULESAUDIT 17)
  const [turn, kind] = pick(TURNS); const ill = kind === 'Night' && rnd() < 0.5, posture = pick(['Move', 'Fire', 'Dug In']), smk = rnd() < 0.25 ? pick(['target', 'firer', 'barrageAdj']) : null;
  const fs = 1 + Math.floor(rnd() * 3), ts = 1 + Math.floor(rnd() * 2);
  const f = mk('f', 'german', fh, pk, fs), t = mk('t', 'soviet', th, tk, ts); t.mode = posture === 'Move' ? 'move' : 'fire'; if (posture === 'Dug In') t.status.dugIn = true;
  const st = { turn, day: 1, phase: 'action1', active: 'german', snow: false, units: { f, t }, arty: { illum: {}, cont: [] }, smoke: {}, mines: {}, log: [], scenario: '4.1' };
  if (ill) st.arty.illum[th] = { r: 5 };
  if (smk === 'target') XS.place(st, th, 'normal', 'soviet', 'clear'); if (smk === 'firer') XS.place(st, fh, 'normal', 'german', 'clear');
  if (smk === 'barrageAdj') { const nb = Object.values(hx[th][5])[0]; XS.place(st, nb, 'barrage', 'german', 'clear', 2); }
  const rep = A.firePoint(st, map, ['f'], th, ['t'], { roll: 44, overwatch: true }); if (!rep.ok) { if (/diferencial/.test(rep.why || '')) { /* comprobado abajo */ } else { skipped++; continue; } }
  // esperado
  const tcls = GD_COMBAT[tt], dist = d; const cat = dist <= Math.ceil(R / 2) ? 'Close' : dist <= R ? 'Nominal' : 'Long';
  const pdef = (UT[tk].defense.target_class === 'B') ? +/B-(\d)/.exec(UT[tk].defense.label)[1] : UT[tk].defense.value;
  const diff = fs ? UT[pk].fire.strength - pdef : 0, dm = DIFF(diff); n++;
  if (dm === undefined) { if (rep.ok) viol('12.1c-no-permitido', `dif ${diff} debía no permitirse`); continue; }
  if (!rep.ok) { viol('12.1c', `dif ${diff} permitido y el motor lo rechazó: ${rep.why}`); continue; }
  let oth = 0; if (kind === 'Night' && !ill) oth -= 2; if (ill || kind === 'Twilight') oth -= 1; if (smk) oth -= 1;
  const base = PCOL(fs); const net = dm + TTP_SPOT[tcls][posture] + RANGE[cat] + oth; const col = Math.max(0, Math.min(19, base + net)), off = base + net < 0;
  const got = rep.shifts; if (process.env.DBG && bad < 3) console.log('DBG', fh, th, d, A.dist(map, fh, th)); const msg = `${pk}→${tk} ${tt}/${posture} d${dist}/R${R} ${kind}${ill ? '+illum' : ''} smoke:${smk} pasos${fs}`;
  if (got.terrain !== TTP_SPOT[tcls][posture]) viol('12.1a-terreno', `${msg}: esperado ${TTP_SPOT[tcls][posture]} motor ${got.terrain}`);
  if (got.range !== RANGE[cat]) viol('12.1b-rango', `[${fh}->${th} bfs${d} dist${A.dist(map, fh, th)}] ${msg}: esperado ${RANGE[cat]} motor ${got.range}`);
  if (got.differential !== dm) viol('12.1c-dif', `${msg}: esperado ${dm} motor ${got.differential}`);
  if (got.other !== oth) viol('12.1d-otros', `${msg}: esperado ${oth} motor ${got.other}`);
  if (rep.baseCol !== base) viol('12.0c-columna-pasos', `${msg}: esperado ${base} motor ${rep.baseCol}`);
  if (rep.col !== col) viol('12.0d-columna-final', `${msg}: esperado ${col} motor ${rep.col}`);
}
console.log(`point_oracle: ${n} comprobaciones (${skipped} casos fuera de LOS/visibilidad omitidos), ${bad} violaciones`); process.exit(bad ? 1 : 0);
