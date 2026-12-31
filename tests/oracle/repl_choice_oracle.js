// ORÁCULO DE ELECCIÓN EN REEMPLAZOS (Ronda 100) — GD'42 2.4 (alemán) y 3.8 (soviético). Modelo propio escrito desde el texto:
//  2.4 «may be added to any GD Infantry or MG unit on the map» (el jugador ELIGE a quién); «roll one die and halve the result rounding up. This number of Vehicle steps may be brought back into play from the dead pile. Add or place such steps or units within 5 hexes of a Vehicle unit from its Vehicle Morale formation, but not within 8 hexes of any enemy unit. Formations with no Vehicle steps remaining may not receive vehicle replacements.»
//  3.8 «rolls three dice … may be added to any Infantry or MG unit. Also roll one die … that number of Vehicle steps may be added to any multi-step vehicle counters with step losses.»
// Se comprueba: R1 el gancho P.picker recibe EXACTAMENTE el conjunto legal de candidatos (unidades GD con déficit; hexes legales a ≤5 de un Vehicle con pasos de SU formación de Vehicle Morale y a >8 de todo enemigo; vehículos multipaso con bajas con ancla y sin enemigos a ≤8); R2 la elección del jugador se respeta (unidad, nº de pasos, hex); R3 una elección ilegal se ignora (cae al reparto por orden) y nunca crea un estado ilegal; R4 conservación: pasos ≤ máximo, presupuesto 2d6 / ⌈d6/2⌉ / 3d6 / d6 no se excede, el sobrante se pierde sólo si no hay candidatos; R5 sin gancho el resultado sigue siendo legal; R6 contabilidad de dados: P.auto tira exactamente 2d6 + 1d6 (3 extracciones), P.autoSoviet 3d6 + 1d6 (4); R7 los hexes legales NO cambian por unidades de OTRA formación de Vehicle Morale ni por vehículos sin pasos.
const root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const H = require(root + '/web/src/engine/hexmap.js'), P = require(root + '/web/src/engine/replace.js');
const AI = require(root + '/web/src/ai/ai.js');
const hx = require(root + '/web/assets/hexes.json'), el = require(root + '/web/assets/elev.json'); const map = H.build(hx, el), ids = Object.keys(hx);
let n = 0, bad = 0; const seen = {}; const viol = (r, m) => { bad++; seen[r] = (seen[r] || 0) + 1; if (seen[r] <= 4) console.log('VIOL', r, m); };
const cube = id => { const [x, y] = hx[id]; const q = x / 81.358, r = y / 93.96 - q / 2; return [q, r]; };
const dist = (a, b) => { const p = cube(a), q = cube(b), dq = p[0] - q[0], dr = p[1] - q[1]; return Math.round((Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2); };
let seed = (+process.argv[2] || 1) >>> 0; const rnd = k => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * k); };
let draws = []; T.setRng(() => { const v = rnd(1e6) / 1e6; draws.push(1 + Math.floor(v * 6)); return v; });
const key = u => u.moraleGroup + (u.company ? '#' + u.company : '');   // clave de Vehicle Morale: formación (+ compañía si la formación se lleva por compañías; aquí ninguna usa «per»)
let CH = []; const cnt = { ai: 0, runs: 0, pickInf: 0, pickRet: 0, pickAdd: 0, illegal: 0, sov: 0, noAnchor: 0, picked: 0 };
for (let it = 0; it < 500; it++) {
  const base = ids[rnd(ids.length)], near = ids.filter(h => dist(base, h) <= 12); if (near.length < 30) continue;
  const st = { turn: '0300', day: '30 Nov', units: {} }; let k = 0;
  const add = (side, cat, hex, steps, max, extra) => { const uid = 'u' + k++; st.units[uid] = Object.assign({ uid, side, category: cat, hex, steps, stepsMax: max, status: {}, formation: 'Großdeutschland/X', moraleGroup: 'F1', group: cat === 'vehicle' ? 'Veh' : 'Inf' }, extra || {}); return uid; };
  for (let i = 0; i < 2 + rnd(4); i++) add('german', 'infantry', near[rnd(near.length)], 1 + rnd(2), 3);
  add('german', 'infantry', near[rnd(near.length)], 1, 3, { formation: 'Otra/Formación', moraleGroup: 'Z', company: undefined });   // no GD ⇒ no elegible
  const nv = 1 + rnd(3); for (let i = 0; i < nv; i++) add('german', 'vehicle', near[rnd(near.length)], 1 + rnd(2), 3, { moraleGroup: rnd(2) ? 'F1' : 'F2' });
  if (rnd(3) === 0) add('german', 'vehicle', near[rnd(near.length)], 0, 3, { moraleGroup: 'F1' });   // formación sin pasos en el hex: no sirve de ancla (steps 0 con hex = muerto en mapa)
  for (let i = 0; i < 1 + rnd(3); i++) add('german', 'vehicle', null, 0, 1, { hex: null, moraleGroup: rnd(2) ? 'F1' : 'F2' });
  for (let i = 0; i < rnd(3); i++) add('soviet', 'infantry', near[rnd(near.length)], 1, 2);
  for (let i = 0; i < 3; i++) add('soviet', 'vehicle', near[rnd(near.length)], 1 + rnd(2), 3);
  const before = JSON.parse(JSON.stringify(st.units)); const foes = () => Object.values(st.units).filter(e => e.side === 'soviet' && e.hex && e.steps > 0);
  // ---- modelo del texto para los conjuntos legales ----
  const anchorsOf = (u, U) => Object.values(U).filter(x => x.side === 'german' && x.category === 'vehicle' && x.hex && x.steps > 0 && key(x) === key(u));
  const legalHexes = (d, U) => { const an = anchorsOf(d, U); if (!an.length) return []; return ids.filter(h => an.some(a => dist(a.hex, h) <= 5) && !Object.values(U).some(e => e.side === 'soviet' && e.hex && e.steps > 0 && dist(e.hex, h) <= 8)); };
  const stackOk = (U, h) => Object.values(U).filter(x => x.side === 'german' && x.hex === h && x.steps > 0 && x.category === 'vehicle').reduce((a, x) => a + x.steps, 0) + 1 <= 6;
  const rolls = [2 + rnd(11), 1 + rnd(6)], budgetInf = rolls[0], budgetVeh = Math.ceil(rolls[1] / 2);
  const mode = rnd(4);   // 0 sin gancho; 1 gancho que elige al azar entre lo legal; 2 gancho que devuelve basura/ilegal; 3 la IA (AI.replPick, autoaprendizaje)
  P.picker = mode === 0 ? null : mode === 3 ? (stx, side, kind, cands, left, mp) => { n++; cnt.ai++; const lvl = 1 + rnd(3), c = AI.replPick(stx, side, lvl, kind, cands, left, mp); if (AI.replPick(stx, side, 0, kind, cands, left, mp) !== null) viol('R9-nivel0-no-null', kind);
      if (c === null) return null; const ok = kind === 'veh' ? cands.some(o => o.u.uid === c.uid && o.t === c.t && (o.t !== 'ret' || o.hexes.includes(c.hex))) : cands.some(u => u.uid === c.uid); n++; if (!ok) viol('R9-IA-elección-ilegal', JSON.stringify(c)); return c; } : (stx, side, kind, cands, left) => {
    n++; cnt.picked++;
    if (stx !== st || side !== 'german') viol('R1-lado', side);
    if (kind === 'inf') { cnt.pickInf++; const exp = Object.values(st.units).filter(u => u.side === 'german' && u.hex && u.steps > 0 && u.steps < u.stepsMax && u.category === 'infantry' && /Großdeutschland/.test(u.formation)).map(u => u.uid).sort(), got = cands.map(u => u.uid).sort();
      n++; if (JSON.stringify(exp) !== JSON.stringify(got)) viol('R1-candidatos-inf', `esperado ${exp} motor ${got}`); if (mode === 2) { cnt.illegal++; return rnd(2) ? 'zzz' : Object.keys(st.units).find(i => st.units[i].side === 'soviet'); } const c = cands[rnd(cands.length)]; CH.push({ uid: c.uid }); return { uid: c.uid, n: 1 + rnd(3) }; }
    if (kind === 'veh') { const expRet = Object.values(st.units).filter(d => d.side === 'german' && d.category === 'vehicle' && d.steps <= 0 && !d.hex && legalHexes(d, st.units).filter(h => stackOk(st.units, h)).length).map(d => d.uid).sort(), gotRet = cands.filter(o => o.t === 'ret').map(o => o.u.uid).sort();
      n++; if (JSON.stringify(expRet) !== JSON.stringify(gotRet)) viol('R1-candidatos-devolución', `esperado ${expRet} motor ${gotRet}`);
      for (const o of cands.filter(o => o.t === 'ret')) { n++; const e = legalHexes(o.u, st.units).filter(h => stackOk(st.units, h)).sort(), g = o.hexes.slice().sort(); if (JSON.stringify(e) !== JSON.stringify(g)) viol('R1-hexes-legales', `${o.u.uid}: esperado ${e.length} hexes, motor ${g.length}`); }
      const expAdd = Object.values(st.units).filter(u => u.side === 'german' && u.category === 'vehicle' && u.hex && u.steps > 0 && u.steps < u.stepsMax && !foes().some(f => dist(f.hex, u.hex) <= 8) && anchorsOf(u, st.units).some(a => dist(a.hex, u.hex) <= 5)).map(u => u.uid).sort(), gotAdd = cands.filter(o => o.t === 'add').map(o => o.u.uid).sort();
      n++; if (JSON.stringify(expAdd) !== JSON.stringify(gotAdd)) viol('R1-candidatos-pasos', `esperado ${expAdd} motor ${gotAdd}`);
      if (mode === 2) { cnt.illegal++; const o = cands.find(x => x.t === 'ret'); return o ? { uid: o.u.uid, hex: ids.find(h => !o.hexes.includes(h)), t: 'ret' } : 'nada'; }
      const o = cands[rnd(cands.length)]; CH.push({ uid: o.u.uid }); if (o.t === 'ret') { cnt.pickRet++; return { uid: o.u.uid, t: 'ret', hex: o.hexes[rnd(o.hexes.length)] }; } cnt.pickAdd++; return { uid: o.u.uid, t: 'add', n: 1 + rnd(2) }; }
    return null; };
  CH = []; cnt.runs++; draws = []; const res = P.auto(st, map, rolls); n++; if (draws.length) viol('R6-tira-con-rolls-dados', `rolls dados pero extrajo ${draws}`);
  if (mode === 1) for (let i = 0; i < Math.min(CH.length, res.log.length); i++) { n++; if (CH[i].uid !== res.log[i].uid) viol('R2-elección-no-respetada', `elegida ${CH[i].uid}, aplicada ${res.log[i].uid}`); }
  // R4 conservación
  let infG = 0, vehG = 0; for (const uid in st.units) { const u = st.units[uid], b = before[uid]; n++; if (u.steps > u.stepsMax) viol('R4-max', uid);
    if (u.side === 'soviet' && (u.steps !== b.steps || u.hex !== b.hex)) viol('R4-bando', uid);
    if (u.side === 'german' && u.category === 'infantry') { const d = u.steps - b.steps; infG += d; if (d && !(/Großdeutschland/.test(u.formation))) viol('R4-no-GD', uid); if (d < 0) viol('R4-pierde', uid); }
    if (u.side === 'german' && u.category === 'vehicle') { const d = u.steps - b.steps; vehG += d; if (d < 0) viol('R4-pierde-veh', uid);
      }
    }
  // R2 repetición secuencial del registro: cada devolución/adición es legal contra el estado del MOMENTO (un vehículo ya devuelto es un Vehicle de la formación: sirve de ancla, 2.4)
  { const U = JSON.parse(JSON.stringify(before)); for (const e of res.log) { n++; if (e.k === 'ret') { const d = U[e.uid]; if (!d || d.steps > 0 || d.hex) viol('R2-no-estaba-en-la-dead-pile', e.uid); else if (!legalHexes(d, U).includes(e.hex) || !stackOk(U, e.hex)) viol('R2-hex-devolución-ilegal', `${e.uid} en ${e.hex}`); else { d.hex = e.hex; d.steps = 1; } }
      else if (e.k === 'add') { const u = U[e.uid]; if (!u.hex || u.steps <= 0 || foes().some(f => dist(f.hex, u.hex) <= 8) || !anchorsOf(u, U).some(a => dist(a.hex, u.hex) <= 5)) viol('R2-adición-ilegal', e.uid); u.steps += e.n; }
      else if (e.k === 'inf') { const u = U[e.uid]; if (!/Großdeutschland/.test(u.formation) || u.category !== 'infantry') viol('R2-inf-no-GD', e.uid); u.steps += e.n; } } }
  const roomInf = Object.values(before).filter(u => u.side === 'german' && u.category === 'infantry' && u.hex && u.steps > 0 && /Großdeutschland/.test(u.formation)).reduce((a, u) => a + u.stepsMax - u.steps, 0);
  n += 3; if (infG > budgetInf) viol('R4-presupuesto-inf', `${infG} > ${budgetInf}`); if (infG !== Math.min(budgetInf, roomInf)) viol('R4-inf-total', `${infG} ≠ min(${budgetInf}, ${roomInf})`);
  if (vehG > budgetVeh) viol('R4-presupuesto-veh', `${vehG} > ${budgetVeh}`);
  // el total de vehículo sólo puede quedarse corto si NO quedan opciones legales (modelo sobre el estado final)
  if (vehG < budgetVeh) { n++; const fin = st.units; const anyRet = Object.values(fin).some(d => d.side === 'german' && d.category === 'vehicle' && d.steps <= 0 && !d.hex && legalHexes(d, fin).filter(h => stackOk(fin, h)).length); const anyAdd = Object.values(fin).some(u => u.side === 'german' && u.category === 'vehicle' && u.hex && u.steps > 0 && u.steps < u.stepsMax && !foes().some(f => dist(f.hex, u.hex) <= 8) && anchorsOf(u, fin).some(a => dist(a.hex, u.hex) <= 5)); if (anyRet || anyAdd) viol('R4-sobrante-con-opciones', `presupuesto ${budgetVeh}, aplicado ${vehG}, quedan opciones (devolver ${anyRet}, añadir ${anyAdd})`); else cnt.noAnchor++; }
  // R6 dados sin rolls: 3 extracciones; soviético 4
  { const s2 = JSON.parse(JSON.stringify({ turn: '0300', day: '30 Nov', units: before })); P.picker = null; draws = []; const r2 = P.auto(s2, map); n += 2; if (draws.length !== 3) viol('R6-dados-alemán', `extracciones ${draws.length}`); if (r2.roll.inf !== draws[0] + draws[1] || r2.roll.veh !== Math.ceil(draws[2] / 2)) viol('R6-valores-alemán', `${JSON.stringify(r2.roll)} dados ${draws}`);
    const s3 = { turn: '0300', day: '30 Nov', units: JSON.parse(JSON.stringify(before)) }; draws = []; const r3 = P.autoSoviet(s3); n += 2; if (draws.length !== 4) viol('R6-dados-soviético', `extracciones ${draws.length}`); if (r3.inf !== draws[0] + draws[1] + draws[2] || r3.veh !== draws[3]) viol('R6-valores-soviético', `${r3.inf}/${r3.veh} dados ${draws}`); }
  // 3.8 soviético con gancho
  { cnt.sov++; const sv = { turn: '0300', day: '30 Nov', units: {} }; for (let i = 0; i < 6; i++) sv.units['s' + i] = { uid: 's' + i, side: 'soviet', category: i < 4 ? 'infantry' : 'vehicle', hex: near[i], steps: 1, stepsMax: 3, status: {}, group: i < 4 ? 'Inf' : 'Veh' };
    sv.units.s6 = { uid: 's6', side: 'soviet', category: 'infantry', hex: near[7], steps: 2, stepsMax: 2, status: {}, group: 'Inf' }; sv.units.s7 = { uid: 's7', side: 'soviet', category: 'vehicle', hex: near[8], steps: 1, stepsMax: 1, status: {}, group: 'Veh' };   // completas / 1 paso: no elegibles
    P.picker = (stx, side, kind, cands, left) => { n++; const ex = kind === 'inf' ? ['s0', 's1', 's2', 's3'] : ['s4', 's5']; const got = cands.map(u => u.uid).filter(u => u !== 'x').sort(); const e2 = ex.filter(u => sv.units[u].steps < sv.units[u].stepsMax).sort(); if (JSON.stringify(got) !== JSON.stringify(e2)) viol('R1-candidatos-soviético', `${kind}: esperado ${e2} motor ${got}`); if (side !== 'soviet') viol('R1-lado-sov', side); return { uid: cands[cands.length - 1].uid, n: 1 }; };
    const rr = [3 + rnd(16), 1 + rnd(6)]; const r4 = P.autoSoviet(sv, rr); let gi = 0, gv = 0; for (let i = 0; i < 6; i++) { const d = sv.units['s' + i].steps - 1; n++; if (d < 0 || sv.units['s' + i].steps > 3) viol('R4-sov-rango', 's' + i); if (i < 4) gi += d; else gv += d; }
    n += 2; if (gi !== Math.min(rr[0], 8)) viol('R4-sov-inf', `${gi} ≠ ${Math.min(rr[0], 8)}`); if (gv !== Math.min(rr[1], 4)) viol('R4-sov-veh', `${gv} ≠ ${Math.min(rr[1], 4)}`); P.picker = null; }
}
// U1-U4 cableado de la UI (comprobación estática de game.js; el flujo de popups real lo ejercita ui_popups_oracle para los demás hooks): el humano ve la tirada ANTES de repartir (alert con OK), elige por popup y la IA decide por AI.replPick.
{ const g = require('fs').readFileSync(root + '/web/src/ui/game.js', 'utf8'); const chk = (id, cond, msg) => { n++; if (!cond) viol(id, msg); };
  chk('U1-picker-cableado', /GDRepl\.picker\s*=/.test(g) && /GDAI\.replPick/.test(g) && /prompt\('Reemplazos/.test(g), 'GDRepl.picker con prompt (humano) y AI.replPick (IA)');
  chk('U2-anuncio-alemán', /GDRepl\.rollRaw\(\)[\s\S]{0,200}alert\('Reemplazos alemanes[\s\S]{0,700}GDRepl\.auto\(st, map, rr\)/.test(g), 'tirada alemana anunciada con alert (OK) ANTES de repartir');
  chk('U3-anuncio-soviético', /GDRepl\.rollRawSov\(\)[\s\S]{0,200}alert\('Reemplazos soviéticos[\s\S]{0,600}GDRepl\.autoSoviet\(st, rr2, map\)/.test(g), 'tirada soviética anunciada con alert (OK) ANTES de repartir');
  chk('U4-sólo-humano', /ctl\('german'\) === 0\) alert/.test(g) && /ctl\('soviet'\) === 0\) alert/.test(g), 'el popup sólo para el jugador humano'); }
P.picker = null;
// L1 LÍMITE PINNEADO: la elección entre varias unidades de la MISMA formación a la misma distancia no tiene criterio en las reglas; el motor ofrece al jugador (popup) / IA (autoaprendizaje) el conjunto completo y, sin decisión, reparte por mayor déficit.
n++; if (!cnt.pickInf || !cnt.pickRet || !cnt.pickAdd || !cnt.illegal || !cnt.noAnchor || !cnt.ai) viol('C0-cobertura', JSON.stringify(cnt));
console.log('repl_choice_oracle: ejecuciones', cnt.runs, JSON.stringify(cnt));
console.log('repl_choice_oracle:', n, 'comprobaciones,', bad, 'violaciones', JSON.stringify(seen)); process.exit(bad ? 1 : 0);
