// ORÁCULO INDEPENDIENTE del Cross Fire (TCS 4.02 11.2 + 11.4). No usa A.crossFireLines; geometría por productos vectoriales con 12 rayos de 30° (múltiplos de 30° en el plano del mapa:
// lados planos → vértices a 0°,60°…, centros de lado a 30°,90°…). Trayectoria baja/alta leída del COLOR DEL RANGO del contador (11.2: blanco = alta; infantería siempre baja).
// 11.4: «Count the number of 30 degree lines on and between those units, using the smaller of the two possible angles… If the total is five or more … apply the Cross Fire modifier.»
const A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), UT = require('../../web/assets/unit_types.json').types;
const map = H.build(hx, el); let n = 0, bad = 0, skipped = 0; const viol = (r, m) => { bad++; if (bad < 15) console.log('VIOL', r, m); };
const TOL = 1.5;   // px: precisión de los centros de hexes.json
const lowTraj = (t, group) => { if (t.fire.firer_class === 'A' && t.category === 'artillery_onmap') return false; if (['Mtr', 'IG'].includes(group)) return false; return t.category === 'infantry' || t.fire.range_color !== 'w'; };
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
function lines(c, e1, e2) {   // nº de rayos (k·30°) sobre o entre los dos vectores, ángulo menor; null si ambiguo
  const v1 = [e1[0] - c[0], e1[1] - c[1]], v2 = [e2[0] - c[0], e2[1] - c[1]]; let cnt = 0;
  const onRay = (v, r) => { const d = v[0] * r[0] + v[1] * r[1]; if (d <= 0) return 0; const dist = Math.abs(cross(v, r)); return dist <= TOL ? 1 : dist <= 3 * TOL ? -1 : 0; };   // 1 sobre, -1 ambiguo
  const cr = cross(v1, v2);
  for (let k = 0; k < 12; k++) { const r = [Math.cos(k * Math.PI / 6), Math.sin(k * Math.PI / 6)]; const o1 = onRay(v1, r), o2 = onRay(v2, r); if (o1 < 0 || o2 < 0) return null;
    if (o1 === 1 || o2 === 1) { cnt++; continue; }
    const [a, b] = cr >= 0 ? [v1, v2] : [v2, v1];
    if (Math.abs(cr) < 1e-9 && v1[0] * v2[0] + v1[1] * v2[1] < 0) { cnt += (cross(v1, r) >= 0) ? 1 : 0; continue; }   // opuestos: media vuelta (6 líneas) — se cuenta un lado
    if (cross(a, r) > 0 && cross(r, b) > 0) cnt++; }
  return cnt; }
let seed = 4242; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const ids = Object.keys(hx), keys = Object.keys(UT).filter(k => UT[k].fire), groupOf = k => /81mm|82mm|120mm|krad/.test(k) ? 'Mtr' : /IG/.test(k) ? 'IG' : /AT/.test(k) ? 'AT' : undefined;
const near = (h, r) => { const o = []; const q = [[h, 0]], seen = new Set([h]); while (q.length) { const [c, d] = q.shift(); o.push(c); if (d < r) for (const nb of Object.values(hx[c][5])) if (!seen.has(nb)) { seen.add(nb); q.push([nb, d + 1]); } } return o; };
// coherencia de la clasificación de trayectoria con el dato del motor
for (const k of keys) { n++; const t = UT[k], g = groupOf(k); const eng = !(t.fire.trajectory === 'high' || ['Mtr', 'IG'].includes(g) || t.category === 'artillery_onmap'); if (lowTraj(t, g) !== eng) viol('11.2-clasif', `${k}: oráculo ${lowTraj(t, g)} motor ${eng}`); }
for (let it = 0; it < 6000; it++) {
  const hex = ids[Math.floor(rnd() * ids.length)], pool = near(hex, 7).filter(h => h !== hex); if (pool.length < 2) continue;
  const nU = 2 + Math.floor(rnd() * 2), us = [];
  for (let i = 0; i < nU; i++) { const k = keys[Math.floor(rnd() * keys.length)]; us.push({ ty: UT[k], key: k, group: groupOf(k), category: UT[k].category, hex: pool[Math.floor(rnd() * pool.length)] }); }
  let exp = false, amb = false;
  for (let i = 0; i < nU; i++) for (let j = i + 1; j < nU; j++) { if (us[i].hex === us[j].hex || !lowTraj(us[i].ty, us[i].group) || !lowTraj(us[j].ty, us[j].group)) continue; const l = lines(hx[hex], hx[us[i].hex], hx[us[j].hex]); if (l === null) amb = true; else if (l >= 5) exp = true; }
  if (amb && !exp) { skipped++; continue; }
  n++; const got = A.crossFire(map, us, hex);
  if (got !== exp) viol('11.4-cross', `objetivo ${hex}; ${us.map(u => u.key + '@' + u.hex).join(', ')}: esperado ${exp}, motor ${got}`);
}
// casos canónicos del texto: dos firers adyacentes en lados opuestos (6 líneas) sí; a 120° (5 líneas) sí; a 90° (4 líneas) no; contiguos no
{ const t = 'hex', c = ids.find(h => Object.keys(hx[h][5]).length === 6); const nb = hx[c][5], D = ['N', 'NE', 'SE', 'S', 'SW', 'NW'], U = d => ({ ty: UT.su_smg, group: undefined, category: 'infantry', hex: nb[d] });
  const T = (a, b, e, m) => { n++; const g = A.crossFire(map, [U(a), U(b)], c); if (g !== e) viol('11.4-canon', m + ` esperado ${e} motor ${g}`); };
  T('N', 'S', true, 'opuestos'); T('N', 'SE', true, 'N-SE 120°'); T('N', 'NE', false, 'adyacentes 60°'); T('N', 'SW', true, 'N-SW 120°'); T('NE', 'SW', true, '180°'); }
console.log(`crossfire_oracle: ${n} comprobaciones (${skipped} ambiguas omitidas), ${bad} violaciones`); process.exit(bad ? 1 : 0);
