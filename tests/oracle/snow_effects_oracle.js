// ORÁCULO INDEPENDIENTE (Ronda 113): GD'42 1.1 «Snow» — EFECTOS y VISIBILIDAD (la tirada y su calendario ya los cubre turnflow_dice_oracle) + TCS 7.0/7.0a/7.0b/26.0.
// Método: (1) texto de las reglas; (2) tabla de visibilidad (Night 2, Twilight 5, Dawn/Dusk 10, Day ∞, nieve ≤3) leída del Turn Track de tables.json y comparada con TODAS las vías por las que el motor traza LOS/dispara/observa
// (canSee, Area Fire, Point Fire, Mortar con observador, observador de artillería, flags de AT Roll) sobre una línea recta de hexes despejados; (3) composición de columnas de artillería a partir de la tabla;
// (4) costes de movimiento de nieve leídos de la columna «(snow)» de la TEC; (5) anuncio al humano (popup con OK + HUD) y estado persistente; (6) ledger de límites.
const fs = require('fs'), root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const A = require(root + '/web/src/engine/actions.js'), H = require(root + '/web/src/engine/hexmap.js'), AM = require(root + '/web/src/engine/artmission.js'), AR = require(root + '/web/src/engine/artillery.js'), K = require(root + '/web/src/engine/clock.js'), G = require(root + '/web/src/engine/state.js'), MV = require(root + '/web/src/engine/movement.js'), AT = require(root + '/web/src/engine/atroll.js');
const TB = require(root + '/web/assets/tables.json'), hx = require(root + '/web/assets/hexes.json'), el = require(root + '/web/assets/elev.json'), UT = require(root + '/web/assets/unit_types.json').types, RL = require(root + '/web/assets/rules.json');
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
// ---- T0: textos
const t11 = RL.docs[0].blocks.find(b => b.id === '1.1').t.replace(/\s+/g, ' ');
for (const ph of ['the Soviet player rolls two dice', 'equal to or greater than the snow number', 'snow movement cost (in parentheses)', 'Maximum visibility is 3 hexes', '-2 column shift on the Artillery Adjustment Table']) eq('T0-1.1', t11.includes(ph), true, ph);
const tc = id => RL.docs[1].blocks.find(b => b.id === id).t.replace(/\s+/g, ' ');
for (const [id, ph] of [['7.0', 'any LOS longer than the Visibility number of the current turn is automatically blocked'], ['7.0a', 'The Weather result affects the entire hour after the roll'], ['7.0b', 'Night, Twilight, Dawn, and Dusk turns also reduce Visibility'], ['26.1c', 'Visibility at night is two hexes']]) eq('T0-' + id, tc(id).includes(ph), true, ph);
// ---- V0: calendario de visibilidad por tipo de turno (Turn Track impreso) × nieve
const TT = TB.turn_track, BASE = { Night: TT.visibility.Night, Twilight: TT.visibility.Twilight, Dawn: TT.visibility['Dawn/Dusk'], Dusk: TT.visibility['Dawn/Dusk'], Day: Infinity }, SNOWV = TT.visibility['Snow Turns'];
const hhmm = x => x.replace(':', ''), turnsOf = (arr, k) => (arr || []).map(x => ({ t: hhmm(x.replace(/\(.*\)/, '')), k }));
const ALL = [].concat(turnsOf(TT.turns.night_hourly, 'Night'), turnsOf(TT.turns.twilight, 'Twilight'), turnsOf(TT.turns.dawn, 'Dawn'), turnsOf(TT.turns.dusk, 'Dusk'), turnsOf(TT.turns.day_20_minute.filter(x => !/Dusk/.test(x)), 'Day'));
eq('V0-cobertura', ALL.length, 13 + 2 + 1 + 1 + 23, 'turnos del Turn Track');
for (const { t, k } of ALL) for (const snow of [false, true]) { const exp = snow ? Math.min(BASE[k], SNOWV) : BASE[k]; eq('V0', [K.kind(t), K.visibility(t, snow)], [k, exp], `turno ${t} nieve ${snow}`); }
eq('V0-nieve3', SNOWV, 3, 'Snow Turns = 3');
// ---- geometría: línea recta de hexes despejados
const clear = h => hx[h] && hx[h][2] === 'clear' && !Object.values(hx[h][3] || {}).some(f => f.includes('river'));
let line = null; for (const h of Object.keys(hx)) { if (!clear(h)) continue; for (const d of Object.keys(hx[h][5])) { const c = [h]; let x = h; for (let i = 0; i < 9; i++) { x = hx[x][5][d]; if (!x || !clear(x)) break; c.push(x); } if (c.length === 10 && c.every((q, i) => i === 0 || A.los(c[0], q, map, {}).clear) && c.every((q, i) => i < 2 || A.los(c[1], q, map, {}).clear)) { line = c; break; } } if (line) break; }
eq('geo', !!line, true, 'existe una línea recta de 10 hexes despejados con LOS libre desde su origen (la visibilidad se prueba sin interferencia del relieve)');
const mk = (uid, side, hex, key, steps, extra) => Object.assign({ uid, side, hex, steps, stepsMax: Math.max(steps, UT[key].steps || steps), mode: 'fire', ty: UT[key], category: UT[key].category, group: ((UT[key].weapon_label || '').match(/MG|mortar|Mtr|AT|IG|AA/) || [])[0], status: {}, battalion: 'X', type: key, ma: 6, moveClass: 'foot', mpUsed: 0, assigned: true }, extra || {});
const sInf = Object.keys(UT).find(k => /^su_/.test(k) && UT[k].category === 'infantry'), sTank = 'su_t34_4';
const mkSt = (us, turn, snow) => { const st = { turn, day: '29 Nov', phase: 'action1', active: 'german', snow: !!snow, units: {}, arty: { illum: {}, cont: [], missions: [] }, smoke: {}, mines: {}, log: [], scenario: '4.1', command: false, overwatch: false, sfaHex: {}, bm: {}, vm: {} }; for (const u of us) { u.phaseHex = u.hex; st.units[u.uid] = u; } A.bind(st); return st; };
// turnos representativos (sin iluminación): uno por tipo + 2 de día
const REP = [['1000', 'Day'], ['0900', 'Day'], ['0700', 'Dawn'], ['1500', 'Dusk'], ['0600', 'Twilight'], ['1600', 'Twilight'], ['2200', 'Night'], ['0300', 'Night']];
const vis = (t, snow) => { const k = K.kind(t); const b = { Night: 2, Twilight: 5, Dawn: 10, Dusk: 10, Day: Infinity }[k]; return snow ? Math.min(b, 3) : b; };
// ---- V1: A.canSee
for (const [t] of REP) for (const snow of [false, true]) for (let d = 0; d <= 9; d++) { const st = mkSt([], t, snow); eq('V1-canSee', !!A.canSee(st, map, line[0], line[d]), d <= vis(t, snow), `turno ${t} nieve ${snow} d=${d}`); }
// ---- V1b: Illum (26.2d): entre hexes iluminados el alcance de visión es ilimitado «subject to other rules»; con nieve rige el máximo de 3 hexes (1.1); iluminado→no iluminado sólo adyacente
for (const snow of [false, true]) for (let d = 0; d <= 9; d++) { const st = mkSt([], '2200', snow); st.arty.illum = { [line[0]]: { r: 12 } }; eq('V1b-ilum-ambos', !!A.canSee(st, map, line[0], line[d]), snow ? d <= 3 : true, `ambos iluminados, nieve ${snow} d=${d}`);
  const st2 = mkSt([], '2200', snow); st2.arty.illum = { [line[0]]: { r: 0.5 } }; eq('V1b-ilum-uno', !!A.canSee(st2, map, line[0], line[d]), d <= 1 || d === 0, `sólo el origen iluminado, nieve ${snow} d=${d}`); }
