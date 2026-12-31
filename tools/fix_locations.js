// Propaga las cabeceras de ubicación del texto del reglamento (Set up) a TODAS las viñetas de su grupo en roster.json (antes sólo la primera línea de cada grupo tenía `location`).
// Uso: node tools/fix_locations.js [--write]
const fs = require('fs'), path = require('path'), P = path.join(__dirname, '../web/assets/roster.json');
const txt = fs.readFileSync(path.join(__dirname, '../tests/oracle/data/gd42_scenarios.txt'), 'utf8').replace(/\r/g, '');
const N = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const lines = txt.split('\n').filter(l => !/^(The Gamers|Page \d+|Multi-Man|©)/.test(l.trim()));
const idx = []; lines.forEach((l, i) => { const m = /^4\.(\d{1,2}) (?=[A-Z])/.exec(l); if (m && lines.slice(i, i + 12).some(x => /^First Turn:/.test(x))) idx.push(['4.' + m[1], i]); });
const blocks = {}; idx.forEach(([id, i], k) => blocks[id] = lines.slice(i, k + 1 < idx.length ? idx[k + 1][1] : lines.length));
const entries = (id, side) => { const b = blocks[id], s0 = b.findIndex(x => new RegExp('^' + (side === 'soviet' ? 'Soviet' : 'German') + ' Information:').test(x)); const rest = b.slice(s0 + 1), e = rest.findIndex(x => /Information:|^Victory Determination:/.test(x)), blk = rest.slice(0, e < 0 ? rest.length : e);
  const out = []; let cur = null, loc = '', pend = true;
  let lastB = null; const open = t => (t.match(/[\[(]/g) || []).length > (t.match(/[\])]/g) || []).length;
  for (const l of blk) { const h = /^(Set up|Artillery|Ammunition|Orders|Reinforcements):/.exec(l); if (h) { cur = h[1]; loc = ''; pend = true; lastB = null; continue; } if (cur !== 'Set up') continue;
    const t = l.trim(); if (t.startsWith('•')) { lastB = { loc: loc.trim(), text: t.replace(/^•\s*/, '') }; out.push(lastB); pend = false; }
    else if (lastB && !pend && (/^[\s\t(]/.test(l) || open(lastB.text) || /^[,;]/.test(t))) lastB.text += ' ' + t;   // continuación de la viñeta
    else { if (!pend) { loc = ''; pend = true; } loc += (/[–]$/.test(loc) || /^[–]/.test(t) ? '' : /[a-z]-$/.test(loc) ? '\u0000' : ' ') + t; } }
  return out.map(x => ({ loc: x.loc.replace(/:\s*$/, '').replace(/([–])\s+/g, '$1').replace(/\s+([–])/g, '$1').replace(/([a-z])-\u0000/g, '$1').replace(/\u0000/g, '').replace(/\bfrom(?=[WNS]\d)/g, 'from ').replace(/\s+/g, ' '), text: x.text })); };
const ukey = t => N(t.replace(/\s*[\[(].*$/, '').replace(/less \d+ Co.*$/, '')).replace(/^ibn/, '1bn');
const R = JSON.parse(fs.readFileSync(P, 'utf8')); let ch = 0;
for (const id of Object.keys(blocks)) for (const side of ['soviet', 'german']) { const tx = entries(id, side).filter(x => !/^combine/i.test(x.text) && !/Minefield/i.test(x.text)); const us = R.scenarios[id][side].units, used = new Set();
  for (const x of tx) { const k = ukey(x.text); const u = us.find((u, i) => !used.has(i) && (ukey(u.selector || u.line) === k) && (used.add(us.indexOf(u)), true)); if (!u) continue;
    let want = x.loc || null; if (want && /^[a-z]{20,}/.test(want) && u.location) want = u.location; if ((u.location || null) !== want) { ch++; console.log(id, side, '«' + (u.selector || u.line).slice(0, 40) + '»', JSON.stringify(u.location), '→', JSON.stringify(want)); u.location = want; } } }
console.log(ch + ' ubicaciones cambiadas');
if (process.argv.includes('--write')) fs.writeFileSync(P, JSON.stringify(R));
