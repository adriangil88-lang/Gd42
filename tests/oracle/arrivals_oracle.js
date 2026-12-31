// ORÁCULO de llegadas (Order of Arrival, GD'42 pág. 15): se re-analiza el TEXTO del reglamento (tests/oracle/data/gd42_order_of_arrival.txt, extraído con pdftotext -raw
// del PDF del juego) con un analizador propio y se compara, entrada a entrada y en orden, con roster.json: bando, fecha, hora, área y nº de unidades por clase.
// Las entradas sin recuento explícito (p. ej. «3 MB (2 Co, 16 TR + 452 Mot)») sólo se comprueban en fecha/hora/área y en que traigan ≥1 unidad.
const fs = require('fs'), path = require('path');
const txt = fs.readFileSync(path.join(__dirname, 'data/gd42_order_of_arrival.txt'), 'utf8').replace(/\r/g, '');
const R = require('../../web/assets/roster.json'), U = {}; R.units.forEach(u => U[u.uid] = u);
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 30) console.log('VIOL', r, m); };
const cls = (label) => { const l = label.toLowerCase();
  if (/alarm|inf\b|^1xinf/.test(l)) return 'Inf'; if (/\bmg\b/.test(l)) return 'MG'; if (/mtr/.test(l)) return 'Mtr'; if (/\big\b/.test(l)) return 'IG'; if (/\baa\b|88mm/.test(l)) return 'AA';
  if (/stug/.test(l)) return 'StuG'; if (/pziv/.test(l)) return 'Pz'; if (/sdkfz/.test(l)) return 'Sdkfz'; if (/bt+y/.test(l)) return 'Art'; if (/\bat\b|\d+mm/.test(l)) return 'AT'; return null; };
