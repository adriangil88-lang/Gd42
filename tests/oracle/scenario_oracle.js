// ORÁCULO de escenarios 4.1–4.10 (GD'42 págs. 5–11): re-análisis propio del TEXTO del reglamento (tests/oracle/data/gd42_scenarios.txt) y comparación con gd42_data.json:
// Primer/último turno y nº de turnos, mapa, y por bando: cada línea de Set up / Artillery / Orders del texto aparece en los datos y cada entrada de los datos sale del texto; munición número a número.
const fs = require('fs'), path = require('path');
const txt = fs.readFileSync(path.join(__dirname, 'data/gd42_scenarios.txt'), 'utf8').replace(/\r/g, '');
const D = require('../../web/assets/gd42_data.json');
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 40) console.log('VIOL', r, m); };
const N = s => s.toLowerCase().replace(/[‐‑–—−]/g, '-').replace(/aleksan-\s*drovka/g, 'aleksandrovka').replace(/[^a-z0-9]/g, '');
const noise = l => /^(The Gamers|Page \d+|Multi-Man|©)/.test(l.trim());
const lines = txt.split('\n').filter(l => !noise(l));
// bloques por escenario
const idx = []; lines.forEach((l, i) => { const m = /^4\.(\d{1,2}) (?=[A-Z])/.exec(l); if (m && lines.slice(i, i + 12).some(x => /^First Turn:/.test(x))) idx.push([m[1], i]); });
const blocks = {}; idx.forEach(([id, i], k) => { blocks['4.' + id] = lines.slice(i, k + 1 < idx.length ? idx[k + 1][1] : lines.length); });
n++; if (Object.keys(blocks).length !== 10) viol('escenarios-nº', 'bloques ' + Object.keys(blocks).join(','));
const mm = (b, re) => { const l = b.find(x => re.test(x)); return l ? re.exec(l) : null; };
for (const sc of D.scenarios) { const b = blocks[sc.id]; if (!b) { viol('escenario-falta', sc.id); continue; }
  const ft = mm(b, /^First Turn:\s*(\d{4}),\s*(.+)$/), lt = mm(b, /^Last Turn:\s*(.+)$/);
  n += 3; if (!ft || `${ft[1]} ${ft[2].trim()}` !== sc.first) viol('primer-turno', `${sc.id}: texto ${ft && ft[1] + ' ' + ft[2]}, datos ${sc.first}`);
  const ltT = lt && /^(\d{4}),\s*(\d+ \w+)\s*\((\d+) turns\)/.exec(lt[1]); if (ltT) { if (`${ltT[1]} ${ltT[2]}` !== sc.last || +ltT[3] !== sc.turns) viol('último-turno', `${sc.id}: texto ${ltT[1]} ${ltT[2]} (${ltT[3]}), datos ${sc.last} (${sc.turns})`); } else if (!/^Variable/i.test(lt && lt[1])) viol('último-turno', sc.id + ' formato'); else if (!/variable/i.test(sc.last)) viol('último-turno', `${sc.id}: texto variable, datos ${sc.last}`);
  const mi = b.findIndex(x => /^Map Area:/.test(x)), mj = b.findIndex((x, i) => i > mi && /Information:/.test(x)); const mapT = b.slice(mi, mj).join(' ').replace(/^Map Area:\s*/, '').replace(/ that is /, ' ').replace(/\.$/, ''); n++; if (N(mapT) !== N(sc.map)) viol('mapa', `${sc.id}: texto «${mapT}», datos «${sc.map}»`);
  for (const side of ['soviet', 'german']) { const s0 = b.findIndex(x => new RegExp('^' + (side === 'soviet' ? 'Soviet' : 'German') + ' Information:').test(x)); if (s0 < 0) { viol('bando-falta', sc.id + ' ' + side); continue; }
    const rest = b.slice(s0 + 1), e = rest.findIndex(x => /Information:|^Victory Determination:/.test(x)), blk = rest.slice(0, e < 0 ? rest.length : e);
    // secciones
    const sec = {}; let cur = null; for (const l of blk) { const h = /^(Set up|Artillery|Ammunition|Orders|Reinforcements):/.exec(l); if (h) { cur = h[1]; sec[cur] = []; if (l.length > h[0].length) sec[cur].push(l.slice(h[0].length).trim()); } else if (cur) sec[cur].push(l); }
    const data = D.scenarios.find(x => x.id === sc.id)[side];
    // «combine 4.8 and 4.9 and add:» — los escenarios compuestos heredan (recursivamente) los datos de los citados
    const family = id => { const f = [id], bb = (blocks[id] || []).join(' '); for (const m of bb.matchAll(/combine (?:scenarios )?(4\.\d+)(?: and (4\.\d+))?(?: and (4\.\d+))?/gi)) for (const r of [m[1], m[2], m[3]]) if (r && !f.includes(r)) for (const x of family(r)) if (!f.includes(x)) f.push(x); return f; };
    const dj = N(family(sc.id).map(id => { const d2 = D.scenarios.find(x => x.id === id)[side]; return JSON.stringify(d2.setup || []) + JSON.stringify(d2.artillery || []) + JSON.stringify(d2.orders || []) + (d2.reinforcements || '') + JSON.stringify(d2.bridgesBlown || []) + JSON.stringify(d2.bridgesRepaired || []); }).join(''));
    // bullets del texto (una viñeta puede continuar en la línea siguiente sin viñeta ni «:»)
    const bullets = []; for (const k of ['Set up', 'Artillery', 'Orders']) { let last = null; for (const l of (sec[k] || [])) { const t = l.trim(); if (t.startsWith('•')) { last = { sec: k, text: t.replace(/^•\s*/, '') }; bullets.push(last); } else if (last && !/:\s*$/.test(t) && !/Bridge:\s*(Blown|Repaired)/.test(t) && !/^\(Note/.test(t) && !/^(on|w\/i|north|south|east|west|at|enter|entering|within|inside)\b/i.test(t) && t) last.text += ' ' + t; else last = null; } }
    for (const bl of bullets) { n++; const nb = N(bl.text.replace(/^combine .*$/i, '').replace(/\(Note:.*$/i, '')); if (nb && nb.length > 3 && !dj.includes(nb)) viol('línea-del-texto-ausente', `${sc.id} ${side} ${bl.sec}: «${bl.text}»`); }
    // munición
    const am = {}; for (const l of (sec['Ammunition'] || [])) { const m = /^•?\s*([^:]+):\s*(.*)$/.exec(l.trim()); if (!m) continue; const o = {}; for (const p of m[2].split(',')) { const q = /(\d+)\s*x\s*(\w+)/.exec(p); if (q) o[q[2]] = +q[1]; } am[m[1].trim()] = o; }
    n++; if (Object.keys(am).length && JSON.stringify(Object.keys(am).sort()) !== JSON.stringify(Object.keys(data.ammo || {}).sort()) && (Object.keys(am).length || Object.keys(data.ammo || {}).length)) viol('munición-tipos', `${sc.id} ${side}: texto ${Object.keys(am)}, datos ${Object.keys(data.ammo || {})}`);
    for (const k of Object.keys(am)) { n++; const dk = Object.keys(data.ammo || {}).find(x => N(x) === N(k)); if (!dk) continue; const A = data.ammo[dk]; for (const t of new Set([...Object.keys(am[k]), ...Object.keys(A)])) if ((am[k][t] || 0) !== (A[t] || 0)) viol('munición', `${sc.id} ${side} ${k} ${t}: texto ${am[k][t] || 0}, datos ${A[t] || 0}`); } } }
// ---- roster.json (lo que usa el motor): claves de las viñetas de Set up / Artillery del texto (más las de los escenarios que combina) == claves de las líneas del roster (multiconjunto)
{ const RS = require('../../web/assets/roster.json');
  const keyOf = (t, art) => { t = t.replace(/\(Note[^)]*\)\.?/g, '').replace(/\(sólo[^)]*\)/g, '').replace(/^.*?\b(?:w\/i|on or|north|south|east|west|at|enter|entering)\b[^:]*:\s*/i, '').replace(/\s*[\[(].*$/, '').replace(/:.*$/, '').replace(/\s*less \d+ Co.*$/i, '').replace(/ and Bau\.22/, '/Bau.22'); t = t.replace(/\s*\+\s*\d+ Minefields/, '').replace(/^1 Bn,/, 'I Bn,').replace(/^I-695/, '1-695').replace(/^7-III-253/, '7-II-253' /* alias documentado: el texto de 4.9/4.10 escribe 7-III-253, la tabla de llegadas 7-II-253: es la misma batería (G119/G120) */); if (art) t = t.replace(/\s*(Art|Rkt|How)\b.*$/, '').replace(/^1-695$/, '695'); return N(t); };
  const bulletsOf = (id, side, key, skipReinf) => { const b = blocks[id], s0 = b.findIndex(x => new RegExp('^' + (side === 'soviet' ? 'Soviet' : 'German') + ' Information:').test(x)); const rest = b.slice(s0 + 1), e = rest.findIndex(x => /Information:|^Victory Determination:/.test(x)), blk = rest.slice(0, e < 0 ? rest.length : e);
    const out = []; let cur = null, reinf = false; for (const l of blk) { const h = /^(Set up|Artillery|Ammunition|Orders|Reinforcements):/.exec(l); if (h) { cur = h[1]; continue; } if (cur !== key) continue; const t = l.trim(); if (t.startsWith('•')) { if (!(reinf && skipReinf)) out.push(t.replace(/^•\s*/, '')); } else if (/:\s*$/.test(t)) reinf = /\benter(ing)?\b/i.test(t); }
    return out.filter(t => t && !/^combine/i.test(t) && !/Minefield/i.test(t)); };
  const fam = id => { const f = [id], bb = (blocks[id] || []).join(' '); for (const m of bb.matchAll(/combine (?:scenarios )?(4\.\d+)(?: and (4\.\d+))?(?: and (4\.\d+))?/gi)) for (const r of [m[1], m[2], m[3]]) if (r) for (const x of fam(r)) if (!f.includes(x)) f.unshift(x); return f; };
  const ms = a => { const m = {}; for (const x of a) m[x] = (m[x] || 0) + 1; return m; };
  for (const id of Object.keys(blocks)) for (const side of ['soviet', 'german']) for (const key of ['Set up', 'Artillery']) {
    const uniq = a => { const m = {}; for (const x of a) m[x] = 1; return m; }, art = key === 'Artillery', want = uniq(fam(id).flatMap(f => bulletsOf(f, side, key, f !== id && /ignore scenario\s+reinforcements/.test((blocks[id] || []).join(' ')))).map(t => keyOf(t, art)).filter(Boolean)), have = uniq((key === 'Set up' ? RS.scenarios[id][side].units.flatMap(u => u.line.split(/;\s*(?=\d|[IV]+ )/).map((part, i) => i ? part : part)) : RS.scenarios[id][side].artillery || []).map(u => keyOf(typeof u === 'string' ? u : (key === 'Set up' ? u.line : (u.battery || u.line)), art)).filter(Boolean)); n++;
    const names = new Set([...Object.keys(want), ...Object.keys(have)]); const d = [...names].filter(k => (want[k] || 0) !== (have[k] || 0));
    if (d.length) viol('roster-vs-texto', `${id} ${side} ${key}: ` + d.map(k => `${k} ${want[k] ? 'en texto' : ''}${have[k] ? 'en roster' : ''}`).join('; ')); } }

// ---- UBICACIÓN (hexes y puntos de referencia): cada viñeta de Set up del texto con su cabecera de ubicación → conjunto de hexes citados; debe coincidir con los hexes de `location` del roster para la misma unidad
{ const RS = require('../../web/assets/roster.json'), HXR = /[WNS]\d+\.(?:\d+|xx)/gi;
  const entries = (id, side) => { const b = blocks[id], s0 = b.findIndex(x => new RegExp('^' + (side === 'soviet' ? 'Soviet' : 'German') + ' Information:').test(x)); const rest = b.slice(s0 + 1), e = rest.findIndex(x => /Information:|^Victory Determination:/.test(x)), blk = rest.slice(0, e < 0 ? rest.length : e);
    const out = []; let cur = null, loc = '', pend = true;
    for (const l of blk) { const h = /^(Set up|Artillery|Ammunition|Orders|Reinforcements):/.exec(l); if (h) { cur = h[1]; loc = ''; pend = true; continue; } if (cur !== 'Set up') continue;
      const t = l.trim(); if (t.startsWith('•')) { out.push({ loc, text: t.replace(/^•\s*/, '') }); pend = false; } else if (!pend && out.length && (/^[\s(]/.test(l) || ((out[out.length - 1].text.match(/[\[(]/g) || []).length > (out[out.length - 1].text.match(/[\])]/g) || []).length) || /^[,;]/.test(t))) out[out.length - 1].text += ' ' + t; else { if (!pend) { loc = ''; pend = true; } loc += ' ' + t; } }
    return out; };
  const hx = t => (String(t).match(HXR) || []).map(x => x.toLowerCase()).sort().join(',');
  const ukey = t => N(t.replace(/\s*[\[(].*$/, '').replace(/less \d+ Co.*$/, '')).replace(/^(i)bn/, '1bn');
  for (const id of Object.keys(blocks)) for (const side of ['soviet', 'german']) { const tx = entries(id, side).filter(x => !/^combine/i.test(x.text) && !/Minefield/i.test(x.text)); if (!tx.length) continue;
    const sec = RS.scenarios[id][side]; const rl = sec.units.map(u => ({ k: ukey(u.selector || u.line), h: hx(u.location || '') }));
    for (const x of tx) { n++; const k = ukey(x.text), h = hx(x.loc); const cand = rl.filter(r => r.k === k || r.k.replace(/^(i)bn/, '1bn') === k); if (!cand.length) continue;   // ausencia de unidad ya la cubre roster-vs-texto
      if (!cand.some(r => r.h === h)) viol('ubicación-hexes', `${id} ${side} «${(x.loc + ': ' + x.text).trim().slice(0, 100)}»: texto [${h}] roster ${[...new Set(cand.map(r => '[' + r.h + ']'))].join('')}`); } } }

// ---- «w/i N of HEX» (27.1a): zona = hexes a distancia ≤ N (BFS propio sobre hexes.json), y el motor debe devolver exactamente esa zona
{ const HXs = require('../../web/assets/hexes.json'), Hm = require('../../web/src/engine/hexmap.js'), Dp = require('../../web/src/engine/deploy.js'), mp = Hm.build(HXs, require('../../web/assets/elev.json')), ids = Object.keys(HXs);
  const bfs = (h, r) => { const seen = new Set([h]); let fr = [h]; for (let d = 0; d < r; d++) { const nx = []; for (const c of fr) for (const q of Object.values(HXs[c][5])) if (HXs[q] && !seen.has(q)) { seen.add(q); nx.push(q); } fr = nx; } return seen; };
  const RS2 = require('../../web/assets/roster.json'), seenLoc = new Set();
  for (const id of Object.keys(RS2.scenarios)) for (const side of ['soviet', 'german']) for (const u of RS2.scenarios[id][side].units) { const m = /^w\/i (\d+) of ([WNS]\d+\.\d\d)$/.exec((u.location || '').trim()); if (!m || seenLoc.has(u.location)) continue; seenLoc.add(u.location); const want = bfs(m[2].replace(/\.(\d)$/, '.0$1').replace(/^([WNS])0*/, '$1'), +m[1]);
    n++; const got = Dp.zone(u.location, mp, ids, []) || []; if (got.length !== want.size || got.some(h => !want.has(h))) viol('27.1a-w/i', `${u.location}: motor ${got.length} hexes, esperado ${want.size}`); } }

// ---- PUENTES (1.2c; líneas «X Bridge: Blown / Repaired / n hours have been accumulated» del set-up): estado inicial esperado = líneas propias + las de los escenarios que combina («combine», «As per Scenarios»)
{ const A = require('../../web/src/engine/actions.js'), Vc = require('../../web/src/engine/victory.js'), VDt = require('../../web/assets/victory.json'); Vc.load(VDt);
  const own = id => { const t = (blocks[id] || []).join('\n'), r = { blown: new Set(), repaired: false, brt: null }; for (const m of t.matchAll(/^(\w+) Bridge:\s*(Blown|Repaired|(\d+) hours)/gm)) { if (m[2] === 'Blown') r.blown.add(m[1]); else if (m[2] === 'Repaired') r.repaired = true; else r.brt = +m[3]; } return r; };
  const exp = id => { const e = { blown: new Set(), repaired: false, brt: null }, seenI = new Set(); const rec = i => { if (seenI.has(i)) return; seenI.add(i); const t = (blocks[i] || []).join(' '); const o = own(i); o.blown.forEach(x => e.blown.add(x)); e.repaired = e.repaired || o.repaired; if (o.brt != null) e.brt = o.brt;
      for (const m of t.matchAll(/(?:combine(?: as)?|As per Scenarios?)\s+(4\.\d+)(?:,? and (4\.\d+))?/gi)) [m[1], m[2]].filter(Boolean).forEach(rec); }; rec(id); return e; };
  for (const id of Object.keys(blocks)) { const e = exp(id); if (id === '4.7' && e.brt === 5) e.brt = 0;   /* Errata GD'42 ítem 17 (MMP, 1 Aug 09): «Delete reference to Bogoroditskoe Bridge: no hours have been accumulated» */ n++; const st = { scenario: id, units: {}, control: {} }; A.initBridges(st, Vc);
    const got = new Set(Object.keys(st.bridges).filter(k => st.bridges[k].destroyed)); const gb = st.bridges.Bogoroditskoe || {};
    const ok = [...e.blown].every(x => got.has(x)) && [...got].every(x => e.blown.has(x)) && (e.brt == null ? (gb.brt || 0) === 0 : gb.brt === e.brt) && !!gb.repaired === e.repaired;
    if (!ok) viol('1.2c-puentes', `${id}: texto blown=[${[...e.blown]}] brt=${e.brt}; motor blown=[${[...got]}] brt=${gb.brt}`); } }

// ---- ZONAS DE SET-UP (27.1a) para TODAS las ubicaciones del roster: línea / río / columna / w/i-pueblo. Implementación independiente (aritmética de hexes.json, sin deploy.js).
{ const HXs = require('../../web/assets/hexes.json'), Hm = require('../../web/src/engine/hexmap.js'), Dp = require('../../web/src/engine/deploy.js'), mp = Hm.build(HXs, require('../../web/assets/elev.json')), ids = Object.keys(HXs), VDd = require('../../web/assets/victory.json');
  const RS3 = require('../../web/assets/roster.json'), locs = new Set(); for (const id of Object.keys(RS3.scenarios)) for (const side of ['soviet', 'german']) for (const u of RS3.scenarios[id][side].units) if (u.location) locs.add(u.location.trim());
  const C = h => [HXs[h][0], HXs[h][1]], colx = (sh, c) => { const a = ids.filter(h => h[0] === sh && +h.slice(1).split('.')[0] === c).map(h => HXs[h][0]); return a.reduce((x, y) => x + y, 0) / a.length; };
  for (const L of locs) { if (/^(enter|entering)/i.test(L)) continue; n++; const z = Dp.zone(L, mp, ids, VDd.towns); if (!z || !z.length) { viol('zona-sin-resolver', L); continue; }
    // (1) línea simple de 2 puntos «on or <dir> of [the] line A–B» sin otras cláusulas: semiplano exacto
    let m = /^on or (east|west|southeast) of (?:the )?line ([WNS])(\d+)\.(\d\d)–([WNS])(\d+)\.(\d\d)(?:, w\/i .*)?$/.exec(L); if (m) { const A = C(m[2] + +m[3] + '.' + m[4]), B = C(m[5] + +m[6] + '.' + m[7]), dv = { east: [1, 0], west: [-1, 0], southeast: [1, 1] }[m[1]]; const dx = B[0] - A[0], dy = B[1] - A[1], Ln = Math.hypot(dx, dy); let nx = -dy / Ln, ny = dx / Ln; if (nx * dv[0] + ny * dv[1] < 0) { nx = -nx; ny = -ny; }
      const want = new Set(ids.filter(h => ((HXs[h][0] - A[0]) * nx + (HXs[h][1] - A[1]) * ny) >= -20)); const zs = new Set(z); const sub = /w\/i/.test(L); const bad2 = sub ? [...zs].filter(h => !want.has(h)) : [...new Set([...want].filter(h => !zs.has(h)).concat([...zs].filter(h => !want.has(h))))];
      if (bad2.length) viol('zona-línea', `${L}: ${bad2.length} hexes difieren (p. ej. ${bad2.slice(0, 3)})`); if (![m[2] + +m[3] + '.' + m[4], m[5] + +m[6] + '.' + m[7]].every(h => zs.has(h)) && !sub) viol('zona-línea-extremos', L + ': los hexes de la línea deben estar en la zona (on or)'); }
    // (2) columna «on or west of W09.xx, south of the Luchessa River» → todos los hexes de la hoja W con columna ≤ 9 al sur del río
    m = /^on or west of W0?(\d+)\.xx/.exec(L); if (m) { const inW = z.filter(h => h[0] === 'W'); if (inW.some(h => +h.slice(1).split('.')[0] > +m[1])) viol('zona-columna', L + ': hex al este de la columna'); }
    // (3) río: cada hexside de río separa un hex «norte» de uno «sur» (propiedad independiente, sobre los datos)
    if (/river|luchessa/i.test(L) && !/^on or/.test(L)) { /* se comprueba abajo una sola vez */ }
    // (4) pueblos «w/i Town»: sólo hexes de aldea
    if (/^w\/i (?!\d)(?!the forest)(?!forest)(?!.*entry)/i.test(L)) { const nonv = z.filter(h => HXs[h][2] !== 'village'); if (nonv.length) viol('zona-aldea', L + ': hexes que no son aldea ' + nonv.slice(0, 3)); } }
  { let tested = 0, same = 0, diag = 0, diagSame = 0; for (const h of ids) for (const d in HXs[h][3] || {}) if ((HXs[h][3][d] || []).includes('river')) { const q = HXs[h][5][d]; if (!q || !HXs[q]) continue; const a = Dp.riverSide(mp, h), b = Dp.riverSide(mp, q); if (!a || !b) continue;
      tested++; if (a === b) same++; }
    n++; if (tested < 50 || same / tested > 0.35) viol('río-lados', `hexsides de río con ambos hexes en el mismo lado: ${same}/${tested}`);
    console.log(`  río: ${tested - same}/${tested} hexsides de río separan norte/sur (el Luchessa son 23 tramos con huecos y meandros: «norte/sur del río» es una CONVENCIÓN por hexside más cercano, no exacta en los meandros; techo de regresión 35 % de pares en el mismo lado)`); } }
console.log(`scenario_oracle: ${n} comprobaciones, ${bad} violaciones`); process.exit(bad ? 1 : 0);
