// ORÁCULO METAMÓRFICO DE LOS (Ronda 84): propiedades que la regla 8.0–8.3 impone SIN conocer el resultado esperado, sobre pares de hexes del mapa real (elevaciones y símbolos reales):
//  S  simetría: LOS(a→b) y LOS(b→a) dan el mismo veredicto (la línea es la misma recta entre dos centros; 8.1a);
//  P↑ subir la cota de un PoC intermedio nunca despeja una LOS bloqueada (sólo true→false);  P↓ bajarla nunca bloquea una despejada;
//  E↑ subir la cota de un extremo nunca bloquea una LOS despejada;  E↓ bajarla nunca despeja una bloqueada (la recta sube/baja en todos los puntos intermedios);
//  H  altura extra (opts.extraHeight, p. ej. edificio/humo) en un PoC: sólo puede bloquear (true→false), nunca despejar.
// Potencia: exige que cada propiedad se ejercite (≥N pares donde el resultado CAMBIA al revés) para que el oráculo no sea vacuo.
const H = require('../../web/src/engine/hexmap.js'), L = require('../../web/src/engine/los.js'); const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), trees = require('../../web/assets/trees.json'), map = H.build(hx, el, trees);
const ids = Object.keys(hx); let seed = 84; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n; let n = 0, bad = 0; const chk = (r, ok, m) => { n++; if (!ok) { bad++; if (bad < 14) console.log('VIOL', r, m); } };
const clr = (a, b, o) => !!L.check(a, b, map, o || {}).clear; const flips = { 'P↑': 0, 'P↓': 0, 'E↑': 0, 'E↓': 0, H: 0 }; let pairs = 0, clearN = 0;
const setE = (h, d) => { const old = el[h][0]; el[h][0] = old + d; return () => { el[h][0] = old; }; };
for (let i = 0; i < 6000; i++) { const a = ids[rnd(ids.length)], [x, y] = map.center(a); let b = null; for (let t = 0; t < 300; t++) { const c = ids[rnd(ids.length)], [x2, y2] = map.center(c), d = Math.hypot(x2 - x, y2 - y); if (c !== a && d > 200 && d < 1300) { b = c; break; } } if (!b) continue; pairs++;
  const base = clr(a, b), rev = clr(b, a); chk('LOS-simetría', base === rev, `${a}↔${b}: ${base} vs ${rev}`); if (base) clearN++;
  const pocs = L.poc(a, b, map).map(p => p.id).filter(id => id !== a && id !== b); if (pocs.length) { const p = pocs[rnd(pocs.length)];
    let u = setE(p, 20), up = clr(a, b); u(); chk('LOS-PoC↑', !(up && !base) , `${a}→${b} subir ${p} +20 despeja una LOS bloqueada`); if (base && !up) flips['P↑']++;
    u = setE(p, -20); const dn = clr(a, b); u(); chk('LOS-PoC↓', !(dn === false && base), `${a}→${b} bajar ${p} −20 bloquea una LOS despejada`); if (!base && dn) flips['P↓']++;
    const hv = clr(a, b, { extraHeight: id => id === p ? 30 : 0 }); chk('LOS-altura-extra', !(hv && !base), `${a}→${b} altura extra en ${p} despeja`); if (base && !hv) flips.H++; }
  for (const e of [a, b]) { let u = setE(e, 20), up = clr(a, b); u(); chk('LOS-extremo↑', !(base && !up), `${a}→${b} subir extremo ${e} +20 bloquea`); if (!base && up) flips['E↑']++;
    u = setE(e, -20); const dn = clr(a, b); u(); chk('LOS-extremo↓', !(dn && !base), `${a}→${b} bajar extremo ${e} −20 despeja`); if (base && !dn) flips['E↓']++; } }
for (const [k, v] of Object.entries(flips)) chk('LOS-potencia-' + k, v >= 20, `la propiedad ${k} sólo se ejercitó ${v} veces (<20)`);
console.log(`los_meta_oracle: ${n} comprobaciones, ${bad} violaciones (${pairs} pares, ${clearN} despejados; cambios de veredicto ejercitados ${JSON.stringify(flips)})`); process.exit(bad ? 1 : 0);
