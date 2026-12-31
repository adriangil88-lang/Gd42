// Omaha O2: terreno leído del mapa (data_games/omaha/terrain.json) frente a rasgos vistos a ojo en superposiciones (T0) e invariantes.
const G = require('../../data_games/omaha/grid.json'), T = require('../../data_games/omaha/terrain.json');
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const FOREST = ["A33.02", "C28.33", "C29.33", "C29.35"], OPEN = ["C34.34", "C26.34", "A30.01"];
for (const k of FOREST) chk('bosque ' + k, T.hexes[k] && T.hexes[k].stip > 0.12);
for (const k of OPEN) chk('sin bosque ' + k, T.hexes[k] && T.hexes[k].stip < 0.02);
const E = {"hedge": ["A27.02|A28.02", "A30.02|A31.02", "C35.35|A36.01", "C27.34|C27.35"], "slope": ["A34.18|A35.18", "A38.17|A39.17", "A32.19|A32.20", "A24.17|A25.18"]};
for (const kind of Object.keys(E)) for (const e of E[kind]) chk(kind + ' en lado ' + e, T.edges[e] && T.edges[e][kind] >= 0.3);
// invariantes
const ks = Object.keys(T.hexes); chk('terreno para todos los hexes del retículo', ks.length === Object.keys(G.hexes).length && ks.every(k => G.hexes[k]));
for (const e of Object.keys(T.edges)) { const [a, b] = e.split('|'); if (!(G.hexes[a] && G.hexes[b])) { chk('lado con hexes inexistentes ' + e, false); continue; }
  const d = Math.hypot(G.hexes[a][0] - G.hexes[b][0], G.hexes[a][1] - G.hexes[b][1]); if (Math.abs(d - G.dy) > 3) chk('lado no contiguo ' + e, false); }
n++;
let mid = 0; for (const k of ks) { const s = T.hexes[k].stip; if (s > 0.06 && s < 0.12) mid++; } chk('moteado de bosque bimodal (zona ambigua ' + mid + ' hexes < 1%)', mid < ks.length * 0.01);
const nf = ks.filter(k => T.hexes[k].stip >= 0.12).length, nh = Object.values(T.edges).filter(f => f.hedge).length, ns = Object.values(T.edges).filter(f => f.slope).length;
chk('hay bosques (' + nf + '), setos (' + nh + ') y taludes (' + ns + ')', nf > 40 && nh > 500 && ns > 100);
console.log('LEDGER: tintes de fondo = bandas de cota, sin leyenda que dé los metros (13 colores; mapeo pendiente); acantilado (rojo), guijarros (blanco) y brecha en lados: detectados pero sin pin visual; edificios negros/rojos y carreteras (gris/marrón/negro) son recuentos por hex sin clasificar; contornos rojos finos no leídos; obstáculos de playa y pillboxes históricos pendientes; bosque = moteado verde (50 % del hex según TEC).');
// O2b: carreteras por lado (vistas en la superposición de St-Laurent) e invariantes
for (const e of ["A10.12|A10.13", "A10.11|A10.12", "A11.16|A12.15", "A13.16|A14.15", "A16.14|A17.14", "A19.12|A20.11"]) chk('carretera primaria en ' + e, T.edges[e] && T.edges[e].roadP);
for (const e of ["A13.14|A14.14", "A16.12|A16.13", "A16.11|A16.12", "A13.17|A13.18", "A15.16|A16.16"]) chk('carretera secundaria en ' + e, T.edges[e] && T.edges[e].roadS);
const nP = Object.values(T.edges).filter(f => f.roadP).length, nS = Object.values(T.edges).filter(f => f.roadS).length; chk('carreteras primarias ' + nP + ' y secundarias ' + nS, nP > 300 && nS > 300);
const nr = ks.filter(k => T.hexes[k].river > 0.02).length; chk('hexes de río (' + nr + ')', nr > 100 && nr < 400);
console.log('LEDGER O2b: negro grueso = primaria y marrón = secundaria (deducido de TEC/reglas 1.x y del dibujo, sin leyenda); lados con carretera junto a un vértice pueden dar falso positivo; río solo como fracción de relleno por hex (sin lados de vado/puente); banda gris = zona de defensa (TEC) sin pin visual; límite de pueblo (rojo punteado) sin leer.');
console.log('omaha_terrain_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
