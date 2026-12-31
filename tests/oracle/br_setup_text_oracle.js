// Oráculo R132 (Bloody Ridge): despliegue línea↔hex y composición de unidades contra el TEXTO IMPRESO de BR_Rules.pdf.
// Independiente del motor: lee el PDF (pdftotext), parsea «w/i N of HEX:» y la tabla «Order of Battle and Counter Manifest»
// y compara con roster.json (location, uids, tipos) y con hexes.json. Mutable por DATADIR/GAME.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '../..');
const BASE = process.env.GAMEDIR || path.join(ROOT, 'web/assets/games/br');
const PDF = '/home/claude/games_src/pdf/523f738e-BR_Rules.pdf';
let n = 0, bad = 0;
const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
if (!fs.existsSync(PDF)) { console.log('br_setup_text_oracle: PDF ausente, omitido'); process.exit(0); }
const RAW = cp.execFileSync('pdftotext', [PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 });
const LINES = RAW.split('\n').map(s => s.trim()).filter(Boolean);
const FLAT = LINES.join(' ').replace(/\s+/g, ' ').replace(/ﬁ/g, 'fi').replace(/ﬂ/g, 'fl');
const R = JSON.parse(fs.readFileSync(path.join(BASE, 'roster.json'), 'utf8'));
const H = JSON.parse(fs.readFileSync(path.join(BASE, 'hexes.json'), 'utf8'));
const U = {}; for (const u of R.units) U[u.uid] = u;

// ── 1. T0: despliegues impresos (cita literal en el PDF) ↔ línea del roster ─────────────────────────────
// [escenario, bando, 'línea del roster', anclaje impreso (cita literal), hex, tipo, radio]
const EXP = [
  ['5.2', 'soviet', 'A-1st Raider Bn + 1 E MG', 'w/i 1 of 19.15: A-1st Raider Bn, E-1st Raider Bn MG', '19.15', 'r', 1],
  ['5.2', 'soviet', 'B-1st Raider Bn + 1 E MG', 'w/i 2 of 19.11: B-1st Raider Bn, E-1st Raider Bn MG', '19.11', 'r', 2],
  ['5.2', 'soviet', 'C-1st Raider Bn + 1 E MG', 'w/i 2 of 14.08: C-1st Raider Bn, E-1st Raider Bn MG', '14.08', 'r', 2],
  ['5.2', 'soviet', 'D-1st Raider Bn', '14.17: D-1st Raider Bn', '14.17', 'hex', 0],
  ['5.2', 'soviet', 'E-1st Raider Bn 60mm', '16.16: E-1st Raider Bn 1x 60mm mortar', '16.16', 'hex', 0],
  ['5.2', 'soviet', 'B-1st Para Bn', 'w/i 2 of 25.18: B-1st Para Bn', '25.18', 'r', 2],
  ['5.2', 'soviet', 'C-1st Para Bn', 'w/i 2 of 21.16: C-1st Para Bn', '21.16', 'r', 2],
  ['5.2', 'soviet', 'A-1st Para Bn', 'w/i 2 of 22.13: A-1st Para Bn', '22.13', 'r', 2],
  ['5.2', 'soviet', '1st Pioneer Bn', 'w/i 3 of 8.12: 1st Pioneer Bn', '8.12', 'r', 3],
  ['5.2', 'soviet', '11th Special Wpns Battery', 'w/i 2 of 13.20: 11th Special Wpns Battery', '13.20', 'r', 2],
  ['5.4', 'soviet', 'A-1st Raider Bn + 1 E MG', 'w/i 2 of 12.11: A-1st Raider Bn, E-1st Raider Bn MG', '12.11', 'r', 2],
  ['5.4', 'soviet', 'B-1st Raider Bn + 1 E MG', 'w/i 2 of 18.14: B-1st Raider Bn, E-1st Raider Bn MG', '18.14', 'r', 2],
  ['5.4', 'soviet', 'C-1st Raider Bn + 1 E MG + 60mm', 'w/i 2 of 16.16: C-1st Raider Bn, E-1st Raider Bn MG, E-1st Raider Bn 1x 60mm mortar', '16.16', 'r', 2],
  ['5.4', 'soviet', 'D-1st Raider Bn', '17.18: D-1st Raider Bn', '17.18', 'hex', 0],
  ['5.4', 'soviet', 'A-1st Para Bn', 'w/i 2 of 23.19: A-1st Para Bn', '23.19', 'r', 2],
  ['5.4', 'soviet', 'B-1st Para Bn', 'w/i 2 of 22.15: B-1st Para Bn', '22.15', 'r', 2],
  ['5.4', 'soviet', 'C-1st Para Bn', 'w/i 2 of 25.18: C-1st Para Bn', '25.18', 'r', 2],
  ['5.4', 'soviet', '1st Pioneer Bn', 'w/i 3 of 8.12: 1st Pioneer Bn', '8.12', 'r', 3],
  ['5.4', 'soviet', '11th Special Wpns Co', 'w/i 2 of 13.20: 11th Sp Wpns Co', '13.20', 'r', 2],
  ['5.4', 'soviet', 'C-1-Eng', 'w/i 2 of 12.20: C-1-Eng', '12.20', 'r', 2],
  ['5.4', 'soviet', 'D-1-Eng', 'w/i 2 of 14.12: D-1-Eng', '14.12', 'r', 2],
  ['5.4', 'soviet', 'N-5-11 105mm', 'w/i 1 of 16.31: N-5-11 105mm arty', '16.31', 'r', 1],
  ['5.4', 'soviet', 'O-5-11 105mm', 'w/i 1 of 17.31: O-5-11 105mm arty', '17.31', 'r', 1],
  ['5.4', 'soviet', 'P-5-11 105mm', 'w/i 1 of 18.31: P-5-11 105mm arty', '18.31', 'r', 1],
  ['5.4', 'german', '1-124-18 y 124-18', 'w/i 3 of 16.10: 1-124-18; 124-18', '16.10', 'r', 3],
  ['5.4', 'german', '2-4-2', 'w/i 3 of 21.10: 2-4-2', '21.10', 'r', 3],
  ['5.4', 'german', '3-124-18', 'w/i 3 of 27.10: 3-124-18', '27.10', 'r', 3],
  ['5.4', 'german', '35th Bde (Guard Co, 15 Eng, 7 Eng, 6 Radio)', 'w/i 2 of 19.05: 35th Bde Guard Co', '19.05', 'r', 2],
  // 5.2: rb = «w/i N de Entry Hex X, este del río» (A=17.01 «east of Lunga River», B=31.01; PLAN 3z6 verificó los hexes de entrada sobre el mapa)
  ['5.2', 'german', '1-124-18 y 124-18', 'w/i 3 of Entry Hex A, east of Lunga River: 1-124-18; 124-18', '17.01', 'rb', 3],
  ['5.2', 'german', '3-124-18', 'w/i 5 of Entry Hex B: 3-124-18', '31.01', 'r', 5],
];
const ENTRY = { A: '17.01', B: '31.01', C: '24.34', D: '1.31' };
const parseLoc = s => { let m = /^cc:(r|rb)=(\d+)@([\d.|]+)$/.exec(s); if (m) return { t: m[1], r: +m[2], hex: m[3] }; m = /^cc:hex=([\d.]+)$/.exec(s); return m ? { t: 'hex', r: 0, hex: m[1] } : null; };
for (const [sc, side, line, quote, hex, t, rad] of EXP) {
  chk(FLAT.includes(quote), sc + ' ' + line + ' · cita no hallada en el PDF: «' + quote + '»');
  const L = ((R.scenarios[sc] || {})[side] || {}).units || [];
  const row = L.find(x => x.line === line);
  chk(!!row, sc + ' ' + side + ' falta la línea «' + line + '»'); if (!row) continue;
  const lo = parseLoc(row.location);
  chk(!!lo, sc + ' ' + line + ' location ilegible ' + row.location); if (!lo) continue;
  chk(lo.hex === hex, sc + ' ' + line + ' hex ' + lo.hex + ' ≠ impreso ' + hex);
  chk(lo.r === rad, sc + ' ' + line + ' radio ' + lo.r + ' ≠ impreso ' + rad);
  chk(lo.t === t || (t === 'r' && lo.t === 'r'), sc + ' ' + line + ' tipo ' + lo.t + ' ≠ ' + t);
  chk(!!H[hex], sc + ' ' + line + ' hex inexistente en hexes.json: ' + hex);
}

