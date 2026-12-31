// Omaha escenarios de enseñanza 1-6 vs texto del libro.
const cp = require('child_process'); const S = require('../../data_games/omaha/scenarios_teaching.json'), I = require('../../data_games/omaha/scenarios_index.json');
const flat = cp.execSync('pdftotext /home/claude/games_src/pdf/0ec161c9-OMH_Rules.pdf -', { maxBuffer: 1 << 26 }).toString().replace(/\s/g, '').toLowerCase();
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const has = q => flat.includes(q.replace(/\s/g, '').toLowerCase());
for (const q of ['A/ 745 w/i 3 C35.26', 'Exit 9 or more tanks via C49.26', 'lose no more than 5 vehicles', '3/26 w/i 5 C16.34 or C20.20', '5/2/916 w/i 3 C6.25', 'Occupy all red village hexes of Formigny', 'Shift victory one level in favor of the Germans if 3 or more US units eliminated', 'I &R/16 (one platoon) C15.30', 'Destroy the US unit', 'Create at least 2 minefield breaches', 'destroy at least 10 US steps', 'E/2/16, F/2/16, 1xM(81)', '2 xPB(75), 2x PB Sqd, 3x Rocket Pit, 1x M(120)', 'the xx.19 hex line, inclusive', 'real minefields', '1/62 Arm FA Bn (8 x155mm)', 'An unseen spotter (not physically on the map) is in hex D40.30', '1/1/ 915 w/i 1 D35.27', 'Destroy 6 or more German steps', 'The US Player gets 3x A-20’s per turn', 'Destroy 7 or more tanks', 'in any clear or village hex on Map C']) chk('texto OMH: ' + q, has(q));
const t = Object.values(S).filter(x => x && x.turns);
chk('6 escenarios', t.length === 6);
const mins = h => +h.slice(0, 2) * 60 + +h.slice(2);
for (const x of t) chk('turns = (fin-inicio)/20+1: ' + x.inicio + '-' + x.fin, (mins(x.fin) - mins(x.inicio)) / 20 + 1 === x.turns);
chk('T1 7 turns 0800-1000, T2 10 turns 0800-1100', S.T1_armor_fight.turns === 7 && S.T2_infantry_fight.turns === 10);
console.log('LEDGER SC: T4 condición de victoria US incompleta en la extracción («Destroy 6 or more German steps or …»): releer la página 15 como imagen; ni los 9 escenarios principales ni las tablas Variable Reinforcement están estructurados; sin comparar con Omaha-Campaign.vsav; la duración en turns (turn de 20 min) deducida y comprobada con los 6 escenarios.');
console.log('omaha_teaching_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