// ---- V2: Area Fire (MG, alcance 8): dispara sólo si el objetivo está a <= visibilidad
for (const [t] of REP) for (const snow of [false, true]) for (let d = 1; d <= 8; d++) { const st = mkSt([mk('f', 'german', line[0], 'de_mg_d2', 2), mk('e', 'soviet', line[d], sInf, 3)], t, snow); const r = A.fireArea0(st, map, ['f'], line[d], { rollF: 11, rollM: 11 }); eq('V2-areafire', !!(r && r.ok), d <= vis(t, snow), `turno ${t} nieve ${snow} d=${d}`); }
// ---- V3: Point Fire (AT gun, alcance 2×range) contra un vehículo
const AT_KEY = 'de_50AT_tow18'; eq('datos-AT', !!UT[AT_KEY] && UT[AT_KEY].fire.firer_class === 'P', true, 'cañón AT existe y es P-firer');
for (const [t] of REP) for (const snow of [false, true]) for (let d = 1; d <= Math.min(8, 2 * UT[AT_KEY].fire.range); d++) { const st = mkSt([mk('f', 'german', line[0], AT_KEY, 1), mk('e', 'soviet', line[d], sTank, 3, { stepsMax: 4 })], t, snow); let r; try { r = A.firePoint(st, map, ['f'], line[d], ['e'], { rollF: 11, rollM: 11 }); } catch (e) { r = { ok: false, why: String(e.message) }; } eq('V3-pointfire', !!(r && r.ok), d <= vis(t, snow), `turno ${t} nieve ${snow} d=${d} ${r && r.why || ''}`); }
// ---- V4: observador de artillería (18.4b: «within Visibility and LOS»)
for (const [t] of REP) for (const snow of [false, true]) for (let d = 1; d <= 8; d++) { const st = mkSt([mk('o', 'german', line[0], 'de_inf_d3_f5', 3)], t, snow); eq('V4-observador', !!AM.observerOk(st, map, 'o', line[d]), d <= vis(t, snow), `turno ${t} nieve ${snow} d=${d}`); }
// ---- V5: Mortar. Alemán (24.3a/e): lo observa cualquier unidad de su escalón que vea el objetivo (aquí el propio mortero: d <= visibilidad). Soviético (GD'42 3.2): sólo lo que el propio mortero ve o lo visto desde un hex ADYACENTE (d-1 <= visibilidad)
const SMTR = 'su_82mm'; eq('datos-Mtr', !!SMTR, true, 'existe un mortero soviético');
for (const [t] of REP) for (const snow of [false, true]) for (let d = 1; d <= 8; d++) {
  const sg = mkSt([mk('m', 'german', line[0], 'de_81mm_d2', 2), mk('e', 'soviet', line[d], sInf, 3)], t, snow); eq('V5-mortero-alemán', A.mortarObservers(sg, map, sg.units.m, line[d]).length > 0, d <= vis(t, snow), `turno ${t} nieve ${snow} d=${d}`);
  const ss = mkSt([mk('m', 'soviet', line[0], SMTR, 2), mk('e', 'german', line[d], 'de_inf_d3_f5', 3)], t, snow); eq('V5-mortero-soviético', A.mortarObservers(ss, map, ss.units.m, line[d]).length > 0, d - 1 <= vis(t, snow), `turno ${t} nieve ${snow} d=${d}`); }
