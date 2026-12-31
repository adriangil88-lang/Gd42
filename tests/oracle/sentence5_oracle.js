// ORÁCULO frase a frase (Ronda 54), bloque 18 (Artillería): 18.1b/c, 18.2b/c, 18.4a/b/c, 18.5a/b/c/d, 18.6a/b/c. Partida real 4.1 + AM.* del motor; esperados escritos a mano del texto TCS 4.02.
const path = require('path'), root = path.join(__dirname, '../..');
require(root + '/web/src/engine/tables.js').load(require(root + '/web/assets/tables.json'));
const GD = require(root + '/web/assets/gd42_data.json'), R = require(root + '/web/assets/roster.json'), T = require(root + '/web/assets/unit_types.json');
const AM = require(root + '/web/src/engine/artmission.js'), G = require(root + '/web/src/engine/state.js'), Hm = require(root + '/web/src/engine/hexmap.js'), A = require(root + '/web/src/engine/actions.js');
const map = Hm.build(require(root + '/web/assets/hexes.json'), require(root + '/web/assets/elev.json'));
let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const fresh = (turn) => { const st = G.newGame(R, T.types, '4.1', { seed: 1 }); AM.init(st, GD); st.turn = turn || '1000'; st.active = 'german'; return st; };
const HX = require(root + '/web/assets/hexes.json'); const nbh = h => Object.values(HX[h][5]).filter(q => HX[q]), clr = h => HX[h][2] === 'clear' && !Object.values(HX[h][3] || {}).some(f => f.includes('river'));
const c0 = Object.keys(HX).find(h => h[0] === 'W' && clr(h) && nbh(h).length === 6 && nbh(h).every(q => clr(q) && nbh(q).length === 6 && nbh(q).every(clr)));
const mkObs = st => { const o = Object.values(st.units).find(u => u.side === 'german' && u.category === 'infantry' && u.steps > 0 && !u.isMarker); o.hex = c0; o.mode = 'fire'; o.status = {}; for (const b of Object.values(st.arty.side.german.bats)) for (const id of b.onmap) { const u = st.units[id]; u.hex = HX[c0][5].S; u.steps = Math.max(u.steps, 1); u.mode = 'fire'; } return o; };
const target = (st, o) => { for (const n of map.neighbors(o.hex)) { const h = n.id || n; if (AM.observerOk(st, map, o.uid, h)) return h; } return null; };
const bat = (st, kind) => Object.values(st.arty.side.german.bats).find(b => b.kind === kind && b.mm && b.mm <= 122 && b.onmap.length);
const rich = st => { for (const p of Object.values(st.arty.side.german.ammo)) for (const k of Object.keys(p)) p[k] = 100; };
const pl = (st, b, o, h, extra) => AM.place(st, map, Object.assign({ side: 'german', type: 'HE', bats: [Array.isArray(b) ? b : b.name].flat(), hex: h, observer: o.uid }, extra));
{ const st = fresh(), o = mkObs(st), h = target(st, o), b = bat(st, 'battery'); rich(st);
  if (!h || !b) { console.log('fixture sin batería/hex'); process.exit(2); }
  const pool = () => JSON.stringify(st.arty.side.german.ammo);
  // 18.4b: observador en Fire Mode, con LOS, ni Suppressed ni Paralyzed; el hex puede estar vacío
  o.mode = 'move'; eq('18.4b', AM.observerOk(st, map, o.uid, h), false, 'Move Mode no observa'); o.mode = 'fire';
  o.status = { suppressed: true }; eq('18.4b', AM.observerOk(st, map, o.uid, h), false, 'Suppressed'); o.status = { paralyzed: true }; eq('18.4b', AM.observerOk(st, map, o.uid, h), false, 'Paralyzed'); o.status = {};
  eq('18.4b', AM.observerOk(st, map, o.uid, h), true, 'hex vacío observable'); const farHex = Object.keys(map.hexes).find(x => !AM.observerOk(st, map, o.uid, x)); eq('18.4b', AM.observerOk(st, map, o.uid, farHex), false, 'sin LOS/Visibilidad no');
  // 18.4a: cualquier unidad de cualquier organización observa (aquí una unidad de otra formación)
  { const other = Object.values(st.units).find(u => u.side === 'german' && u.category === 'infantry' && u.hex && u.formation !== o.formation); if (other) { other.mode = 'fire'; other.status = {}; const hh = Object.keys(map.hexes).find(x => AM.observerOk(st, map, other.uid, x)); eq('18.4a', !!hh, true, 'otra organización observa'); } }
  // 18.1b: una misión HE por batería y turno (Illum aparte); 18.2c: batería = 1 de munición, sólo de ese tipo (18.2b)
  const a0 = pool(); const r1 = pl(st, b, o, h); eq('18.1b', r1.ok, true, 'primera misión'); eq('18.2c', r1.cost, 1, 'Battery Barrage = 1 Battery Fire');
  const h2 = map.neighbors(h).map(x => x.id || x).find(x => AM.observerOk(st, map, o.uid, x)); const r2 = pl(st, b, o, h2); eq('18.1b', r2.ok, false, 'segunda misión de la misma batería en el turno');
  const changed = Object.entries(st.arty.side.german.ammo).map(([k, p]) => Object.entries(p).filter(([s, v]) => v !== JSON.parse(a0)[k][s]).length).reduce((x, y) => x + y, 0); eq('18.2b', changed, 1, 'una sola munición/calibre cambia (un solo tipo por misión)');
  // 18.1c: no se cancela tras anunciarla/colocarla: no existe API de cancelación
  eq('18.1c', Object.keys(AM).filter(k => /cancel|remove(?!Continuous)|undo/i.test(k)), [], 'sin función de cancelar'); }
