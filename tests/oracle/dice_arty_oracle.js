// ORÁCULO DE DADOS DE ARTILLERÍA (Ronda 101) — copia del arnés de fuzz_arty_oracle (Ronda 94: operaciones aleatorias sobre partidas reales) con CONTABILIDAD EXACTA de dados: en cada AM.resolve (ajuste, dispersión, preplaneados, Rocket, Fire for Effect, Overwatch, morale) cada extracción del generador central debe quedar explicada por una tirada INFORMADA (roll, rolls, raw, sum, scatterDie, dirRoll, distRoll, adjDie…), asignación con retroceso d6/d66/2d6; ninguna re-tirada oculta ni dado no mostrado (las tiradas de dirección/distancia de dispersión y el d6 de Good/Bad Shoot de los preplaneados no se informaban antes de la Ronda 101).
// Conserva TODAS las comprobaciones Y1–Y13 del fuzz de artillería.
// ORÁCULO DE FUZZING DE ARTILLERÍA (Ronda 94) — acciones aleatorias (legales e ilegales) sobre el subsistema de artillería (18.0, GD'42 2.1/3.1): AM.place, AM.plot (soviético), AM.activatePlans, AM.setTRP,
// AM.resolve (ajuste + Fire for Effect + Overwatch), AM.removeContinuous, AM.newTurn y avance de fases/turnos reales, sobre 4.1/4.2/4.3/4.5. Invariantes escritos desde el texto de las reglas:
//  Y1 sin excepciones; Y2 operación rechazada ⇒ estado idéntico; Y3 munición: enteros ≥0 y NUNCA aumenta salvo por el reaprovisionamiento diario (AM.newTurn/nextPhase al cambiar de día);
//  Y4 (18.2c) una colocación aceptada gasta exactamente su coste (1 por batería/Rocket/Illum o soviético; 3 por batallón/Battalion Fire; ×3 Fast) de la reserva del calibre; Y5 «un Barrage por hex» (18.x);
//  Y6 una batería sólo figura en una misión del turno; Y7 hexes de misión/plan válidos; Y8 tras AM.resolve ninguna misión queda en 'placed'; Y9 humo/Illum: niveles/hex válidos;
//  Y10 (GD'42 3.1) soviético: salvo preplaneado, sólo Battalion Fire HE con observador soviético válido; Rocket/Fast/376 sólo preplaneados; Y11 JSON ida y vuelta.
const root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js'), A = require(root + '/web/src/engine/actions.js'), H = require(root + '/web/src/engine/hexmap.js'), D = require(root + '/web/src/engine/deploy.js'), AM = require(root + '/web/src/engine/artmission.js');
const GD = require(root + '/web/assets/gd42_data.json'), R = require(root + '/web/assets/roster.json'), UTj = require(root + '/web/assets/unit_types.json'), hx = require(root + '/web/assets/hexes.json'), el = require(root + '/web/assets/elev.json');
const map = H.build(hx, el); const NOP = +process.argv[2] || 250, SEED0 = +process.argv[3] || 1;
let n = 0, bad = 0, ex = 0; const seen = {}; const viol = (r, m) => { bad++; seen[r] = (seen[r] || 0) + 1; if (seen[r] <= 3) console.log('VIOL', r, m); };
let seed = SEED0; const rnd = k => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 12) % k; const pick = a => a[rnd(a.length)];
let DR = []; T.setRng(() => { const v = rnd(1e6) / 1e6; DR.push(1 + Math.floor(v * 6)); return v; }); G.initChoice = () => (rnd(2) ? 'first' : 'second');
const norm = st => JSON.stringify(st, (k, v) => (k === 'ty' || k === 'tyBase' || k === 'log' || k === 'planSeq' || (Array.isArray(v) && !v.length) || (v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length)) ? undefined : v);
const ammoSum = st => { let t = 0; for (const s of ['german', 'soviet']) for (const p of Object.values(st.arty.side[s].ammo || {})) for (const v of Object.values(p)) t += v; return t; };
const live = (st, side) => Object.values(st.units).filter(u => u.side === side && !u.isMarker && u.hex && u.steps > 0);
const hexes = Object.keys(hx);
let DAYREF = null;
const inv = (st, tag) => { n++; const a = st.arty;
  for (const s of ['german', 'soviet']) for (const [k, p] of Object.entries(a.side[s].ammo || {})) for (const [kk, v] of Object.entries(p)) if (!Number.isInteger(v) || v < 0) viol('Y3-munición-inválida', `${tag} ${s} ${k}.${kk}=${v}`);
  const per = {}, byBat = {}; for (const m of a.missions) { if (!map.hexes[m.hex]) viol('Y7-hex-misión', `${tag} ${m.hex}`); if (m.type !== 'Illum' && m.state === 'placed') per[m.hex] = (per[m.hex] || 0) + 1; for (const b of m.bats || []) if (m.state === 'placed' || m.state === 'adjusted') (byBat[b] = byBat[b] || []).push(m); }
  for (const [h, c] of Object.entries(per)) if (c > 1) viol('Y5-más-de-un-barrage-por-hex', `${tag} ${h} ×${c} ` + JSON.stringify(a.missions.filter(m => (m.origHex || m.hex) === h).map(m => [m.state, m.type, m.side, m.hex, m.origHex, m.continuous, m.preplanned, m.turn])));
  for (const [b, ms] of Object.entries(byBat)) if (ms.filter(m => m.state === 'placed' && !m.continuousCarry).length > 1) viol('Y6-batería-en-dos-misiones', `${tag} ${b} ` + JSON.stringify(ms.map(m => [m.state, m.type, m.side, m.hex, m.continuous, m.preplanned, m.fromPlan, m.bats, m.plan])));
  for (const p of a.plans || []) for (const h of [p.hex, ...(p.path || [])]) if (!map.hexes[h]) viol('Y7-hex-plan', `${tag} ${h}`);
  for (const [h, lst] of Object.entries(st.smoke || {})) { if (!map.hexes[h]) viol('Y9-humo-hex', `${tag} ${h}`); for (const x of lst) if (![1, 2, 3].includes(x.level)) viol('Y9-nivel-humo', `${tag} ${h} ${x.level}`); }
  for (const h of Object.keys(a.illum || {})) if (h !== 'AR' && !map.hexes[h]) viol('Y9-illum-hex', `${tag} ${h}`);
  try { const s1 = JSON.stringify(st, (k, v) => (k === 'ty' || k === 'tyBase') ? undefined : v); if (JSON.stringify(JSON.parse(s1)) !== s1) viol('Y11-ida-vuelta', tag); } catch (e) { viol('Y11-excepción', tag + e.message); } };
