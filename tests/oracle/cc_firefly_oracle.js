// Oráculo R150 — CC 2.7 Sherman Firefly: texto del libro ↔ motor (A.ccIsFirefly / A.ccFireflyFilter).
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '../..'); let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
const PDF = '/home/claude/games_src/pdf/216dd0d9-CC_Rules_SP.pdf';
if (fs.existsSync(PDF)) { const T = cp.execFileSync('pdftotext', [PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).replace(/- /g, '').replace(/\s+/g, '');
  for (const q of ['Firefly', 'cañonesAT', 'redondeandohaciaarriba']) chk(T.includes(q), 'texto 2.7 no contiene ' + q); }
const A = require(path.join(ROOT, 'web/src/engine/actions.js')), Cl = require(path.join(ROOT, 'web/src/engine/clock.js'));
const ff = (uid, name, hex = '10.10', steps = 1) => ({ uid, name, hex, side: 'soviet', steps });
Cl.config('cc');
const F1 = ff('f1', 'C-1 Hus Firefly'), S1 = ff('s1', 'C-1 Hus Sherman'), S2 = ff('s2', 'B-1 Hus HQ Sherman');
chk(A.ccIsFirefly(F1) && !A.ccIsFirefly(S1), 'identificación Firefly');
let st = { units: { f1: F1, s1: S1 } };
let r = A.ccFireflyFilter(st, '10.10', 'soviet', [F1, S1]); chk(r.length === 1 && r[0] === S1, 'con Sherman ordinario el Firefly no es pérdida');
r = A.ccFireflyFilter({ units: { f1: F1 } }, '10.10', 'soviet', [F1]); chk(r.length === 1 && r[0] === F1, 'sin Sherman ordinario sí puede ser pérdida');
r = A.ccFireflyFilter({ units: { f1: F1, s1: ff('s1', 'C-1 Hus Sherman', '11.11') } }, '10.10', 'soviet', [F1]); chk(r[0] === F1, 'Sherman en otro hex no cuenta');
r = A.ccFireflyFilter({ units: { f1: F1, s1: Object.assign({}, S1, { steps: 0 }) } }, '10.10', 'soviet', [F1]); chk(r[0] === F1, 'Sherman muerto no cuenta');
const ST = ff('t1', 'C-1 Hus Stuart'); r = A.ccFireflyFilter({ units: { f1: F1, t1: ST, s1: Object.assign({}, S1, { steps: 0 }) } }, '10.10', 'soviet', [F1, ST]); chk(r.length === 2, 'Sherman muerto no protege al Firefly (2 candidatos)');
const FS = ff('f2', 'C-1 Hus Sherman Firefly'); chk(A.ccFireflyFilter({ units: { f2: FS } }, '10.10', 'soviet', [FS]).length === 1 && A.ccFireflyFilter({ units: { f2: FS, t1: ST } }, '10.10', 'soviet', [FS, ST]).length === 2, 'un Firefly (aunque su nombre contenga Sherman) no cuenta como Sherman ordinario');
const mkU = (uid, name, hex, steps = 1) => ({ uid, name, hex, side: 'soviet', steps });
let sx = { units: { a: mkU('a', 'C-1 Hus Sherman', '5.5'), b: mkU('b', 'C-1 Hus Firefly', '5.5'), c: mkU('c', 'FGH Sherman', '6.6'), d: mkU('d', 'C-1 Hus HQ Sherman', '7.7'), e: mkU('e', 'B-1 Hus Sherman', '8.8') } };
chk(A.ccFireflyStackViolations(sx).join() === 'c', 'validador: sólo el Sherman FGH sin Firefly de su unidad (HQ y otros escuadrones exentos)');
sx.units.f = mkU('f', 'C-1 Hus Firefly', '6.6'); chk(A.ccFireflyStackViolations(sx).join() === 'c', 'un Firefly de OTRA unidad no vale'); sx.units.g = mkU('g', 'FGH Firefly', '6.6'); chk(A.ccFireflyStackViolations(sx).length === 0, 'Firefly de su unidad: sin violaciones'); sx.units.g.steps = 0; chk(A.ccFireflyStackViolations(sx).join() === 'c', 'Firefly muerto no cuenta');
const R0 = require(path.join(ROOT, 'web/assets/games/cc/roster.json')).units.filter(u => A.ccFireflyUnit(u)); const cnt = k => R0.filter(u => A.ccFireflyUnit(u) && (k === 'FF' ? /Firefly/.test(u.name) : !/HQ|Firefly/.test(u.name))).length; chk(cnt('FF') >= 23 && cnt('SH') === 23, 'roster: 23 Sherman no HQ (C-1 Hus 15 + FGH 8) y ' + cnt('FF') + ' Firefly');
Cl.config('gd42'); chk(!A.ccIsFirefly(F1) && A.ccFireflyFilter(st, '10.10', 'soviet', [F1, S1]).length === 2, 'sólo en CC');
console.log('LEDGER FF: (1) 2.7 apilamiento: sólo existe el validador A.ccFireflyStackViolations; NO se impone en movimiento ni despliegue; (1b) CC 2.3 apoyo aéreo y 2.5 Variable Events Table: faltan las tablas Sortie/VET (bloqueado por datos del usuario); (2) 2.9 retirada nocturna de los 1st Hussars NO implementada; (3) 2.3 aire, 2.5.a naval, 2.6 morteros CHLO sin oráculo.');
console.log('cc_firefly_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
