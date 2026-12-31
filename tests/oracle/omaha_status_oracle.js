// Omaha: puerta de preparación. Fija los bloqueos abiertos y falla si el catálogo declara ready:true con ellos pendientes.
const fs = require('fs'); const D = __dirname + '/../../data_games/omaha/';
const IDX = require('../../web/assets/games/index.json'), UN = require('../../data_games/omaha/unit_names.json');
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const om = IDX.games.find(g => g.id === 'omaha');
const files = ['grid.json', 'terrain.json', 'tables.json', 'lives_rules.json', 'landing_rules.json', 'german_rules.json', 'general_rules.json', 'scenarios_teaching.json', 'scenarios_main.json', 'vsav_campaign.json', 'unit_names.json', 'module_tables.json', 'beach_map.json', 'tide_columns.json', 'beach_obstacles.json', 'shingle.json'];
chk('los 16 archivos de datos existen y se parsean', files.every(f => { try { JSON.parse(fs.readFileSync(D + f, 'utf8')); return true; } catch (e) { return false; } }));
const truth = JSON.parse(fs.readFileSync(D + 'counter_truth.json', 'utf8'));
const hasValues = fs.existsSync(D + 'unit_types.json');
// Bloqueo 1: valores de contadores
chk('BLOQUEO 1 abierto: no existe unit_types.json (valores impresos sin leer) → Omaha no puede ser ready:true', !hasValues && om.ready === false);
chk('hay nombres para ≥300 unidades pero valores de solo ' + Object.keys(truth.muestras || {}).length + ' contadores (leídos a ojo)', Object.keys(UN.unidades).length >= 300 && Object.keys(truth.muestras || {}).length < 60);
// Bloqueo 2: reglas de serie
chk('BLOQUEO 2 abierto: no hay reglas TCS 3.1 de serie en games_src/pdf', !fs.readdirSync('/home/claude/games_src/pdf').some(f => /tcs.*3\.1|TCS_v31|TCS_3/i.test(f)));
// Bloqueos 3-8
const T = JSON.parse(fs.readFileSync(D + 'terrain.json', 'utf8')); chk('BLOQUEO 3 abierto: terrain.json sin elevaciones en metros (solo tintes)', !Object.values(T.hexes).some(h => h.elev != null && h.elev !== undefined));
const SH = JSON.parse(fs.readFileSync(D + 'shingle.json', 'utf8')); chk('BLOQUEO 4 abierto: 3 de 7 huecos de brecha sin corchete', SH.huecos_brecha.filter(g => !g.corchete_gris).length === 3);
chk('BLOQUEO 5 abierto: sin pillbox_historicos.json', !fs.existsSync(D + 'pillbox_historicos.json'));
const VS = JSON.parse(fs.readFileSync(D + 'vsav_campaign.json', 'utf8')); chk('BLOQUEO 6 abierto: LCA en módulo 64 < 65 necesarios', VS.filter(p => p.name === 'LCA').length === 64);
chk('BLOQUEO 9 abierto: no hay motor Omaha (sin web/src/engine/*omaha*)', !fs.readdirSync(__dirname + '/../../web/src/engine').some(f => /omaha/i.test(f)));
chk('catálogo: Omaha ready=false y regla declarada «TCS 1.0» (por corregir a 3.1 cuando haya motor)', om.ready === false && om.rules === 'TCS 1.0');
chk('tools/OMAHA_STATUS.md existe y lista los 9 bloqueos', /9\. \*\*Motor\*\*/.test(fs.readFileSync(__dirname + '/../../tools/OMAHA_STATUS.md', 'utf8')));
console.log('LEDGER ST: este oráculo se vuelve a poner a cero (cada bloqueo se invierte) cuando exista el dato; mientras tanto impide marcar Omaha ready.');
console.log('omaha_status_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