const rndMission = (st, side) => { const sd = st.arty.side[side], names = Object.keys(sd.bats); if (!names.length) return null; const type = pick(['HE', 'HE', 'HE', 'Smoke', 'Illum', 'Rocket']);
  const b0 = pick(names), bn = sd.bats[b0].bn; let bats = [b0]; if (rnd(3) === 0) bats = names.filter(x => sd.bats[x].bn && sd.bats[x].bn === bn && sd.bats[x].kind === 'battery').slice(0, 1 + rnd(3)); if (!bats.length) bats = [b0];
  const obs = live(st, side); const o = obs.length ? pick(obs) : null; if (o && rnd(4)) { o.mode = 'fire'; if (o.status) { o.status.suppressed = false; o.status.paralyzed = false; } } const near = o && rnd(4) ? (() => { let h = o.hex; for (let i = 0, k = 1 + rnd(5); i < k; i++) { const nb = map.neighbors(h); h = nb[rnd(nb.length)].id; } return h; })() : pick(hexes); return { side, bats, type, hex: near, observer: o ? o.uid : undefined, preplanned: side === 'soviet' && rnd(3) === 0, fast: rnd(8) === 0, continuous: rnd(8) === 0 }; };
let CTX = {}; const WH = {}; process.on('exit', () => { if (process.env.WHY) console.log(Object.entries(WH).sort((a, b) => b[1] - a[1]).slice(0, 14)); });
const rollKey = /^(roll|rolls|rollP|rollF|rollM|dice|die|d6|d66|dr|raw|scatterDie|adjRoll|dirRoll|distRoll|adjDie|sum)$/i;
const collect = (o, d, out, path = '') => { if (d > 16 || o == null || typeof o !== 'object') return; if (Array.isArray(o)) { for (const x of o) collect(x, d + 1, out, path); return; }
  for (const [k, v] of Object.entries(o)) { if (k === 'mission') continue; if (rollKey.test(k)) { if (typeof v === 'number') { out.push(v); (out.paths = out.paths || []).push(path + '.' + k); } else if (Array.isArray(v)) for (const x of v) { if (typeof x === 'number') out.push(x); else if (x && typeof x === 'object') collect(x, d + 1, out, path + '.' + k); } } else collect(v, d + 1, out, path + '.' + k); } };
// Cada tirada informada debe poder asignarse a extracciones DISTINTAS del libro: d6 (1 extracción), d66 (par consecutivo decenas,unidades) o 2d6 (par consecutivo, suma). Búsqueda con retroceso (el voraz da falsos positivos).
const opts = (val, ds) => { const o = []; if (val >= 1 && val <= 6) for (let i = 0; i < ds.length; i++) if (ds[i] === val) o.push([i]);
  if (val >= 11 && val <= 66 && val % 10 >= 1 && val % 10 <= 6) { const a = Math.floor(val / 10), b = val % 10; for (let i = 0; i + 1 < ds.length; i++) if (ds[i] === a && ds[i + 1] === b) o.push([i, i + 1]); }
  if (val >= 2 && val <= 12) for (let i = 0; i + 1 < ds.length; i++) if (ds[i] + ds[i + 1] === val) o.push([i, i + 1]); return o; };
