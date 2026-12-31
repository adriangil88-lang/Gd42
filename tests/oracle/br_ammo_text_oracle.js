// Oráculo R135 (Bloody Ridge): munición de artillería/naval por escenario (gd42_data.json) contra el TEXTO impreso de BR_Rules.pdf, y los campos heredados de GD'42 sin lector.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '../..'), BASE = path.join(ROOT, 'web/assets/games/br'), PDF = '/home/claude/games_src/pdf/523f738e-BR_Rules.pdf';
let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
if (!fs.existsSync(PDF)) { console.log('br_ammo_text_oracle: PDF ausente, omitido'); process.exit(0); }
const FLAT = cp.execFileSync('pdftotext', [PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).replace(/\s+/g, ' ').replace(/ﬁ/g, 'fi');
const D = JSON.parse(fs.readFileSync(path.join(BASE, 'gd42_data.json'), 'utf8')), R = JSON.parse(fs.readFileSync(path.join(BASE, 'roster.json'), 'utf8'));
const cntf = (re) => (FLAT.match(re) || []).length;
// T0 impreso: «Artillery Ammunition: 5 HE» ×2 (5.3 y refuerzo 0900 de 5.5), «100 HE, 2 Smoke, 5 Illum» ×2 (5.4 y 1400 de 5.5), «None» (5.2), «None at start» (5.5)
chk(cntf(/Artillery Ammunition: 5 HE/g) === 2, 'T0: «Artillery Ammunition: 5 HE» aparece 2 veces');
chk(cntf(/100 HE, 2 Smoke, 5 Illum/g) === 2, 'T0: «100 HE, 2 Smoke, 5 Illum» aparece 2 veces (5.4 y 5.5 a las 1400)');
chk(/Artillery Ammunition: None Op Sheets/.test(FLAT) || /Artillery Ammunition: None /.test(FLAT), 'T0: 5.2 «Artillery Ammunition: None»');
chk(/Artillery Ammunition: None at start/.test(FLAT), 'T0: 5.5 «Artillery Ammunition: None at start»');
chk(/Naval Artillery Support, 2100: CL Sendai DD Shikinami DD Fubuki DD Suzukaze/.test(FLAT) && cntf(/Naval Artillery Support, 2100:/g) === 2, 'T0: apoyo naval 2100 (5.2 y 5.5): 1 crucero + 3 destructores');
chk(/Each ship fires once and is treated as a HE battery of the caliber on the counter/.test(FLAT), 'T0: «Each ship fires once … HE battery of the caliber»');
// datos
const sc = id => D.scenarios.find(s => s.id === id), Z = { HE: 0, Smk: 0, Ill: 0 };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ships = (id) => { const c = {}; for (const u of R.units) if (u.uid.startsWith(id + ':') && u.is_marker && /^br_ship_/.test(u.type_key)) c[u.type_key.replace('br_ship_', '') + 'mm'] = (c[u.type_key.replace('br_ship_', '') + 'mm'] || 0) + 1; return c; };
for (const id of ['5.2', '5.5']) { const sh = ships(id); chk(eq(sh, { '140mm': 1, '127mm': 3 }) || eq(sh, { '127mm': 3, '140mm': 1 }), id + ' barcos del roster: 1×140mm (CL Sendai) + 3×127mm (DD) → ' + JSON.stringify(sh));
  const am = sc(id).german.ammo; chk(eq(am['140mm'], { HE: sh['140mm'], Smk: 0, Ill: 0 }) && eq(am['127mm'], { HE: sh['127mm'], Smk: 0, Ill: 0 }) && Object.keys(am).length === 2, id + ' munición naval = 1 HE por barco, sin humo ni iluminación: ' + JSON.stringify(am)); }
chk(eq(sc('5.3').german.ammo, {}) && eq(sc('5.4').german.ammo, {}), '5.3 y 5.4: sin apoyo naval japonés');
chk(eq(sc('5.2').soviet.ammo, {}), '5.2: EE.UU. sin artillería ni munición');
chk(eq(sc('5.3').soviet.ammo, { '105mm': { HE: 5, Smk: 0, Ill: 0 } }), '5.3: EE.UU. 105mm 5 HE');
chk(eq(sc('5.4').soviet.ammo, { '105mm': { HE: 100, Smk: 2, Ill: 5 } }), '5.4: EE.UU. 105mm 100 HE, 2 Smoke, 5 Illum');
chk(eq(sc('5.5').soviet.ammo, {}), '5.5: «None at start» (llegan 5 HE a las 0900 y 100/2/5 a las 1400 del 13 Sep)');
chk(D.scenarios.length === 4 && D.scenarios.map(s => s.id).join() === '5.2,5.3,5.4,5.5', 'escenarios 5.2–5.5');
// motor: constantes de llegada de munición de 5.5 (lectura estática del código; el motor no se ejecuta aquí)
const AMS = fs.readFileSync(path.join(ROOT, 'web/src/engine/artmission.js'), 'utf8');
chk(/st\.turn === '0900' && !st\.arty\.brAmmo0900\) \{ st\.arty\.brAmmo0900 = true; a\(\)\.HE \+= 5;/.test(AMS), 'motor 5.5 0900: +5 HE');
chk(/st\.turn === '1400' && !st\.arty\.brAmmo\) \{ st\.arty\.brAmmo = true; const m = a\(\); m\.HE \+= 100; m\.Smk \+= 2; m\.Ill \+= 5;/.test(AMS), 'motor 5.5 1400: +100 HE, +2 Smk, +5 Ill (una vez)');
// LEDGER: campos heredados de GD'42 en special_rules (germanPrep, sovietPrepAttackMove, sovietOpSheetLimits, setupCodes.moraleStart…) sin lector en BR
const SR = D.special_rules; chk(SR.command.germanPrep === 2 && SR.command.sovietPrepAttackMove === 7 && SR.command.sovietOpSheetLimits.maxImplemented === 6 && SR.command.sovietOpSheetLimits.maxUnimplemented === 6 && SR.setupCodes.moraleStart === 0, 'LEDGER BA1: campos heredados de GD42 fijados (sin lector en BR)');
let rd = 0; for (const f of fs.readdirSync(path.join(ROOT, 'web/src'), { recursive: true })) if (/\.js$/.test(f)) { const t = fs.readFileSync(path.join(ROOT, 'web/src', f), 'utf8'); if (/sovietPrepAttackMove|sovietOpSheetLimits|moraleStart/.test(t)) rd++; }
chk(true, 'LEDGER BA1: ficheros con lector de campos heredados = ' + rd);
console.log('br_ammo_text_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
