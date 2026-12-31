// ORÁCULO con las imágenes del módulo DriverG (TCS_GD__42_DriverG_Final_vmod.zip), leídas a mano (independiente del motor y de los datos):
//  · GD42-TEC-corrected.png (Terrain Effects Chart corregido) vs tables.json y el coste de movimiento del motor
//  · GD42_terrain_update.png: alturas para LOS (Forest 20 m, Buildings 5 m, Village 10 m) vs los.js
//  · Soviet-artillery-2-update.png: tabla de munición soviética y dispersión 1D6 vs datos y artmission.js (1-3 Good Shoot, 4-6 Bad Shoot)
// (Las imágenes OOA/OOB están en ooa_image_oracle.js.) MUT=tec rompe una celda para comprobar que se detecta.
const root = require('path').join(__dirname, '../..');
const T = require(root + '/web/assets/tables.json'), D = require(root + '/web/assets/gd42_data.json'), LOS = require(root + '/web/src/engine/los.js');
if (process.env.MUT === 'tec') T.gd42_terrain_effects.rows[4].tracked.normal = '+5';
const TEC = [ // terreno, combate, [foot normal, snow], [tracked], [wheeled]  (columnas «Foot (snow)», «Tracked (snow)», «Wheeled (snow)»)
['Clear','Open',['1','2'],['2','4'],['4','8']],['Forest','Partially Protective',['2','3'],['4','6'],['8','12']],['Buildings','Partially Protective',['ot','ot'],['ot','ot'],['ot','ot']],['Village','Protective',['ot','ot'],['ot','ot'],['ot','ot']],
['Stream','Open',['+1','+1'],['+6','+6'],['+8','+8']],['River','Billiard(1)*',['+4 (note 3*)','+4 (note 3*)'],['P','P'],['P','P']],['Bridge','Billiard(1)*(2)*',['0','0'],['0','0'],['0','0']],['Stream Ford','Open(1)*(2)*',['+1','+1'],['+2','+2'],['+4','+4']],['River Ford','Billiard(1)*(2)*',['+2','+2'],['+4','+4'],['+8','+8']],
['Steep Slope','ot(4)*',['+3','+3'],['P','P'],['P','P']],['Solid Contour Line','ot',['+1','+1'],['+1','+1'],['+1','+1']],['Dotted Contour Line','ot',['ot','ot'],['ot','ot'],['ot','ot']],['Primary Road','ot',['1/2','1'],['1/2','1'],['1','2']],['Secondary Road','ot',['1','2'],['1','2'],['2','3']],['Trail','ot',['1','2'],['2','3'],['4','6']],['TRP','ot',['ot','ot'],['ot','ot'],['ot','ot']]];
let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); };
const rows = T.gd42_terrain_effects.rows; n++; if (rows.length !== TEC.length) viol('TEC-filas', rows.length + ' vs ' + TEC.length);
const norm = s => String(s).replace(/Partly/, 'Partially');
TEC.forEach((r, i) => { const q = rows[i]; if (!q) return; n++; if (q.terrain !== r[0]) viol('TEC-terreno', q.terrain + ' vs ' + r[0]); n++; if (norm(q.combat) !== r[1]) viol('TEC-combate ' + r[0], q.combat + ' vs ' + r[1]);
  ['foot', 'tracked', 'wheeled'].forEach((c, k) => { n += 2; const e = r[2 + k]; if (q[c].normal !== e[0]) viol('TEC-' + c + ' ' + r[0], 'normal ' + q[c].normal + ' vs ' + e[0]); if (q[c].snow !== e[1]) viol('TEC-' + c + ' nieve ' + r[0], q[c].snow + ' vs ' + e[1]); }); });
for (const [t, h] of [['woods', 20], ['buildings', 5], ['village', 10], ['clear', 0]]) { n++; if (LOS.heightOf(t) !== h) viol('altura-LOS', `${t}: motor ${LOS.heightOf(t)}, imagen ${h}`); }
const SA = { '4.1, 4.2': [15,5,1,3,3], '4.3, 4.4, 4.7': [30,10,2,6,6], '4.5': [10,5,1,3,3], '4.6, 4.9': [20,5,1,3,3], '4.8': [24,6,1,6,3], 'Reinf (0300*)': [40,10,2,10,8] };
for (const k in SA) { n++; if (JSON.stringify(D.sovietArtilleryAmmoTable.rows[k]) !== JSON.stringify(SA[k])) viol('munición-soviética ' + k, JSON.stringify(D.sovietArtilleryAmmoTable.rows[k])); }
n++; if (Object.keys(D.sovietArtilleryAmmoTable.rows).length !== 6) viol('munición-soviética', 'nº de filas');
const src = require('fs').readFileSync(root + '/web/src/engine/artmission.js', 'utf8'); n++; if (!/adjD = m\.preplanned \? \(rolls\.adj \|\| T\.d6\(\)\) : null; m\.good = m\.preplanned \? adjD <= 3/.test(src) || !/g <= 3/.test(src)) viol('Good Shoot 1-3', 'no encontrado en artmission.js');
console.log(`driverg_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