// 18.2c Fast x3 / Battalion Fire 3 / Battalion-Fast-Continuous 9 (18.6b), 18.6a Fast sólo <=122mm
{ const st = fresh(), o = mkObs(st), h = target(st, o); rich(st); const bn = Object.values(st.arty.side.german.bats).filter(x => x.kind === 'battery' && x.mm && x.bn); const grp = {}; bn.forEach(x => (grp[x.bn] = grp[x.bn] || []).push(x)); const full = Object.values(grp).find(g => g.length > 1 && g.every(x => x.mm <= 122 && x.onmap.length));
  if (full) { const names = full.map(x => x.name); eq('18.2c', pl(st, names, o, h).cost, 3, 'Battalion Fire = 3 Battery Fires'); const st2 = fresh(), o2 = mkObs(st2), h2 = target(st2, o2); rich(st2); eq('18.6b', AM.place(st2, map, { side: 'german', type: 'HE', bats: names, hex: h2, observer: o2.uid, fast: true, continuous: true }).cost, 9, 'Battalion + Fast + Continuous = 9'); }
  const bb = bat(fresh(), 'battery'); { const s3 = fresh(), o3 = mkObs(s3), h3 = target(s3, o3); rich(s3); eq('18.6a', AM.place(s3, map, { side: 'german', type: 'HE', bats: [bat(s3, 'battery').name], hex: h3, observer: o3.uid, fast: true }).cost, 3, 'Fast Fire = triple');
    const big = Object.values(s3.arty.side.german.bats).find(x => x.mm > 122); if (big) { const s4 = fresh(), o4 = mkObs(s4), h4 = target(s4, o4); rich(s4); eq('18.6a', AM.place(s4, map, { side: 'german', type: 'HE', bats: [big.name], hex: h4, observer: o4.uid, fast: true }).ok, false, '>122mm no puede Fast Fire'); } } }
// 18.4c / 18.5d: Illum sin observador, en cualquier hex, de noche, no gasta la misión de la batería
{ const st = fresh('2200'); st.day = st.day; const o = mkObs(st); rich(st); const b = bat(st, 'battery'); const any = Object.keys(map.hexes)[50];
  const ri = AM.place(st, map, { side: 'german', type: 'Illum', bats: [b.name], hex: any }); eq('18.4c', ri.ok, true, 'Illum sin observador en cualquier hex'); eq('18.5d', b.used, false, 'Illum no cuenta como misión de la batería'); eq('18.5d', !!AM.place(st, map, { side: 'german', type: 'Illum', bats: [b.name], hex: any }).ok, false, 'una Illum por batería y turno'); }
