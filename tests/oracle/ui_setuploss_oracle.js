// ORÁCULO de la UI de las bajas de Set up (GD'42 1.5b, Ronda 116): el humano reparte las bajas «in any manner desired» con un popup (− / + por unidad, Parejo, Concentrar, OK sólo con el total exacto);
// la IA no abre popup (reparte con su peso aprendido); al terminar, el estado queda sin `setupLoss` y las unidades a 0 pasos fuera del juego.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 800 } }); let n = 0, bad = 0;
  const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: UI ${JSON.stringify(got)}, esperado ${JSON.stringify(exp)}`); };
  p.on('dialog', d => d.accept()); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
  await p.goto('http://localhost:8766/game.html'); await p.waitForTimeout(1500);
  // humano alemán, IA soviética nivel 3: sólo se abren popups de bajas alemanas
  await p.evaluate(() => { const e = document.getElementById('hSc'); e.value = '4.5'; e.dispatchEvent(new Event('change')); document.getElementById('hG').value = '0'; document.getElementById('hS').value = '3'; });
  await p.click('#hAuto'); await p.waitForTimeout(2500);
  let seen = 0, first = null, okInit = null, sumTxt = null;
  for (let i = 0; i < 12; i++) {
    const o = await p.evaluate(() => { const ov = document.getElementById('lsOv'); if (!ov) return null; return { txt: ov.querySelector('#lsTxt').textContent, sum: ov.querySelector('#lsSum').textContent, dis: ov.querySelector('#lsOk').disabled, rows: ov.querySelectorAll('[data-p]').length }; });
    if (!o) break; seen++; if (!first) first = o;
    if (seen === 1) {   // vaciar el reparto: OK desactivado; luego «Parejo» y OK
      await p.evaluate(() => { const ov = document.getElementById('lsOv'); for (let k = 0; k < 60; k++) ov.querySelectorAll('[data-m]').forEach(x => x.click()); });
      okInit = await p.evaluate(() => document.getElementById('lsOk').disabled); sumTxt = await p.evaluate(() => document.getElementById('lsSum').textContent);
      await p.evaluate(() => { const ov = document.getElementById('lsOv'); for (let k = 0; k < 400; k++) ov.querySelectorAll('[data-p]').forEach(x => x.click()); });   // + hasta llegar al total (no pasa de n)
    } else await p.evaluate(() => document.getElementById('lsSp').click());
    await p.evaluate(() => document.getElementById('lsOk').click()); await p.waitForTimeout(150);
  }
  eq('UI-popup', [seen > 0, !!first && /1\.5b/.test(first.txt), !!first && /Alemán/.test(first.txt), first && first.rows > 1], [true, true, true, true], 'hay popups de bajas alemanas con la regla citada y varias unidades');
  eq('UI-ok-desactivado', [okInit, /Total: 0 \//.test(sumTxt || '')], [true, true], 'con el reparto vacío el OK está desactivado');
  const fin = await p.evaluate(() => { const st = window.__getSt(); return { loss: st.setupLoss === undefined, soviet: Object.values(st.units).filter(u => u.side === 'soviet' && u.steps <= 0).length, ger: Object.values(st.units).filter(u => u.side === 'german' && u.steps <= 0).length, started: document.getElementById('bStart').hidden }; });
  eq('UI-fin', [fin.loss, fin.started], [true, true], 'sin estado de bajas pendientes y la partida empezada (las fichas a 0 pasos de la partida en curso no son bajas de Set up: lo comprueba el oráculo de motor)');
  eq('UI-sin-errores', errs, [], 'sin errores JS');
  console.log(`ui_setuploss_oracle: ${n} comprobaciones, ${bad} violaciones`); await b.close(); process.exit(bad ? 1 : 0);
})();
