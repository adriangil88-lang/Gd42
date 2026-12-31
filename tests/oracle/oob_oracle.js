// ORÁCULO de Order of Battle y lista de pueblos (GD'42 págs. 12–14): se re-analiza el TEXTO del reglamento (tests/oracle/data/*.txt, pdftotext -raw) con un analizador propio
// y se compara con roster.json (pool de unidades por formación; los vehículos cuentan por pasos: «21xT-34» = 21 pasos) y victory.json (pueblos: hex, VP, fecha de captura).
const fs = require('fs'), path = require('path'), rd = f => fs.readFileSync(path.join(__dirname, 'data', f), 'utf8').replace(/\r/g, '');
const R = require('../../web/assets/roster.json'), V = require('../../web/assets/victory.json');
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 30) console.log('VIOL', r, m); };
const klass = t => { t = t.replace(/\s/g, '').toLowerCase(); if (/^ski\.inf|^inf|^alarm/.test(t)) return 'Inf'; if (t === 'mg') return 'MG'; if (t === 'mtr') return 'Mtr'; if (t === 'ig') return 'IG'; if (t === 'at') return 'AT'; if (t === 'aa') return 'AA';
  if (/^marder/.test(t)) return 'Marder'; if (/^stug/.test(t)) return 'StuG'; if (/^pz-?iv/.test(t)) return 'Pz'; if (/^sd-?kfz/.test(t)) return 'Sdkfz'; if (/^batter/.test(t)) return 'Art'; if (/^(kv-1|t-70|t-34|t-60)$/.test(t)) return t === 'kv-1' ? 'KV-1' : t.toUpperCase(); return null; };
// ---- 1) OOB: cada paréntesis «(NxTipo, …)» del texto
const oob = rd('gd42_oob.txt').replace(/\n(?=[0-9]+x)/g, ' '), split = oob.split(/Soviet 22th Army/); const pdf = { german: [], soviet: [] };
for (const [side, blk] of [['german', split[0]], ['soviet', split[1]]]) for (const m of blk.matchAll(/\(([^)]*x[^)]*)\)/g)) { const c = {}; let ok = true; for (const p of m[1].split(',')) { const q = /^\s*(\d+)\s*x\s*([^\s].*?)\s*$/.exec(p.replace(/\n/g, ' ')); if (!q) { ok = false; break; } const k = klass(q[2]); if (!k) { ok = false; break; } c[k] = (c[k] || 0) + +q[1]; } if (ok) pdf[side].push(c); }
// ---- roster: formación = ob_line sin paréntesis ni anotaciones (las dos partes de un batallón comparten clave); vehículos por pasos
const trail = /\s*\(([^()]*)\)\s*$/, clean = l => l.replace(/;.*$/, '').trim(), baseOf = l => clean(l).replace(trail, ''), full = {};
for (const u of R.units) { const m = trail.exec(clean(u.ob_line)); if (m && !/^\.\.\./.test(m[1])) full[u.side + '|' + baseOf(u.ob_line)] = m[1]; }
const grp = {}; for (const u of R.units) { if (u.is_marker || /^(Bty|Air)$/.test(u.group)) continue; const m = trail.exec(clean(u.ob_line)), key = u.side + '|' + baseOf(u.ob_line) + '|' + (m ? (/^\.\.\./.test(m[1]) ? full[u.side + '|' + baseOf(u.ob_line)] || m[1] : m[1]) : '');
  grp[key] = grp[key] || { side: u.side, c: {} }; const k = /Marder/.test(u.weapon_label || '') ? 'Marder' : u.group, w = u.category === 'vehicle' ? u.steps_max : 1; grp[key].c[k] = (grp[key].c[k] || 0) + w; }
const canon = c => JSON.stringify(Object.keys(c).sort().map(k => [k, c[k]]));
for (const side of ['german', 'soviet']) { const want = pdf[side].map(canon).sort(), have = Object.values(grp).filter(g => g.side === side).map(g => canon(g.c)).sort(); n += 1;
  // los pools de artillería con Bty-only no tienen paréntesis: se ignoran los grupos vacíos
  const haveNZ = have.filter(h => h !== '[]');
  const miss = want.filter(w => { const i = haveNZ.indexOf(w); if (i < 0) return true; haveNZ.splice(i, 1); return false; }); n += want.length;
  if (miss.length) viol('OOB-faltan', `${side}: formaciones del texto sin equivalente en el roster: ${miss.join(' ')}`);
  if (haveNZ.length) viol('OOB-sobran', `${side}: formaciones del roster sin equivalente en el texto: ${haveNZ.join(' ')}`); }
// ---- 2) lista de pueblos: nombre, hex, VP, fecha de captura
const towns = {}; for (const l of rd('gd42_towns.txt').split('\n')) { const m = /^([A-Z][A-Za-z' ()]+?) ([NWS]\d+\.\d+)(?: (\d+))?(?: (\d+\/\d+))?\s*$/.exec(l.trim()); if (m) towns[m[1]] = { hex: m[2], vp: m[3] ? +m[3] : 0, date: m[4] || null }; }
const vt = {}; for (const t of V.towns) vt[t.name] = t; n++;
if (Object.keys(towns).length < 50) viol('pueblos-parse', 'solo ' + Object.keys(towns).length + ' pueblos analizados');
for (const [nm, t] of Object.entries(towns)) { n += 3; const g = vt[nm]; if (!g) { viol('pueblos-falta', nm); continue; } const norm = h => h.replace(/^([NWS])0*(\d+)\.0*(\d+)$/, '$1$2.$3');
  // Corrección documentada (RULESAUDIT Ronda «Smolkovo (N)»): el libro da S11.17, un hex despejado; el pueblo (5 hexes de village S9.16–S9.20) está en S9.17. Se exige que sea así en el mapa.
  if (nm === 'Smolkovo (N)') { const hx = require('../../web/assets/hexes.json'); if (!(hx['S11.17'] && hx['S11.17'][2] === 'clear' && hx['S9.17'] && hx['S9.17'][2] === 'village' && norm(g.hex) === 'S9.17')) viol('pueblos-hex', 'Smolkovo (N): corrección S11.17→S9.17 ya no se sostiene'); continue; }
  if (norm(g.hex) !== norm(t.hex)) viol('pueblos-hex', `${nm}: texto ${t.hex}, victory.json ${g.hex}`); if ((g.vp || 0) !== t.vp) viol('pueblos-VP', `${nm}: texto ${t.vp}, victory.json ${g.vp}`); if ((g.date || null) !== t.date) viol('pueblos-fecha', `${nm}: texto ${t.date}, victory.json ${g.date}`); }
for (const nm of Object.keys(vt)) { n++; if (!towns[nm]) viol('pueblos-sobra', nm + ' en victory.json y no en el texto'); }
console.log(`oob_oracle: ${n} comprobaciones (${pdf.german.length + pdf.soviet.length} formaciones con recuento, ${Object.keys(towns).length} pueblos), ${bad} violaciones`); process.exit(bad ? 1 : 0);
