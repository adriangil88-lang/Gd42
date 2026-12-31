// ORÁCULO INDEPENDIENTE (Ronda 115): GD'42 3.1/3.1a–e (artillería soviética: spotters, Battalion Fire, Fast Fire, Katyusha, 376 Howitzer) y 2.1a (TRPs alemanes).
// Método: (1) frases del texto; (2) tabla «Attached to» leída del TEXTO de 3.1 (no de ATTACH del motor) y matriz COMPLETA observador×batería: para cada formación soviética del roster y cada batallón de la tabla, la
// colocación (AM.place) de una misión no preplaneada se acepta sii el observador pertenece a la unidad a la que está agregada la artillería (o es 1st Gd Tank/49th Tank para 461/463/464); (3) restricciones 3.1b/c/d(2)/e
// (Rocket/376/Fast Fire sólo preplaneados, Battalion Fire, Illum sin observador); (4) TRP (2.1a): la distancia del Adjustment Table usa el TRP sólo si el observador tiene LOS libre y visibilidad al hex TRP; (5) LEDGER.
const fs = require('fs'), root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js'), A = require(root + '/web/src/engine/actions.js'), H = require(root + '/web/src/engine/hexmap.js'), D = require(root + '/web/src/engine/deploy.js'), AM = require(root + '/web/src/engine/artmission.js');
const GD = require(root + '/web/assets/gd42_data.json'), R = require(root + '/web/assets/roster.json'), UTj = require(root + '/web/assets/unit_types.json'), hx = require(root + '/web/assets/hexes.json'), el = require(root + '/web/assets/elev.json'), RL = require(root + '/web/assets/rules.json'), VIC = require(root + '/web/assets/victory.json');
const map = H.build(hx, el); let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const blk = (d, id) => RL.docs[d].blocks.find(b => b.id === id).t.replace(/\s+/g, ' ');
// ---- T0
for (const [id, ph] of [['3.1a', 'All Soviet artillery fires are conducted as Battalion Fire Missions'], ['3.1b', 'only utilize Fast Fire for pre-planned barrages'], ['3.1c', 'attack radius of 5 hexes with a fire factor of 16'], ['3.1c', 'may only fire pre-planned barrages'],
  ['3.1d', 'must utilize spotters from the unit to which they are attached'], ['3.1d', 'may spot for the 461st, 463rd or 464th Artillery Battalions'], ['3.1d', 'can only fire using pre-planned barrages'], ['3.1e', 'This method of fire is the only way in which the Katyusha or Fast Fire rules may be used'], ['2.1a', 'still need a regular spotter with a clear LOS to the target and TRP hexes']])
  eq('T0-' + id, blk(0, id).includes(ph), true, 'frase: ' + ph);