// ── 1b. Refuerzos/entradas: línea, ubicación y recuento EXACTOS (impresos) ──────────────────────────────────
const ENTL = [
  ['5.3', 'soviet', 'N-5-11 105mm (0900 13 Sep)', 'enter at 16.31 on 0900 turn day 13 Sep', 1], ['5.3', 'soviet', 'O-5-11 105mm (0900 13 Sep)', 'enter at 17.31 on 0900 turn day 13 Sep', 1], ['5.3', 'soviet', 'P-5-11 105mm (0900 13 Sep)', 'enter at 18.31 on 0900 turn day 13 Sep', 1],
  ['5.5', 'soviet', 'N-5-11 105mm (0900 13 Sep)', 'enter at 16.31 on 0900 turn day 13 Sep', 1], ['5.5', 'soviet', 'O-5-11 105mm (0900 13 Sep)', 'enter at 17.31 on 0900 turn day 13 Sep', 1], ['5.5', 'soviet', 'P-5-11 105mm (0900 13 Sep)', 'enter at 18.31 on 0900 turn day 13 Sep', 1],
  ['5.4', 'soviet', '2/5 Marines (reserva)', 'enter at D on 2400 turn day 13 Sep', 21], ['5.5', 'soviet', '2/5 Marines (reserva)', 'enter at D on 2400 turn day 13 Sep', 21],
  ['5.5', 'soviet', 'C-1-Eng, D-1-Eng (Op Sheet de reserva, Entry C)', 'enter at C on 2000 turn day 12 Sep', 8],
  ['5.3', 'german', '35th Bde (refuerzo 0600 13 Sep)', 'enter at A on 0600 turn day 13 Sep', 7], ['5.5', 'german', '35th Bde (refuerzo 0600 13 Sep)', 'enter at A on 0600 turn day 13 Sep', 7],
  ['5.3', 'german', '2-4-2 (refuerzo 0600 13 Sep, borde sur entre A y B)', 'enter at AB on 0600 turn day 13 Sep', 18], ['5.5', 'german', '2-4-2 (refuerzo 0600 13 Sep, borde sur entre A y B)', 'enter at AB on 0600 turn day 13 Sep', 18],
];
for (const [sc, side, line, loc, k] of ENTL) { const l = R.scenarios[sc][side].units.find(x => x.line === line); chk(!!l, sc + ' falta ' + line); if (l) { chk(l.location === loc, sc + ' ' + line + ' ubicación ' + l.location); chk(l.n_units === k && l.uids.length === k, sc + ' ' + line + ' n_units ' + l.n_units + ' ≠ ' + k); } }
// LEDGER L4: 5.5 «C-1-Eng, D-1-Eng available with implemented Reserve Op Sheet» (Entry Hex C) no fija hora: el motor las pone disponibles desde 2000 12 Sep (reserva desde el inicio)
chk(R.scenarios['5.5'].soviet.units.find(x => /C-1-Eng, D-1-Eng/.test(x.line)).location.includes('2000 turn day 12 Sep'), 'LEDGER L4: C/D-1-Eng disponibles desde el inicio');
// uids=n_units en TODAS las líneas de los 4 escenarios (también refuerzos)
for (const sc of ['5.2', '5.3', '5.4', '5.5']) for (const side of ['soviet', 'german']) for (const l of R.scenarios[sc][side].units) chk(l.uids.length === l.n_units && l.uids.every(x => U[x]), sc + ' ' + side + ' ' + l.line + ' uids=n_units');
// etiquetas de línea EXACTAS de los despliegues (nombre → clave del roster)
for (const [sc, side, line] of EXP.map(e => [e[0], e[1], e[2]])) chk(R.scenarios[sc][side].units.some(x => x.line === line && x.kind === 'setup'), sc + ' línea exacta ' + line);
// 5.3 y 5.5 «mismo despliegue que 5.2»: tienen que ser idénticos línea a línea (texto impreso: «same setup as 5.2», «As in 5.2», «As in Scenario 5.2»)
chk(FLAT.includes('This scenario uses the same setup as 5.2'), '5.3 «same setup as 5.2» no hallado');
chk(/US Information: As in 5\.2/.test(FLAT) && /As in Scenario 5\.2/.test(FLAT), '5.5 «As in 5.2» / «As in Scenario 5.2» no hallados');
for (const sc of ['5.3', '5.5']) for (const side of ['soviet', 'german']) {
  const a = R.scenarios['5.2'][side].units.filter(x => x.kind === 'setup' && parseLoc(x.location));
  for (const l of a) { const b = R.scenarios[sc][side].units.find(x => x.line === l.line); chk(b && b.location === l.location && b.n_units === l.n_units, sc + ' ' + side + ' «' + l.line + '» difiere de 5.2'); }
}
// Entradas impresas por refuerzo: etiqueta «enter at X on HHMM turn day D Sep»
const ENT = [
  ['5.3', 'soviet', /N-5-11/, '16.31', '0900 13 Sept:\\s*w/i 1 of 16\\.31: N-5-11'], ['5.3', 'soviet', /O-5-11/, '17.31', 'w/i 1 of 17\\.31: O-5-11'], ['5.3', 'soviet', /P-5-11/, '18.31', 'w/i 1 of 18\\.31: P-5-11'],
  ['5.5', 'soviet', /N-5-11/, '16.31', 'w/i 1 of 16\\.31: N-5-11'], ['5.5', 'soviet', /O-5-11/, '17.31', 'w/i 1 of 17\\.31: O-5-11'], ['5.5', 'soviet', /P-5-11/, '18.31', 'w/i 1 of 18\\.31: P-5-11'],
];
for (const [sc, side, re, hex, q] of ENT) {
  const l = R.scenarios[sc][side].units.find(x => re.test(x.line));
  chk(!!l && l.location === 'enter at ' + hex + ' on 0900 turn day 13 Sep', sc + ' ' + re + ' ubicación de refuerzo ' + (l && l.location));
  chk(new RegExp(q.replace(/\\\\s/g, '\\s')).test(FLAT), sc + ' cita del refuerzo ausente ' + q);
}
const rf = (sc, side, re) => (R.scenarios[sc][side].units.find(x => re.test(x.line)) || {}).location;
chk(rf('5.4', 'soviet', /2\/5/) === 'enter at D on 2400 turn day 13 Sep', '2/5 Marines: D 2400 13 Sep');
chk(rf('5.5', 'soviet', /2\/5/) === 'enter at D on 2400 turn day 13 Sep', '5.5 2/5 Marines: D 2400 13 Sep');
chk(FLAT.includes('2400 13 Sept: 2 /5 Marines') && FLAT.includes('through Entry Hex D'), '2/5 Marines: texto impreso «2400 13 Sept … Entry Hex D»');
chk(/2400 13 Sept: 2\/5 Marine available with implemented Reserve Op Sheet\. May enter via Entry Hex D/.test(FLAT), '5.5 2/5 Marine «May enter via Entry Hex D»');
chk(/Entry Hex C: C-1-Eng, D-1-Eng available with implemented Reserve Op Sheet/.test(FLAT), '5.5 C-1-Eng/D-1-Eng en Entry Hex C');
chk(/enter at C on /.test(rf('5.5', 'soviet', /C-1-Eng, D-1-Eng/)), '5.5 C-1-Eng/D-1-Eng entran por C');
chk(/0600 13 Sept: Entry Hex A: 35th Bde Guard Co/.test(FLAT), '35th Bde: Entry Hex A 0600 13 Sept');
chk(/enter at A on 0600 turn day 13 Sep/.test(rf('5.3', 'german', /35th/)) && /enter at A on 0600 turn day 13 Sep/.test(rf('5.5', 'german', /35th/)), '35th Bde entra por A a las 0600 13 Sep');
chk(/Southern map edge between and including Entry Hexes A and B: 2-4-2/.test(FLAT), '5.5 2-4-2 borde sur A–B');
chk(/enter at AB on 0600 turn day 13 Sep/.test(rf('5.5', 'german', /2-4-2/)), '5.5 2-4-2 entra por AB 0600');
// LEDGER L1: 5.3 imprime «1-4-2» (batallón inexistente; 5.4 y 5.5 imprimen 2-4-2) → el motor usa 2-4-2 (errata evidente)
chk(/Entry Hexes A and B: 1-4-2/.test(FLAT), 'LEDGER L1: 5.3 imprime «1-4-2» (errata evidente)');
chk(/2-4-2/.test(rf('5.3', 'german', /2-4-2/) ? 'ok 2-4-2' : ''), 'LEDGER L1: 5.3 usa 2-4-2');
chk(R.scenarios['5.3'].german.units.filter(x => /1-4-2/.test(x.line)).length === 0, 'LEDGER L1: ninguna línea 1-4-2');
// hexes de entrada A–D (PLAN 3z6, verificados sobre el mapa); existen y A–B definen la fila 1
for (const k of Object.keys(ENTRY)) chk(!!H[ENTRY[k]], 'hex de entrada ' + k + ' ' + ENTRY[k] + ' existe');
chk(ENTRY.A.endsWith('.01') && ENTRY.B.endsWith('.01'), 'A y B en la fila 01 (borde sur)');

