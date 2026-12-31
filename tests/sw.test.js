const fs=require('fs'),path=require('path');const root=path.join(__dirname,'..','web');
const s=fs.readFileSync(path.join(root,'sw.js'),'utf8');const m=s.match(/FILES = (\[.*?\]);/);const L=JSON.parse(m[1]);
for(const f of L) if(!fs.existsSync(path.join(root,f))) throw new Error('falta '+f);
for(const f of ['game.html','src/ui/game.js','src/ui/pdfview.js','lib/pdf.min.mjs','assets/pdf/GD42_Reglas.pdf']) if(!L.includes(f)) throw new Error('no cacheado '+f);
console.log('sw ok',L.length,'archivos');