// ---- E1: columna de la Artillery Adjustment Table = base + desplazamientos de la TABLA (el de nieve −2 viene del texto de 1.1)
const SH = TB.artillery_adjustment.modifiers_column_shifts; const sh = w => SH.find(x => x.when.startsWith(w)).shift;
const shUn = sh('Spotter unassigned'), shNight = sh('Night'), shTw = sh('Twilight'), sh46 = sh('Spotter range 4-6'), sh7 = sh('Spotter range 7+'), shPrep = sh('Spotter on Prep'), shHi = sh('Spotter 40m');
const colExp = f => { let c = f.start; if (f.prep) c += shPrep; if (f.un) c += shUn; if (f.hi) c += shHi; if (f.night) c += f.ill ? shNight / 2 : shNight; if (f.tw) c += shTw; if (f.snow) c += -2; if (f.range >= 7) c += sh7; else if (f.range >= 4) c += sh46; return Math.max(1, Math.min(13, c)); };
for (const start of [3, 8, 10, 13]) for (const snow of [0, 1]) for (const night of [0, 1]) for (const ill of [0, 1]) for (const tw of [0, 1]) for (const range of [1, 4, 7]) for (const un of [0, 1]) { const f = { start, snow: !!snow, night: !!night, ill: !!ill, tw: !!tw, range, un: !!un }; eq('E1-columna', AR.column({ start, spotterUnassignedOrMove: !!un, night: !!night, illuminated: !!ill, twilight: !!tw, snow: !!snow, range }), colExp(f), JSON.stringify(f)); }
eq('E1-delta', AR.column({ start: 9, snow: true, range: 1 }) - AR.column({ start: 9, snow: false, range: 1 }), -2, 'la nieve resta exactamente 2 columnas');
// la columna real de una misión: AM.columnFor lee st.snow
{ const o = mk('o', 'german', line[0], 'de_inf_d3_f5', 3); const m = { side: 'german', observer: 'o', hex: line[2] }; const base = turn => { const st = mkSt([o], turn, false); st.arty.side = { german: { start: 9, bats: {} }, soviet: { start: 8, bats: {} } }; st.opsheets = { german: [], soviet: [] }; st.command = false; return st; };
  const s0 = base('1000'), s1 = base('1000'); s1.snow = true; eq('E1-mision', AM.columnFor(s1, map, m) - AM.columnFor(s0, map, m), -2, 'AM.columnFor aplica la nieve de st.snow'); }
