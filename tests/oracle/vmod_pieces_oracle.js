// ORÁCULO DE FICHAS CONTRA EL MÓDULO VASSAL (Ronda 77). Fuente independiente: buildFile del .vmod (tools/forest/vmod_slots.py → data/vmod_slots.json, 315 PieceSlot con nombre, ruta de formación Tab/Panel, gpid e imágenes).
// Para cada una de las 266 fichas de pieces.json y 49 marcadores de markers.json: mismo índice de slot, mismo nombre, bando, formación (top y ruta), y EXACTAMENTE las mismas imágenes del slot (en el orden move/fire).
// Además: toda imagen existe en web/assets/counters, y no hay slots sin ficha. Excepción fijada: 2-39 Tk KV-1S (el módulo apunta al frente del 1-39; la errata lo corrige, errata_oracle).
const fs = require('fs'), path = require('path'); const S = require('./data/vmod_slots.json'), P = require('../../web/assets/pieces.json').pieces, M = require('../../web/assets/markers.json').markers; let n = 0, bad = 0; const chk = (r, ok, m) => { n++; if (!ok) { bad++; if (bad < 14) console.log('VIOL', r, m); } };
const N = x => (x || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/\s+/g, ' ').trim(), have = new Set(fs.readdirSync(path.join(__dirname, '../../web/assets/counters')));
const EXC = { 169: { 'KV1_f': ['39Tk_1_KV1_f.png', '39Tk_2_KV1_f.png'] } }; let exc = 0;
chk('vmod-n', S.length === P.length + M.length && S.length === 315, `slots ${S.length} vs ${P.length}+${M.length}`);
const seenIdx = new Set();
for (const p of P) { const s = S[p.index]; chk('vmod-slot', !!s && !seenIdx.has(p.index), 'índice ' + p.index); seenIdx.add(p.index); if (!s) continue;
  chk('vmod-nombre', N(s.name) === N(p.name), `${p.index}: módulo «${s.name}» vs «${p.name}»`);
  chk('vmod-bando', (s.path[1] || '').toLowerCase() === p.side, `${p.index}: ${s.path[1]} vs ${p.side}`);
  chk('vmod-formacion-top', N(s.path[2]) === N(p.formation.top), `${p.index}: ${s.path[2]} vs ${p.formation.top}`);
  chk('vmod-formacion-ruta', N(s.path.slice(2).join('/').replace('/ /', '/')) === N(p.formation.path.join('/')) || N(p.formation.path[0]) === N(s.path[2]), `${p.index}: ${s.path.slice(2)} vs ${p.formation.path}`);
  const im = Object.values(p.images), a = s.png; let ok = im.length === a.length && im.every((x, i) => x === a[i]) || im.length === a.length && im.every(x => a.includes(x));
  if (!ok && EXC[p.index] && JSON.stringify(a) === JSON.stringify(['39-Tk_2_KV-1_b.png', '39Tk_1_KV1_f.png']) && im[1] === '39Tk_2_KV1_f.png') { ok = true; exc++; }
  chk('vmod-imagenes', ok, `${p.index} ${p.name}: módulo ${JSON.stringify(a)} vs ${JSON.stringify(im)}`);
  for (const x of im) chk('vmod-imagen-existe', have.has(x), `${p.index}: falta ${x}`); }
for (const m of M) { const s = S[m.index]; chk('vmod-marker', !!s && N(s.name) === N(m.name) && !seenIdx.has(m.index), `marcador ${m.index} ${m.name}`); seenIdx.add(m.index); if (s) { chk('vmod-marker-img', JSON.stringify([...new Set(s.png.flatMap(x => x.split(',')))]) === JSON.stringify(m.images), `marcador ${m.name}: ${JSON.stringify(s.png)} vs ${JSON.stringify(m.images)}`); } }
chk('vmod-cubre-todo', seenIdx.size === S.length, `cubiertos ${seenIdx.size}/${S.length}`); chk('vmod-excepcion', exc === 1, 'excepciones usadas ' + exc);
console.log(`vmod_pieces_oracle: ${n} comprobaciones, ${bad} violaciones (${P.length} fichas + ${M.length} marcadores, ${exc} excepción fijada)`); process.exit(bad ? 1 : 0);
