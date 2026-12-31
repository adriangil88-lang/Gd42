// Oráculo de movimiento (TCS 20.0 + Terrain Effects Chart GD'42). Valores literales de la tabla impresa, sin código del motor para calcular lo esperado.
const MV = require('../../web/src/engine/movement.js');
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const INF = Infinity, H = 0.5;
// [normal, nieve] por clase foot/tracked/wheeled
const CH = {
  Clear: { foot: [1, 2], tracked: [2, 4], wheeled: [4, 8] },
  Forest: { foot: [2, 3], tracked: [4, 6], wheeled: [8, 12] },
  road_primary: { foot: [H, 1], tracked: [H, 1], wheeled: [1, 2] }, // snow: primary no cambia (GD'42 2.3) -> ver abajo
  road_secondary: { foot: [1, 2], tracked: [1, 2], wheeled: [2, 3] },
  road_trail: { foot: [1, 2], tracked: [2, 3], wheeled: [4, 6] },
  Stream: { foot: [1, 1], tracked: [6, 6], wheeled: [8, 8] },
  Steep: { foot: [3, 3], tracked: [INF, INF], wheeled: [INF, INF] },
  Contour: { foot: [1, 1], tracked: [1, 1], wheeled: [1, 1] },
};
let bad = 0, n = 0; const chk = (what, got, exp) => { n++; if (got !== exp) { bad++; console.log('VIOLACIÓN', what, 'motor', got, 'tabla', exp); } };
for (const cls of ['foot', 'tracked', 'wheeled']) for (const snow of [false, true]) {
  const i = snow ? 1 : 0, inf = cls === 'foot';
  chk(`Clear ${cls} snow=${snow}`, MV.stepCost({ terrain: 'clear', cls, snow, infantry: inf }).cost, CH.Clear[cls][i]);
  chk(`Forest ${cls} snow=${snow}`, MV.stepCost({ terrain: 'woods', cls, snow, infantry: inf }).cost, CH.Forest[cls][i]);
  chk(`Village = Clear (otro terreno) ${cls}`, MV.stepCost({ terrain: 'village', cls, snow, infantry: inf }).cost, CH.Clear[cls][i]);
  chk(`Stream ${cls}`, MV.stepCost({ terrain: 'clear', sideFeatures: ['stream'], cls, snow, infantry: inf }).cost, CH.Clear[cls][i] + CH.Stream[cls][i]);
  const st = MV.stepCost({ terrain: 'clear', sideFeatures: ['steep'], cls, snow, infantry: inf }).cost; chk(`Steep ${cls}`, st, CH.Clear[cls][i] + CH.Steep[cls][i]);
  chk(`Contour x1 ${cls}`, MV.stepCost({ terrain: 'clear', solidContours: 1, cls, snow, infantry: inf }).cost, CH.Clear[cls][i] + 1);
  chk(`Contour x2 ${cls} (20.1c)`, MV.stepCost({ terrain: 'clear', solidContours: 2, cls, snow, infantry: inf }).cost, inf ? CH.Clear[cls][i] + 2 : INF);
  chk(`River ${cls}`, MV.stepCost({ terrain: 'clear', sideFeatures: ['river'], cls, snow, infantry: inf }).cost, inf ? CH.Clear[cls][i] + 4 : INF);
  for (const rt of ['secondary', 'trail']) { const e = CH['road_' + rt][cls][i];
    chk(`road ${rt} ${cls} snow=${snow}`, MV.stepCost({ terrain: 'woods', roadType: rt, cls, snow, infantry: inf }).cost, e);
    chk(`20.1e road ${rt} ignora bosque/contorno/arroyo ${cls}`, MV.stepCost({ terrain: 'woods', roadType: rt, solidContours: 1, sideFeatures: ['stream'], cls, snow, infantry: inf }).cost, e); }
  chk(`road primary ${cls} snow=${snow}`, MV.stepCost({ terrain: 'clear', roadType: 'primary', cls, snow, infantry: inf }).cost, CH.road_primary[cls][0]);
}
console.log(`movimiento: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
