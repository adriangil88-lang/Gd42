// Auditoría en navegador: IA vs IA, vigila errores de JS e invariantes del estado. Uso: node tests/browser_audit.js [segundos] [nivel]
const {chromium}=require('playwright');
(async()=>{const secs=+process.argv[2]||60,lv=process.argv[3]||'3',sc=process.argv[4]||'';const b=await chromium.launch();const p=await b.newPage({viewport:{width:1280,height:800}});
const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8765/game.html');await p.waitForTimeout(1500);
await p.addInitScript(()=>{try{localStorage.setItem('gd42_spd','0');localStorage.setItem('gd42_tut','1')}catch(e){}});await p.reload();await p.waitForTimeout(1500);await p.evaluate(l=>{window.__noAnim=true;hG.value=l;hS.value=l;if(window.__sc)0},lv);if(sc)await p.evaluate(x=>{const e=document.getElementById('hSc');e.value=x;e.dispatchEvent(new Event('change'))},sc);await p.click('#hAuto');
const bad=new Set();let last='';
for(let t=0;t<secs;t++){await p.waitForTimeout(1000);
 const r=await p.evaluate(()=>{const st=window.__getSt();const o=[];if(!st)return{o,s:''};
  for(const u of Object.values(st.units)){if(u.steps<0)o.push('steps<0 '+u.uid);if(u.steps>0&&u.hex&&!/^[A-Z]?\d+/.test(String(u.hex)))o.push('hex raro '+u.uid+' '+u.hex)}
  if(st.phase==='airArty'){const by={};for(const u of Object.values(st.units)){if(u.hex&&u.steps>0&&!u.isMarker&&!u.mountedOn)(by[u.hex]=by[u.hex]||[]).push(u)}
   for(const h in by){const us=by[h],veh=x=>x.category==='vehicle';if(new Set(us.map(x=>x.side)).size>1)o.push('bandos mezclados '+h);
    for(const [lim,f] of [[6,veh],[30,x=>!veh(x)]]){const t=us.filter(f).reduce((a,x)=>a+x.steps,0);if(t>lim)o.push('stacking '+h+' '+t+'>'+lim)}}}
  return{o,s:st.phase+' '+(st.turn||'')+' '+(st.active||'')}});
 r.o.forEach(x=>bad.add(x));if(r.s)last=r.s;if(/^over/.test(r.s)){console.log('FIN de partida en',t+'s');break}}
const lrn=await p.evaluate(()=>{try{return JSON.stringify(Object.keys(localStorage).filter(k=>/learn|gd42/i.test(k)))}catch(e){return''}});console.log('claves learn:',lrn);console.log('estado final:',last,'| invariantes:',[...bad].slice(0,8),'| errores JS:',errs.slice(0,5),'| dados:',await p.evaluate(()=>TCS.rolls));
process.exitCode=(bad.size||errs.length)?1:0;await b.close()})()
