// ORÁCULO «norte/sur del río» con evidencia independiente: los marcadores de despliegue colocados A MANO por el autor del módulo DriverG
// (TCS_GD__42_DriverG_Final_vmod.zip, partidas S4.4, S4.5, S4.6, S4.8; coordenadas del mapa «Main Map» = píxeles de allmaps.png).
// Cada marcador lleva un texto «North/South of (Luchessa) River…» y está puesto en el lado que dice. Se comprueba que el motor clasifica ese punto igual.
// Datos transcritos (no calculados con el motor). MUT=old usa la normal de un solo hexside (algoritmo anterior).
const HXs = require('../../web/assets/hexes.json'), Hm = require('../../web/src/engine/hexmap.js'), Dp = require('../../web/src/engine/deploy.js');
const mp = Hm.build(HXs, require('../../web/assets/elev.json'));
const MK = [ // [texto, x, y, lado esperado]  (el marcador de S4.4 «North of River, West of W18.xx» (1638,3381) está FUERA de la zona que nombra (W20) y sobre el propio río: no se usa)
  ['North of Luchessa River from W18.32-W31.38', 2290, 3006, -1], ['South of the Luchessa River', 1964, 4039, 1],
  ['North of Luchessa River from W38.30-S4.26', 3266, 3851, -1], ['South of River, west of W23.xx or on road west of Starukhi', 824, 3945, 1],
  ['South of the Luchessa River west of S6.xx', 2045, 3993, 1], ['North of Luchessa River from W38.30-S4.26 (S4.8)', 3590, 3946, -1], ['North Luchessa, west of 18.xx', 1150, 3475, -1]];
const side = h => { if (process.env.MUT === 'old') { const [cx, cy] = mp.center(h); let b = null, bd = 1e18; for (const m of Dp.riverMids(mp)) { const d = (m[0] - cx) ** 2 + (m[1] - cy) ** 2; if (d < bd) { bd = d; b = m; } } return ((cx - b[0]) * b[2] + (cy - b[1]) * b[3]) > 0 ? -1 : 1; } return Dp.riverSide(mp, h); };
let n = 0, bad = 0;
for (const [t, x, y, w] of MK) { let bh = null, bd = 1e18; for (const h in HXs) { const c = mp.center(h); const d = (c[0] - x) ** 2 + (c[1] - y) ** 2; if (d < bd) { bd = d; bh = h; } }
  n++; const g = side(bh); if (g !== w) { bad++; console.log('VIOL río-marcador', `«${t}» hex ${bh}: motor ${g < 0 ? 'norte' : 'sur'}, autor ${w < 0 ? 'norte' : 'sur'}`); } }
console.log(`river_marker_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