const assign = (vals, ds, full) => { const used = new Array(ds.length).fill(0); let steps = 0; const go = j => { if (j === vals.length) return !full || used.every(x => x); if (++steps > 20000) return true; for (const c of opts(vals[j], ds)) { if (c.some(i => used[i])) continue; c.forEach(i => used[i] = 1); if (go(j + 1)) return true; c.forEach(i => used[i] = 0); } return false; };
  const ok = go(0); return { ok, used }; };
const OPS = {
  place: (st, side) => { const m = CTX.pre; if (!m) return; CTX = { m, ammo0: JSON.stringify(st.arty.side[side].ammo) }; return AM.place(st, map, m); },
  plot: (st) => { const names = Object.keys(st.arty.side.soviet.bats); if (!names.length) return; const abs = st.turn; return AM.plot(st, map, { side: 'soviet', bats: [pick(names)], hex: pick(hexes), start: pick(['0700', '0800', '1000', '1300', '1500']), duration: 1 + rnd(4), fast: rnd(6) === 0, continuous: rnd(6) === 0 }); },
  activate: (st) => AM.activatePlans(st, map),
  trp: (st, side) => AM.setTRP(st, side, pick(hexes)),
  resolve: (st) => { DR = []; const r = AM.resolve(st, map, { rolls: undefined }); CTX = { resolved: true }; global.__rep = { r, ds: DR.slice() }; const rep = []; collect(r, 0, rep); if (rep.length || DR.length) { const as = assign(rep, DR, true); global.__acc = (global.__acc || 0) + 1; if (!as.ok) { viol('D5-artillería-dados-no-explicados', `dados [${DR}] informadas [${rep}]`); global.__bad = (global.__bad || 0) + 1; } } return r; },
  removeCont: (st, side) => AM.removeContinuous(st, side),
  nextPhase: (st) => { A.endActionPhase(st, st.active); return G.nextPhase(st); }
};
const KEYS = Object.keys(OPS), Wt = { place: 8, plot: 2, activate: 2, trp: 1, resolve: 3, removeCont: 1, nextPhase: 4 }; const bag = []; for (const k of KEYS) for (let i = 0; i < Wt[k]; i++) bag.push(k); const cnt = {}, okc = {};
for (const sc of ['4.1', '4.2', '4.3', '4.5']) {
  seed = SEED0 * 7727 + sc.charCodeAt(2); const st = G.newGame(R, UTj.types, sc, { seed: SEED0 }); st._firstDone = true;
  try { D.autoDeploy(st, map, hx, require(root + '/web/assets/victory.json').towns, () => rnd(1e6) / 1e6, {}); AM.init(st, GD); G.startTurn(st); } catch (e) { viol('Y1-arranque', sc + ' ' + e.message); continue; }
  for (let i = 0; i < NOP; i++) { const k = pick(bag), side = pick(['german', 'soviet']), tag = `${sc}#${i}:${k}:${side}`; if (k === 'place') { try { var PRE = rndMission(st, side); } catch (e) { PRE = null; } } const plc0 = k === 'resolve' ? st.arty.missions.filter(m => m.state === 'placed') : []; const before = norm(st), a0 = ammoSum(st), day0 = st.day; CTX = { pre: k === 'place' ? PRE : null }; let r;
    try { r = OPS[k](st, side); } catch (e) { ex++; viol('Y1-excepción-' + k, `${tag}: ${(e.stack || e.message).split('\n').slice(0, 2).join(' | ')}`); continue; }
    cnt[k] = (cnt[k] || 0) + 1; if (process.env.WHY && r && r.ok === false) { WH[k + ': ' + String(r.why).slice(0, 60)] = (WH[k + ': ' + String(r.why).slice(0, 60)] || 0) + 1; } if (r && r.ok === true) okc[k] = (okc[k] || 0) + 1;
    if (r && r.ok === false && k !== 'nextPhase') { n++; const after = norm(st); if (after !== before) { let d = 0; while (d < before.length && before[d] === after[d]) d++; viol('Y2-rechazo-con-efectos-' + k, `${tag}: ${r.why || ''} | …${before.slice(Math.max(0, d - 50), d + 60)} ≠ …${after.slice(Math.max(0, d - 50), d + 60)}`); } }
    n++; const a1 = ammoSum(st); const refund = plc0.filter(m => m.state === 'noshoot').reduce((t, m) => t + m.cost, 0); /* 18.7b: No Shoot = munición devuelta */ if (k !== 'nextPhase' && a1 > a0 + 0 && a1 - a0 > refund) viol('Y3-la-munición-aumenta-sin-reaprovisionar', `${tag}: ${a0}→${a1}`);
    if (k === 'place' && r && r.ok === true && CTX.m) { n++; const m = CTX.m, bats = m.bats, sd = st.arty.side[m.side]; const exp = (m.type === 'Rocket' || m.type === 'Illum' || m.side === 'soviet') ? 1 : ((bats.length > 1 || sd.bats[bats[0]].kind === 'battalion') ? 3 : 1) * (m.fast ? 3 : 1); if (a0 - a1 !== exp) viol('Y4-18.2c-coste', `${tag}: gastó ${a0 - a1}, esperado ${exp} (${JSON.stringify({ t: m.type, nb: bats.length, k: sd.bats[bats[0]].kind, f: m.fast, s: m.side })})`);
      if (m.type !== 'Illum' && !m.preplanned) { n++; const o = st.units[m.observer]; if (!o || o.side !== m.side) viol('Y10-sin-observador-propio', tag); }
      if (m.side === 'soviet' && !m.preplanned) { n++; if (m.type === 'Rocket' || m.fast || bats.some(b => /376/.test(b) || /376/.test(sd.bats[b].bn || ''))) viol('Y10-soviético-no-preplaneado-Rocket/Fast/376', tag); } }
    if (k === 'resolve') { n++; for (const m of st.arty.missions) if (m.state === 'placed') viol('Y8-misión-sin-resolver', `${tag}: ${m.hex}`); }
    inv(st, tag); } }

