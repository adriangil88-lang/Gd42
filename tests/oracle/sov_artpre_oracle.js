// Oráculo R164 — GD'42 3.1 (Katyusha / 376 Howitzer / fuego rápido sólo en barrage preplaneado) no debe filtrarse al bando 'soviet' de CC ni BR (UI: A.artPreOnly).
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '../..'); let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const T = require(path.join(ROOT, 'web/src/engine/tables.js')); T.load(JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/tables.json'), 'utf8')));
const A = require(path.join(ROOT, 'web/src/engine/actions.js')), Cl = require(path.join(ROOT, 'web/src/engine/clock.js'));
const st = { arty: { side: { soviet: { bats: { 'BatX': { bn: '376 How' }, 'Bat120': { bn: '120mm' } } }, german: { bats: {} } } } };
const cases = [{ a: { type: 'Rocket', bats: ['BatR'] }, e: true, w: 'cohete' }, { a: { type: 'HE', fast: true, bats: ['Bat120'] }, e: true, w: 'fuego rápido' }, { a: { type: 'HE', bats: ['BatX'] }, e: true, w: '376 por batallón' }, { a: { type: 'HE', bats: ['Bat376x'] }, e: true, w: '376 por nombre' }, { a: { type: 'HE', bats: ['Bat120'] }, e: false, w: 'Battalion Fire normal' }];
for (const cfg of ['gd42', 'cc', 'br']) { Cl.config(cfg); for (const c of cases) { const e = cfg === 'gd42' ? c.e : false; chk(A.artPreOnly(st, 'soviet', c.a) === e, cfg + ' soviético ' + c.w + ' → ' + e); chk(A.artPreOnly(st, 'german', c.a) === false, cfg + ' alemán nunca (' + c.w + ')'); } }
console.log('LEDGER AP: en CC/BR el fuego rápido y los cohetes del bando "soviet" siguen sus propias reglas (CC 1.2/2.4; BR) y no obligan a trazar plan; el motor (AM.place) ya filtraba con SOV(); aquí se contrasta la decisión de la UI.');
console.log('sov_artpre_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
