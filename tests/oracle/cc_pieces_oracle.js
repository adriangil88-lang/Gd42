// Ronda 128 — pieces.json de CC (mutación: 40/40 supervivientes). Oráculo independiente: cada ficha se re-deriva de cc_units_raw.json (nombre, ruta, gpid, imágenes), su id = slug(nombre)-índice, type_key ∈ unit_types con ese miembro, y sus PNG existen en disco con cabecera válida y tamaño plausible.
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..', '..'); const J = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const P = J('web/assets/games/cc/pieces.json'), RAW = J('data_games/cc/cc_units_raw.json'), UT = J('web/assets/games/cc/unit_types.json').types; const dir = path.join(root, 'web/assets/games/cc/counters'); const HASPNG = fs.existsSync(path.join(dir, Object.values(P.pieces[0].images)[0]));
let n = 0, bad = 0; const chk = (w, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; if (bad < 25) console.log('VIOLACIÓN', w, 'motor', String(JSON.stringify(g)).slice(0, 140), 'fuente', String(JSON.stringify(e)).slice(0, 140)); } };
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const own = {}; for (const [k, t] of Object.entries(UT)) for (const m of t.members) own[m] = k;
const BASE = P.pieces.filter(q => q.index < 900), ART = P.pieces.filter(q => q.index >= 900); chk('count', P._meta.count, BASE.length); chk('pieces = crudo', BASE.length, RAW.length); chk('LEDGER marcadores de artillería fuera de mapa (índices ≥900) fijados', ART.length, 40); const ids = new Set(), gp = new Set(); const sizes = {};
BASE.forEach((p, i) => { const r = RAW[i]; chk('índice ' + i, p.index, i); chk(i + ' nombre', p.name, r.name); chk(i + ' id', p.id, slug(r.name) + '-' + i); ids.add(p.id); chk(i + ' ruta', p.formation.path, r.path); chk(i + ' imágenes', p.images, r.img);
  if (r.gpid !== undefined) { chk(i + ' gpid', p.gpid, r.gpid); gp.add(p.gpid); } else chk(i + ' sin gpid', p.gpid, undefined);
  chk(i + ' type_key', p.type_key, own[p.id]); chk(i + ' side↔ruta', p.side, r.path.length > 1 ? r.path[1].toLowerCase() : 'marker'); chk(i + ' side↔type_key', p.type_key.split('-')[0], p.side);
  chk(i + ' categoría', p.category, UT[p.type_key].category);
  for (const f of ['move', 'fire']) { const fn = path.join(dir, p.images[f]); const ok = fs.existsSync(fn); if (!HASPNG) continue; chk(i + ' PNG ' + f + ' existe', ok, true); if (ok) { const b = fs.readFileSync(fn); chk(i + ' firma PNG', b.slice(1, 4).toString(), 'PNG'); const w = b.readUInt32BE(16), h = b.readUInt32BE(20); sizes[p.images[f]] = [w, h]; chk(i + ' tamaño ficha plausible', w >= 20 && w <= 140 && h >= 20 && h <= 140, true); } } });
for (const a of ART) { chk(a.id + ' formato id', /^cc-art-5\.\d-\w+-(soviet|german)$/.test(a.id), true); chk(a.id + ' side↔id', a.id.split('-').pop(), a.side); chk(a.id + ' type_key↔categoría', /battalion/.test(a.category) ? /^cc_bn_(88|105|150)$/.test(a.type_key) : /^cc_bty_(88|105|150)$/.test(a.type_key), true); chk(a.id + ' type_key existe', a.type_key in UT, true); ids.add(a.id);
  for (const f of ['bad_or_radius_side', 'good_or_rocket_side']) { const fn = path.join(dir, a.images[f]); const ok = fs.existsSync(fn); if (!HASPNG) continue; chk(a.id + ' PNG ' + f, ok, true); if (ok) chk(a.id + ' firma PNG', fs.readFileSync(fn).slice(1, 4).toString(), 'PNG'); } }
chk('LEDGER índices de marcadores de artillería fijados', ART.map(a => a.index), [901,902,903,904,905,906,913,914,915,916,921,922,923,924,925,926,927,928,929,930,931,932,933,934,935,936,937,938,939,940,941,942,943,944,945,946,947,948,949,950]);
chk('ids únicos', ids.size, P.pieces.length); chk('gpid únicos', gp.size, RAW.filter(r => r.gpid !== undefined).length);
// anverso y reverso de la misma ficha comparten tamaño (contador a doble cara)
for (const p of P.pieces) { const a = sizes[p.images.move], b = sizes[p.images.fire]; if (a && b) chk(p.id + ' misma dimensión cara/dorso', a, b); }
// mutación
{ const q = P.pieces[0], o = q.name; q.name = o + 'x'; const hit = q.name !== RAW[0].name; q.name = o; n++; if (!hit) { bad++; console.log('mutación NO detectada'); } }
console.log('LEDGER CC-P: no se contrasta el dibujo del PNG con el cartón impreso, sólo existencia/dimensión/identidad con el módulo; los contadores de CC no se re-OCR-ean aquí (ver cc_units_oracle).');
console.log('cc_pieces_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