// tabla «Attached to» del texto de 3.1: 4 agregaciones en el orden de los batallones con unidad (1-695, 461, 463, 464)
const t31 = blk(0, '3.1'); const att = /Attached to (.*)$/.exec(t31)[1]; const names = [...att.matchAll(/(\d+)(?:st|rd|th) (Regt|Mech Bde)/g)].map(m => m[1] + ' ' + m[2]);
eq('T1-tabla', names, ['1319 Regt', '1 Mech Bde', '3 Mech Bde', '10 Mech Bde'], 'agregaciones del texto de 3.1');
const BN = ['1-695', '461', '463', '464'], ATTACH = Object.fromEntries(BN.map((b, i) => [b, names[i]]));   // 1-695→1319 Regt, 461→1 Mech Bde, 463→3, 464→10
const pathOk = (fk, want) => { const segs = fk.split('/'); const w = want.replace(' Regt', ' RR').replace(/^(\d+) Mech Bde$/, '$1 Mech Bde'); return segs.includes(w); };
const EXC = fk => { const s = fk.split('/'); return s.includes('1 Gd Tank Bde') || s.includes('49 Tank Bde'); };
const allowed = (bn, fk) => pathOk(fk, ATTACH[bn]) || (bn !== '1-695' && EXC(fk));
// ---- estado real con batallones soviéticos (4.3 trae 463/376/405; construimos los demás sobre una copia)
const mkState = turn => { const st = G.newGame(R, UTj.types, '4.3', { seed: 3 }); st._firstDone = true; D.autoDeploy(st, map, hx, VIC.towns, () => 0.5, {}); AM.init(st, GD); G.startTurn(st); st.snow = false; if (turn) st.turn = turn; return st; };
let st = mkState('1000');
// geometría: observador O, objetivo T a 3 hexes en línea recta despejada con LOS libre
const clear = h => hx[h][2] === 'clear' && !Object.values(hx[h][3] || {}).some(f => f.includes('river'));
let O = null, TG = null; for (const h of Object.keys(hx)) { if (!clear(h)) continue; for (const d of Object.keys(hx[h][5])) { let x = h; const ch = [h]; for (let i = 0; i < 4; i++) { x = hx[x][5][d]; if (!x || !hx[x] || !clear(x)) { ch.length = 0; break; } ch.push(x); } if (ch.length === 5 && A.los(ch[0], ch[4], map, {}).clear && A.los(ch[0], ch[2], map, {}).clear) { O = ch[0]; TG = ch[4]; var MID = ch[2], FAR = ch[3]; break; } } if (O) break; }
eq('geo', !!O, true, 'línea despejada de 5 hexes con LOS libre');
const sov = Object.values(st.units).filter(u => u.side === 'soviet' && !u.isMarker && u.steps > 0);
const fkeys = [...new Set(R.units.filter(u => u.side === 'soviet').map(u => u.formation_key))].filter(k => !/VVS/.test(k));
const infOf = fk => sov.find(u => u.formation === fk) || sov.find(u => u.category === 'infantry');
// batallones que podemos probar con AM.place: cualquier nombre de la tabla se inserta como batería ficticia clonando una existente
const sd = st.arty.side.soviet, base = sd.bats['463']; const mkBat = (name, o) => { sd.bats[name] = Object.assign({}, base, { name, bn: null }, o || {}); return sd.bats[name]; };
for (const bn of BN) if (!sd.bats[bn]) mkBat(bn);
const reset = () => { for (const p of Object.values(sd.ammo || {})) for (const k of Object.keys(p)) p[k] = 99; st.arty.missions = []; for (const b of Object.values(sd.bats)) { b.used = false; b.plan = null; } };
let cov = 0;
for (const bn of BN) for (const fk of fkeys) { reset(); const u = Object.values(st.units).find(x => x.side === 'soviet' && !x.isMarker && x.category === 'infantry'); const save = [u.hex, u.formation, u.mode, u.steps, JSON.stringify(u.status)];
  u.hex = O; u.formation = fk; u.mode = 'fire'; u.steps = Math.max(1, u.steps); u.status = {}; const r = AM.place(st, map, { side: 'soviet', type: 'HE', bats: [bn], hex: TG, observer: u.uid });
  [u.hex, u.formation, u.mode, u.steps] = save.slice(0, 4); u.status = JSON.parse(save[4]); cov++;
  const exp = allowed(bn, fk); const gotSp = r.ok || !/3\.1d/.test(r.why || ''); eq('S1-matriz', gotSp, exp, `batería ${bn} observador de ${fk}: la restricción 3.1d(1) ${exp ? 'no debe' : 'debe'} bloquear`); }
