// ORÁCULO de huecos del río (Ronda 52): 17 hexsides que el Op Sheet W modificado (cadena gruesa del río) y el color azul de allmaps.png + continuidad de la cadena
// demuestran que son Luchessa (estaban como «stream» o sin marcar). Lista transcrita de tools/river_gaps; cada arista debe ser río y no arroyo en AMBOS hexes.
const hx = require('../../web/assets/hexes.json');
const E = [['S10.25','N'],['S18.29','N'],['S23.30','NE'],['S23.32','N'],['S26.30','N'],['W21.34','N'],['W29.35','N'],['W29.36','SE'],['W3.34','N'],['W33.35','NE'],['W22.37','SE'],['W14.29','N'],['W1.35','N'],['W28.35','N'],['W35.29','SE'],['W36.31','NE'],['W33.34','NE']];
const opp = { N: 'S', S: 'N', NE: 'SW', SW: 'NE', SE: 'NW', NW: 'SE' };
let n = 0, bad = 0; const viol = (m) => { bad++; console.log('VIOL río-hueco', m); };
for (const [k, d] of E) { const q = hx[k][5][d]; for (const [h, dd] of [[k, d], [q, opp[d]]]) { n++; const f = (hx[h][3] || {})[dd] || []; if (!f.includes('river') || f.includes('stream')) viol(`${h} ${dd}: ${JSON.stringify(f)}`); } }
console.log(`river_gap_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
