// Oráculo BR: Aeródromo (foot 1 / camión 1 / Billiard Table) y Hangares (foot 1 / camión 2 / Partly Protective) del TEC de BR.
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..', '..');
const T = require(root + '/web/src/engine/tables.js'), MV = require(root + '/web/src/engine/movement.js'), A = require(root + '/web/src/engine/actions.js');
T.load(JSON.parse(fs.readFileSync(root + '/web/assets/games/br/tables.json', 'utf8')));
let n = 0, v = 0; const chk = (m, got, exp) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) { v++; console.log('VIOLACIÓN', m, 'motor', JSON.stringify(got), 'tabla', JSON.stringify(exp)); } };
const hx = JSON.parse(fs.readFileSync(root + '/web/assets/games/br/hexes.json', 'utf8'));
const af = Object.keys(hx).filter(k => hx[k][2] === 'airfield').sort(), hg = Object.keys(hx).filter(k => hx[k][2] === 'hangars').sort();
chk('hexes de aeródromo (pista y calles de rodaje)', af, ['2.33', '3.33', '3.34', '4.33', '4.34', '5.34', '5.35', '6.35']);
chk('hexes de hangar (4 iconos → 3 hexes: 4.31 contiene dos)', hg, ['3.31', '4.31', '5.32']);
const c = (terrain, cls) => MV.stepCost({ terrain, cls, infantry: true }).cost;
chk('Airfield pie 1', c('airfield', 'foot'), 1); chk('Airfield camión (ruedas) 1', c('airfield', 'wheeled'), 1); chk('Airfield oruga 1', c('airfield', 'tracked'), 1);
chk('Hangers pie 1', c('hangars', 'foot'), 1); chk('Hangers camión 2', c('hangars', 'wheeled'), 2);
chk('Clear camión sigue 2', c('clear', 'wheeled'), 2);
chk('Airfield combate = Billiard Table', A.terrainClass('airfield'), 'Billiard Table'); chk('Hangers combate = Partly Protective', A.terrainClass('hangars'), 'Partly Protective');
chk('Airfield no bloquea LOS (altura 0)', require(root + '/web/src/engine/los.js').heightOf('airfield'), 0);
// Cada hexágono de aeródromo tiene pista dibujada bajo su punto central (≥0.5 de anillo no-claro); los de hangar están a <1 hex de un icono
const Z = JSON.parse(fs.readFileSync(root + '/data_games/br/terrain_airfield.json', 'utf8'));
chk('anillo medido ≥0.5 en todos los de aeródromo', af.every(k => Z.ring[k] >= 0.5), true);
chk('límites medidos <0.5 quedan en claro: 2.32 (0.45), 6.34 (0.08)', ['2.32', '6.34'].map(k => hx[k][2]), ['clear', 'clear']);
// Mutación: si Airfield costara 2 para camión, el oráculo lo detecta
const rows = T.data.gd42_terrain_effects.rows, r = rows.find(x => x.terrain === 'Airfield'); const o = r.wheeled.normal; r.wheeled.normal = '2'; const mut = c('airfield', 'wheeled') === 1; r.wheeled.normal = o; chk('mutación detectada', mut, false);
console.log('LEDGER AF: 2.32 (anillo 0.45) y 3.33 (0.55) son frontera del dibujo de la calle de rodaje; se decidió por umbral 0.5 medido, no por texto del libro (BR no lista hexes de aeródromo). Hangares: hex más cercano al centroide de cada icono; 4.31 contiene dos iconos.');
console.log('br_airfield_oracle: ' + n + ' comprobaciones, ' + v + ' violaciones'); process.exit(v ? 1 : 0);
