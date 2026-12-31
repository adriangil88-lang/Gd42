// ORÁCULO DE REFUERZOS POR ESCENARIO Y DE LLEGADAS AÉREAS (Ronda 102) — método nuevo: re-lectura del TEXTO (gd42_scenarios.txt + gd42_order_of_arrival.txt) y comparación con el estado real de G.newGame / Y.init / Y.startTurn.
//   GD'42 1.5 «In a campaign game, both sides receive reinforcements per their respective Order of Arrival Table»: sólo las campañas (Last Turn: Variable) usan la tabla completa.
//   Un escenario suelto recibe (a) lo que su Set up dice «entering per the Reinforcement Table» (se busca la fila de la Order of Arrival), (b) «enter at HEX on HHMM turn», (c) lo que enumera su apartado «Reinforcements:» (4.6 / 4.8 / 4.9)
//   y «As per Scenarios 4.1 and 4.2» (4.3). Todo dentro de [First Turn, Last Turn]. Las entradas aéreas siguen la misma regla (4.6: 30 Nov; 4.9: 1 Dec 1200–1320; campañas: todas).
//   GD'42 2.2/3.3 (Air Power): un dado por tipo, 1 salida/turno en turnos Day sin nieve; las no usadas se pierden con nieve o en Dusk; errata ítem 8: recibidas en nieve = perdidas. Contabilidad exacta de dados de Y.startTurn.
// El esperado NO usa G.scenarioArrivals ni G.SCN_REINF: se deriva del texto. Convención pinneada (L1): el máximo «una por turno» no se audita aquí (lo cubren fuzz_air/dice_air).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js'), Y = require(root + '/web/src/engine/aircraft.js'), K = require(root + '/web/src/engine/clock.js');
const R = require(root + '/web/assets/roster.json'), UT = require(root + '/web/assets/unit_types.json'), D = require(root + '/web/assets/gd42_data.json'), HX = require(root + '/web/assets/hexes.json');
const scnTxt = fs.readFileSync(path.join(__dirname, 'data/gd42_scenarios.txt'), 'utf8').replace(/\r/g, '');
const ooaTxt = fs.readFileSync(path.join(__dirname, 'data/gd42_order_of_arrival.txt'), 'utf8').replace(/\r/g, '');
let n = 0, bad = 0; const seen = {}; const viol = (r, m) => { bad++; seen[r] = (seen[r] || 0) + 1; if (seen[r] <= 4) console.log('VIOL', r, m); };
const dayNum = d => { const [k, m] = d.split(' '); return (m === 'Dec' ? 30 : 0) + +k; }, key = (d, t) => dayNum(d) * 10000 + +t;

