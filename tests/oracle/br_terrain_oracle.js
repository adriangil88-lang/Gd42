// BR: Terrain Effects Chart de Bloody Ridge (Tables.gif) frente al motor con las tablas de BR. Valores literales de la tabla impresa.
const MV = require('../../web/src/engine/movement.js'); require('../../web/src/engine/tables.js').load(require('../../web/assets/games/br/tables.json'));
const LOS = require('../../web/src/engine/los.js'); const INF = Infinity;
let n = 0, bad = 0; const chk = (w, g, e) => { n++; if (g !== e) { bad++; console.log('VIOLACIÓN', w, 'motor', g, 'tabla', e); } };
const C = { foot: { clear: 1, jungle: 3 }, tracked: { clear: 2, jungle: INF }, wheeled: { clear: 2, jungle: INF } };   // Open 1/2; Jungle 3/P
for (const cls of ['foot', 'tracked', 'wheeled']) { const inf = cls === 'foot', r = a => MV.stepCost(Object.assign({ cls, snow: false, infantry: inf }, a)).cost;
  chk('Open ' + cls, r({ terrain: 'clear' }), C[cls].clear); chk('Jungle ' + cls, r({ terrain: 'woods' }), C[cls].jungle);
  chk('Stream ' + cls, r({ terrain: 'clear', sideFeatures: ['stream'] }), C[cls].clear + (inf ? 1 : INF));
  chk('Contour +1 ' + cls, r({ terrain: 'clear', solidContours: 1 }), C[cls].clear + 1);
  chk('Trail ' + cls, r({ terrain: 'woods', roadType: 'trail' }), inf ? 1 : 2);
  // Río: sólo Inf/MG, gasta TODO el MA (nota 2); vehículos P
  const rv = MV.stepCost({ terrain: 'clear', sideFeatures: ['river'], cls, snow: false, infantry: inf, allMA: 6 });
  chk('Río ' + cls, rv.cost, inf ? 6 : INF); if (inf) chk('Río marca allMA', rv.allMA, true); }
// alcance: con MA entero cruza y queda en 0; con MA gastado no cruza; vehículo nunca
const hexes = { A: { n: [{ id: 'B', sideFeatures: ['river'], roadType: null, solidContours: 0 }, { id: 'C', sideFeatures: [], roadType: null, solidContours: 0 }] }, B: { n: [] }, C: { n: [{ id: 'B', sideFeatures: ['river'], roadType: null, solidContours: 0 }] } };
const map = { neighbors: id => hexes[id].n, terrain: () => 'clear' };
const rr = (unit, ma) => MV.reach('A', ma, unit, map, false);
chk('alcance río con MA entero', rr({ cls: 'foot', infantry: true, fullMA: true }, 6).B, 6);
chk('río no con MA gastado', rr({ cls: 'foot', infantry: true, fullMA: false }, 3).B, undefined);
chk('río tras mover antes (A→C→B)', rr({ cls: 'foot', infantry: true, fullMA: true }, 6).B === 6 ? 'directo' : 'x', 'directo');
chk('vehículo no cruza río', rr({ cls: 'wheeled', infantry: false, fullMA: true }, 12).B, undefined);
// LOS: la selva mide 20 m (BR 1.2: Jungle 20 m)
chk('altura selva', LOS.heightOf('woods'), 20);

// Puentes (BR 1.1a): Bottleneck en 8.12/8.13 y 16.09/17.10; el puente anula el río en ese lado
{ const A = require('../../web/src/engine/actions.js'), V = require('../../web/src/engine/victory.js'), vd = require('../../web/assets/games/br/victory.json'), hx = require('../../web/assets/games/br/hexes.json'); V.data = vd;
  const st = { bridges: {}, mines: {} };
  for (const h of ['8.12', '8.13', '16.09', '17.10']) chk('Bottleneck ' + h, A.isBottleneck(st, h), true);
  for (const h of ['8.11', '16.10', '9.13']) chk('no Bottleneck ' + h, A.isBottleneck(st, h), false);
  chk('Log Bridge anula río 16.09→17.10', (hx['16.09'][3].NE || []).includes('river'), false); chk('Log Bridge anula río 17.10→16.09', (hx['17.10'][3].SW || []).includes('river'), false);
  chk('río sigue en 16.09 SE', (hx['16.09'][3].SE || []).includes('river'), true); }
console.log('LEDGER: el río «all (2)» se aplica al coste de entrada del hex; cambio a Fire Mode tras cruzar y overwatch (nota 1: Billiard Table) sin verificar en el motor; puente anula el río (cuello de botella); Jungle Trail y Airfield/Hangers implementados (br_jtrail_oracle, br_airfield_oracle).');
console.log('br_terrain_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
