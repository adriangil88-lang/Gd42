// ORÁCULO de los POPUPS de decisión en la UI real (Ronda 64): ejecuta en el navegador los ganchos que ve el jugador humano (cG=cS=0) con diálogos guionizados (Aceptar/Cancelar) y comprueba
// (a) el resultado devuelto, (b) el ORDEN de las opciones ofrecidas, (c) el texto (regla citada, hex, unidades), (d) que IA (c>0) y red no abren ningún diálogo.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 800 } }); let n = 0, bad = 0, script = [], log = [];
  const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: UI ${JSON.stringify(got)}, esperado ${JSON.stringify(exp)}`); };
  p.on('dialog', d => { const m = d.message(); log.push(m); if (/Op Sheet|Hoja|Operation/i.test(m) && !script.length) return d.accept(); const a = script.length ? script.shift() : true; a ? d.accept() : d.dismiss(); });
  await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
  await p.goto('http://localhost:8766/game.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { const e = document.getElementById('hSc'); e.value = '4.1'; e.dispatchEvent(new Event('change')); }); await p.click('#hAuto'); await p.waitForTimeout(2500);
  await p.evaluate(() => { document.getElementById('cG').value = '0'; document.getElementById('cS').value = '0'; });
  const run = async (answers, fn) => { script = answers.slice(); log = []; const r = await p.evaluate(fn); return { r, log: log.slice(), left: script.length }; };
  const U = (uid, name, steps, hex) => `{uid:'${uid}',ty:{name:'${name}'},steps:${steps},hex:'${hex || 'W1.01'}'}`;
  // ---- Comisarios (GD'42 3.6)
  let o = await run([false, true], `GDStatus.commissarChoose(window.__getSt(), 'W1.01', [${U('a', 'Rifle', 3)}, ${U('b', 'MG', 2)}], {}).uid`);
  eq('3.6-popup', [o.r, o.log.length, o.left], ['b', 2, 0], 'Cancelar la 1ª y Aceptar la 2ª => pierde el paso la 2ª unidad; 2 diálogos');
  eq('3.6-texto', [/Comisario/.test(o.log[0]), /W1\.01/.test(o.log[0]), /Rifle/.test(o.log[0]), /3 pasos/.test(o.log[0]), /Cancelar = probar con la siguiente/.test(o.log[0]), /Cancelar = quedar Suppressed/.test(o.log[1])], [true, true, true, true, true, true], 'texto del popup: regla, hex, unidad, pasos; última opción «quedar Suppressed»');
  o = await run([false, false], `String(GDStatus.commissarChoose(window.__getSt(), 'W1.01', [${U('a', 'Rifle', 3)}, ${U('b', 'MG', 2)}], {}))`); eq('3.6-declina', [o.r, o.log.length], ['null', 2], 'rechazar todas => no usa Comisario (queda Suppressed)');
  // ---- SYR (17.4d)
  const opts = `[{end:'W2.02',terrain:'woods',prot:2,len:2,path:['W1.02','W2.02']},{end:'W3.03',terrain:'clear',prot:0,len:3,path:['W1.02','W2.02','W3.03']}]`;
  o = await run([false, true], `GDStatus.syrChoose(window.__getSt(), 'soviet', 'W1.01', ${opts}, ['dflt']).join()`);
  eq('17.4d-popup', [o.r, o.log.length], ['W1.02,W2.02,W3.03', 2], 'Cancelar la 1ª opción y Aceptar la 2ª => ruta de la 2ª');
  eq('17.4d-texto', [/SYR, 17\.4d/.test(o.log[0]), /W2\.02/.test(o.log[0]), /bosque/.test(o.log[0]), /Protective/.test(o.log[0]), /2 hexes/.test(o.log[0]), /W3\.03/.test(o.log[1]), /hex 3 de la ruta/.test(o.log[1])], [true, true, true, true, true, true, true], 'texto: hex final, terreno, Protective, longitud; luego el 3er hex de la ruta');
  // ruta hex a hex con empate en la primera casilla (17.4b) y bifurcación posterior: el dueño elige cada hex
  const br = `[{end:'A3',terrain:'clear',prot:0,len:3,path:['A1','A2','A3']},{end:'A4',terrain:'clear',prot:0,len:3,path:['A1','A2','A4']},{end:'B3',terrain:'clear',prot:0,len:3,path:['B1','B2','B3']}]`;
  o = await run([false, true, true], `GDStatus.syrChoose(window.__getSt(), 'soviet', 'W1.01', ${br}, ['A1','A2','A3']).join()`);
  eq('17.4b-ruta', [o.r, o.log.length, /17\.4b/.test(o.log[0]), /A1/.test(o.log[0]), /B1/.test(o.log[1]), /hex 1 de la ruta/.test(o.log[0])], ['B1,B2,B3', 2, true, true, true, true], 'primera casilla empatada: rechaza A1, acepta B1; el resto es único => sin más diálogos');
  o = await run([true, false, true], `GDStatus.syrChoose(window.__getSt(), 'soviet', 'W1.01', ${br}, ['A1','A2','A3']).join()`);
  eq('17.4b-ruta2', [o.r, o.log.length], ['A1,A2,A4', 3], 'acepta A1; rechaza A3; acepta A4 => ruta A1,A2,A4');
  o = await run([false, false], `GDStatus.syrChoose(window.__getSt(), 'soviet', 'W1.01', ${br}, ['A1','A2','A3']).join()`); eq('17.4b-defecto', o.r, 'A1,A2,A3', 'rechazar todo => ruta por defecto');
  o = await run([false, false], `GDStatus.syrChoose(window.__getSt(), 'soviet', 'W1.01', ${opts}, ['dflt']).join()`); eq('17.4d-defecto', o.r, 'dflt', 'rechazar todas => ruta por defecto');
  eq('17.4d-humano', await p.evaluate(() => [GDStatus.syrHuman('soviet'), GDStatus.syrHuman('german')]), [true, true], 'con ambos bandos humanos, ambos son consultados');
  // ---- 17.1c
  o = await run([false, true], `GDState.bnTieChoose(window.__getSt(), {side:'german',ty:{name:'MG'},uid:'w'}, ['B1','B2','B3'], 'soviet', k => 7)`);
  eq('17.1c-popup', [o.r, o.log.length, /17\.1c/.test(o.log[0]), /rival/.test(o.log[0]), /B1/.test(o.log[0]), /BM actual 7/.test(o.log[0])], ['B2', 2, true, true, true, true], 'decide el rival: B1 rechazado, B2 aceptado');
  o = await run([false, false, false], `GDState.bnTieChoose(window.__getSt(), {side:'german',ty:{name:'MG'},uid:'w'}, ['B1','B2','B3'], 'soviet', k => 0)`); eq('17.1c-defecto', [o.r, o.log.length], ['B1', 3], 'rechazar todos => el primero (mayor BM)');
  // ---- 9.2b
  o = await run([true], `GDActions.owFireType(window.__getSt(), null, 'german', 'W1.01', 'fire', [${U('t', 'AT gun', 2)}], [${U('f', 'AT', 2)}])`); eq('9.2b-point', [o.r, /9\.2b/.test(o.log[0]), /B-target/.test(o.log[0])], ['point', true, true], 'Aceptar = Point');
  o = await run([false], `GDActions.owFireType(window.__getSt(), null, 'german', 'W1.01', 'fire', [${U('t', 'AT gun', 2)}], [${U('f', 'AT', 2)}])`); eq('9.2b-area', o.r, 'area', 'Cancelar = Area');
  // ---- 15.0 Overwatch y Final
  const optsOW = `[{h:'W1.02',str:9,units:[${U('a', 'Rifle', 3)}]},{h:'W1.03',str:4,units:[${U('b', 'MG', 2)}]}]`;
  o = await run([false, true], `GDActions.owChoose(window.__getSt(), null, 'soviet', 'W1.01', 'move', ${optsOW}, [])`); eq('15.0-popup', [o.r, o.log.length, /Movimiento/.test(o.log[0]), /W1\.02/.test(o.log[0]), /Cancelar = ver el siguiente/.test(o.log[0]), /Cancelar = no responder/.test(o.log[1])], ['W1.03', 2, true, true, true, true], 'Overwatch: 2º stack elegido; la última opción dice «no responder»');
  o = await run([false, false], `String(GDActions.owChoose(window.__getSt(), null, 'soviet', 'W1.01', 'fire', ${optsOW}, []))`); eq('15.0-no-responder', o.r, 'null', 'rechazar todos => no responde');
  o = await run([true], `GDActions.owChooseFinal(window.__getSt(), null, 'soviet', 'W1.01', [${U('a', 'Rifle', 3)}])`); eq('15.1d', [o.r, /Final/.test(o.log[0])], [true, true], 'Overwatch Final: Aceptar = dispara');
  o = await run([false], `GDActions.owChooseFinal(window.__getSt(), null, 'soviet', 'W1.01', [${U('a', 'Rifle', 3)}])`); eq('15.1d', o.r, false, 'Overwatch Final: Cancelar = no dispara');
  // ---- 5.0 sobreapilamiento
  o = await run([false, false, true], `GDDeploy.overstackPick(window.__getSt(), 'german', [${U('a', 'Rifle', 3)}, ${U('b', 'MG', 2)}, ${U('c', 'Rifle', 1)}], 2, 'inf').uid`); eq('5.0-popup', [o.r, o.log.length, /5\.0/.test(o.log[0]), /30 pasos/.test(o.log[0]), /faltan 2 paso/.test(o.log[0])], ['c', 3, true, true, true], 'sobreapilamiento: la 3ª unidad elegida; texto con el límite y el exceso');
  o = await run([false, false, false].concat(Array(60).fill(false)), `String(GDDeploy.overstackPick(window.__getSt(), 'german', [${U('a', 'Rifle', 3)}], 1, 'veh'))`); eq('5.0-veh', [/6 pasos de Veh/.test(o.log[0]), o.r], [true, 'null'], 'límite de vehículos 6; si se rechaza 20 rondas devuelve null (orden por defecto)');
  // ---- la IA (nivel>0) no abre diálogos
  await p.evaluate(() => { document.getElementById('cS').value = '3'; });
  o = await run([], `[GDStatus.commissarChoose(window.__getSt(), 'W1.01', [${U('a', 'Rifle', 3)}], {fromAssault:true}) === null || true, GDActions.owChoose(window.__getSt(), null, 'soviet', 'W1.01', 'fire', ${optsOW}, []) === null || true, GDStatus.syrHuman('soviet')]`);
  eq('IA-sin-diálogos', [o.log.length, o.r[2]], [0, false], 'con el soviético controlado por la IA no se abre ningún diálogo y no es consultado en SYR');
  console.log('ui_popups_oracle:', n, 'comprobaciones,', bad, 'violaciones'); await b.close(); process.exit(bad ? 1 : 0);
})();
