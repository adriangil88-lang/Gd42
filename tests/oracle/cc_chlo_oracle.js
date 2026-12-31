// Oráculo R155 — CC 2.6 morteros del CHLO: texto del libro ↔ motor (A.mortarObservers).
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '../..'); let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const PDF = '/home/claude/games_src/pdf/216dd0d9-CC_Rules_SP.pdf';
if (fs.existsSync(PDF)) { const T = cp.execFileSync('pdftotext', [PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).replace(/- /g, '').replace(/\s+/g, '');
  for (const q of ['morterosdelCHLOsonunrecurso', 'cualquierunidaddeun', 'batallóndeinfanteríapuedesersuobservador']) chk(T.includes(q), 'texto 2.6 no contiene ' + q); }
const J = f => JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/cc/' + f), 'utf8'));
const A = require(path.join(ROOT, 'web/src/engine/actions.js')), Cl = require(path.join(ROOT, 'web/src/engine/clock.js')), H = require(path.join(ROOT, 'web/src/engine/hexmap.js'));
Cl.config('cc'); const map = H.build(J('hexes.json'), J('elev.json')); const nb = h => map.neighbors(h).map(e => e.id || e);
const c = '29.28', t = nb(c)[0]; const stv = { turn: '1200', day: '8 Jun', snow: false, units: {} }; const vis = Object.keys(J('hexes.json')).filter(h => A.dist(map, h, c) <= 2).filter(h => h !== t && A.canSee(stv, map, h, t) && A.los(h, t, map, {}).clear); chk(vis.length >= 4, 'hay >=4 hexes con visión al objetivo: ' + vis.join());
const U = (uid, name, formation, side, hex, extra = {}) => Object.assign({ uid, name, formation, side, hex, steps: 1, status: {}, mode: 'fire', category: 'infantry' }, extra);
const mk = () => ({ turn: '1200', day: '8 Jun', snow: false, units: {
  m: U('m', 'D-CHLO Mtr', 'Infantry/Cameron Highlanders of Ottawa', 'soviet', c, { group: 'Mtr' }),
  r: U('r', 'A-RR-1 Inf', 'Infantry/Regina Rifles', 'soviet', vis[1]),
  q: U('q', 'A-QOR Inf', 'Infantry/Queen Own Rifles', 'soviet', vis[2]),
  h: U('h', 'B-1 Hus Sherman', 'Armor and AT/1 Hussar', 'soviet', vis[3], { category: 'vehicle' }),
  g: U('g', '1-I-26PG Inf', '12SS/I/26 SS PG', 'german', vis[1]) } });
let st = mk(); const obs = A.mortarObservers(st, map, st.units.m, t).map(u => u.uid).sort().join();
chk(/r/.test(obs) && /q/.test(obs), 'observan unidades de OTROS batallones de infantería (Regina, Queen Own): ' + obs);
chk(!/\bh\b/.test(obs) && !/g/.test(obs), 'no observan carros ni alemanes: ' + obs);
chk(/m/.test(obs), 'el propio mortero (infantería del CHLO) también');
st = mk(); st.units.r.status.suppressed = true; chk(!A.mortarObservers(st, map, st.units.m, t).some(u => u.uid === 'r'), 'una unidad Suppressed no observa');
// otros morteros canadienses o alemanes: regla general (misma formación)
st = mk(); st.units.m2 = U('m2', 'X-QOR Mtr', 'Infantry/Queen Own Rifles/Mtr', 'soviet', c, { group: 'Mtr' }); const o2 = A.mortarObservers(st, map, st.units.m2, t).map(u => u.uid);
chk(o2.includes('q') && !o2.includes('r'), 'un mortero que no es del CHLO sólo con su batallón: ' + o2);
st = mk(); st.units.gm = U('gm', '1-I-26PG Mtr', '12SS/I/26 SS PG/Mtr', 'german', c, { group: 'Mtr' }); st.units.g2 = U('g2', '2-II-26PG Inf', '12SS/II/26 SS PG', 'german', vis[2]); const o3 = A.mortarObservers(st, map, st.units.gm, t).map(u => u.uid);
chk(o3.includes('g') && !o3.includes('g2'), 'mortero alemán: misma formación: ' + o3);
// el CC no usa la regla GD'42 3.2 de los morteros soviéticos (propio hex/adyacente)
st = mk(); st.units.m3 = U('m3', 'X-QOR Mtr', 'Infantry/Queen Own Rifles/Mtr', 'soviet', c, { group: 'Mtr' }); st.units.q.hex = Object.keys(J('hexes.json')).find(h => A.dist(map, h, c) === 2 && A.canSee(stv, map, h, t) && A.los(h, t, map, {}).clear); const o4 = A.mortarObservers(st, map, st.units.m3, t).map(u => u.uid);
chk(o4.includes('q'), 'CC: observador a 2 hexes del mortero vale (24.3a), no la restricción de GD\'42: ' + o4);
console.log('LEDGER CHLO: (1) «unidad de un batallón de infantería» = formación Infantry/*; (2) el mortero del CHLO es la ficha «CHLO Mtr»; (3) la 24.3a de la serie define el observador general; GD\'42 3.2 se retiró para CC (antes el canadiense, lado soviet, la heredaba).');
console.log('cc_chlo_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