// ---- Order of Arrival (texto) -> filas {side, day, time, text}
const parseOoA = (block, side) => { const out = []; let day = null, cur = null;
  for (const raw of block.split('\n')) { const line = raw.replace(/\t+/g, ' ').trim(); if (!line || /^(German|Soviet) Order of Arrival|^Date Time Unit Area|^\* -/.test(line)) continue;
    let m = /^(\d{1,2} (?:Nov|Dec)) (Start|\d{4}) (.*)$/.exec(line), time, rest;
    if (m) { day = m[1]; time = m[2]; rest = m[3]; } else { m = /^(\d{4}) (.*)$/.exec(line); if (m && !/^\s*\(/.test(m[2])) { time = m[1]; rest = m[2]; } }
    if (time !== undefined && !raw.startsWith('\t')) { cur = { side, day, time, text: rest }; out.push(cur); } else if (cur) cur.text += ' ' + line; }
  return out; };
const sec = ooaTxt.split(/^Soviet Order of Arrival/m);
const rows = [...parseOoA(sec[0], 'german'), ...parseOoA(sec[1], 'soviet')].filter(e => e.time !== 'Start' && !/^Ammo:/.test(e.text));
const areaOf = t => { const m = /(?:^|\s)(NE|NW|SE|SW\*?|N|S|Air)(?=\s|$)/.exec(t.replace(/\([^)]*\)/g, ' ')); return m ? m[1] : null; };
for (const r of rows) r.area = areaOf(r.text);
const ground = rows.filter(r => r.area && r.area !== 'Air'), air = rows.filter(r => r.area === 'Air');
n++; if (!ground.length || !air.length) viol('O0-parse', 'sin filas');
// ---- escenarios (texto)
const heads = [...scnTxt.matchAll(/^4\.(\d+) /gm)].map(m => ({ id: '4.' + m[1], i: m.index })).filter(h => R.scenarios[h.id]);
const blocks = {}; heads.forEach((h, k) => { blocks[h.id] = scnTxt.slice(h.i, k + 1 < heads.length ? heads[k + 1].i : scnTxt.length); });
const flat = b => b.replace(/-\n(?=[a-z])/g, '').replace(/\s+/g, ' ');
const norm = s => s.replace(/\[/g, '(').replace(/\]/g, ')').replace(/\s+/g, ' ').trim();
const info = {};
for (const id of Object.keys(blocks)) { const t = flat(blocks[id]), fm = /First ?Turn: ?(\d{4}), (\d+ \w+)/.exec(t), lm = /Last ?Turn: ?(?:(Variable)|(\d{4}), (\d+ \w+))/i.exec(t);
  const i = { id, text: t, first: fm ? { t: fm[1], d: fm[2] } : null, campaign: !!(lm && lm[1]), last: lm && lm[2] ? { t: lm[2], d: lm[3] } : null };
  const gi = t.search(/German Information:/); i.sovPart = gi >= 0 ? t.slice(0, gi) : t; i.gerPart = gi >= 0 ? t.slice(gi) : ''; info[id] = i; n++; if (!i.first || !(i.campaign || i.last)) viol('E0-turnos', id); }
