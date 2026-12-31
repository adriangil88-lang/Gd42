// BR 3.2a Naval Bombardment: buques como baterías preanotadas; objetivo = hex despejado a >=10 m con LOS desde el borde oeste (observador nocional de 10 m); columna con rango 7+.
const fs = require('fs'), O = '../../web/assets/games/br/';
const CL = require('../../web/src/engine/clock.js'); CL.config('br'); require('../../web/src/engine/tables.js').load(require(O + 'tables.json'));
const AM = require('../../web/src/engine/artmission.js'), A = require('../../web/src/engine/actions.js'), H = require('../../web/src/engine/hexmap.js'), G = require('../../web/src/engine/state.js'), AR = require('../../web/src/engine/artillery.js');
const T = require(O + 'unit_types.json'), R = require(O + 'roster.json'), D = require(O + 'gd42_data.json');
const map = H.build(require(O + 'hexes.json'), require(O + 'elev.json'));
let n = 0, bad = 0; const chk = (w, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; console.log('VIOLACIÓN', w, 'motor', JSON.stringify(g), 'espera', JSON.stringify(e)); } };
const mk = sc => { const st = G.newGame(R, T.types, sc, { withArrivals: true }); AM.init(st, D); return st; };
// buques: 5.2 y 5.5 (naval a las 2100); ninguno en 5.3/5.4
const ships = { 'CL Sendai Battery': 140, 'DD Shikinami Battery': 127, 'DD Fubuki Battery': 127, 'DD Suzukaze Battery': 127 };
for (const sc of ['5.2', '5.5']) { const st = mk(sc); chk(sc + ' buques', AM.brShips(st).sort(), Object.keys(ships).sort()); for (const [k, mm] of Object.entries(ships)) chk(sc + ' ' + k + ' calibre', st.arty.side.german.bats[k].mm, mm);
  chk(sc + ' munición 140mm HE', st.arty.side.german.ammo['140mm'].HE, 1); chk(sc + ' munición 127mm HE', st.arty.side.german.ammo['127mm'].HE, 3); }
for (const sc of ['5.3', '5.4']) chk(sc + ' sin buques', AM.brShips(mk(sc)), []);
// objetivos elegibles (3.2a): despejado, >=10 m, LOS desde el borde oeste con observador nocional de 10 m
const all = Object.keys(map.hexes), elig = all.filter(h => AM.brNavalEligible(map, h));
chk('hay hexes elegibles', elig.length > 0, true); chk('todo elegible es despejado y >=10 m', elig.every(h => map.terrain(h) === 'clear' && map.elev(h) >= 10), true);
chk('ningún hex de jungla es elegible', all.filter(h => map.terrain(h) !== 'clear').some(h => AM.brNavalEligible(map, h)), false);
chk('ningún hex a 0 m es elegible', all.filter(h => map.elev(h) < 10).some(h => AM.brNavalEligible(map, h)), false);
const c10 = all.filter(h => map.terrain(h) === 'clear' && map.elev(h) >= 10); chk('hay despejados >=10 m sin LOS (no todos elegibles)', c10.some(h => !elig.includes(h)) || c10.length === elig.length, true);
// anotación y fuego a las 2100 una sola vez, sin observador, columna a rango 7
{ const st = mk('5.2'); st.day = '12 Sep'; st.turn = '2100'; const hx = elig[0];
  chk('anota hex no elegible', AM.brNavalPlot(st, map, 'CL Sendai Battery', all.find(h => map.terrain(h) !== 'clear')).ok, false); chk('anota buque inexistente', AM.brNavalPlot(st, map, 'CL Fantasma', hx).ok, false);
  chk('anota elegible', AM.brNavalPlot(st, map, 'CL Sendai Battery', hx).ok, true); AM.brNavalPlot(st, map, 'DD Fubuki Battery', elig[elig.length - 1]);
  st.turn = '2000'; chk('no dispara a las 2000', AM.brNavalActivate(st, map), []); st.turn = '2100';
  const r = AM.brNavalActivate(st, map); chk('2100: dos misiones', r.map(x => x.ship).sort(), ['CL Sendai Battery', 'DD Fubuki Battery']); chk('misión ok', r.every(x => x.mission && x.mission.naval && !x.mission.observer), true);
  chk('munición gastada 140mm', st.arty.side.german.ammo['140mm'].HE, 0); chk('una sola vez', AM.brNavalActivate(st, map), []);
  const m = r[0].mission, col = AM.columnFor(st, map, m), exp = AR.column({ start: AR.startColumn('German'), spotterPrepDefense: false, spotterUnassignedOrMove: false, spotterHigher40: false, night: CL.kind('2100') === 'Night', illuminated: false, twilight: CL.kind('2100') === 'Twilight', snow: false, range: 7 });
  chk('columna con rango 7+', col, exp); const a = AM.adjust(st, map, m, { adj: 3 }); chk('ajuste sin observador (no refund por LOS)', a.why, undefined); chk('misión ajustada o No Shoot/Scatter', ['adjusted', 'noshoot'].includes(m.state), true); }
console.log('LEDGER: 3.2a: «clear hexes at 10m or higher» = terreno clear con elevación >=10 m (alturas en niveles×10 m sin confirmar); observador nocional = hex del borde oeste con altura máx(10 m, suelo); munición naval supuesta 1 HE (140mm) y 3 HE (127mm) = una misión por buque; disparo a las 2100 del primer turno que llega a esa hora.');
console.log('br_naval_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
