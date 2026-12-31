// Omaha: tablas del tablero «German» del módulo (OCR en vivo) vs module_tables.json.
const cp = require('child_process'); const T = require('../../data_games/omaha/module_tables.json');
cp.execSync("python3 -c \"from PIL import Image;im=Image.open('/home/claude/games_src/omaha/images/Map-German.png').convert('L');w,h=im.size;im.crop((0,int(h*0.46),int(w*0.62),int(h*0.9))).resize((int(w*0.62)*3,int(h*0.44)*3)).save('/tmp/mt_tbl.png')\"");
const ocr = cp.execSync('tesseract /tmp/mt_tbl.png - --psm 6 2>/dev/null').toString().replace(/\s+/g, ' ');
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const has = q => ocr.includes(q);
for (const q of ['2-8 No Effect', '9-10 Release Company or Battery', '11-12 Formation DR', '2 PzJg Bn (5x StuG) (max 10) or one Pio Company', '3 2/915 : Company, or Bn Units, or Regt Units', '4 1/916 : Company, or Bn Units, or Regt Units', '10 30 Mobile Brigade: one company', '11 Fus Bn: one Company or Bn Weapons', '12 PzLehr DR', '2 901/Lehr: one company', '3 901/Lehr: any 3 Regt units of 901/Lehr', '11 130/Lehr: 6x Pz Mk IV (max 18)', 'Recon/Lehr: one company']) chk('OCR del tablero: ' + q, has(q));
const cover = (o, w) => { const seen = []; for (const k of Object.keys(o)) { const r = k.split('-').map(Number); for (let v = r[0]; v <= (r[1] || r[0]); v++) seen.push(v); } let ok = true; for (let v = 2; v <= 12; v++) if (seen.filter(x => x === v).length !== 1) ok = false; chk('cubre 2..12 una vez: ' + w, ok); };
cover(T.tirada_base, 'tirada base');
cover(T.formation_dr, 'Formation DR');
cover(T.pz_lehr_dr, 'Pz Lehr DR');
chk('tirada base idéntica a la de M1 del libro (2-8 nada; 9-10 liberar; 11-12 refuerzo variable)', (() => { const M = require('../../data_games/omaha/scenarios_main.json').M1_sixth_of_june['alemán'].tabla_variable; return M['2-8'] === 'No Effect' && /Release/.test(M['9-10']) && /Variable/.test(M['11-12']) && T.tirada_base['2-8'] === 'No Effect' && /Release/.test(T.tirada_base['9-10']) && /Formation/.test(T.tirada_base['11-12']); })());
chk('8 cabeceras horarias; las tres de munición 105 mm de OMH 3.10 están incluidas', T.cabeceras_refuerzos_historicos.length === 8 && ['1300 June 6', '0700 June 7', '1300 June 7'].every(x => T.cabeceras_refuerzos_historicos.includes(x)));
chk('hoja Landing: texto del tablero en landing_rules (grupos de LCA de 3, 2 o 1)', /Boat Group of 3 or 2 or 1/.test(T.tablero_landing));
console.log('LEDGER MT: la tabla Formation/Pz Lehr DR es del módulo (versión posterior al libro) y su aplicación (1 o 2 dados, qué hacer con un resultado en blanco 5-9 / 4-10, «DR» = dice roll) no está en ninguna regla adjunta: se implementaría como «sin efecto» en los huecos; columnas de unidades por hora son contadores sin texto; cajas de playa, sectores y mareas siguen sin leer del mapa Omaha (8329×6754).');
console.log('omaha_module_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