const stopRe = '(?=\\s*(?:Travino|Smolkovo|Artillery:|Ammunition:|Orders:|Victory|$))';
const bullets = s => s.split('•').map(x => x.trim()).filter(Boolean);
// esperado de llegadas terrestres [claves side|day|time|area] por escenario
const inWin = (i, r) => { const k = key(r.day || r.date, r.time); return k >= key(i.first.d, i.first.t) && k <= key(i.last.d, i.last.t); };
const own = {};   // «entering per...»/«enter at...» de cada escenario base (para 4.3: As per 4.1 and 4.2)
const baseExpect = (id) => { if (own[id]) return own[id]; const i = info[id], out = []; own[id] = out;
  for (const [side, part] of [['soviet', i.sovPart], ['german', i.gerPart]]) {
    for (const m of part.matchAll(/entering per (?:the )?Reinforcement Table:\s*((?:•[^•]*?)+?)(?=\s*(?:Artillery:|Ammunition:|Orders:))/g)) for (const b of bullets(m[1])) { const u = norm(b.replace(/\(Note:.*$/, '')); const hit = rows.find(r => r.side === side && r.day === i.first.d && norm(r.text).startsWith(u) && r.area !== 'Air'); n++; if (!hit) viol('S1-fila-OoA', `${id} ${side}: «${u}» sin fila de la Order of Arrival`); else out.push({ side, day: hit.day, time: hit.time, area: hit.area }); }
    for (const m of part.matchAll(/enter at (\w+\.\d+) on (\d{4}) turn:\s*((?:•[^•]*?)+?)(?=\s*(?:Travino|Smolkovo|Artillery:|Ammunition:|Orders:))/g)) for (const b of bullets(m[3])) out.push({ side, day: i.first.d, time: m[2], area: m[1], scn: true }); }
  return out; };
const expect = id => { const i = info[id]; let out = [];
  if (i.campaign) return ground.map(r => ({ side: r.side, day: r.day, time: r.time, area: r.area }));
  if (/As per Scenarios (4\.\d+) and (4\.\d+)/.test(i.text)) { const m = /As per Scenarios (4\.\d+) and (4\.\d+)/.exec(i.text); out = out.concat(baseExpect(m[1]), baseExpect(m[2])); } else out = out.concat(baseExpect(id));
  const rm = /Reinforcements: (.*?)(?= (?:Travino|Smolkovo|Artillery:|Ammunition:|Orders:)|$)/.exec(i.gerPart);
  if (rm && !/^As per/.test(rm[1])) { const s = rm[1];
    let m = /(\d+ \w+) German and Soviet air reinforcements as well as German (\w+) reinforcements are available/.exec(s); if (m) for (const r of ground) if (r.side === 'german' && r.area === m[2] && r.day === m[1]) out.push({ side: r.side, day: r.day, time: r.time, area: r.area });
    m = /(\w+) reinforcements for (\d+ \w+) (\d{4}) and (\d{4}) are received/.exec(s); if (m) for (const r of ground) if (r.side === 'german' && r.area === m[1] && r.day === m[2] && (r.time === m[3] || r.time === m[4])) out.push({ side: r.side, day: r.day, time: r.time, area: r.area });
    m = /All (\w+) and air reinforcements for (\d+ \w+) (\d{4}) - (\d{4}) are received/.exec(s); if (m) for (const r of ground) if (r.side === 'german' && r.area === m[1] && r.day === m[2] && r.time >= m[3] && r.time <= m[4]) out.push({ side: r.side, day: r.day, time: r.time, area: r.area });
  }
  return out.filter(r => inWin(i, r)); };
const keyOf = r => [r.side, r.day, r.time, r.area].join('|');
const expAir = id => { const i = info[id]; if (i.campaign) return air.map(r => ({ side: r.side, day: r.day, time: r.time, text: r.text }));
  const rm = /Reinforcements: (.*?)(?= (?:Travino|Smolkovo|Artillery:|Ammunition:|Orders:)|$)/.exec(i.gerPart), out = []; if (!rm) return out; const s = rm[1];
  let m = /(\d+ \w+) German and Soviet air reinforcements/.exec(s); if (m) for (const r of air) if (r.day === m[1]) out.push({ side: r.side, day: r.day, time: r.time, text: r.text });
  m = /All \w+ and air reinforcements for (\d+ \w+) (\d{4}) - (\d{4}) are received/.exec(s); if (m) for (const r of air) if (r.day === m[1] && r.time >= m[2] && r.time <= m[3]) out.push({ side: r.side, day: r.day, time: r.time, text: r.text });
  return out.filter(r => inWin(i, r)); };
// ---- A: llegadas terrestres
let arrN = 0;
for (const id of Object.keys(R.scenarios)) { const st = G.newGame(R, UT.types, id, { seed: 1 }); const e = expect(id).map(keyOf).sort(), g = st.arrivals.map(a => keyOf({ side: a.side, day: a.day, time: a.time, area: a.area })).sort(); arrN += g.length;
  n++; if (JSON.stringify(e) !== JSON.stringify(g)) { const ex = e.filter(x => !g.includes(x)), ge = g.filter(x => !e.includes(x)); viol('A1-llegadas-escenario', `${id}: texto ${e.length} vs motor ${g.length}; faltan [${ex.slice(0, 5)}] sobran [${ge.slice(0, 5)}]`); }
  // las líneas «enter…» no son despliegue inicial: ninguna unidad de una llegada del escenario figura en st.deploy ni tiene hex al empezar
  const inDeploy = new Set(); for (const sd of ['german', 'soviet']) for (const d of st.deploy[sd]) d.uids.forEach(u => inDeploy.add(u));
  for (const a of st.arrivals) if (key(a.day, a.time) >= key(info[id].first.d, info[id].first.t)) for (const u of a.uids) { n++; if (inDeploy.has(u)) viol('A2-llegada-desplegada', `${id} ${a.side} ${a.day} ${a.time} ${u} figura también en el despliegue inicial`); if (st.units[u] && st.units[u].hex) viol('A3-llegada-con-hex', `${id} ${u}`); } }
// D4: ningún uid figura en dos líneas de despliegue ni se despliega a la vez que llega (4.4: «3 MB 2 Co» era Set up y llegada de las 0700)
for (const id of Object.keys(R.scenarios)) { const st = G.newGame(R, UT.types, id, { seed: 1 }), seenU = {}; for (const sd of ['german', 'soviet']) for (const d of st.deploy[sd]) for (const u of d.uids) { n++; if (seenU[u]) viol('A4-uid-duplicado', `${id} ${u}`); seenU[u] = 1; } }
function i0(id) { return info[id]; }
// ---- B: llegadas aéreas programadas
let airN = 0;
for (const id of Object.keys(R.scenarios)) { const st = {}; const a = Y.init(st, D, id); const e = expAir(id).map(r => [r.side, r.day, r.time, (r.text.match(/1D6 x [\w-]+/g) || []).map(x => x.replace('1D6 x ', '')).join('+')].join('|')).sort();
  const g = a.sched.map(s => [s.side, s.date, s.time, s.list.map(l => { n++; if (l.dice !== 1) viol('B2-un-dado', `${id} ${s.date} ${s.time} ${l.type}: ${l.dice}D6`); return l.type; }).join('+')].join('|')).sort(); airN += g.length;
  n++; if (JSON.stringify(e) !== JSON.stringify(g)) viol('B1-aire-escenario', `${id}: texto [${e.join(' ; ')}] vs motor [${g.join(' ; ')}]`); }
// ---- C: contabilidad exacta de dados y estado de la reserva aérea de Y.startTurn
const SNOWY = (day, t) => false;
let seed = 7; const rnd = k => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * k); };
let draws = []; T.setRng(() => { const v = rnd(1e6) / 1e6; draws.push(1 + Math.floor(v * 6)); return v; });
const isDayTurn = t => t > '0700' && t < '1500';   // 0700 Dawn, 1500 Dusk, 1600 Twilight, 1700–0500 Night (Turn Record Track)
let rolled = 0, lost = 0, kept = 0, snowRecv = 0, nonDayClear = 0;
for (const id of ['4.4', '4.6', '4.9', '4.7']) for (let rep = 0; rep < 4; rep++) {
  const st = { day: info[id].first.d, turn: info[id].first.t, snow: false }; Y.init(st, D, id); const due = JSON.parse(JSON.stringify(st.air.sched)); const pool = { german: {}, soviet: {} };
  let cur = { d: info[id].first.d, t: info[id].first.t }, guard = 0, stop = info[id].campaign ? { d: '4 Dec', t: '1500' } : info[id].last;
  while (guard++ < 700) { st.day = cur.d; st.turn = cur.t; st.snow = isDayTurn(cur.t) ? rnd(100) < 25 * (rep % 3 === 0 ? 0 : 1 + rep % 2) : false;
    if (!st.snow && rep === 3 && rnd(5) === 0) st.snow = true;
    draws = []; const out = Y.startTurn(st);
    // modelo propio
    const dueNow = due.filter(e => !e.done && e.date === cur.d && e.time === cur.t); let di = 0; const arrived = [];
    if (st.snow || !isDayTurn(cur.t)) { if (!isDayTurn(cur.t)) nonDayClear++; pool.german = {}; pool.soviet = {}; }
    for (const e of dueNow) { e.done = true; for (const l of e.list) { const roll = draws[di++]; rolled++; n++; if (!(roll >= 1 && roll <= 6)) viol('C1-dado', `${id} ${cur.d} ${cur.t}`); arrived.push({ side: e.side, type: l.type, n: roll }); if (st.snow) { lost += roll; snowRecv++; } else { pool[e.side][l.type] = (pool[e.side][l.type] || 0) + roll; kept += roll; } } }
    n++; if (draws.length !== di) viol('C2-nº-de-dados', `${id} ${cur.d} ${cur.t}: extracciones ${draws.length} esperadas ${di}`);
    n++; if (JSON.stringify(out.map(o => [o.side, o.type, o.n])) !== JSON.stringify(arrived.map(o => [o.side, o.type, o.n]))) viol('C3-informe-tirada', `${id} ${cur.d} ${cur.t}: ${JSON.stringify(out)} vs ${JSON.stringify(arrived)}`);
    if (st.snow) for (const o of out) { n++; if (!o.lost) viol('C4-nieve-perdida-sin-marca', `${id} ${cur.d} ${cur.t}`); }
    for (const sd of ['german', 'soviet']) for (const tp of new Set([...Object.keys(pool[sd]), ...Object.keys(st.air.pool[sd])])) { n++; if ((pool[sd][tp] || 0) !== (st.air.pool[sd][tp] || 0)) viol('C5-reserva', `${id} ${cur.d} ${cur.t} ${sd} ${tp}: modelo ${pool[sd][tp] || 0}, motor ${st.air.pool[sd][tp] || 0} (nieve ${st.snow})`); }
    n++; { const again = Y.startTurn(st); if (again.length) viol('C6-doble-llegada', `${id} ${cur.d} ${cur.t}`); }
    if (cur.d === stop.d && cur.t === stop.t) break; const nx = K.nextTurn(cur.d, cur.t); if (!nx) break; cur = { d: nx.day, t: nx.t };
    // consumo aleatorio de salidas (modelo y motor igual) para ejercitar la persistencia entre turnos
    if (isDayTurn(cur.t) && rnd(3) === 0) for (const sd of ['german', 'soviet']) for (const tp of Object.keys(pool[sd])) if (pool[sd][tp] > 0 && st.air.pool[sd][tp] > 0) { pool[sd][tp]--; st.air.pool[sd][tp]--; }
  } }
