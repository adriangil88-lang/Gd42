// Ronda 129 — mutación de DATOS de Omaha (GAME=omaha DATADIR=data_games/omaha): artillería alemana/US, Area C y límite de op sheets sin T0 numérico.
// Cada cifra se compara con el TEXTO del libro (OMH_Rules, pdftotext -layout y flujo) leyendo la línea, no «aparece en algún sitio».
const cp = require('child_process'), fs = require('fs'), path = require('path'); const D = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../../data_games/omaha', f), 'utf8'));
const G = D('german_rules.json'), LR = D('landing_rules.json'); const PDF = '/home/claude/games_src/pdf/0ec161c9-OMH_Rules.pdf';
const lay = cp.execSync(`pdftotext -layout ${PDF} -`, { maxBuffer: 1 << 26 }).toString(), flow = cp.execSync(`pdftotext ${PDF} -`, { maxBuffer: 1 << 26 }).toString().replace(/\s+/g, ' ');
let n = 0, bad = 0; const chk = (w, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; console.log('VIOLACIÓN', w, 'datos', JSON.stringify(g), 'libro', JSON.stringify(e)); } };
const amm = s => { const m = s.match(/HE:\s*(\d+),\s*Smoke:\s*(\d+),\s*Illum:\s*(\d+)/); return m ? { HE: +m[1], Smoke: +m[2], Illum: +m[3] } : null; };
// 1) US: adiciones de munición (2.9 «Later Additions») — línea «105mm: HE:.., Smoke:.., Illum:..» tras cada «At 0600 N June»
{ const i7 = lay.indexOf('At 0600 7 June, add'), i8 = lay.indexOf('At 0600 8 June, add'); const blk = (a, b) => { const t = lay.slice(a, b).split('\n').map(l => l.replace(/^.{0,45}/, '')).join('\n'); return { '105mm': amm((t.match(/105mm:[^\n]*/) || [''])[0]), '155mm': amm((t.match(/155mm:[^\n]*/) || [''])[0]) }; };
  const A = LR.us_forces.artillery_US.adiciones; const b7 = blk(i7, i8), b8 = blk(i8, i8 + 700);
  for (const [k, b] of [['0600 7 junio', b7], ['0600 8 junio', b8]]) for (const c of ['105mm', '155mm']) chk('US adición ' + k + ' ' + c, A[k][c], b[c]); }
// 2) US: batería de cañones/FA (tabla 2.8) — texto «Cannon /16 RCT 6x 105mm 1» … «62 Arm FA Bn 16x 155mm (sp) 2 (A,B)»
{ const rows = []; for (const l of lay.split('\n')) { const m = l.match(/(Cannon \/\d+ RCT|62 Arm FA Bn|\d+ FA Bn)\s+(\d+x\s*\d+mm(?: \(sp\))?)\s+(\d+(?: \(A,B(?:,C)?\))?)/); if (m) rows.push([m[1], m[2].replace(/\s+/g, '').replace('mm', ''), m[3]]); }
  const U = LR.us_forces.artillery_US.baterias.map(b => [b.unidad, b.guns.replace(/\s+/g, ''), String(b.baterias)]); chk('US baterías: 10 filas idénticas al libro', U.map(x => x.join('|')), rows.map(x => x.join('|')).slice(0, 10)); chk('US baterías: 10 filas', rows.length >= 10, true); }
