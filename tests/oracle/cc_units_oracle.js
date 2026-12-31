// Ronda 127 — Unidades y escenarios de CC (mutación de datos: unit_types, roster y scenarios de CC no tenían oráculo; 100 % de mutantes vivos).
// (1) Cada tipo se RE-DERIVA de las lecturas crudas de glifos (cc_units_raw.json: ma/fs/alcance/defensa por posición) y de su clave; (2) el roster referencia tipos y plantillas reales; (3) los despliegues de scenarios.json ⊆ scenarios_raw.json (nombre+hex), con las fichas omitidas FIJADAS (LEDGER); (4) el roster tiene tantas unidades como el despliegue.
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..', '..'); const J = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const RAW = J('data_games/cc/cc_units_raw.json'), UT = J('web/assets/games/cc/unit_types.json'), T = UT.types, RO = J('web/assets/games/cc/roster.json'), SC = J('web/assets/games/cc/scenarios.json').scenarios, SR = J('data_games/cc/scenarios_raw.json');
let n = 0, bad = 0; const chk = (w, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; if (bad < 25) console.log('VIOLACIÓN', w, 'motor', String(JSON.stringify(g)).slice(0, 150), 'fuente', String(JSON.stringify(e)).slice(0, 150)); } };
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
chk('n_types', UT.n_types, Object.keys(T).length); let members = 0;
for (const [k, t] of Object.entries(T)) { chk(k + ' key', t.key, k); if (t.members.length) chk(k + ' n_members', t.n_members, t.members.length);
  for (const m of t.members) { members++; const i = +m.slice(m.lastIndexOf('-') + 1), u = RAW[i]; chk(m + ' nombre↔raw', slug(u.name), m.slice(0, m.lastIndexOf('-')));
    const mv = u.move_raw, fr = u.fire_raw; chk(m + ' MA', String(t.move.ma_foot !== undefined ? t.move.ma_foot : t.move.ma), mv[0][1]); chk(m + ' FS', String(t.fire.strength), fr[0][1]); chk(m + ' alcance', String(t.fire.range), fr[1][1]); chk(m + ' defensa', String(t.defense.value), fr[fr.length - 1][1]);
    if (t.move && t.move.ma_vehicle !== undefined) { chk(m + ' MA vehículo', String(t.move.ma_vehicle), mv[1][1]); chk(m + ' color MA veh.', t.move.ma_vehicle_color, mv[1][0].toLowerCase()); } else if (t.move) chk(m + ' sin MA vehículo ⇒ 3 lecturas máx.', mv.length <= 3, true);
    chk(m + ' color MA', t.move.ma_color, (t.move.ma_foot !== undefined ? 'w' : mv[0][0].toLowerCase())); chk(m + ' color FS', t.fire.strength_color, fr[0][0].toLowerCase()); chk(m + ' color alcance', t.fire.range_color, fr[1][0].toLowerCase()); } }