// 18.5a/b, 18.6a/b/c: fuerza e Attack Zone con fireForEffect (strength en results)
{ const strengthAt = (opts, hexSel) => { const st = fresh(), o = mkObs(st), h = target(st, o); rich(st); const b = bat(st, 'battery'); const mk = st.units[b.marker]; const fp = mk.ty.strength_good_side;
    const tgt = h, adj = map.neighbors(h).map(x => x.id || x)[0];
    for (const hh of [tgt, adj]) { const u = Object.values(st.units).find(x => x.side === 'soviet' && x.category === 'infantry' && x.steps > 0 && !x.isMarker); const c = JSON.parse(JSON.stringify({ ...u, uid: 'dummy' + hh })); c.hex = hh; c.uid = 'dummy' + hh; c.status = {}; c.steps = 5; c.stepsMax = 5; c.ty = u.ty; st.units[c.uid] = c; }
    st.first = 'german'; st.arty.missions = [Object.assign({ side: 'german', type: 'HE', bats: [b.name], hex: tgt, state: 'adjusted', good: true }, opts)]; const rep = AM.fireForEffect(st, map, { rollF: 11, rollM: 11, rollP: 11 });
    const S = {}; for (const r of rep.hexes) S[r.hex === tgt ? 'zone' : r.hex === adj ? 'adj' : 'x'] = r.strength; return { fp, S }; };
  let x = strengthAt({}); eq('18.5a', [x.S.zone, x.S.adj], [2 * x.fp, x.fp], 'HE: doble de lo impreso; adyacentes la mitad');
  x = strengthAt({ continuous: true }); eq('18.6b', [x.S.zone, x.S.adj], [x.fp, x.fp / 2], 'Continuous: fuerza impresa');
  x = strengthAt({ fast: true }); eq('18.6a', [x.S.zone], [4 * x.fp], 'Fast Fire HE: cuádruple');
  x = strengthAt({ fast: true, continuous: true }); eq('18.6b', [x.S.zone], [2 * x.fp], 'Fast+Continuous: doble de lo impreso'); }

// 18.7b / 18.3(2): sin LOS de observador válido = No Shoot automático; se devuelve la munición y la batería no se gasta
{ const st = fresh(), o = mkObs(st), h = target(st, o), b = bat(st, 'battery'); rich(st); const before = JSON.stringify(st.arty.side.german.ammo); const r = pl(st, b, o, h); o.status = { suppressed: true };
  const m = r.mission; const res = AM.adjust(st, map, m, {}); eq('18.7b', [res.result, JSON.stringify(st.arty.side.german.ammo) === before, b.used], ['No Shoot', true, false], 'No Shoot automático devuelve munición');
  const st2 = fresh(), o2 = mkObs(st2), h2 = target(st2, o2), b2 = bat(st2, 'battery'); rich(st2); const bf2 = JSON.stringify(st2.arty.side.german.ammo); const m2 = pl(st2, b2, o2, h2).mission; const r2 = AM.adjust(st2, map, m2, { adj: 35 });
  if (r2.result === 'No Shoot') eq('18.7b', JSON.stringify(st2.arty.side.german.ammo) === bf2, true, 'No Shoot por tabla devuelve munición'); else eq('18.7d/e', m2.good, r2.result === 'Good Shoot', 'Good/Bad Shoot según el resultado'); }