// ---- E2: AT Roll: «Visibility is 3 or less or at night» (+1): nieve cuenta (visibilidad 3), Twilight/Dawn/Dusk no
{ for (const [t] of REP) for (const snow of [false, true]) { const st = mkSt([mk('f', 'german', line[0], AT_KEY, 1), mk('e', 'soviet', line[2], sTank, 3, { stepsMax: 4 })], t, snow); const fl = A.atFlags(st, map, line[2], 'german', [st.units.f], st.units.e); const exp = K.kind(t) === 'Night' || vis(t, snow) <= 3; eq('E2-AT-lowvis', !!fl.lowVisibility, exp, `turno ${t} nieve ${snow}`); } }
// ---- E3: movimiento: columna «(snow)» de la TEC (leída del dato) vs motor, terrenos con mapeo explícito
const ROWS = TB.gd42_terrain_effects.rows, NAME = { clear: 'Clear', woods: 'Forest' }, CLS = { foot: 'foot', tracked: 'tracked', wheeled: 'wheeled' };
for (const [mt, nm] of Object.entries(NAME)) { const row = ROWS.find(r => r.terrain === nm); for (const cls of Object.keys(CLS)) for (const snow of [false, true]) eq('E3-mov', MV.stepCost({ terrain: mt, cls, snow, infantry: cls === 'foot' }).cost, +row[cls][snow ? 'snow' : 'normal'], `${nm} ${cls} nieve ${snow}`); }
{ const row = ROWS.find(r => r.terrain === 'Buildings'); eq('E3-edif', [row.foot.snow_same_as_normal, row.tracked.snow_same_as_normal, row.wheeled.snow_same_as_normal], [true, true, true], 'Buildings: nieve = normal («ot»)'); }
// ---- A1: el estado de nieve vale toda la hora siguiente (7.0a) y se anuncia (pendingSnow + snowLog)
{ const seq = []; const st = G.newGame(require(root + '/web/assets/roster.json'), UT, '4.1', { seed: 1 }); st.turn = '0700'; st.day = '29 Nov'; T.setRng(() => 0.99); G.startTurn(st); eq('A1-log', [st.snow, st.snowLog && st.snowLog.roll, st.snowLog && st.snowLog.number, !!st.pendingSnow], [true, 12, 9, true], 'tirada 6+6 vs 9+ => nieve, anunciada');
  st.pendingSnow = null; st.turn = '0720'; T.setRng(() => 0); G.startTurn(st); eq('A1-persiste', [st.snow, !!st.pendingSnow, st.snowLog.turn], [true, false, '0700'], 'turno de 20 min: no se re-tira; la nieve sigue; el aviso no se repite');
  st.turn = '0800'; G.startTurn(st); eq('A1-hora', [st.snow, st.snowLog.roll, !!st.pendingSnow], [false, 2, true], 'hora completa: nueva tirada 1+1 => sin nieve'); T.setRng(Math.random); }
// ---- U1: interfaz: HUD + popup de anuncio (con OK) antes de seguir
{ const g = fs.readFileSync(root + '/web/src/ui/game.js', 'utf8'); eq('U1', [/NIEVE \(visibilidad máx\. 3\)/.test(g), /function snowNext/.test(g), /pendingSnow/.test(g), /snOk/.test(g), /snowNext\(\) \|\| consOpen/.test(g)], [true, true, true, true, true], 'HUD de nieve + popup OK en runAI'); }
// ---- L: LÍMITES FIJADOS
const LEDGER = {
  'L1 Night: la visibilidad con nieve sigue siendo 2 (mín. de ambas)': () => K.visibility('0100', true),
  'L2 Twilight con nieve = 3 (la nieve recorta la visibilidad 5)': () => K.visibility('0600', true),
  'L3 hora completa = turno que termina en 00 (0700, 0800, 1500…); los de 20 min intermedios no tiran': () => ['0700', '0720', '0740', '0800', '1500', '1600', '0100'].map(K.isFullHour),
  'L4 los seis días de la campaña tienen número de nieve (Day Record Track); sin día no hay nieve': () => K.DAYS.map(d => K.snowNumber(d) > 0),
  'L5 todos los escenarios empiezan a las 0700 (hora completa): la primera tirada siempre se hace': () => Object.values(require(root + '/web/assets/roster.json').scenarios).every(s => /^0700 /.test(s.first)),
};
const LEXP = { 'L1 Night: la visibilidad con nieve sigue siendo 2 (mín. de ambas)': 2, 'L2 Twilight con nieve = 3 (la nieve recorta la visibilidad 5)': 3, 'L3 hora completa = turno que termina en 00 (0700, 0800, 1500…); los de 20 min intermedios no tiran': [true, false, false, true, true, true, true], 'L4 los seis días de la campaña tienen número de nieve (Day Record Track); sin día no hay nieve': [true, true, true, true, true, true], 'L5 todos los escenarios empiezan a las 0700 (hora completa): la primera tirada siempre se hace': true };
for (const k of Object.keys(LEDGER)) eq('LEDGER', LEDGER[k](), LEXP[k], k);
console.log(`snow_effects_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
