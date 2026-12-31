// ORÁCULO de sensibilidad de 8.2b: 8.2b (redondeo a 5 m) no es demostrable hex a hex con las fuentes (tinte continuo, contornos sin cotas, vmod sin alturas). Aquí se acota el riesgo: perturbar ±5 m (25 %/25 %) elev.json cambia la LOS en un porcentaje conocido de pares; se fija el techo medido (20 %) para detectar regresiones, y se declara el resto como límite de las fuentes.
const A=require('../../web/src/engine/actions.js'),H=require('../../web/src/engine/hexmap.js');
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const hx=require('../../web/assets/hexes.json'),el=require('../../web/assets/elev.json');
let seed=12345;const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
const keys=Object.keys(hx).filter(h=>el[h]);
const base=H.build(hx,el);
const maps=[];for(let k=0;k<3;k++){const e2={};for(const h in el){const v=el[h];const r=rnd();e2[h]=[v[0]+(r<0.25?-5:r<0.5?5:0),...v.slice(1)];}maps.push(H.build(hx,e2));}
let n=0,diff=0,dist=[0,0,0];const pairs=[];
while(pairs.length<6000){const a=keys[Math.floor(rnd()*keys.length)];const b=keys[Math.floor(rnd()*keys.length)];if(a===b||a[0]!==b[0])continue;const d=A.dist(base,a,b);if(d>10||d<2)continue;pairs.push([a,b]);}
for(const [a,b] of pairs){const r0=A.los(a,b,base,{}).clear;n++;let ch=false;for(const m of maps){if(A.los(a,b,m,{}).clear!==r0)ch=true;}if(ch)diff++;}

const pct = 100 * diff / n; console.log('elev_sens_oracle: ' + n + ' pares; LOS cambia al perturbar ±5 m: ' + diff + ' (' + pct.toFixed(1) + ' %); techo 20 %. 8.2b hex a hex: NO DEMOSTRABLE (límite de las fuentes)');
if (pct > 20) { console.log('VIOL elev: sensibilidad ' + pct.toFixed(1) + ' % > 20 %'); process.exit(1); }
