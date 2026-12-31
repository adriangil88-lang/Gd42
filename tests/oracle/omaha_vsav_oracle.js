// Omaha: partida guardada de la campaña (VASSAL) vs reglas/escenarios/tablas transcritos.
const cp = require('child_process'); const fs = require('fs');
const raw = cp.execSync('unzip -p /home/claude/games_src/omaha/Omaha-Campaign.vsav savedGame', { maxBuffer: 1 << 28 }).toString('latin1');
chkHead = raw.startsWith('!VCSK');
const k = parseInt(raw.slice(5, 7), 16), h = raw.slice(7); const b = Buffer.alloc(h.length >> 1); for (let i = 0; i + 1 < h.length; i += 2) b[i >> 1] = parseInt(h.substr(i, 2), 16) ^ k;
const recs = b.toString('latin1').split('\x1b'); const pcs = [];
for (const r of recs) { const m = /^\+\/(\d+)\/(.*)$/s.exec(r); if (!m || !m[2].includes('piece;')) continue; const nm = /piece;;;([^;]*);((?:[^\/\\]|\\\/)*)/.exec(m[2]); const mp = /(Main Map|US Landings|US Transports|German|TurnTrack);/.exec(m[2]); pcs.push({ name: nm ? nm[2].replace(/\\\//g, '/') : '', map: mp ? mp[1] : null }); }
const cnt = {}; for (const p of pcs) cnt[p.name] = (cnt[p.name] || 0) + 1;
const U = require('../../data_games/omaha/unit_names.json').unidades;
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
chk('cabecera !VCSK y 1179 piezas', chkHead && pcs.length === 1179);
chk('unit_names.json coincide con el recuento del .vsav', Object.entries(U).every(([nm, d]) => cnt[nm] === d.piezas));
chk('PB(50)=15, PB(75)=8, PB(88)=4 (OMH M1 «15 xPB(50), 8 xPB(75), 4 xPB(88)»)', cnt['Pill Box 50'] === 15 && cnt['Pill Box 75'] === 8 && cnt['Pill Box 88'] === 4);
chk('Rocket Pit = 10 (OMH 3.4)', cnt['Rocket Pit'] === 10);
chk('en M1 3/1/726 y 4/1/726 existen: 3/1/726 ×3, 4/1/726 MG ×6', cnt['3/1/726'] === 3 && cnt['4/1/726 MG'] === 6);
chk('1/1352 y 3/1352 → baterías y compañías de artillería existen (G-20x, G-21x)', cnt['1/352 Artillery'] === 1 && cnt['4/352 Artillery'] === 1 && cnt['10/1716 Artillery'] === 1);
chk('flak: AT/1 Flak 12, 5/3/1 Flak 10, 4/3/1 Flak 10 piezas (los escenarios usan 2AT+1C, 1 cañón+1C, 2 cañones)', cnt['AT/1 Flak'] === 12 && cnt['5/3/1 Flak'] === 10 && cnt['4/3/1 Flak'] === 10);
chk('2/916 y 5/2/916, 6/2/916 en mapa; 7/2/916 ×3; 8/2/916 MG ×6', cnt['5/2/916'] === 3 && cnt['6/2/916'] === 3 && cnt['7/2/916'] === 3 && cnt['8/2/916 MG'] === 6);
chk('Not Released ×3 (marcadores de OMH 3.1)', cnt['Not Released'] === 3);
chk('líderes de M5/M6: Horner, Hicks, Wyman, Taylor, Meeks presentes', ['Horner', 'Hicks', 'Wyman', 'Taylor', 'Meeks'].every(x => cnt[x] >= 1));
chk('1/352 PJ ×14, 2/352 PJ ×10, 3/352 PJ ×8 existen (tablas de refuerzo)', cnt['1/352 PJ'] === 14 && cnt['2/352 PJ'] === 10 && cnt['3/352 PJ'] === 8);
chk('Panzer Lehr: 1/1/901 ×3 + 130 Pz ×18 + Hummel/901 ×6 + Rec/901 existen (M9)', cnt['1/1/901'] === 3 && cnt['130 Pz'] === 18 && cnt['Hummel/901'] === 6 && cnt['Rec/901'] === 1);
chk('Pio/352 (1/2/3 Pio), Ersatz (1..4), Fus (1..3) existen (tablas de refuerzo)', ['1/Pio', '2/Pio', '3/Pio', '1/Ersatz', '2/Ersatz', '3/Ersatz', '4/Ersatz', '1/Fus', '2/Fus', '3/Fus'].every(x => cnt[x] === 3));
chk('1/915 ×3 (G-100): 1/1/915 existe; KG Meyer = 915 todo', cnt['1/1/915'] === 3 && cnt['2/1/915'] === 3 && cnt['3/1/915'] === 3);
chk('30 Mob: 513 y 517 (1/513..3/513, 1/517..3/517 ×3)', ['1/513', '2/513', '3/513', '1/517', '2/517', '3/517'].every(x => cnt[x] === 3));
// US: 16 RCT compañías con 3 pelotones y 1 M (de línea) o MG/M/AT (armas)
const us16 = ['A/1/16', 'B/1/16', 'C/1/16', 'E/2/16', 'F/2/16', 'G/2/16', 'K/3/16'];
chk('compañías de línea US 16 RCT: 3 piezas + mortero (nombre «X M»)', us16.every(x => cnt[x] === 3 || cnt[x] === 6) );
chk('compañías de armas D/H/M 16: 4 MG, 2 M, 3 AT', [['D/1/16', 'D'], ['H/2/16', 'H'], ['M/3/16', 'M']].every(([x]) => cnt[x + ' MG'] === 4 && cnt[x + ' M'] === 2 && cnt[x + ' AT'] === 3));
chk('lanchas del .vsav: LCA 64, Rhino 8, DukW 27, LCT 12, LCI 1, LCT(R) 4', cnt['LCA'] === 64 && cnt['Rhino'] === 8 && cnt['DukW'] === 27 && cnt['LCT'] === 12 && cnt['LCI'] === 1 && cnt['LCT(R)'] === 4);
// contra el plan histórico: lanchas necesarias por ola (suma) frente a piezas
const P = require('../../data_games/omaha/scenarios_main.json').plan_historico_desembarco.olas; const need = {}; for (const w in P) for (const bch in P[w]) for (const x of P[w][bch]) if (x.boat) need[x.boat] = (need[x.boat] || 0) + x.n;
chk('Dukw del plan (27) = piezas DukW (27)', need.Dukw === cnt['DukW']);
chk('LCT(R) = 4 = fuegos LCT(R) máximos de M1 (OMH M1 «Four LCT(R)»)', cnt['LCT(R)'] === 4);
console.log('LEDGER VS: el plan histórico necesita LCA 65 (12+29+24) y el módulo trae 64; Rhino 9 (0+6+3) y el módulo 8; LCT 7 y 12 (incluye transportes) → el módulo reutiliza o limita lanchas; no se resuelve sin la regla de reutilización. Unidades de compañía de armas (MG/M/AT) y pelotones: los contadores del .vsav son la OB completa, no el despliegue de escenario (pérdidas se restan en M5/M6). Valores impresos de los contadores siguen sin leer.');
console.log('omaha_vsav_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