chk('todas las unidades crudas pertenecen a algún tipo', members, RAW.length);
// clave ↔ campos: «…-5w-2wr8-d…-s2» = MA 5 (w), FS 2 (w), alcance 8 (r), pasos 2
for (const [k, t] of Object.entries(T)) { const m = k.match(/-(\d+)([wyk])-(\d+)([wyk])r(\d+)-d(.+)-s(\d+)(?:-\d+)?$/); if (/^cc_b/.test(k)) continue; if (!m) { chk(k + ' formato de clave', false, true); continue; } chk(k + ' clave MA', +m[1], t.move.ma); chk(k + ' clave FS', +m[3], t.fire.strength); chk(k + ' clave alcance', +m[5], t.fire.range); chk(k + ' clave pasos', +m[7], t.steps); }
// roster
const tk = new Set(Object.keys(T)), tpl = new Set(Object.values(T).flatMap(t => t.members)); const rb = RO.units.filter(u => !(u.type_key in T) && !u.is_marker).map(u => u.uid); chk('roster: type_key existe', rb.slice(0, 5), []); chk('roster: template_id existe', RO.units.filter(u => !u.is_marker && !tpl.has(u.template_id)).map(u => u.uid).slice(0, 5), []);
chk('roster: steps_max = pasos del tipo', RO.units.filter(u => !u.is_marker && u.steps_max !== T[u.type_key].steps).map(u => u.uid).slice(0, 5), []);
// escenarios: despliegues ⊆ crudos; omitidas FIJADAS
const norm = a => a.filter(x => !/^blank/.test(x.name)).map(x => x.name + '@' + x.hex + '@' + String(x.xy)).sort(); const LED = {};
for (const [sc, list] of Object.entries(SC)) { const raw = norm(SR[sc]), got = list.map(x => x.name + '@' + x.hex + '@' + String(x.xy)).sort(); const rem = raw.slice(); const miss = []; for (const g of got) { const i = rem.indexOf(g); if (i < 0) miss.push(g); else rem.splice(i, 1); } chk(sc + ': despliegue ⊆ crudo', miss, []); LED[sc] = rem.length; chk(sc + ': piece_id existe (salvo marcadores sin pieza)', list.filter(x => x.piece_id && !tpl.has(x.piece_id)).length, 0); }
chk('LEDGER fichas del crudo omitidas por escenario (fijado)', LED, { '5.1 Fortress Norrey(Historical Set Up)': 11, '5.1 Fortress Norrey': 11, '5.2 The Little Black Devils(Historical Set Up)': 11, '5.2 The Little Black Devils': 14, '5.3 The Canadian Scots Counterattack': 18, '5.4 Kampfgruppe Meyer': 16, '5.5 Panzergruppe  Attack on Norrey': 14, '5.6 Third Attack on Norrey': 14, '5.7 Canadian Crucible  (Campaign Game)': 18, '5.8 Assault on Le Mesnil-Patry': 11 });
chk('meta.uncertain_counts (fijado: 99 tipos/miembros sin caja de pasos)', UT._meta.uncertain_counts, { 'pasos (sin caja)': 99 }); chk('roster _meta.version fijado', RO._meta.version, 1);
// T0 literal: minas «N Minefields A R de …» en el texto del reglamento de escenarios (CC_Scenarios_es.txt, pdftotext)
const VIC = J('web/assets/games/cc/victory.json'), TXT = fs.readFileSync(path.join(root, 'data_games/cc/CC_Scenarios_es.txt'), 'utf8').replace(/\s+/g, ' ');
const LN = fs.readFileSync(path.join(root, 'data_games/cc/CC_Scenarios_es.txt'), 'utf8').split('\n'); // columnas intercaladas: se busca «A r de cualquier» a ≤3 líneas de «n Minefields»
for (const [sc, arr] of Object.entries(VIC.mines)) for (const mn of arr) if (mn.near !== undefined) { let ok = false; LN.forEach((l, k) => { if (new RegExp('\\b' + mn.n + ' Minefields').test(l)) for (let d = -3; d <= 3; d++) if (LN[k + d] && new RegExp('\\bA ' + mn.r + ' de cualquier' + (/^\^([A-D])-RR/.test(mn.near) ? ' ' + mn.near[1] + ' Coy' : '')).test(LN[k + d])) ok = true; }); chk('mina ' + sc + ' n=' + mn.n + ' r=' + mn.r + ' literal en reglamento', ok, true); }
for (const t of VIC.towns) chk('LEDGER ciudad ' + t.name + ' vp fijado (CC no puntúa por ciudad aislada)', [t.vp, t.date], [0, null]);
for (const sc of ['5.1', '5.4', '5.5']) chk('mina ' + sc + ' radio', VIC.mines[sc][0].r, 3);
// roster.scenarios: n_units = |uids|; uids existen en roster.units y sin duplicar; pérdidas = «(-N steps)» del texto de la línea; steps fijado a 0 (LEDGER)
const RU = new Set(RO.units.map(u => u.uid));
for (const [sk, sc] of Object.entries(RO.scenarios)) { const seen = new Set(); for (const sd of ['german', 'soviet']) for (const u of sc[sd].units) { chk(sk + ' ' + u.line + ' n_units', u.n_units, u.uids.length); chk(sk + ' ' + u.line + ' steps (LEDGER=0)', u.steps, 0);
  for (const id of u.uids) { chk(sk + ' uid ' + id + ' existe', RU.has(id), true); chk(sk + ' uid ' + id + ' único', seen.has(id), false); seen.add(id); }
  const m = u.line.match(/\(-(\d+)(?: Inf)? steps?\)/); chk(sk + ' ' + u.line + ' pérdidas↔texto', u.losses.length ? u.losses[0][0] : null, m ? +m[1] : null); } }
// mutación
// perturbar MA de un tipo debe romper la re-derivación
{ const k = Object.keys(T)[0], o = T[k].move.ma; T[k].move.ma = o + 1; const m = T[k].members[0], u = RAW[+m.slice(m.lastIndexOf('-') + 1)]; const hit = String(T[k].move.ma_foot !== undefined ? T[k].move.ma_foot : T[k].move.ma) !== u.move_raw[0][1]; T[k].move.ma = o; n++; if (!hit && T[k].move.ma_foot === undefined) { bad++; console.log('mutación NO detectada'); } }
console.log('LEDGER CC-U: las lecturas crudas (cc_units_raw) vienen de un OCR de glifos propio; este oráculo prueba que los tipos las reflejan y que roster/escenarios son coherentes, no que el OCR sea correcto (ver cc_ocr_oracle si existe). Las fichas omitidas son marcadores/«skipped_unmapped» del .vsav; la tabla VET de CC sigue FALTANDO (cc ready:false).');
console.log('cc_units_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