// ---- D: «enter at W40.40 on 1200 turn» (4.1/4.3): se libera exactamente en el turno 1200 del primer día, pendiente del hex concreto, y sólo ese hex es de entrada
{ const H = HX.hexes || HX; for (const id of ['4.1', '4.3']) { const st = G.newGame(R, UT.types, id, { seed: 1 }); const want = [...info['4.1'].text.matchAll(/enter at (\w+\.\d+) on (\d{4}) turn:/g)][0];   // 4.3 «combine 4.1 and 4.2»: el texto está en 4.1
    st.day = '29 Nov';
    for (const t of ['1100', '1200', '1220']) { st.turn = t; const rel = G.releaseArrivals(st, 'german'); n++; const exp = t === want[2] ? 9 : 0; if (rel.length !== exp) viol('D1-liberación', `${id} ${t}: liberadas ${rel.length}, esperadas ${exp}`); for (const u of rel) { n++; if (st.units[u].pending !== want[1]) viol('D2-área', `${id} ${u}: ${st.units[u].pending} (texto ${want[1]})`); } }
    n++; const eh = G.entryHexes(H, want[1]); if (eh.length !== 1 || eh[0] !== want[1] || !H[want[1]]) viol('D3-hex-de-entrada', `${id}: ${JSON.stringify(eh)}`); } }
console.log(`scn_reinf_oracle: llegadas terrestres ${arrN} en 10 escenarios | aéreas programadas ${airN} | dados de llegada aérea ${rolled} (conservados ${kept}, perdidos en nieve ${lost}, entradas en nieve ${snowRecv}, borrados fuera de Día ${nonDayClear})`);
if (!arrN || !airN || !rolled || !snowRecv || !nonDayClear || !kept) viol('Z0-cobertura', 'alguna rama no se ejercitó');
// L1 LÍMITE PINNEADO: «Reinforcements: 4.8 NE 1200 y 1420» se lee como las filas NE de la Order of Arrival con esa hora (hay una sola, 1420); el máximo de 1 salida por turno lo cubren fuzz_air/dice_air; la colocación en mapa de las llegadas (entryHexes por área) la cubre arrivals_oracle/seq_oracle.
// L2 LÍMITE PINNEADO: 4.3 «As per Scenarios 4.1 and 4.2» = unión de las llegadas de 4.1 y 4.2 (el Set up «combine 4.1 and 4.2» ya trae sus unidades).
console.log('scn_reinf_oracle:', n, 'comprobaciones,', bad, 'violaciones', JSON.stringify(seen)); process.exit(bad ? 1 : 0);
