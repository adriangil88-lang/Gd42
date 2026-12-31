#!/usr/bin/env node
// OTRO ORÁCULO INDEPENDIENTE (Ronda 124, operadores NUEVOS: < > estrictos, ±1, Math.min/max, true/false, negación; R69 usó <= >= === !== && || y literales): MUTACIÓN AUTOMÁTICA del motor. No re-deriva reglas: mide si el conjunto de oráculos de tests/oracle detecta cambios
// pequeños e interesados en el código del motor (operador de comparación, constante numérica, &&/||). Cada mutante se ejecuta contra todos los oráculos estáticos
// (en una copia del árbol, 2 trabajadores); «muerto» = algún oráculo falla; «superviviente» = ningún oráculo lo nota (lógica sin verificar o código muerto/equivalente).
// Uso: node tools/mutate/mutate.js <n> <semilla> [worker k/m]   Salida: tools/mutate/out/<semilla>.json
const fs = require('fs'), path = require('path'), cp = require('child_process');
const N = +process.argv[2] || 40, SEED = +process.argv[3] || 1, W = process.argv[4] ? process.argv[4].split('/').map(Number) : [0, 1];
const root = path.join(__dirname, '../..'), work = '/tmp/mut' + W[0];
let s = SEED; const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
const FILES = fs.readdirSync(path.join(root, 'web/src/engine')).filter(f => f.endsWith('.js')).map(f => 'web/src/engine/' + f);
// copia ligera del árbol (sin imágenes)
const prep = () => { cp.execSync(`rm -rf ${work} && mkdir -p ${work}/web/assets ${work}/web/src && cp -r ${root}/web/src/* ${work}/web/src/ && cp -r ${root}/tests ${work}/ && cp -r ${root}/tools ${work}/ 2>/dev/null; for f in ${root}/web/assets/*.json; do cp $f ${work}/web/assets/; done; cp -r ${root}/web/assets/counters ${work}/web/assets/ 2>/dev/null; true`); };
const inCode = (line, idx) => { const pre = line.slice(0, idx); if (/\/\//.test(pre.replace(/'[^']*'|"[^"]*"|`[^`]*`/g, ''))) return false; const q = (pre.match(/'/g) || []).length % 2 === 0 && (pre.match(/"/g) || []).length % 2 === 0 && (pre.match(/`/g) || []).length % 2 === 0; return q; };
const sites = [];
for (const f of FILES) { const L = fs.readFileSync(path.join(root, f), 'utf8').split('\n'); L.forEach((line, i) => {
  for (const m of line.matchAll(/( < | > |Math\.min\(|Math\.max\(| \+ 1(?![\d.])| - 1(?![\d.])|(?<![\w.$'"])true(?![\w$'"])|(?<![\w.$'"])false(?![\w$'"])|\(!(?=[\w(]))/g)) { if (!inCode(line, m.index)) continue; const t = m[0]; let rep = null;
    if (t === ' < ') rep = ' <= '; else if (t === ' > ') rep = ' >= '; else if (t === 'Math.min(') rep = 'Math.max('; else if (t === 'Math.max(') rep = 'Math.min('; else if (t === ' + 1') rep = ' - 1'; else if (t === ' - 1') rep = ' + 1'; else if (t === 'true') rep = 'false'; else if (t === 'false') rep = 'true'; else if (t === '(!') rep = '(';
    if (rep && !/^\s*(\/\/|\*)/.test(line)) sites.push({ f, line: i, col: m.index, t, rep }); } }); }
// muestreo determinista reproducible: el mismo orden para todos los trabajadores; cada uno toma los índices k mod m
const order = sites.map((x, i) => [rnd(), i]).sort((a, b) => a[0] - b[0]).slice(0, N).map(x => sites[x[1]]).filter((_, i) => i % W[1] === W[0]);
prep();
let oracles = fs.readdirSync(path.join(work, 'tests/oracle')).filter(f => /_oracle\.js$/.test(f) && !/run_oracle|ui_human|ui_popups|pending_ledger|net_oracle|strict_coverage|forest/.test(f));
if (process.env.ONLY) oracles = process.env.ONLY.split(',');   /* recheck: sólo estos oráculos */
const SURV = process.env.SURV ? new Set(process.env.SURV.split(',').flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8')).filter(r => !r.killed).map(r => r.file + ':' + r.line + ':' + r.from + ':' + r.to))) : null;
const prio = ['sentence7', 'sentence8', 'sentence9', 'sentence5', 'sentence6', 'sentence3', 'sentence2', 'sentence4', 'sentence10', 'sentence11', 'sentence', 'move', 'area', 'fire_mods', 'point', 'morale', 'assault', 'status', 'losses', 'smoke', 'spot', 'los', 'aircraft', 'syr'];
oracles.sort((a, b) => { const ia = prio.findIndex(p => a.startsWith(p + '_')), ib = prio.findIndex(p => b.startsWith(p + '_')); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
const res = []; process.env.NODE_PATH = cp.execSync('npm root -g').toString().trim();
for (const m of order) { if (SURV && !SURV.has(m.f + ':' + (m.line + 1) + ':' + m.t + ':' + m.rep)) continue; const fp = path.join(work, m.f), orig = fs.readFileSync(path.join(root, m.f), 'utf8'), L = orig.split('\n'); const ln = L[m.line];
  L[m.line] = ln.slice(0, m.col) + m.rep + ln.slice(m.col + m.t.length); fs.writeFileSync(fp, L.join('\n')); let killer = null;
  try { cp.execFileSync('node', ['-e', 'require("' + fp + '")'], { stdio: 'ignore', timeout: 20000, env: process.env }); } catch (e) { killer = '(no compila/carga)'; }
  if (!killer) for (const o of oracles) { const r = cp.spawnSync('node', [path.join(work, 'tests/oracle', o)], { timeout: 45000, env: process.env, encoding: 'utf8' }); if (r.status !== 0) { killer = o; break; } }
  fs.writeFileSync(fp, orig); res.push({ file: m.f, line: m.line + 1, from: m.t, to: m.rep, killed: !!killer, by: killer, code: ln.trim().slice(0, 160) }); process.stdout.write(killer ? 'K' : 'S'); fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true }); fs.writeFileSync(path.join(__dirname, 'out', `m2-${SEED}-${W[0]}${process.env.ONLY ? '-recheck' : ''}.json`), JSON.stringify(res, null, 1)); }
console.log(); fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true }); fs.writeFileSync(path.join(__dirname, 'out', `m2-${SEED}-${W[0]}${process.env.ONLY ? '-recheck' : ''}.json`), JSON.stringify(res, null, 1));
console.log('mutantes', res.length, 'muertos', res.filter(r => r.killed).length, 'supervivientes', res.filter(r => !r.killed).length);