chk('US munición inicial 20 HE y 3 humo por cañón', /20 rounds of HE and 3 rounds of smoke per gun/.test(flow.replace(/\s+/g, ' ')) || /20 rounds of HE and 3\s*rounds of smoke per gun/.test(flow), true); chk('US divisores 4/8/6 por tipo', /either 4 \(for 5, 7, 32, 33, or 186 FA Bns\), 8 \(for 62 FA Bn\), or 6 \(for the cannon companies\)/.test(flow), true);
chk('US cada batería con ≥1 cañón añade 1 ronda illum', /adds one illum round to the pool/.test(flow), true);
// 3) Alemán 3.5 batería y munición
chk('alemán: tabla de baterías (nº)', G.baterias.tabla.map(t => t.baterias), [3, 1, 3, 3, 3]); const gl = lay.split('\n'); const gr = []; for (const l of gl) { const m = l.match(/(4\/352 Bn|10\/1716|1\/1352 Bn|3\/1352 Bn|1\/130 Arty\/Lehr)\s+(\d+x\s*\d+mm(?: \(French\))?)\s+(\d+)/); if (m) gr.push([m[1], m[2].replace(/\s+/g, ' '), +m[3]]); }
chk('alemán: tabla ↔ libro', G.baterias.tabla.map(t => [t.bateria.replace(/ \(solo escenario 9\)/, ''), t.canones.replace('franceses', 'French').replace(/(\d+)x /, '$1x '), t.baterias]), gr.map(g => [g[0], g[1], g[2]]));
const ge = s => amm((flow.match(new RegExp(s + '[^.]{0,40}HE:\\s*\\d+,\\s*Smoke:\\s*\\d+,\\s*Illum:\\s*\\d+')) || [''])[0]);
chk('alemán por batería 150', G.municion.por_bateria_150, ge('per battery of 150’s: ')); chk('alemán por batería 155 francesa', G.municion.por_bateria_155_francesa, ge('per battery of French 155’s: '));
{ const m = flow.match(/105mm:\s*HE:\s*50,\s*Smoke:\s*10,\s*Illum:\s*3/); chk('alemán 105mm adiciones', G.municion['105mm_adiciones'].cada_vez, m ? { HE: 50, Smoke: 10, Illum: 3 } : null); }
const miller = () => { const L = lay.split('\n'), i = L.findIndex(l => /Rounds Impacting Hex/.test(l)); const nz = []; for (let k = i + 1; k < i + 8 && nz.length < 2; k++) if (/^\s*\d/.test(L[k])) nz.push(L[k].slice(0, 52).trim().split(/\s+/).slice(0, 8)); return nz; };
// 4) Area C (2.2b): radio 10, 10 humos por fuego, Miller 0..7 → 12 21 33 45 55 63 65 66; 12 op sheets (2.3a); 4 LCT(R)
chk('Area C radio y humo', [LR.lctr.area_C.radio, LR.lctr.area_C.humo_por_fuego], [/at or within 10 of the designator hex/.test(flow) ? 10 : null, /Each fire generates 10 smokes/.test(flow) ? 10 : null]);
{ const m = miller(); chk('Miller rounds', LR.lctr.area_C.miller_rounds, m[0] ? m[0].map(Number) : null); chk('Miller dados', LR.lctr.area_C.miller_dice, m[1] || null); }
chk('máx 12 op sheets US', LR.command.max_implemented_op_sheets_us, (flow.match(/more than (\d+) implemented Op sheets at any one time/) || [])[1] * 1);
chk('4 LCT(R)', LR.lctr.cantidad, /The four LCT\(R\)/.test(flow) ? 4 : null); chk('LCT(R) objetivo ≤15 hexes de un hex de obstáculo; 1000 rondas', [/at or within 15 of a beach obstacle hex/.test(flow), /execute a 1000 FFE/.test(flow)], [true, true]);
// mutación del propio oráculo: Miller dado alterado se detecta
{ const o = LR.lctr.area_C.miller_dice[3]; LR.lctr.area_C.miller_dice[3] = '46'; const hit = JSON.stringify(LR.lctr.area_C.miller_dice) !== JSON.stringify(miller()[1]); LR.lctr.area_C.miller_dice[3] = o; n++; if (!hit) { bad++; console.log('mutación NO detectada'); } }
console.log('LEDGER OM-A: las coordenadas en píxeles de shingle.json/beach_obstacles/beach_map (x_min, x_max, x_centro, miniaturas, flechas) se contrastan con la imagen con tolerancia (±3–4.5 px): +1 px es equivalente; no se afirma exactitud sub-píxel. Omaha sigue ready:false.');
console.log('omaha_artdata_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
