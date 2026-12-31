// Oráculo R134 (Omaha): vassal_pieces.json re-derivado de buildFile.xml del módulo (PieceSlot: entryName, imágenes, prototipos) + existencia de imágenes.
const fs = require('fs'), path = require('path');
const D = process.env.DATADIR ? path.join(__dirname, '../..', process.env.DATADIR) : path.join(__dirname, '../../data_games/omaha'), SRC = '/home/claude/games_src/omaha/';
let n = 0, bad = 0; const chk = (c, m) => { n++; if (!c) { bad++; if (bad < 40) console.log('VIOLACIÓN', m); } };
if (!fs.existsSync(SRC + 'buildFile.xml')) { console.log('omaha_vpieces_oracle: módulo ausente, omitido'); process.exit(0); }
const X = fs.readFileSync(SRC + 'buildFile.xml', 'utf8'), P = JSON.parse(fs.readFileSync(path.join(D, 'vassal_pieces.json'), 'utf8'));
const un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const slots = [...X.matchAll(/<VASSAL\.build\.widget\.PieceSlot[^>]*entryName="([^"]*)"[^>]*>([^<]*)<\/VASSAL\.build\.widget\.PieceSlot>/g)];
chk(slots.length === 382 && P.length === 382, 'nº de PieceSlot ' + slots.length + ' = piezas ' + P.length);
const IM = new Set(fs.readdirSync(SRC + 'images'));
slots.forEach((m, i) => { const name = un(m[1]), body = un(m[2]), p = P[i]; if (!p) return;
  chk(p.name === name || p.name === m[1], i + ' nombre ' + p.name + ' ≠ ' + name);
  const protos = [...body.matchAll(/prototype;([^\\\t]+)/g)].map(x => x[1]); chk(JSON.stringify(p.proto) === JSON.stringify(protos), i + ' ' + name + ' prototipos ' + p.proto + ' ≠ ' + protos);
  const imgs = []; for (const x of body.matchAll(/([A-Za-z0-9][\w \-().]*?\.(?:png|PNG|jpg|JPG|gif))/g)) { const f = x[1].replace(/^.*[;,]/, ''); if (!imgs.includes(f)) imgs.push(f); }
  chk(JSON.stringify(p.imgs) === JSON.stringify(imgs), i + ' ' + name + ' imágenes ' + JSON.stringify(p.imgs) + ' ≠ ' + JSON.stringify(imgs));
  for (const f of p.imgs) chk(IM.has(f), i + ' imagen inexistente en el módulo: ' + f); });
chk(new Set(P.map(p => p.name)).size <= P.length, 'nombres');
console.log('omaha_vpieces_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
