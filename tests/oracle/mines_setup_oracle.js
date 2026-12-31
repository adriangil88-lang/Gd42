const A=require('../../web/src/engine/actions.js'),V=require('../../web/src/engine/victory.js'),H=require('../../web/src/engine/hexmap.js');
const hx=require('../../web/assets/hexes.json'),el=require('../../web/assets/elev.json'),vd=require('../../web/assets/victory.json'),gd=require('../../web/assets/gd42_data.json');V.data=vd;
const map=H.build(hx,el);const br=[].concat(...Object.values(vd.bridges));let bad=0,tot=0;
for(const b of br){ const near=Object.keys(hx).filter(h=>A.dist(map,h,b,30)<=3), fars=Object.keys(hx).filter(h=>{const d=A.dist(map,h,b,30);return d>=3&&d<=6;});
for(const far of fars){ const st={scenario:'4.1',turn:'0700',mines:{},units:{g:{uid:'g',side:'german',hex:near[0],steps:3,category:'infantry'},g2:{uid:'g2',side:'german',hex:b,steps:3,category:'infantry'},s:{uid:'s',side:'soviet',hex:far,steps:3,category:'infantry'}}};
 A.initMines(st,map,gd); tot+=Object.keys(st.mines).length; bad+=Object.keys(st.mines).filter(h=>br.includes(h)).length; if(Object.keys(st.mines).length>15) bad++; } }
// asignación por bloque: 4.1 (4 con II Bn, 2 con 1 Co Pio), 4.2 (4), 4.4 (4)
{ const G=require('../../web/src/engine/state.js'), ro=require('../../web/assets/roster.json'), ty=require('../../web/assets/unit_types.json'); const W=Object.keys(hx).filter(h=>h[0]==='W');
  for (const sid of ['4.1','4.2','4.4']) for (let it=0; it<6; it++) { const st=G.newGame(ro,ty,sid); const dep=st.deploy.german, setup=gd.scenarios.find(x=>x.id===sid).german.setup; let k=0;
    const blocks=[]; let blk=[], j=0; for (const l of setup) { if (/^\s*\d+\s+Minefields?\s*$/i.test(l)) { blocks.push({n:+/(\d+)/.exec(l)[1], uids:blk.slice()}); continue; } const d=dep[j++]; if (d.location) blk=[]; blk=blk.concat(d.uids); }
    if(!blocks.length) continue; const cl={}; for (const d of dep) { const c=W[(it*131+k*17)%W.length]; k++; for (const id of d.uids) { st.units[id].hex=c; } }
    for (const u of Object.values(st.units)) if (u.side==='soviet') { u.hex=W[(W.length-1-it*7)%W.length]; u.steps=Math.max(1,u.steps); }
    A.initMines(st,map,gd); const total=blocks.reduce((a,b)=>a+b.n,0); const mines=Object.keys(st.mines); tot+=mines.length;
    if (mines.length>Math.min(total,15)) { bad++; console.log('exceso',sid,mines.length,total); } for (const h of mines) { const m=st.mines[h]; const blkOf=blocks.find(b=>m.assigned&&b.uids.slice(0,3).join()===m.assigned.join()); if(!blkOf){ bad++; console.log('sin bloque',sid,h,JSON.stringify(m)); continue; } if(!blkOf.uids.some(id=>st.units[id]&&st.units[id].hex&&A.dist(map,st.units[id].hex,h,4)<=3)) { bad++; console.log('lejos',sid,h); } } } }
console.log('mines_setup_oracle: '+tot+' minas colocadas, '+bad+' violaciones (puente / >15)'); process.exit(bad?1:0);
