// Ronda 126 — Niveles de victoria de BR EXHAUSTIVOS (surgido de la mutación de victory.json: 57 de 100 cambios en `bands` sobrevivían).
// Lee del PDF del reglamento las tablas «Victory» de 5.2–5.5 (pdftotext), construye la función PV→nivel para TODO PV 0..80 y la compara con data.bands y con V.evaluateBR en las 16 combinaciones de objetivos × 4 escenarios.
const cp = require('child_process'), path = require('path'); const root = path.join(__dirname, '..', '..');
const V = require(root + '/web/src/engine/victory_br.js'), data = require(root + '/web/assets/games/br/victory.json');
let n = 0, bad = 0; const chk = (w, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; console.log('VIOLACIÓN', w, 'motor', JSON.stringify(g), 'texto', JSON.stringify(e)); } };
const L = cp.execSync('pdftotext -raw /home/claude/games_src/pdf/523f738e-BR_Rules.pdf -').toString().split('\n');
const NAME = { 'Major Japanese': 0, 'Substantive Japanese': 1, 'Minor Japanese.': 2, 'Draw': 3, 'Minor US': 4, 'Substantive US': 5, 'Major US': 6 };
const blocks = []; for (let i = 0; i < L.length; i++) if (/^Major Japanese Victory:/.test(L[i]) && !/only achievable/.test(L[i])) { let j = i; const rows = []; if (/^Victory( Determination)?:$/.test(L[i - 1] || '')) { while (j < L.length && /^(Major|Substantive|Minor|Draw)/.test(L[j]) && j < i + 8) { rows.push(L[j]); j++; } blocks.push(rows); } }
const mk = rows => rows.map(r => { const m = r.match(/^(Major Japanese|Substantive Japanese|Minor Japanese\.|Draw|Minor US|Substantive US|Major US)(?: Victory)?: ?(\d+)(\+|-(\d+))?/); return m && [NAME[m[1]], +m[2], m[3] === '+' ? 999 : m[4] ? +m[4] : +m[2]]; }).filter(Boolean);
// bloque 5.5: «Major Japanese Victory: only achievable via shift…» se trata aparte (línea siguiente)
const T = {}; blocks.forEach((b, k) => { T[['5.2', '5.3', '5.4'][k]] = mk(b); });
{ const i = L.findIndex(l => /^Major Japanese Victory: only achievable/.test(l)); const rows = []; for (let j = i + 2; j < i + 8; j++) rows.push(L[j]); T['5.5'] = mk(rows); T['5.5'].filter(x => x[0] === 1).forEach(x => { x[2] = 999; }); T['5.5'].unshift([0, 999, -1]); }   // la mayor japonesa sólo por desplazamiento (-1 = no alcanzable por PV)
chk('se leyeron 4 tablas de victoria del texto', Object.keys(T).sort(), ['5.2', '5.3', '5.4', '5.5']);
const lvlText = (sc, vp) => { const r = T[sc].find(x => x[2] !== -1 && vp >= x[1] && vp <= x[2]); return r ? r[0] : null; };
for (const sc of Object.keys(T)) { let miss = 0; for (let vp = 0; vp <= 80; vp++) { const t = lvlText(sc, vp), b = data.scenarios[sc].bands.find(x => vp >= x[0] && vp <= x[1]); chk(sc + ' PV ' + vp + ' (bandas)', b ? b[2] : null, sc === '5.5' && t === 0 ? 1 : t); }   // «38 VPs» de 5.5 sustantiva = 38 o más (límite fijado)
  chk(sc + ': sin solapes entre bandas', data.scenarios[sc].bands.flatMap(b => Array.from({ length: Math.min(b[1], 80) - b[0] + 1 }, (_, i) => b[0] + i)).length, new Set(data.scenarios[sc].bands.flatMap(b => Array.from({ length: Math.min(b[1], 80) - b[0] + 1 }, (_, i) => b[0] + i))).size); }
// evaluateBR: 16 combinaciones de objetivos
const F = { H123: ['18.16', '17.17'], HQ: ['15.23'], LB: ['16.09', '17.10'], H80: ['20.11', '21.12'] }, VP = { H123: 15, HQ: 10, LB: 5, H80: 8 }, ks = Object.keys(F);
for (const sc of Object.keys(T)) for (let m = 0; m < 16; m++) { const jp = ks.filter((_, i) => m >> i & 1); const st = { scenario: sc, control: {}, units: {} }; for (const k of ks) for (const h of F[k]) st.control[h] = jp.includes(k) ? 'german' : 'soviet';
  st.units.a = { uid: 'a', side: 'soviet', name: 'N-5-11 Mar 105mm', steps: 4, hex: '16.31' }; st.units.m = { uid: 'm', side: 'soviet', name: 'E-2-5 Mar Inf Plt', steps: 5, hex: '10.10' };
  const vp = jp.reduce((s, k) => s + VP[k], 0); let e = lvlText(sc, vp); if (sc === '5.5' && e === 0) e = 1; const r = V.evaluateBR(st, null, data); chk(sc + ' ' + jp.join('+') + ' (' + vp + ' PV) evaluateBR', r.levelIdx, e); }
// mutación: desplazar una banda del motor se detecta
{ const b = data.scenarios['5.3'].bands; const o = b[1][0]; b[1][0] = o + 1; let hit = false; for (let vp = 0; vp <= 80; vp++) { const t = lvlText('5.3', vp), x = b.find(q => vp >= q[0] && vp <= q[1]); if ((x ? x[2] : null) !== t) hit = true; } b[1][0] = o; n++; if (!hit) { bad++; console.log('mutación NO detectada'); } }
console.log('LEDGER VF: 5.5 «Substantive Japanese Victory: 38 VPs» se lee como 38 o más (la mayor japonesa «sólo por desplazamiento» del texto); los PV por objetivo (15/10/5/8) se contrastan en br_victory_oracle.');
console.log('br_victory_full_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