// ---- analizador del texto
const sections = txt.split(/^Soviet Order of Arrival/m); const parse = (block, side) => { const out = []; let day = null, cur = null;
  for (const raw of block.split('\n')) { const line = raw.replace(/\t+/g, ' ').trim(); if (!line || /^(German|Soviet) Order of Arrival|^Date Time Unit Area|^\* -/.test(line)) continue;
    let m = /^(\d{1,2} (?:Nov|Dec)) (Start|\d{4}) (.*)$/.exec(line); let time, rest;
    if (m) { day = m[1]; time = m[2]; rest = m[3]; } else { m = /^(\d{4}) (.*)$/.exec(line); if (m && /^\d{4}$/.test(m[1]) && !/^\s*\(/.test(m[2])) { time = m[1]; rest = m[2]; } }
    if (time !== undefined && !(raw.startsWith('\t') )) { cur = { side, day, time, text: rest }; out.push(cur); } else if (cur) cur.text += ' ' + line; }
  return out; };
const entries = [...parse(sections[0], 'german'), ...parse(sections[1], 'soviet')].filter(e => e.time !== 'Start' && !/^Ammo:/.test(e.text) && !/\bAir\s*$/.test(e.text));
for (const e of entries) { const am = /\s(NE|NW|SE|SW|N|S|E|W|SW\*|NW\*)\s*(?=\(|$)/.exec(' ' + e.text.replace(/\(([^)]*)\)/g, '($1)')); }
const areaOf = t => { const m = /(?:^|\s)(NE|NW|SE|SW\*?|N|S)(?=\s|$)/.exec(t.replace(/\([^)]*\)/g, ' ')); return m ? m[1] : null; };
const counts = t => { const c = {}; for (const m of t.matchAll(/\((?:[^)]*)\)/g)) { for (const p of m[0].slice(1, -1).split(',')) { const q = /^\s*(\d+)\s*x\s*(.+?)\s*$/i.exec(p); if (q) { const k = cls(q[2]); if (k) c[k] = (c[k] || 0) + +q[1]; } } } return c; };
// ---- roster
const ros = R.arrivals.filter(a => !/Ju-|IL-2|Ammo/i.test(a.unit) && a.uids && a.uids.length);
const by = s => ros.filter(a => a.side === s);
for (const side of ['german', 'soviet']) { const exp = entries.filter(e => e.side === side), got = by(side); n++; if (exp.length !== got.length) viol('llegadas-nº', `${side}: texto ${exp.length} entradas, roster ${got.length}`);
  for (let i = 0; i < Math.min(exp.length, got.length); i++) { const e = exp[i], g = got[i]; n++;
    if (g.date !== e.day || String(g.time) !== e.time) viol('llegadas-hora', `${side} #${i}: texto ${e.day} ${e.time} «${e.text.slice(0, 40)}», roster ${g.date} ${g.time} «${g.unit}»`);
    const ar = areaOf(e.text); n++; if (ar && g.area !== ar) viol('llegadas-área', `${side} ${e.day} ${e.time}: texto ${ar}, roster ${g.area}`);
    const want = counts(e.text), have = {}; for (const id of g.uids) { const u = U[id]; if (!u || u.is_marker || /^Bty|offmap/.test(u.group || u.category)) continue; const k = ({ Pz: 'Pz', Sdkfz: 'Sdkfz' })[u.group] || u.group; have[k] = (have[k] || 0) + 1; }
    n++; if (!g.uids.length) viol('llegadas-vacía', `${side} ${e.day} ${e.time}`);
    // Excepción documentada: «4 Co, 5 Co. Fla.GD (4xAA, 8xSdkfz.6/2)» imprime el total del batallón; los 4 AA (1 Co, Flak GD: G037/G038) ya están en el set-up del 4.4 y el pool sólo tiene esos 4
    const setup44 = new Set(((R.scenarios['4.4'].german || {}).units || []).flatMap(l => l.uids || [])), flakDup = k => k === 'AA' && /Fla\.GD/.test(e.text) && ['G037.01', 'G037.02', 'G038.01', 'G038.02'].every(id => setup44.has(id)) && R.units.filter(u => /Fla-GD/.test(u.name) && u.group === 'AA').length === 4;
    for (const k of Object.keys(want)) { n++; if (flakDup(k)) continue; if ((have[k] || 0) !== want[k]) viol('llegadas-unidades', `${side} ${e.day} ${e.time} «${e.text.slice(0, 60)}»: texto ${want[k]}×${k}, roster ${have[k] || 0}  (roster: ${JSON.stringify(have)})`); } } }
// ---- 1.5c de extremo a extremo: toda llegada soviética por SW (con o sin asterisco) entra con 1/3 de MP (infantería/armas) o 1 Vehicle Impulse restante
{ const G = require('../../web/src/engine/state.js'), T = require('../../web/assets/unit_types.json'); let m = 0, b2 = 0;
  const fail = (x) => { b2++; if (b2 < 10) console.log('VIOL 1.5c-SW', x); };
  for (const sc of Object.keys(R.scenarios)) { const st0 = G.newGame(R, T, sc, { seed: 1 });
    for (const a of st0.arrivals.filter(x => x.side === 'soviet' && /^SW/.test(x.area))) { const st = G.newGame(R, T, sc, { seed: 1 }); st.day = a.day; st.turn = a.time; const rel = G.releaseArrivals(st, 'soviet');
      for (const id of a.uids) { const u = st.units[id]; if (!u || u.isMarker) continue; m++; if (u.pending !== 'SW') { fail(sc + ' ' + id + ' pending=' + u.pending); continue; }
        G.place(st, id, 'W01.01'); if (u.category === 'vehicle') { if (!(u.imp >= 2)) fail(sc + ' ' + id + ' vehículo sin 1 solo Impulse'); } else if (u.ma && u.mpUsed !== u.ma - Math.round(u.ma / 3)) fail(sc + ' ' + id + ' mpUsed=' + u.mpUsed + ' ma=' + u.ma); } } }
  n += m; bad += b2; console.log('1.5c SW: ' + m + ' unidades comprobadas'); }

console.log(`arrivals_oracle: ${n} comprobaciones (${entries.length} entradas del texto), ${bad} violaciones`); process.exit(bad ? 1 : 0);