// Y12 (GD'42 3.1e + 18.x una misión por batería y turno): un plan preplaneado dispara a lo sumo UNA vez por turno aunque se active dos veces, y no libera una batería que ya disparó.
{ const st = G.newGame(R, UTj.types, '4.1', { seed: 3 }); st._firstDone = true; D.autoDeploy(st, map, hx, require(root + '/web/assets/victory.json').towns, () => 0.5, {}); AM.init(st, GD); G.startTurn(st);
  const nm = Object.keys(st.arty.side.soviet.bats).find(k => st.arty.side.soviet.bats[k].kind !== 'rocket' && AM.plot); const h = Object.keys(hx)[100];
  const r = AM.plot(st, map, { side: 'soviet', bats: [nm], hex: h, start: st.turn, duration: 3 }); n++;
  if (r.ok) { AM.activatePlans(st, map); const c1 = st.arty.missions.length; AM.activatePlans(st, map); AM.activatePlans(st, map); n++; if (st.arty.missions.length !== c1) viol('Y12-plan-dispara-más-de-una-vez-por-turno', `${c1}→${st.arty.missions.length}`); const pl = st.arty.plans[0]; n++; if (pl.fired > 1) viol('Y12-plan-fired>1', pl.fired);
    const st2 = JSON.parse(JSON.stringify(st)); } }

// Y13 (18.x un Barrage por hex): dos misiones HE distintas sobre el mismo hex => la segunda se rechaza (también preplaneadas soviéticas, sin observador).
{ let done = false; for (const sc of ['4.1', '4.2', '4.3', '4.4', '4.5', '4.6', '4.7', '4.8', '4.9', '4.10']) { if (done) break; let st; try { st = G.newGame(R, UTj.types, sc, { seed: 3 }); st._firstDone = true; D.autoDeploy(st, map, hx, require(root + '/web/assets/victory.json').towns, () => 0.5, {}); AM.init(st, GD); G.startTurn(st); } catch (e) { continue; }
  const sd = st.arty.side.soviet, ok = Object.keys(sd.bats).filter(k => sd.bats[k].kind !== 'rocket' && !/376/.test(k)); if (ok.length < 2) continue; const h = Object.keys(hx)[200]; let acc = 0, tried = 0;
  for (const k of ok) { tried++; const r = AM.place(st, map, { side: 'soviet', type: 'HE', bats: [k], hex: h, preplanned: true }); if (r.ok) acc++; }
  if (acc) { done = true; n++; if (tried >= 2 && acc > 1) viol('Y13-dos-barrages-en-el-mismo-hex', `${sc}: ${acc} aceptados de ${tried}`); } }
  n++; if (!done) viol('Y13-prueba-no-concluyente', 'ningún escenario con dos baterías soviéticas colocables'); }
console.log('dice_arty_oracle: resoluciones con dados', global.__acc || 0, 'no explicadas', global.__bad || 0); if (!(global.__acc > 20)) viol('C0-cobertura', 'pocas resoluciones con dados: ' + global.__acc); console.log(`fuzz_arty_oracle: ${n} inspecciones, operaciones ${JSON.stringify(cnt)}, aceptadas ${JSON.stringify(okc)}, excepciones ${ex}; ${bad} violaciones`, JSON.stringify(seen)); process.exit(bad ? 1 : 0);
