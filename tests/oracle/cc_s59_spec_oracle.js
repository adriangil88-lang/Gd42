// Oráculo R137 (CC 5.9 «Escenario hipotético»): data_games/cc/scenario59_spec.json contra el TEXTO del libro (CC_Rules_SP.pdf págs. 14-15) y contra victory.json.
// (La especificación se transcribió del texto y se comprobó sobre las imágenes de las págs. 14 y 15; el escenario aún NO está integrado en el motor: LEDGER S59.)
const fs = require('fs'), path = require('path'), cp = require('child_process');
const ROOT = path.join(__dirname, '../..'), PDF = '/home/claude/games_src/pdf/216dd0d9-CC_Rules_SP.pdf';
let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', m); } };
if (!fs.existsSync(PDF)) { console.log('cc_s59_spec_oracle: PDF ausente, omitido'); process.exit(0); }
const T = cp.execFileSync('pdftotext', ['-f', '14', '-l', '15', PDF, '-'], { encoding: 'utf8', maxBuffer: 1 << 26 }).replace(/\s+/g, ' ').replace(/[•]/g, '');
const S = JSON.parse(fs.readFileSync(path.join(ROOT, 'data_games/cc/scenario59_spec.json'), 'utf8'));
// el PDF es de 2 columnas y pdftotext intercala líneas: cada cita se parte en fragmentos de línea (separador '|') y todos deben aparecer literalmente
const has = (q, w) => { for (const f of q.split('|')) { const g = f.trim().replace(/\s+/g, ' '); if (g) chk(T.includes(g), (w || 'cita') + ' no hallada: «' + g + '»'); } };
// cabecera
has('5.9 Escenario hipotético'); has('Primer Turno: 0600, 7 de Junio'); has('Último Turno: 2400, 7 de Junio (51 turnos)'); has('Área del Mapa: Toda');
has('Iniciativa: Canadiense'); has('Tabla de Eventos Variables: No usar la|VET en este escenario.');
chk(S.meta.primer_turno === '0600 7 Jun' && S.meta.ultimo_turno === '2400 7 Jun' && S.meta.turnos === 51 && S.meta.coloca_primero === 'Alemanes' && S.meta.iniciativa === 'Canadiense', 'meta');
// turnos: 0600→2400 en turnos de 20 min = 54 de reloj; el libro imprime 51 (el reloj de la serie varía por noche/luz): se fija el impreso
// alemán
for (const q of ['Dentro de Putot CDB:|II/26 SS PzGren Regt|716 ID [2x MG]', 'Dentro de Bretteville CDB:|I/26 SS PzGren Regt|716 ID [2 x MG]', 'I/12 SS Pz Arty Regt|II/12 SS Pz Arty Regt', '105mm: 40 HE, 5 Humo|150mm: 25 HE', 'Órdenes: Defensa apresurada', 'Control: El jugador alemán controla todos|los pueblos.']) has(q, 'alemán');
for (const q of ['0900 Zonas de entrada 2–4:|1/I/12 SS Pz Regt', '1020 Zona de entrada 2–4:|2/I/12 SS Pz Regt', '1140 Zonas de entrada 2–4:|3/I/12 SS PzRegt|Zonas de entrada 2–3:|15/26 SS PzGren Regt', '1200 Zonas de entrada 2–5:|16/26 SS PzGren Regt', '1400 Available:|12 SS Flak Bn|88mm: 15 HE', '1420 Zona de entrada 2:|13/26 SS PzGren Regt', '1540 Zona de entrada 6:|Begleit/12 SS Pz Div', '1700 Disponibles:|105mm: 50 HE, 5 Humo, 5 Illum|50mm: 15 HE|88mm: 25 HE, 5 Humo, 2 Illum']) has(q, 'refuerzo alemán');
// canadiense
for (const q of ['Zona de entrada D:|RR (-2 steps)|A Coy CHLO [2 x MG]', 'Zona de entrada B:|RWR (-4 steps)', 'Zona de entrada B y/o D|D Coy CHLO|94/3 AT|248/62 AT', 'Zona de entrada B or C:|Recce/1 Hus', '13th Field Regiment RCA|105mm: 45 HE, 20 Humo', 'Apoyo aéreo: Disponible mediante CC 2.3', '0720 Zonas de entrada B–D:|A Coy CHLO [2 x MG]', 'Estas unidades comienzan en una hoja de operaciones de reserva solamente', '1040 Disponibles:|12th Field Regiment', '1200 Zonas de entrada B–D:|105/3 AT', '1500 Munición:|105mm: 55 HE, 25 Humo, 10 Illum', '1700 Zonas de entrada B–D:|A/1 Hus|C/1 Hus', 'Órdenes: Ataque']) has(q, 'canadiense');
has('Los canadienses deben controlar Brettevi|lle y Putot. Cualquier otro resultado es una|victoria|alemana.', 'victoria');
// datos ↔ citas (numéricos)
chk(S.aleman.municion['105mm'].HE === 40 && S.aleman.municion['105mm'].Smk === 5 && S.aleman.municion['150mm'].HE === 25, 'munición alemana inicial');
const rf = S.aleman.refuerzos.map(r => r.hora + (r.zonas ? '@' + r.zonas : '')).join(); chk(rf === '0900@2-4,1020@2-4,1140@2-4,1140@2-3,1200@2-5,1400,1420@2,1540@6,1700', 'horas/zonas de refuerzo alemán: ' + rf);
const rc = S.canadiense.refuerzos.map(r => r.hora + (r.zonas ? '@' + r.zonas : '')).join(); chk(rc === '0720@B-D,1040,1200@B-D,1500,1700@B-D', 'horas/zonas de refuerzo canadiense: ' + rc);
chk(S.canadiense.municion['105mm'].HE === 45 && S.canadiense.municion['105mm'].Smk === 20, 'munición canadiense inicial');
chk(JSON.stringify(S.canadiense.refuerzos[3].municion) === JSON.stringify({ '105mm': { HE: 55, Smk: 25, Ill: 10 } }), 'munición canadiense 1500');
chk(JSON.stringify(S.aleman.refuerzos[8].municion) === JSON.stringify({ '105mm': { HE: 50, Smk: 5, Ill: 5 }, '50mm': { HE: 15 }, '88mm': { HE: 25, Smk: 5, Ill: 2 } }), 'munición alemana 1700');
// pueblos de victoria ∈ victory.json
const V = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/cc/victory.json'), 'utf8')).towns.map(t => t.name);
for (const p of S.pueblos_victoria) chk(V.includes(p), 'pueblo ' + p + ' definido en victory.json');
// contadores existentes en el roster (los de 5.9 son SS PG 26 y 12 SS Pz del libro)
const R = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/assets/games/cc/roster.json'), 'utf8')).units, fk = new Set(R.map(u => u.formation_key));
for (const f of ['12SS/I/26 SS PG', '12SS/II/26 SS PG', '12SS/I/12SS Pz', '12SS/Begleit', '12SS/12SS Flak', '716 Inf Div']) chk(fk.has(f), 'formación ' + f + ' existe en el roster');
console.log('LEDGER S59: el escenario 5.9 está TRANSCRITO y verificado pero NO integrado en el motor (faltan: lista de unidades por compañía de cada formación, hexes de los CDB de Putot/Bretteville para el despliegue «dentro de», zonas de entrada 2–6 y B–D con hora, hoja de operaciones de reserva y tiradas de comprobación TCS 4.01 6.14, pasos perdidos «-2/-4 steps», victoria por control de pueblos); CC sigue ready:false (falta la tabla VET).');
console.log('cc_s59_spec_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
