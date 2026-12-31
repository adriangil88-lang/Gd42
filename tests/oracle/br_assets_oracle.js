// BR: integridad de activos. Toda imagen de pieza existe; todo template del roster tiene pieza; todo type_key existe en unit_types.
const fs = require('fs'), O = __dirname + '/../../web/assets/games/br/', P = require(O + 'pieces.json').pieces, R = require(O + 'roster.json'), T = require(O + 'unit_types.json').types;
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
for (const p of P) for (const [k, v] of Object.entries(p.images)) chk('imagen ' + p.id + '/' + k + ' = ' + v, fs.existsSync(O + 'counters/' + v));
const ids = new Set(P.map(p => p.id)); const miss = [...new Set(R.units.map(u => u.template_id).filter(t => t && !ids.has(t)))]; chk('templates sin pieza: ' + miss.slice(0, 5), miss.length === 0);
const tk = [...new Set(R.units.map(u => u.type_key).filter(k => k && !T[k]))]; chk('type_key sin tipo: ' + tk.slice(0, 5), tk.length === 0);
for (const k of ['us_p400', 'us_f4f', 'br_ship_140', 'br_ship_127', 'br_bty_105']) chk('tipo ' + k, !!T[k]);
console.log('LEDGER: reverso de «6 Radio Plt» ausente en el módulo (se usa el anverso); contadores de batería 105mm generados (sin imagen en el módulo).');
console.log('br_assets_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