// ── 2. Completitud: nº de anclajes «w/i N of HEX:» impresos = línea del roster (sin huérfanas) ─────────────
const anchors = [...FLAT.matchAll(/w\/i (\d) of (\d+\.\d+):/g)].map(m => m[2] + '/' + m[1]);
const used = new Set(); for (const [sc, side] of [['5.2', 'soviet'], ['5.4', 'soviet'], ['5.4', 'german']]) for (const l of R.scenarios[sc][side].units) { const p = parseLoc(l.location); if (p && p.t === 'r') used.add(p.hex + '/' + p.r); }
for (const l of R.scenarios['5.2'].german.units) { const p = parseLoc(l.location); if (p) used.add(p.hex + '/' + p.r); }
for (const a of new Set(anchors)) { const [hx] = a.split('/'); chk([...used].some(u => u.split('/')[0] === hx) || ['31.01'].includes(hx), 'anclaje impreso sin línea en el roster: ' + a); }
chk(anchors.length === 31, 'nº de anclajes «w/i N of HEX:» impresos = 31 (hay ' + anchors.length + ')');

// ── 3. Orden de Batalla impresa → composición por compañía (derivada del TEXTO) ↔ roster ────────────────
const oi = LINES.findIndex(l => l === 'US Marine Forces'), oe = LINES.findIndex(l => l === 'Historical Notes' && LINES.indexOf(l) > oi);
const blk = LINES.slice(oi, LINES.findIndex((l, i) => i > oi && l === 'Historical Notes')).filter(l => !/^Page \d+$/.test(l));
const entries = []; let cur = '', buf = '';
for (const l of blk) {
  if (/Battalion$|Battalion, 5th Marines$|Marines$|Division$|^Forces$|Infantry$/.test(l) && !/:/.test(l) && !/^(\d+x|\d+ )/.test(l)) { cur = l; continue; }
  buf += (buf ? ' ' : '') + l;
}
// Totales por texto impreso: «Nx Tipo» o «N Tipo» (japonés escribe «1 MG»)
const cnt = s => { let t = { Inf: 0, MG: 0, Mtr: 0, Art: 0, IG: 0, AT: 0, AA: 0 }; for (const it of s.split(/,\s*/)) { const m = /^(\d+)x?\s+(.*)$/.exec(it.trim()); if (!m) continue; const k = +m[1], w = m[2]; if (/^Inf/.test(w)) t.Inf += k; else if (/^MG/.test(w)) t.MG += k; else if (/mortar/.test(w)) t.Mtr += k; else if (/howitzer/.test(w)) t.Art += k; else if (/IG/.test(w)) t.IG += k; else if (/AT/.test(w)) t.AT += k; else if (/AA/.test(w)) t.AA += k; } return t; };
const T = s => { const t = cnt(s); return t.Inf + t.MG + t.Mtr + t.IG + t.AT + t.AA; };
const NB = buf.replace(/ ?(\d?\w* ?\w* Company(?: \([^)]*\))?:|\w+ Battery:|Platoon:|Platoon of the [^:]*:|[\w ]+ Platoon: |Regimental Weapons)/g, '\n$1').split('\n');
// Comprobaciones puntuales literales (cada una apoyada en el texto impreso)
const OOB = [
  ['A Company: 3x Inf, 1x MG', '1st Raider Bn', 'A', 4], ['B Company: 3x Inf, 1x MG', '1st Raider Bn', 'B', 4], ['C Company: 3x Inf, 1x MG', '1st Raider Bn', 'C', 4],
  ['D Company: 1x Inf', '1st Raider Bn', 'D', 1], ['E Company (weapons): 3x MG, 1x 60mm mortar', '1st Raider Bn', 'E', 4],
  ['A Company: 2x Inf, 1x MG', '1st Para Bn', 'A', 3], ['B Company: 3x Inf, 1x MG, 1x 60mm mortar', '1st Para Bn', 'B', 5], ['C Company: 2x Inf, 1x MG', '1st Para Bn', 'C', 3],
  ['H Company (Heavy Weapons): 4x MG, 2x 81mm mortars', '2/5 Marines', 'H', 6],
  ['4x 20mm AA guns, 3x MG', '11th Special Wpns', 'SW', 7],
  ['1st Company: 3x Inf, 1 MG', '1/124 (18 Div)', '1', 4], ['4th Company: 3x Inf, 1 MG', '1/124 (18 Div)', '4', 4], ['1st MG Company: 4x MG', '1/124 (18 Div)', 'MG', 4],
  ['1st Battalion Gun Platoon: 2x 70mm IG', '1/124 (18 Div)', 'Gun', 2], ['1st Mortar Platoon: 1x 81mm mortar', '1/124 (18 Div)', 'Mort', 1],
  ['9th Company: 3x Inf, 1 MG', '3/124 (18 Div)', '9', 4], ['12th Company: 3x Inf, 1 MG', '3/124 (18 Div)', '12', 4], ['3d MG Company: 4x MG', '3/124 (18 Div)', 'MG', 4],
  ['3d Battalion Gun Platoon: 2x 70mm IG', '3/124 (18 Div)', 'Gun', 2], ['3d Mortar Platoon: 1x 81mm mortar', '3/124 (18 Div)', 'Mort', 1],
  ['5th Company: 3x Inf, 1 MG', '2/4 (2 Div)', '5', 4], ['7th Company: 3x Inf, 1 MG', '2/4 (2 Div)', '7', 4], ['2d MG Company: 4x MG', '2/4 (2 Div)', 'MG', 4], ['2d Battalion Gun Platoon: 2x 70mm IG', '2/4 (2 Div)', 'Gun', 2],
  ['Brigade Guard Company: 3x Inf, 1 MG', '35 Bde', 'Guard', 4], ['6th Independent Radio Platoon: 1x Inf', '35 Bde', 'Radio', 1],
];
const have = (b, c) => R.units.filter(u => u.uid.startsWith('5.2:') && u.battalion === b && String(u.company) === c && !u.is_marker);
for (const [q, b, c, k] of OOB) {
  chk(FLAT.includes(q.replace(/ \(/, ' (')) || FLAT.includes(q), 'OOB impreso no hallado: «' + q + '»');
  const g = have(b, c); chk(g.length === k, 'roster ' + b + ' ' + c + ': ' + g.length + ' ≠ impreso ' + k);
  chk(T(q.includes(': ') ? q.split(': ')[1] : q) === k, 'recuento impreso «' + q + '» = ' + k);
}
// Totales por formación (suma de los impresos)
const TOT = { '1st Raider Bn': 4 + 4 + 4 + 1 + 4, '1st Para Bn': 3 + 5 + 3, '1st Pioneer Bn': 12, '1st Engineer Bn': 8, '2/5 Marines': 5 + 5 + 5 + 6, '11th Special Wpns': 7, '1/124 (18 Div)': 23, '3/124 (18 Div)': 23, '2/4 (2 Div)': 18, '35 Bde': 7 };
for (const [b, k] of Object.entries(TOT)) { const g = R.units.filter(u => u.uid.startsWith('5.4:') && u.battalion === b); chk(g.length === k, 'formación ' + b + ' (5.4): ' + g.length + ' ≠ total impreso ' + k); }
// 5.4: unidades colocadas en el roster coinciden con la suma de líneas
for (const [sc, side] of [['5.2', 'soviet'], ['5.2', 'german'], ['5.4', 'soviet'], ['5.4', 'german']]) for (const l of R.scenarios[sc][side].units) { chk(l.uids.length === l.n_units, sc + ' ' + l.line + ' uids=n_units'); chk(l.uids.every(x => U[x]), sc + ' ' + l.line + ' uids existen'); }
// Cobertura exacta: cada unidad de 5.2/5.4 aparece en exactamente una línea
for (const sc of ['5.2', '5.3', '5.4', '5.5']) { const seen = {}; for (const side of ['soviet', 'german']) for (const l of R.scenarios[sc][side].units) for (const x of l.uids) seen[x] = (seen[x] || 0) + 1; chk(Object.values(seen).every(v => v === 1), sc + ' unidad repetida en dos líneas'); }

// ── 4. Composición COMPLETA de la OOB impresa → TODAS las unidades del roster (cada escenario) ────────────
{
  const US = ['1st Raider Bn', '1st Para Bn', '1st Pioneer Bn', '1st Engineer Bn', '2/5 Marines', '5/11 Marines', '11th Special Wpns'];
  const ANCH = [['A Company:', '1st Raider Bn', 'A'], ['B Company:', '1st Raider Bn', 'B'], ['C Company:', '1st Raider Bn', 'C'], ['D Company:', '1st Raider Bn', 'D'], ['E Company (weapons):', '1st Raider Bn', 'E'],
    ['A Company:', '1st Para Bn', 'A'], ['B Company:', '1st Para Bn', 'B'], ['C Company:', '1st Para Bn', 'C'],
    ['A Company:', '1st Pioneer Bn', 'A'], ['B Company:', '1st Pioneer Bn', 'B'], ['C Company:', '1st Pioneer Bn', 'C'],
    ['C Company:', '1st Engineer Bn', 'C'], ['D Company:', '1st Engineer Bn', 'D'],
    ['E Company:', '2/5 Marines', 'E'], ['F Company:', '2/5 Marines', 'F'], ['G Company:', '2/5 Marines', 'G'], ['H Company (Heavy Weapons):', '2/5 Marines', 'H'],
    ['N Battery:', '5/11 Marines', 'N'], ['O Battery:', '5/11 Marines', 'O'], ['P Battery:', '5/11 Marines', 'P'],
    ['Marines 4x 20mm', '11th Special Wpns', 'SW'],
    ['1st Company:', '1/124 (18 Div)', '1'], ['2d Company:', '1/124 (18 Div)', '2'], ['3d Company:', '1/124 (18 Div)', '3'], ['4th Company:', '1/124 (18 Div)', '4'], ['1st MG Company:', '1/124 (18 Div)', 'MG'], ['1st Battalion Gun Platoon:', '1/124 (18 Div)', 'Gun'], ['1st Mortar Platoon:', '1/124 (18 Div)', 'Mort'],
    ['9th Company:', '3/124 (18 Div)', '9'], ['10th Company:', '3/124 (18 Div)', '10'], ['11th Company:', '3/124 (18 Div)', '11'], ['12th Company:', '3/124 (18 Div)', '12'], ['3d MG Company:', '3/124 (18 Div)', 'MG'], ['3d Battalion Gun Platoon:', '3/124 (18 Div)', 'Gun'], ['3d Mortar Platoon:', '3/124 (18 Div)', 'Mort'],
    ['124th Infantry Regimental Weapons', '124 Rgt (18 Div)', 'Wpns'],
    ['5th Company:', '2/4 (2 Div)', '5'], ['6th Company:', '2/4 (2 Div)', '6'], ['7th Company:', '2/4 (2 Div)', '7'], ['2d MG Company:', '2/4 (2 Div)', 'MG'], ['2d Battalion Gun Platoon:', '2/4 (2 Div)', 'Gun'],
    ['Brigade Guard Company:', '35 Bde', 'Guard'], ['6th Independent Radio Platoon:', '35 Bde', 'Radio'], ['Platoon of the 15th Independent Engineer', '35 Bde', '15 Eng'], ['Platoon of the 7th Engineer Regiment:', '35 Bde', '7 Eng']];
  const BUF = blk.join(' ').replace(/\s+/g, ' ').replace(/ﬁ/g, 'fi');
  const LAB = w => /^Inf/.test(w) ? 'Inf' : /^MG/.test(w) ? 'MG' : /^60mm/.test(w) ? '60mm' : /^81mm/.test(w) ? '81mm' : /^70mm/.test(w) ? '70mm IG' : /^75mm/.test(w) ? '75mm IG' : /^37mm/.test(w) ? '37mm AT' : /^20mm/.test(w) ? '20mm AA' : /^105mm/.test(w) ? '105mm' : '?';
  const PR = {}; let pos = 0; const idx = [];
  for (const [pre, b, c] of ANCH) { const i = BUF.indexOf(pre, pos); chk(i >= 0, 'OOB impresa: ancla «' + pre + '» ' + b + ' ' + c + ' no hallada en orden'); if (i < 0) continue; idx.push([i + (pre.startsWith('Marines') ? 'Marines'.length : pre.length), b, c, i]); pos = i + pre.length; }
  for (let k = 0; k < idx.length; k++) { const seg = BUF.slice(idx[k][0], k + 1 < idx.length ? idx[k + 1][3] : BUF.length); const g = {}; for (const m of seg.matchAll(/(\d+)x?\s+(Inf|MG|60mm|81mm|70mm\s*IG|75mm IG|37mm AT|20mm AA|105mm)/g)) g[LAB(m[2])] = (g[LAB(m[2])] || 0) + +m[1]; PR[idx[k][1] + '|' + idx[k][2]] = g; }
  // la ficha 75mm IG no existe en el módulo: LEDGER L2 (el roster usa 70mm)
  if (PR['124 Rgt (18 Div)|Wpns']) { const w = PR['124 Rgt (18 Div)|Wpns']; if (w['75mm IG']) { w['70mm IG'] = w['75mm IG']; delete w['75mm IG']; } }
  for (const sc of ['5.2', '5.3', '5.4', '5.5']) {
    const ids = new Set(R.units.filter(u => u.uid.startsWith(sc + ':') && !u.is_marker).map(u => u.uid));   // TODAS las fichas del escenario (también las no usadas)
    { const used = new Set(); for (const side of ['soviet', 'german']) for (const l of R.scenarios[sc][side].units) for (const x of l.uids) used.add(x); const unused = [...new Set([...ids].filter(x => !used.has(x)).map(x => U[x].battalion))].sort().join();
      // unidades que NO participan (impreso): 5.2 sólo 1/124 y 3/124 (II/4 «got lost entirely»; 35.ª Bde y 5/11 llegan en 5.3+), 5.3 sin 2/5 ni Ingenieros (5.4/5.5)
      const WANT = { '5.2': '1st Engineer Bn,2/4 (2 Div),2/5 Marines,35 Bde,5/11 Marines', '5.3': '1st Engineer Bn,2/5 Marines', '5.4': '', '5.5': '' }; chk(unused === WANT[sc], sc + ' formaciones sin colocar «' + unused + '» ≠ «' + WANT[sc] + '»'); }
    const G = {}; for (const x of ids) { const u = U[x]; const k = u.battalion + '|' + u.company; (G[k] = G[k] || {})[u.weapon_label] = ((G[k] || {})[u.weapon_label] || 0) + 1; }
    for (const [k, g] of Object.entries(G)) { const pr = PR[k]; chk(!!pr, sc + ' grupo del roster sin OOB impresa: ' + k); if (!pr) continue; const a = JSON.stringify(Object.keys(g).sort().map(z => [z, g[z]])), b = JSON.stringify(Object.keys(pr).sort().map(z => [z, pr[z]]));
      if (k.startsWith('5/11')) { chk(Object.keys(g).join() === '105mm' && g['105mm'] === 1, sc + ' ' + k + ' 1 ficha de batería'); } else chk(a === b, sc + ' ' + k + ' roster ' + a + ' ≠ OOB impresa ' + b); }
    // formación completa: si hay alguna ficha de la formación, están TODAS sus compañías impresas (salvo C/D-1-Eng, Pioneer… presentes por escenario)
    for (const f of new Set([...ids].map(x => U[x].battalion))) { const need = Object.keys(PR).filter(k => k.startsWith(f + '|')); for (const k of need) if (!(k in G)) chk(f === '1st Engineer Bn' || f === '5/11 Marines', sc + ' falta compañía impresa ' + k); }
  }
  // plantilla/tipo: slug del nombre, tipo existente en unit_types y que lista a la plantilla; prefijo us/jp = bando; familia = arma
  { const UT = JSON.parse(fs.readFileSync(path.join(BASE, 'unit_types.json'), 'utf8')).types, slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const FAM = { 'Inf': 'plt', 'MG': 'mg', '60mm': 'm60', '81mm': 'm81', '70mm IG': 'ig70', '37mm AT': 'at37', '20mm AA': 'aa20', '105mm': 'art105' };
    for (const u of R.units) { chk(/^[A-Za-z0-9][A-Za-z0-9 \/.\-]*$/.test(u.name), u.uid + ' nombre con caracteres extraños: ' + u.name);
      if (u.is_marker) { chk(!!UT[u.type_key], u.uid + ' marcador con tipo existente'); const base = u.name.replace(/ Battery$/, ''); chk(u.template_id === (/^(CL|DD) /.test(base) ? 'br-ship-' : 'br-bty-') + base.replace(/ /g, '-'), u.uid + ' plantilla de marcador ' + u.template_id); continue; }
      chk(u.template_id === slug(u.name), u.uid + ' plantilla ≠ slug(nombre) ' + u.template_id + ' / ' + u.name);
      const ty = UT[u.type_key]; chk(!!ty, u.uid + ' tipo inexistente ' + u.type_key); if (!ty) continue;
      chk(ty.weapon_label === u.weapon_label && ty.members.includes(u.template_id), u.uid + ' tipo ' + u.type_key + ' no lista a la plantilla ' + u.template_id);
      chk(u.type_key.startsWith((u.side === 'soviet' ? 'us' : 'jp') + '_' + FAM[u.weapon_label] + (u.weapon_label === 'Inf' ? '_fp' : '')) || u.type_key.startsWith((u.side === 'soviet' ? 'us' : 'jp') + '_' + FAM[u.weapon_label]), u.uid + ' familia/bando del tipo ' + u.type_key);
      chk(ty.steps === u.steps_max, u.uid + ' pasos del tipo ' + ty.steps + ' ≠ steps_max ' + u.steps_max); } }
  // lado interno (US = 'soviet', IJA = 'german'), formación = formation_key, morale_group = battalion
  for (const u of R.units) if (!u.is_marker) { chk((US.includes(u.battalion) ? 'soviet' : 'german') === u.side, u.uid + ' bando ' + u.side + ' ≠ formación ' + u.battalion); chk(u.formation_key === u.battalion && u.morale_group === u.battalion, u.uid + ' formation/morale_group = battalion'); chk(!!u.name && u.template_id, u.uid + ' nombre/plantilla'); }
  // etiqueta de arma → categoría/grupo/pasos únicos (mapa fijo, T0: fichas del módulo en br_units_ocr_oracle)
  const MAP = { 'Inf': ['infantry', 'Inf'], 'MG': ['weapon', 'MG'], '60mm': ['weapon', 'Mtr'], '81mm': ['weapon', 'Mtr'], '70mm IG': ['weapon', 'IG'], '37mm AT': ['weapon', 'AT'], '20mm AA': ['weapon', 'AA'], '105mm': ['artillery_onmap', 'Art'] };
  for (const u of R.units) if (!u.is_marker) { const m = MAP[u.weapon_label]; chk(!!m && u.category === m[0] && u.group === m[1], u.uid + ' categoría/grupo de ' + u.weapon_label + ': ' + u.category + '/' + u.group); }
  const ST = {}; for (const u of R.units) if (!u.is_marker) { const k = u.side + '|' + u.weapon_label; (ST[k] = ST[k] || new Set()).add(u.steps_max); }
  for (const [k, s] of Object.entries(ST)) chk(s.size === 1, 'pasos únicos por ' + k + ': ' + [...s]);
  chk(R.units.filter(u => u.weapon_label === '105mm').every(u => u.steps_max === 4), '105mm: 4 pasos (1.3: «four-step units, each step representing one gun»)');
  // «Battery Availability»: 5.3 «O-5-11» (sólo O dispara indirecto; N y P sólo fuego directo); 5.4 y 5.5 O desde el inicio y «2100 13 Sept: N-5-11, P-5-11 available»
  const BAT = { '5.2': [], '5.3': ['O'], '5.4': ['N', 'O', 'P'], '5.5': ['N', 'O', 'P'] };
  for (const [sc, want] of Object.entries(BAT)) { const got = R.units.filter(u => u.uid.startsWith(sc + ':') && u.weapon_label === '105mm' && u.battery).map(u => u.company).sort().join(); chk(got === want.join(), sc + ' baterías con fuego indirecto ' + got + ' ≠ impreso ' + want.join()); }
  chk(/Battery Availability: O-5-11 Artillery Ammunition: 5 HE Note: Only O-5-11 may fire indirect/.test(FLAT), '5.3 «Only O-5-11 may fire indirect missions»');
  chk(/2100 13 Sept: N-5-11, P-5-11 become available for indirect fire missions/.test(FLAT) && /2100 13 Sept: N-5-11 available P-5-11 available/.test(FLAT), '5.4/5.5 N y P disponibles a las 2100 13 Sept');
  { const bf = JSON.parse(fs.readFileSync(path.join(BASE, 'gd42_data.json'), 'utf8')).batteryFrom; for (const sc of ['5.4', '5.5']) chk(bf[sc] && bf[sc]['N-5-11 Battery'] === '13 Sep 2100' && bf[sc]['P-5-11 Battery'] === '13 Sep 2100' && Object.keys(bf[sc]).length === 2, sc + ' batteryFrom N,P = 13 Sep 2100 (O sin restricción)'); chk(!bf['5.2'] && !bf['5.3'], '5.2/5.3 sin batteryFrom'); }
  chk(R.units.filter(u => u.weapon_label === 'Inf' && !u.is_marker).every(u => u.steps_max === 5), 'pelotón de infantería: 5 pasos');
}
// LEDGER L2: OOB impreso «1x 75mm IG» (regimiento 124) vs. texto de 5.2/5.4 «1x 70mm IG»; el módulo no tiene ficha 75mm → el motor usa 70mm (jp_ig70)
chk(/124th Infantry Regimental Weapons 1x 75mm IG, 2x 37mm AT/.test(FLAT) && /124-18 \(1x 70mm IG, 1 2x 37mm AT\)/.test(FLAT), 'LEDGER L2: 75mm (OOB) vs 70mm (escenario) impresos');
const rg = R.units.filter(u => u.uid.startsWith('5.2:') && u.battalion === '124 Rgt (18 Div)');
chk(rg.length === 3 && rg.filter(u => u.weapon_label === '70mm IG').length === 1 && rg.filter(u => u.weapon_label === '37mm AT').length === 2, 'LEDGER L2: 124 Rgt = 1×70mm IG + 2×37mm AT');
// LEDGER L3: «2 /5 Marines» (texto con hueco) y «w/i 5 of Entry Hex B» sin «east of Lunga» ⇒ radio simple (no rb) para B
chk(parseLoc(rf('5.2', 'german', /3-124-18/)).t === 'r' && parseLoc(rf('5.2', 'german', /1-124-18/)).t === 'rb', 'LEDGER L3: A usa rb (este del río), B usa r');
console.log('LEDGER BR-SETUP: L1 5.3 imprime 1-4-2 (errata; se usa 2-4-2); L2 OOB 75mm vs escenario 70mm; L3 Entry Hex A «east of Lunga River» solo en A; los hexes A–D de entrada se verificaron sobre el mapa (PLAN 3z6) y no hay texto que los fije');
console.log('br_setup_text_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones');
process.exit(bad ? 1 : 0);
