// ORÁCULO del modo red (WebRTC DataChannel sin servidor): DOS clientes reales (dos páginas del navegador) se conectan con el intercambio manual oferta/respuesta (N.host/N.join/N.accept),
// y se comprueba que los mensajes llegan íntegros en ambos sentidos: pequeño (JSON), grande (compresión Z) y enorme (troceado en varios chunks), incluido un estado de partida real
// serializado; que el estado recibido es idéntico (JSON) y que se cierra la conexión. Requiere servidor local en :8766.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream'] }); const ctx = await b.newContext(); const A = await ctx.newPage(), B = await ctx.newPage(); let n = 0, bad = 0;
  const eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) { bad++; console.log('VIOL', r, w, JSON.stringify(got).slice(0, 200), 'esperado', JSON.stringify(exp).slice(0, 200)); } };
  for (const p of [A, B]) { await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); }); await p.goto('http://localhost:8766/game.html'); }
  await A.waitForTimeout(1500);
  for (const p of [A, B]) await p.evaluate(() => { window.__rx = []; GDNet.on.msg = m => window.__rx.push(m); window.__closed = false; GDNet.on.close = () => { window.__closed = true; }; });
  eq('net-soporte', [await A.evaluate(() => GDNet.supported()), await B.evaluate(() => GDNet.supported())], [true, true], 'WebRTC disponible');
  const offer = await A.evaluate(() => GDNet.host()); const answer = await B.evaluate(c => GDNet.join(c), offer); await A.evaluate(c => GDNet.accept(c), answer);
  for (let i = 0; i < 40; i++) { const c = [await A.evaluate(() => GDNet.connected()), await B.evaluate(() => GDNet.connected())]; if (c[0] && c[1]) break; await A.waitForTimeout(250); }
  eq('net-conectado', [await A.evaluate(() => GDNet.connected()), await B.evaluate(() => GDNet.connected())], [true, true], 'conexión directa entre dos navegadores');
  const small = { t: 'hola', n: 1 }, mid = { t: 'mid', d: 'x'.repeat(5000) }, big = { t: 'big', d: Array.from({ length: 30000 }, (_, i) => (i * 7919) % 1000).join(',') };
  const real = await A.evaluate(() => { try { const st = window.__getSt && window.__getSt(); return st ? JSON.parse(JSON.stringify(st)) : null; } catch (e) { return null; } });
  const msgs = [small, mid, big].concat(real ? [{ t: 'state', st: real }] : []);
  for (const m of msgs) await A.evaluate(m => GDNet.send(m), m);
  for (let i = 0; i < 60; i++) { if ((await B.evaluate(() => window.__rx.length)) >= msgs.length) break; await B.waitForTimeout(250); }
  eq('net-A→B', await B.evaluate(() => window.__rx), msgs, 'mensajes pequeño / comprimido (Z) / troceado / estado real llegan idénticos y en orden');
  for (const m of msgs) await B.evaluate(m => GDNet.send(m), m);
  for (let i = 0; i < 60; i++) { if ((await A.evaluate(() => window.__rx.length)) >= msgs.length) break; await A.waitForTimeout(250); }
  eq('net-B→A', await A.evaluate(() => window.__rx), msgs, 'y en sentido contrario');
  eq('net-estado-real', !!real, true, 'el estado de partida real se serializó y viajó (partida cargada en la página anfitriona)');
  await A.evaluate(() => GDNet.close()); for (let i = 0; i < 20 && !(await B.evaluate(() => window.__closed)); i++) await B.waitForTimeout(250);
  eq('net-cierre', await B.evaluate(() => window.__closed), true, 'el rival detecta el cierre');
  /* LÍMITE EXACTO del modo red: el motor es síncrono; una decisión del rival (no activo) no puede esperar un mensaje de red. Los ganchos con retorno por defecto en netOn quedan registrados
     aquí; si aparece o desaparece uno hay que revisarlo a propósito. */
  const src = fs.readFileSync(path.join(__dirname, '../../web/src/ui/game.js'), 'utf8'); const hooks = [...src.matchAll(/^\s*(GD\w+\.\w+) = [^\n]*?netOn[^\n]*$/gm)].map(m => m[1]).sort();
  eq('net-fallbacks', hooks, ['GDActions.atDecider', 'GDActions.atPicker', 'GDActions.deferConsol', 'GDActions.owChoose', 'GDActions.owChooseFinal', 'GDActions.owFireType', 'GDActions.owHexside', 'GDActions.owTrigPicker', 'GDDeploy.overstackPick', 'GDOpSheet.brChooseRecapture', 'GDOpSheet.chooseObjective', 'GDOpSheet.deferMines', 'GDOpSheet.deferNight', 'GDState.bnTieChoose', 'GDState.humanInitChoice', 'GDStatus.artSyrChoice', 'GDStatus.banzaiPick', 'GDStatus.commissarChoose', 'GDStatus.syrHuman'], 'ganchos de decisión que en red usan el valor por defecto (límite del motor síncrono)');
  console.log(`net_oracle: ${n} comprobaciones, ${bad} violaciones`); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('ERROR', e.message); process.exit(1); });