// 18.7c: Scatter: 1-3 => 1 hex; 4-5 => 2 hexes; 6 => el oponente coloca a <=3 hexes; siempre Bad Shoot
{ for (const [d, hexes, opp] of [[1, 1, false], [3, 1, false], [4, 2, false], [5, 2, false], [6, 0, true]]) { const AR = require(root + '/web/src/engine/artillery.js'); const sc = AR.scatterDistance(d); eq('18.7c', [sc.hexes || 0, !!sc.opponentChooses], [hexes, opp], `dado ${d}`); } }
// 18.8b/18.9/18.8c/18.6c
{ const mkS = () => { const st = fresh(), o = mkObs(st), h = target(st, o); rich(st); st.first = 'german'; const b = bat(st, 'battery'); const tgt = h, adjH = map.neighbors(h).map(x => x.id || x)[0];
    const addU = (hh, key, id, steps) => { const base = Object.values(st.units).find(x => x.side === 'soviet' && x.type === key); const c = Object.assign({}, base, { uid: id, hex: hh, status: {}, steps, stepsMax: steps, mode: 'fire' }); st.units[id] = c; return c; };
    return { st, b, tgt, adjH, addU }; };
  { const { st, b, tgt, adjH, addU } = mkS(); const pk = Object.keys(T.types).find(k => /^su_t34/.test(k)); const pIn = addU(tgt, pk, 'pin', 1), pAdj = addU(adjH, pk, 'padj', 1);
    st.arty.missions = [{ side: 'german', type: 'HE', bats: [b.name], hex: tgt, state: 'adjusted', good: true }, { side: 'german', type: 'HE', bats: [b.name], hex: tgt, state: 'adjusted', good: true, continuous: true }]; st.arty.cont = [];
    const rep = AM.fireForEffect(st, map, { rollF: 11, rollM: 11, rollP: 2 }); const pts = rep.hexes.flatMap(r => r.points.map(x => [r.hex, x.uid]));
    eq('18.9a', pts.some(([h, u]) => u === 'padj'), false, 'Point adyacente a la Attack Zone no se ataca'); eq('18.9b', pts.filter(([h, u]) => u === 'pin').length, 2, 'una tirada por paso y por Barrage'); eq('18.9c', [pIn.steps, pAdj.steps], [1, 1], 'miss: sin efecto');
    eq('18.8b', [st.arty.missions.every(m => m.state === 'done'), st.arty.cont.length], [true, 1], 'sólo Continuous permanecen'); }
  { const { st, b, tgt, adjH, addU } = mkS(); const ik = Object.keys(T.types).find(k => /^su_inf/.test(k) || (/^su_/.test(k) && T.types[k].category === 'infantry')); const stay = addU(adjH, ik, 'stay', 5), mover = addU(adjH, ik, 'mover', 5);
    st.arty.cont = [{ side: 'german', type: 'HE', bats: [b.name], hex: tgt, good: true, continuous: true, state: 'adjusted' }]; const r = AM.entering(st, map, 'mover', adjH, { rollF: 66, rollM: 11 }); eq('18.8c', [stay.steps, mover.steps < 5 || !!(r && r.steps === 0)], [5, true], 'sólo afecta a la unidad que entra'); }
  { const kat = Object.values(fresh().arty.side.soviet.bats).find(x => x.kind === 'rocket'); if (kat) { const st = fresh(); st.first = 'german'; const k2 = Object.values(st.arty.side.soviet.bats).find(x => x.kind === 'rocket'); const tg = c0, nbr = HX[c0][5].N;
      const u1 = Object.values(st.units).find(x => x.side === 'german' && x.category === 'infantry' && !x.isMarker); const u2 = Object.assign({}, u1, { uid: 'adj1', hex: nbr, status: {}, steps: 5, stepsMax: 5 }); u1.hex = tg; u1.status = {}; u1.steps = 5; u1.stepsMax = 5; st.units.adj1 = u2;
      st.arty.missions = [{ side: 'soviet', type: 'Rocket', bats: [k2.name], hex: tg, state: 'adjusted', good: true }]; const rep = AM.fireForEffect(st, map, { rollF: 11, rollM: 11 }); eq('18.6c', rep.hexes.map(r => r.hex).sort(), [tg, nbr].sort(), 'Attack Zone del Rocket = radio 5 (GD\'42 3.1c, marcador «Radius 5»): el hex objetivo y el adyacente están dentro; los hexes fuera del radio no se ven afectados (sentence7_oracle comprueba el radio exacto)');
      const obs = Object.values(st.units).find(x => x.side === 'soviet' && x.category === 'infantry' && !x.isMarker); obs.hex = c0; obs.mode = 'fire'; obs.status = {}; for (const id of k2.onmap) { const u = st.units[id]; u.hex = HX[c0][5].S; u.steps = Math.max(1, u.steps); }
      const st3 = fresh(); const kb = Object.values(st3.arty.side.soviet.bats).find(x => x.kind === 'rocket'); for (const id of kb.onmap) { const u = st3.units[id]; u.hex = c0; u.steps = Math.max(1, u.steps); } rich(st3); for (const o of Object.values(st3.arty.side.soviet.ammo)) for (const kk of Object.keys(o)) o[kk] = 50;
      eq('18.6c', [AM.place(st3, map, { side: 'soviet', type: 'Rocket', bats: [kb.name], hex: HX[c0][5].N, preplanned: true, fast: true }).ok, AM.place(st3, map, { side: 'soviet', type: 'Rocket', bats: [kb.name], hex: HX[c0][5].NE, preplanned: true, continuous: true }).ok], [false, false], 'Rocket: ni Fast ni Continuous'); } } }
console.log(`sentence5_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
