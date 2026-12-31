#!/usr/bin/env node
// ORÁCULO DE MUTACIÓN DE DATOS (Ronda 71): cambia +1 CADA valor numérico de las tablas/datos de reglas (tables.json, unit_types.json, victory.json, gd42_data.json)
// y comprueba que algún oráculo estático lo detecta. Superviviente = dato que ningún oráculo contrasta con el texto de las reglas.
// Uso: node tools/mutate/mutate_data.js <archivo.json> <k>/<m> [límite]   Salida: tools/mutate/out/data-<archivo>-<k>.json (escrito tras cada mutante)
const fs = require('fs'), path = require('path'), cp = require('child_process');
const GAME = process.env.GAME || 'br', SUB = 'games/' + GAME + '/'; const file = process.argv[2], W = (process.argv[3] || '0/1').split('/').map(Number), LIM = +process.argv[4] || 1e9;
const BASE = process.env.DATADIR || ('web/assets/' + SUB); const root = path.join(__dirname, '../..'), work = '/tmp/dmut' + W[0] + (process.env.TAG || '');
cp.execSync(`rm -rf ${work} && mkdir -p ${work}/web/assets ${work}/web/src && cp -r ${root}/web/src/* ${work}/web/src/ && cp -r ${root}/tests ${work}/ && cp -r ${root}/tools ${work}/ 2>/dev/null; for f in ${root}/web/assets/*.json; do cp $f ${work}/web/assets/; done; mkdir -p ${work}/web/assets/games && cp -r ${root}/web/assets/games/index.json ${work}/web/assets/games/ ; for d in ${root}/web/assets/games/*/; do b=$(basename $d); mkdir -p ${work}/web/assets/games/$b; cp $d*.json ${work}/web/assets/games/$b/ 2>/dev/null; done; cp -r ${root}/data_games ${work}/ 2>/dev/null; true`);
const orig = fs.readFileSync(path.join(root, BASE, file), 'utf8'), data = JSON.parse(orig), leaves = [];
const STRM = !!process.env.PATHRE, PRE = process.env.PATHRE && new RegExp(process.env.PATHRE);
const walk = (o, p) => { if (typeof o === 'number' && !STRM) leaves.push(p); else if (STRM && (typeof o === 'string' || typeof o === 'number') && PRE.test(p.join('.'))) leaves.push(p); else if (o && typeof o === 'object') for (const k of Object.keys(o)) walk(o[k], p.concat([k])); }; walk(data, []);
if (process.env.PREFIX) { const keep = leaves.filter(p => process.env.PREFIX.split(',').includes(p[0])); leaves.length = 0; leaves.push(...keep); }
if (process.env.SAMPLE) { const n = +process.env.SAMPLE, st = leaves.length / n, pick = []; for (let i = 0; i < n; i++) pick.push(leaves[Math.floor(i * st + (+process.env.OFFSET || 0))]); leaves.length = 0; leaves.push(...pick.filter(Boolean)); }   // muestra uniforme de n valores
let oracles = fs.readdirSync(path.join(work, 'tests/oracle')).filter(f => /_oracle\.js$/.test(f) && !/run_oracle|ui_human|ui_popups|pending_ledger|net_oracle|strict_coverage|forest|mutant_oracle|coverage_oracle/.test(f));
const prio = ['datamut', 'data', 'printed', 'oob', 'scenario', 'victory', 'point', 'morale', 'at', 'area', 'fire_mods', 'crossfire', 'sentence'];
oracles.sort((a, b) => { const ia = prio.findIndex(p => a.startsWith(p)), ib = prio.findIndex(p => b.startsWith(p)); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib); });
if (process.env.ORA) oracles = oracles.filter(f => new RegExp(process.env.ORA).test(f));   // p. ej. ORA='^br_' (más rápido)
oracles = oracles.filter(f => { const r = cp.spawnSync('node', [path.join(work, 'tests/oracle', f)], { timeout: 60000, env: Object.assign({}, process.env, { NODE_PATH: cp.execSync('npm root -g').toString().trim() }), encoding: 'utf8' }); return r.status === 0; }); console.log('oráculos válidos en copia sin mutar:', oracles.length);
if (process.env.SKIP) oracles = oracles.filter(f => !new RegExp(process.env.SKIP).test(f));   // p. ej. SKIP='aircraft|syr_|los_' para la 1ª pasada rápida
process.env.NODE_PATH = cp.execSync('npm root -g').toString().trim();
const SURV = process.env.SURV ? new Set(process.env.SURV.split(',').flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8')).filter(r => !r.killed && r.file === file).map(r => r.path))) : null;   // recheck: sólo los supervivientes
const hits = {}, res = [], mine = leaves.filter(p => !SURV || SURV.has(p.join('.'))).filter((_, i) => i % W[1] === W[0]).slice(+process.env.SKIPN || 0, (+process.env.SKIPN || 0) + LIM), out = path.join(__dirname, 'out', `data-${file.replace('.json', '')}-${W[0]}${process.env.SKIPN ? 'b' + process.env.SKIPN : ''}.json`); fs.mkdirSync(path.dirname(out), { recursive: true });
for (const p of mine) { const d = JSON.parse(orig); let o = d; for (const k of p.slice(0, -1)) o = o[k]; const last = p[p.length - 1], v0 = o[last]; const CY = { clear: 'woods', woods: 'buildings', buildings: 'village', village: 'clear', trail: 'stream', secondary_road: 'trail', stream: 'river', river: 'stream', primary_road: 'secondary_road' }; const v1 = typeof v0 === 'number' ? v0 + 1 : (CY[v0] || v0 + '~'); o[last] = v1;
  fs.writeFileSync(path.join(work, BASE, file), JSON.stringify(d)); let killer = null;
  oracles.sort((a, b) => (hits[b] || 0) - (hits[a] || 0));   // los que más matan, primero
  for (const f of oracles) { const r = cp.spawnSync('node', [path.join(work, 'tests/oracle', f)], { timeout: 60000, env: process.env, encoding: 'utf8' }); if (r.status !== 0) { killer = f; hits[f] = (hits[f] || 0) + 1; break; } }
  res.push({ file, path: p.join('.'), from: v0, to: v1, killed: !!killer, by: killer }); process.stdout.write(killer ? 'K' : 'S'); fs.writeFileSync(out, JSON.stringify(res, null, 1)); }
fs.writeFileSync(path.join(work, BASE, file), orig);
console.log('\n', file, 'valores', mine.length, 'muertos', res.filter(r => r.killed).length, 'supervivientes', res.filter(r => !r.killed).length);
