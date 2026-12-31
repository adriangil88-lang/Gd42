// Oráculo 17.4b–e: el primer hex del SYR es el vecino de menor ángulo respecto a «opuesto a la acción enemiga»; si no lo es, todos los de menor ángulo
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
// deben estar realmente bloqueados (enemigo, intransitable, más cerca de la amenaza) o no admitir ninguna retirada válida (búsqueda exhaustiva propia).
const A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js'), S = require('../../web/src/engine/status.js'), MV = require('../../web/src/engine/movement.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'); const map = H.build(hx, el); const ids = Object.keys(hx);
let seed = 11; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % k; };
const C = id => [hx[id][0], hx[id][1]]; const d = (a, b) => Math.hypot(C(a)[0] - C(b)[0], C(a)[1] - C(b)[1]) / 94;
const PROT = { woods: 2, village: 2, buildings: 2, obscured: 1 };
let n = 0, bad = 0, subs = 0; const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
for (let it = 0; it < 4000; it++) {
  const from = ids[rnd(ids.length)]; const nb = map.neighbors(from); if (nb.length < 5) continue;
  const near = ids.filter(h => d(h, from) > 0.5 && d(h, from) <= 5); if (!near.length) continue;
  const th = []; for (let i = 0, k = 1 + rnd(2); i < k; i++) th.push(near[rnd(near.length)]);
  const enemyH = new Set(th); for (const x of nb) if (rnd(8) === 0) enemyH.add(x.id);       // algún vecino bloqueado por enemigo
  const st = { turn: ['1000', '2200', '0600'][rnd(3)], units: {}, snow: false, smoke: {} }; let q = 0; const ex = ids.filter(h => d(h, from) > 1 && d(h, from) <= 7); for (let i = 0, k = rnd(3); i < k; i++) enemyH.add(ex[rnd(ex.length)]);
  for (const h of enemyH) st.units['e' + q++] = { uid: 'e' + q, side: 'soviet', hex: h, steps: 1, status: {}, category: 'infantry', group: 'Inf', mode: rnd(2) ? 'fire' : 'move', ty: { fire: {} } };
  st.units.me = { uid: 'me', side: 'german', hex: from, steps: 1, status: {}, category: 'infantry', group: 'Inf', mode: 'fire', ty: { fire: {} } };
  const cls = 'foot', max = 3; const path = S.syrPath(st, map, from, 'german', th, max, cls); n++;
  const cost = x => MV.stepCost({ terrain: map.terrain(x.id), sideFeatures: x.sideFeatures, roadType: x.roadType, cls, snow: false, infantry: true, solidContours: x.solidContours || 0 }).cost;
  const md = h => Math.min(...th.map(t => d(h, t)));
  // 17.4e: todos los enemigos detectados desde el hex inicial (visibilidad, LOS y Spotting Range 7.1)
  const ES = new Set(th); for (const e of Object.values(st.units)) if (e.side === 'soviet' && !ES.has(e.hex) && d(from, e.hex) <= 12 && A.canSee(st, map, from, e.hex) && A.los(from, e.hex, map, {}).clear && d(from, e.hex) <= A.spotRange(st, map, 'soviet', e.hex, st.units.me)) ES.add(e.hex);
  const mE = h => Math.min(...[...ES].map(t => d(h, t))), d0 = mE(from);
  // vector opuesto
  const [cx, cy] = C(from); let vx = 0, vy = 0; for (const t of th) { const dx = cx - C(t)[0], dy = cy - C(t)[1], l = Math.hypot(dx, dy); if (l > 1e-6) { vx += dx / l; vy += dy / l; } }
  const ang = h => { const ex = C(h)[0] - cx, ey = C(h)[1] - cy; return Math.acos(Math.max(-1, Math.min(1, (ex * vx + ey * vy) / (Math.hypot(ex, ey) * Math.hypot(vx, vy))))); };
  // búsqueda exhaustiva propia de una retirada válida a partir de un primer hex
  const valid = first => { const go = (cur, p, seen) => { const prot = PROT[map.terrain(cur)] || 0; if (mE(cur) >= d0 - 1e-9 && (prot > 0 || p.length >= max)) return true; if (p.length >= max) return false;
      for (const x of map.neighbors(cur)) { if (seen.has(x.id) || enemyH.has(x.id) || cost(x) === Infinity || md(x.id) < md(cur) - 1e-9) continue; seen.add(x.id); const r = go(x.id, p.concat(x.id), seen); seen.delete(x.id); if (r) return true; } return false; };
    return go(first.id, [first.id], new Set([from, first.id])); };
  if (!path) { if (Math.hypot(vx, vy) > 1e-6) for (const f of nb) { if (enemyH.has(f.id) || cost(f) === Infinity || mE(f.id) < d0 - 1e-9) continue; if (valid(f)) { viol('17.4b-sin-ruta', `${from}: motor sin ruta pero ${f.id} era válido`); break; } } continue; }
  if (path.length > max) viol('17.4c-largo', path.length);
  let prev = from; for (const h of path) { n++; if (!map.neighbors(prev).some(x => x.id === h)) viol('17.4-contiguo', `${prev}->${h}`); if (enemyH.has(h)) viol('17.4-enemigo', h); prev = h; }
  if (mE(path[path.length - 1]) < d0 - 1e-9) viol('17.4e', `${from} acaba más cerca`);
  const last = path[path.length - 1]; if (path.length < max && !(PROT[map.terrain(last)] > 0)) viol('17.4c-corto', `${from} ${path.length} hexes sin parar en protegido`);
  if (Math.hypot(vx, vy) > 1e-6 && d0 > 1e-9) { const f = path[0], af = ang(f);
    for (const x of nb) { if (x.id === f || ang(x.id) >= af - 1e-9) continue; subs++; n++;
      const why = enemyH.has(x.id) ? 'enemigo' : cost(x) === Infinity ? 'intransitable' : mE(x.id) < d0 - 1e-9 ? 'más cerca' : !valid(x) ? 'sin retirada' : null;
      if (!why) viol('17.4b-sustitución', `${from}: elegido ${f} (${(af * 57.3).toFixed(0)}°) pero ${x.id} (${(ang(x.id) * 57.3).toFixed(0)}°) estaba libre y válido`); } }
}
console.log('syr oracle: checks', n, 'sustituciones verificadas', subs, 'violaciones', bad); process.exit(bad ? 1 : 0);