eq('S1-cobertura', cov, BN.length * fkeys.length, 'combinaciones batería × formación');
// ---- 3.1b/c/d(2)/e: sólo preplaneados
reset(); const obs = Object.values(st.units).find(x => x.side === 'soviet' && x.category === 'infantry'); obs.hex = O; obs.mode = 'fire'; obs.status = {}; obs.formation = '22nd Army/3 Mech Corps/3 Mech Bde/451 Mot Bn';
reset(); eq('S2-control', AM.place(st, map, { side: 'soviet', type: 'HE', bats: ['463'], hex: TG, observer: obs.uid }).ok, true, 'control(' + JSON.stringify(AM.place(st, map, { side: 'soviet', type: 'HE', bats: ['463'], hex: TG, observer: obs.uid }).why) + '): 463 normal con observador de su Brigada (451 Mot, 3 Mech Bde) y LOS libre sí se acepta (si no, los rechazos de abajo serían vacíos)');
for (const [name, extra] of [['1-405', {}], ['2-405', {}], ['1-376', {}], ['2-376', {}], ['463', { fast: true }]]) { reset(); const b = sd.bats[name]; const isRk = b.kind === 'rocket'; const r = AM.place(st, map, Object.assign({ side: 'soviet', type: isRk ? 'Rocket' : 'HE', bats: [name], hex: TG, observer: obs.uid }, extra));
  eq('S2-no-preplan', r.ok, false, `${name}${extra.fast ? ' Fast' : ''} sin preplanear debe rechazarse`); reset(); const r2 = AM.place(st, map, Object.assign({ side: 'soviet', type: isRk ? 'Rocket' : 'HE', bats: [name], hex: TG, preplanned: true }, extra, extra.fast ? {} : {}));
  eq('S2-preplan-ok', r2.ok, true, `${name}${extra.fast ? ' Fast' : ''} preplaneado sin observador (TCS 18.6a: Fast Fire ≤122 mm; 76 mm cumple): ${JSON.stringify(r2.why)}`); }
// Illum (TCS 18.4c): sin observador y de noche; 3.1d no lo restringe (de día no hay Illum)
{ const stN = mkState('2200'); const sdN = stN.arty.side.soviet; for (const p of Object.values(sdN.ammo || {})) for (const k of Object.keys(p)) p[k] = 99; const wrong = Object.values(stN.units).find(x => x.side === 'soviet' && !x.isMarker && x.category === 'infantry'); wrong.formation = '22nd Army/114 RB/1 Bn'; const r = AM.place(stN, map, { side: 'soviet', type: 'Illum', bats: ['463'], hex: TG, observer: wrong.uid }); eq('S4-illum', [r.ok, !!r.ok], [true, true], 'Illum nocturno sin observador permitido: ' + JSON.stringify(r.why));
  const stD = mkState('1000'); for (const p of Object.values(stD.arty.side.soviet.ammo || {})) for (const k of Object.keys(p)) p[k] = 99; eq('S4-illum-dia', AM.place(stD, map, { side: 'soviet', type: 'Illum', bats: ['463'], hex: TG }).ok, false, 'de día no hay Illum (26.0)'); }
// 3.1e: una batería con barrage preplaneado pendiente no dispara misiones normales
reset(); { const p = AM.plot(st, map, { side: 'soviet', bats: ['463'], hex: TG, start: '1700', duration: 1 }); eq('S5-plot', p.ok, true, 'trazar barrage a las 1700 (≥6 h tras las 1000): ' + JSON.stringify(p.why));
  const r = AM.place(st, map, { side: 'soviet', type: 'HE', bats: ['463'], hex: TG, observer: obs.uid }); eq('S5-pendiente', [r.ok, /3\.1e/.test(r.why || '')], [false, true], 'con preplot pendiente la batería no dispara otras misiones');
  eq('S5-llega-6h', [AM.plot(st, map, { side: 'soviet', bats: ['2-376'], hex: TG, start: '1500', duration: 1 }).ok, AM.plot(st, map, { side: 'soviet', bats: ['2-376'], hex: TG, start: '1600', duration: 1 }).ok], [false, true], 'empezado el escenario (1000), el barrage llega ≥6 h después: 1500 no, 1600 sí (3.1e + errata 9)');
  const p2 = AM.plot(st, map, { side: 'soviet', bats: ['463'], hex: TG, start: '1500', duration: 1 }); eq('S5-6h', p2.ok, false, 'un segundo plan <6 h tras el primero se rechaza (3.1e)'); }
