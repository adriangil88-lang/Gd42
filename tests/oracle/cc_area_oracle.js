// 4.1.j CC: área de mapa por escenario (texto CC_Rules_SP: 5.1 este de 27.xx, 5.3 oeste de 23.xx, 5.4 este de 21.xx y norte del ferrocarril, 5.5 este de 30.xx y sur del ferrocarril, 5.6 este de 21.xx). Oráculo independiente: lee victory.json y prueba la función del motor con casos de borde.
const fs = require('fs'), A = require('../../web/src/engine/actions.js'), V = JSON.parse(fs.readFileSync(__dirname + '/../../web/assets/games/cc/victory.json'));
let n = 0, bad = 0; const t = (sc, hex, exp) => { n++; const got = A.inArea(V.map_area[sc], hex); if (got !== exp) { bad++; console.log('VIOL', sc, hex, 'esperado', exp, 'motor', got); } };
t('5.1', '27.10', true); t('5.1', '26.10', false); t('5.3', '22.10', true); t('5.3', '23.10', false);
t('5.4', '21.20', false); t('5.4', '22.20', true); t('5.4', '30.10', false); t('5.4', '30.17', true); t('5.4', '31.17', true); t('5.4', '31.16', false);
t('5.5', '30.10', false); t('5.5', '31.10', true); t('5.5', '31.18', false); t('5.5', '32.17', true); t('5.5', '33.17', false);
t('5.6', '21.10', false); t('5.6', '22.10', true);
console.log('LEDGER: borde «este de 21/30», hexes del ferrocarril y su línea en columnas impares son interpretaciones (ver map_area_note).');
console.log('cc_area_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
