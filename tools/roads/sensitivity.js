const V=require('/home/claude/gd42/web/src/engine/victory.js'),H=require('/home/claude/gd42/web/src/engine/hexmap.js');
const hx0=require('/home/claude/gd42/web/assets/hexes.json'),el=require('/home/claude/gd42/web/assets/elev.json'),vd=require('/home/claude/gd42/web/assets/victory.json');V.load(vd);
const fs=require('fs');
const unc="N56.31|N57.31 N58.24|N59.24 N53.32|N54.31 S60.28|S61.28 S60.27|S61.27 N52.21|N52.22 S56.19|S57.20 N59.34|N60.33 S42.07|S43.07 S42.06|S43.07 S8.20|S8.21 N36.27|N37.28 N36.28|N37.28 W16.05|W17.06 W17.36|W18.35".split(' ');
const flagT=JSON.parse(fs.readFileSync('/tmp/rx/chk.json')).map(p=>p.join('|'));
function build(mod){const hx=JSON.parse(JSON.stringify(hx0));for(const [k,t] of Object.entries(mod)){const [a,b]=k.split('|');for(const [x,y] of [[a,b],[b,a]]){const d=Object.entries(hx[x][5]).find(([d,n])=>n===y)[0];let f=(hx[x][3][d]||[]).filter(q=>!['trail','secondary_road','primary_road'].includes(q));if(t)f.push(t);if(f.length)hx[x][3][d]=f;else delete hx[x][3][d];hx[x][4]=Object.keys(hx[x][3]).filter(dd=>hx[x][3][dd].some(q=>['trail','secondary_road','primary_road'].includes(q)));}}return H.build(hx,el);}
function status(map){const st={units:{},control:{},trail:{}};const c=V.sovConnected(st,map);const o={};for(const t of vd.towns){const g=V.villageHexes(map,t.hex);o[t.name]=g.some(h=>c.has(h));}return o;}
const base=status(build({}));
const cur=(k)=>{const [a,b]=k.split('|');const d=Object.entries(hx0[a][5]).find(([d,n])=>n===b)[0];const f=hx0[a][3][d]||[];return f.includes('secondary_road')?'secondary_road':f.includes('primary_road')?'primary_road':f.includes('trail')?'trail':null};
function cmp(name,mod){const s=status(build(mod));const d=Object.keys(base).filter(k=>base[k]!==s[k]);console.log(name,'cambian',d.length,d.join(','));}
const m1={},m2={},m3={},m4={};
for(const k of unc){m1[k]='secondary_road';m2[k]=null;}
cmp('15 inciertas → todas secundarias',m1);cmp('15 inciertas → inexistentes',m2);
// tráfico: todas las aristas de carretera secundaria con duda → trail / eliminadas
for(const k of flagT){const c=cur(k);if(c==='secondary_road'){m3[k]='trail';m4[k]=null;}}
cmp('secundarias dudosas → trail',m3);cmp('secundarias dudosas → inexistentes',m4);
const tr=[];for(const k of flagT){if(cur(k)==='trail')tr.push(k)}
const m5={};tr.forEach(k=>m5[k]='secondary_road');cmp('trails dudosos → secundaria',m5);
const base2=Object.entries(base).filter(([k,v])=>!v).map(([k])=>k);console.log('no conectados en base:',base2.join(','));
const J=require('/home/claude/gd42/tools/roads/roads_final.json');
const a1={},a2={};for(const [k,t] of Object.entries(J)){if(t==='trail')a1[k]='secondary_road';if(t==='secondary')a2[k]='trail';}
cmp('TODOS los senderos → secundaria',a1);cmp('TODAS las secundarias → sendero',a2);
// sensibilidad a «fantasmas»: eliminar cada arista trail/secondary individualmente y ver cuántas cambian el estado
let crit=[];for(const [k,t] of Object.entries(J)){if(t==='primary')continue;const s=status(build({[k]:null}));const d=Object.keys(base).filter(q=>base[q]!==s[q]);if(d.length)crit.push(k+'('+t+')→'+d.join('/'));}
console.log('aristas cuya eliminación individual desconecta algún pueblo:',crit.length);console.log(crit.join('\n'));
