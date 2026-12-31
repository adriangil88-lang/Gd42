// BR: Jungle Trail (TEC: pie 2, camión P, ot) frente a Trail (pie 1, camión 2, ot) y Bridge/Log Bridge (camión P). Valores literales de la imagen BR_TEM_Tables.png.
const T = require('../../web/src/engine/tables.js'); T.load(require('../../web/assets/games/br/tables.json'));
const MV = require('../../web/src/engine/movement.js'), A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js'), CL = require('../../web/src/engine/clock.js');
const hx = require('../../web/assets/games/br/hexes.json'), el = require('../../web/assets/games/br/elev.json'), R = require('../../web/../data_games/br/terrain_roads.json');
CL.config('br'); const INF = Infinity; let n = 0, bad = 0; const chk = (w, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; console.log('VIOLACIÓN', w, 'motor', g, 'tabla', e); } };
const cost = (rt, terrain, cls, extra) => MV.stepCost(Object.assign({ terrain, sideFeatures: [], roadType: rt, cls, snow: false, infantry: cls === 'foot' }, extra || {})).cost;
// Trail 1 / 2 / ot (cualquier terreno); Jungle Trail 2 / P / ot: en selva a pie cuesta 2 (vs 3), en claro a pie 1 (el terreno es más barato, el sendero es opcional), camión: P por el sendero → coste del terreno
for (const cls of ['foot', 'tracked', 'wheeled']) { chk('Trail ' + cls + ' selva', cost('trail', 'woods', cls), cls === 'foot' ? 1 : 2); chk('Trail ' + cls + ' claro', cost('trail', 'clear', cls), cls === 'foot' ? 1 : 2); }
chk('Jungle Trail pie en selva = 2', cost('jtrail', 'woods', 'foot'), 2);
chk('Jungle Trail pie en claro = 1 (terreno más barato; seguir el sendero es opcional)', cost('jtrail', 'clear', 'foot'), 1);
chk('Jungle Trail camión en selva = P', cost('jtrail', 'woods', 'wheeled'), INF); chk('Jungle Trail oruga en selva = P', cost('jtrail', 'woods', 'tracked'), INF);
chk('Jungle Trail camión en claro = terreno (2), el sendero (P) no lo prohíbe', cost('jtrail', 'clear', 'wheeled'), 2);
chk('Jungle Trail ignora contorno y río del hex (20.1e: siguiendo camino)', cost('jtrail', 'woods', 'foot', { solidContours: 1 }), 2);
chk('Sin sendero la selva a pie cuesta 3 (control)', cost(null, 'woods', 'foot'), 3);
// Datos: 77 lados de camino = Trail + Jungle Trail; la red norte (filas ≥22) es Trail; la red fina del sur es Jungle Trail
const jt = new Set(R.jtrail_edges.map(e => e.split('|').sort().join('|'))), all = R.road_edges.map(e => e.split('|').sort().join('|'));
chk('77 lados de camino', all.length, 77); chk('Jungle Trail ⊂ caminos', R.jtrail_edges.every(e => all.includes(e.split('|').sort().join('|'))), true);
chk('25 lados de Jungle Trail, todos en filas ≤ 21', [R.jtrail_edges.length, R.jtrail_edges.every(e => e.split('|').every(h => +h.split('.')[1] <= 21))], [25, true]);
// Motor: cada lado de hexes.json tiene el rasgo correcto y coincide con la lista
let ok = true, cnt = { trail: 0, jtrail: 0 }; for (const k of Object.keys(hx)) for (const [d, f] of Object.entries(hx[k][3])) { const nid = hx[k][5][d], e = [k, nid].sort().join('|'); const t = f.includes('trail'), j = f.includes('jtrail'); if (t || j) { cnt[t ? 'trail' : 'jtrail']++; if (!all.includes(e) && !(e === '16.09|17.10')) ok = false; if (j !== (jt.has(e) || e === '16.09|17.10')) ok = false; } }
chk('hexes.json: rasgo jtrail exactamente en la lista (+ Log Bridge)', ok, true);
const map = H.build(hx, el); const nb = (a, b) => map.neighbors(a).find(x => x.id === b);
chk('hexmap: roadType jtrail en 10.11→10.12 y trail en 11.22→11.23', [nb('10.11', '10.12').roadType, nb('11.22', '11.23').roadType], ['jtrail', 'trail']);
// Puentes: Lunga Bridge (8.12|8.13) y Log Bridge (16.09|17.10) están en sendero fino ⇒ camión P (TEC: Bridge P)
const st = {}; const veh = { category: 'vehicle', moveClass: 'wheeled' }, inf = { category: 'infantry', moveClass: 'foot' };
chk('Lunga Bridge: camión no cruza (P), infantería sí', [MV.stepCost({ terrain: 'woods', sideFeatures: nb('8.12', '8.13').sideFeatures, roadType: nb('8.12', '8.13').roadType, cls: 'wheeled', infantry: false }).cost, MV.stepCost({ terrain: 'woods', sideFeatures: [], roadType: nb('8.12', '8.13').roadType, cls: 'foot', infantry: true }).cost], [INF, 2]);
chk('Log Bridge 16.09→17.10: roadType jtrail y sin río/laguna', [nb('16.09', '17.10').roadType, nb('16.09', '17.10').sideFeatures], ['jtrail', []]);
// Road Moving (11.3f): solo si el paso SIGUE el sendero
chk('Road Moving: pie por Jungle Trail en selva (coste 2 < 3) = sí', A.stepFollowsRoad({ snow: false }, map, inf, nb('10.11', '10.12'), '10.12'), true);
const cl = Object.keys(hx).find(k => k.split('.')[0] >= 19 && hx[k][2] === 'clear' && Object.values(hx[k][5]).some(q => hx[q] && hx[q][2] === 'clear' && (nb(k, q) || {}).roadType === 'jtrail' && nb(k, q).solidContours === 0));
if (cl) { chk('empate con curva de nivel (terreno 1+1 = sendero 2): se sigue el sendero (opcional, mismo coste)', MV.stepCost({ terrain: 'clear', sideFeatures: [], roadType: 'jtrail', cls: 'foot', infantry: true, solidContours: 1 }).road === true, true); const q = Object.values(hx[cl][5]).find(q => hx[q] && hx[q][2] === 'clear' && nb(cl, q).roadType === 'jtrail' && nb(cl, q).solidContours === 0); chk('hay un paso de sendero en claro sin curva de nivel', !!cl, true);
chk('Road Moving: pie por Jungle Trail en claro (terreno 1 < 2) = no', A.stepFollowsRoad({ snow: false }, map, inf, nb(cl, q), q), false); }
chk('Road Moving: pie por Trail grueso = sí', A.stepFollowsRoad({ snow: false }, map, inf, nb('11.22', '11.23'), '11.23'), true);
// Mutación: si Jungle Trail costara como Trail, el control a pie en selva daría 1
const t0 = T.data.gd42_terrain_effects.rows.find(r => r.terrain === 'Jungle Trail'); const sv = t0.foot.normal; t0.foot.normal = '1'; chk('mutación (Jungle Trail pie=1) detectada', cost('jtrail', 'woods', 'foot') !== 2, true); t0.foot.normal = sv;
console.log('LEDGER JT: la clasificación Trail/Jungle Trail de los 77 lados se hizo por la métrica de contorno oscuro (22 lados medidos con ratio<0.5) + propagación por cadena + «filas ≤ 21» por inspección visual; el libro no da una lista de hexes. Los lados sin tinte medible (22) heredan la clase de los vecinos.');
console.log('br_jtrail_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
