// Oráculo R145 — CC 1.4 «Salir del mapa» / Puntos de Reunión: texto del libro ↔ motor (A.ccSetRally/ccExitMap/ccEnterMap).
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '../..'); let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const PDF = '/home/claude/games_src/pdf/216dd0d9-CC_Rules_SP.pdf';
if (fs.existsSync(PDF)) { const T = cp.execFileSync('pdftotext', [PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).replace(/\s+/g, ' ').replace(/- /g, '-');
  for (const q of ['Salir del mapa', 'Los jugadores pueden designar áreas', 'de entrada amigas', 'Puntos de', 'Reunión para las instrucciones de fallo', 'hoja de operaciones pueden', 'salir del mapa (al coste de 1 MP)', 'zona designada', 'Estas unidades pueden en', 'hoja de operaciones implementada']) chk(T.includes(q) || T.replace(/ /g, '').includes(q.replace(/ /g, '')), 'cita no hallada «' + q + '»'); }
const A = require(path.join(ROOT, 'web/src/engine/actions.js')), Cl = require(path.join(ROOT, 'web/src/engine/clock.js'));
const Hm = require(path.join(ROOT, 'web/src/engine/hexmap.js'));
const hexes = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/cc/hexes.json'), 'utf8')); const map = { hexes: hexes.hexes || hexes };
const VD = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/cc/victory.json'), 'utf8')); require(path.join(ROOT, 'web/src/engine/victory.js')).load(VD);
Cl.config('cc');
const zA = A.ccZoneHexes(map, 'soviet', 'A'), zB = A.ccZoneHexes(map, 'soviet', 'B');
chk(JSON.stringify(zA) === JSON.stringify(VD.entry_areas.A) && JSON.stringify(zB) === JSON.stringify(VD.entry_areas.B), 'zonas canadienses A/B = victory.json entry_areas'); chk(zA.every(h => /\.3[45]$/.test(h)), 'zona A en el borde superior (filas 34/35: columnas pares/impares)');
for (const z of [1, 2, 3, 4, 5, 6]) chk(A.ccZoneHexes(map, 'german', z).join() === VD.entry_areas['Z' + z].join(), 'zona alemana ' + z + ' = entry_areas Z' + z);
const mk = (o = {}) => { const st = { turn: '0600', day: 7, units: {}, ccRally: undefined }; st.units.u = Object.assign({ uid: 'u', side: 'soviet', hex: zA[0], steps: 3, ma: 4, mpUsed: 0, failing: true, status: {}, category: 'infantry', name: 'A-RR-7 Inf' }, o); return st; };
const stub = () => { A.reinfCanEnter = () => true; A.reinfCharge = (st, m, u) => { u.mpUsed = 1; }; A.reinfHazards = () => []; };
{ const st = mk(); let r = A.ccExitMap(st, map, 'u'); chk(!r.ok, 'sin Punto de Reunión designado no sale'); A.ccSetRally(st, 'soviet', ['A']); r = A.ccExitMap(st, map, 'u'); chk(r.ok && !st.units.u.hex && st.units.u.offmap && st.units.u.mpUsed === 1, 'sale al coste de 1 MP: ' + JSON.stringify(r)); }
{ const st = mk({ failing: false }); A.ccSetRally(st, 'soviet', ['A']); chk(!A.ccExitMap(st, map, 'u').ok, 'sólo unidades que fallan su hoja'); }
{ const st = mk({ hex: zB[0] }); A.ccSetRally(st, 'soviet', ['A']); chk(!A.ccExitMap(st, map, 'u').ok, 'zona no designada (B) no vale'); }
{ const st = mk({ hex: '20.20' }); A.ccSetRally(st, 'soviet', ['A']); chk(!A.ccExitMap(st, map, 'u').ok, 'fuera de zona de entrada no vale'); }
{ const st = mk({ mpUsed: 4 }); A.ccSetRally(st, 'soviet', ['A']); chk(!A.ccExitMap(st, map, 'u').ok, 'sin 1 MP no sale'); }
{ Cl.config('gd42'); const st = mk(); st.ccRally = { soviet: ['A'] }; chk(!A.ccExitMap(st, map, 'u').ok, 'sólo CC'); Cl.config('cc'); }
{ const st = mk(); A.ccSetRally(st, 'soviet', ['A']); A.ccExitMap(st, map, 'u'); const u = st.units.u; stub();
  u.assigned = true; chk(!A.ccEnterMap(st, map, 'u', zB[0]).ok, 'no entra el mismo turno aunque tenga hoja'); u.assigned = false; { Cl.config('gd42'); u.assigned = true; st.turn = '0620'; chk(!A.ccEnterMap(st, map, 'u', zB[0]).ok, 'entrar sólo en CC'); Cl.config('cc'); u.assigned = false; st.turn = '0600'; } st.turn = '0620'; chk(!A.ccEnterMap(st, map, 'u', zB[0]).ok, 'sin hoja nueva implementada no entra'); u.assigned = true;
  chk(!A.ccEnterMap(st, map, 'u', '20.20').ok, 'debe entrar por zona amiga'); chk(!A.ccEnterMap(st, map, 'u', A.ccZoneHexes(map, 'german', '2')[0] || 'x').ok, 'no por zona del enemigo');
  const r = A.ccEnterMap(st, map, 'u', zB[0]); chk(r.ok && u.hex === zB[0] && !u.offmap, 'entra por CUALQUIER zona amiga elegible (B aunque salió por A): ' + JSON.stringify(r)); }
console.log('LEDGER 1.4: (1) los hexes de las zonas 1–6 y A–D salen de victory.json entry_areas (medidos sobre la imagen; el reglamento no da la lista); (3) hojas de tipo Movimiento con zona de entrada como objetivo NO implementadas; (4) recuperación de moral fuera del mapa «con normalidad» no verificada; (5) no hay restricción de fase para salir.');
console.log('cc_exitmap_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