// Fast Fire con 122 mm y preplaneado: aceptado; HE no preplaneado con 1-376 ya rechazado arriba
reset(); eq('S3-fast-122', AM.place(st, map, { side: 'soviet', type: 'HE', bats: ['1-376'], hex: TG, preplanned: true, fast: true }).ok, true, '122mm Fast Fire preplaneado permitido');
// 3.1a: coste = 3 por misión de batallón (Battalion Fire) y humo/Illum un solo marcador
// ---- TRP (2.1a)
st = mkState('1000'); const gobs = Object.values(st.units).find(x => x.side === 'german' && x.category === 'infantry' && !x.isMarker); gobs.hex = O; gobs.mode = 'fire'; gobs.status = {};
const dist = (a, b) => A.dist(map, a, b); const mm = { side: 'german', hex: TG };
st.trp = []; eq('R0', AM.rangeFor(st, map, mm, gobs), dist(O, TG), 'sin TRP: distancia observador-objetivo');
// TRP visible (MID con LOS) más cerca del objetivo ⇒ se usa
st.trp = [MID]; eq('R1', AM.rangeFor(st, map, mm, gobs), Math.min(dist(O, TG), dist(MID, TG)), 'TRP con LOS libre y visible sustituye al observador');
// TRP detrás de un obstáculo (sin LOS desde O) ⇒ no cuenta aunque esté pegado al objetivo
let HID = null; for (const h of Object.keys(hx)) if (dist(h, TG) <= 1 && dist(O, h) >= 3 && !A.los(O, h, map, {}).clear) { HID = h; break; }
if (HID) { st.trp = [HID]; eq('R2', AM.rangeFor(st, map, mm, gobs), dist(O, TG), `TRP ${HID} sin LOS desde el observador no sustituye la distancia`); st.trp = [HID, MID]; eq('R2b', AM.rangeFor(st, map, mm, gobs), Math.min(dist(O, TG), dist(MID, TG)), 'con dos TRP cuenta sólo el visible'); }
else { n++; console.log('AVISO: sin hex oculto cerca del objetivo (R2 no probado)'); }
// de noche (visibilidad 2, 7.0: «any LOS longer than the Visibility number is automatically blocked») el TRP a 2 hexes se ve y el de 3 no
st.turn = '2200'; st.trp = [MID]; eq('R3a', AM.rangeFor(st, map, mm, gobs), Math.min(dist(O, TG), dist(MID, TG)), 'noche: TRP a 2 hexes (≤ visibilidad 2) cuenta');
st.trp = [FAR]; eq('R3b', AM.rangeFor(st, map, mm, gobs), dist(O, TG), 'noche: TRP a 3 hexes (> visibilidad 2) no cuenta aunque haya LOS');
st.turn = '1000'; st.trp = [FAR]; eq('R3c', AM.rangeFor(st, map, mm, gobs), Math.min(dist(O, TG), dist(FAR, TG)), 'día: TRP a 3 hexes con LOS cuenta');
// los soviéticos no tienen TRP
st.turn = '1000'; st.trp = [MID]; eq('R4', AM.rangeFor(st, map, { side: 'soviet', hex: TG }, gobs), dist(O, TG), 'TRP sólo alemán');
const LEDGER = [
  ['L0', 'Mutante equivalente: «|49 Tk» del regex de excepción (la ruta «49 Tank Bde/49 Tk Bn» ya contiene «49 Tank»).'],
  ['L1', 'Observador soviético «de la unidad a la que está agregada»: se compara por elemento exacto de la ruta de formación (formation_key); las unidades sueltas de la 376/405 no tienen agregación y sólo disparan preplaneado.'],
  ['L2', 'Illum no necesita observador (TCS 18.4c): 3.1d no se aplica.'],
  ['L3', 'TRP: el texto no limita su número ni cuándo se designan; la IA se limita por política (4).'],
  ['L4', 'TRP visible = LOS libre (A.los) y A.canSee (visibilidad 7.0) desde el observador al hex TRP.'],
];
console.log(`spotters_trp_oracle: ${n} comprobaciones, ${bad} violaciones; LEDGER ${LEDGER.length} límites fijados`);
process.exit(bad ? 1 : 0);
