// Arranca los escenarios de Canadian Crucible (?game=cc) y comprueba reloj, unidades y errores de página.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = []; let bad = 0;
  const SC = ['5.1', '5.2', '5.3', '5.4', '5.5', '5.6', '5.7', '5.8'];
  for (const sc of SC) {
    const p = await b.newPage({ viewport: { width: 1200, height: 800 } });
    p.on('pageerror', e => errs.push(sc + ' PAGEERR ' + (e.stack || e.message).slice(0, 400)));
    p.on('console', m => { if (m.type() === 'error' && !/trees.json|404/.test(m.text())) errs.push(sc + ' CONSOLE ' + m.text().slice(0, 200)); });
    await p.goto('http://localhost:8766/game.html?game=cc'); await p.waitForTimeout(2500);
    try { await p.click('text=Entendido', { timeout: 1500 }); } catch (e) {}
    try { await p.selectOption('#hSc', sc); } catch (e) { errs.push(sc + ' sel ' + e.message.slice(0, 100)); }
    try { await p.click('#hAuto', { timeout: 3000 }); } catch (e) { errs.push(sc + ' click ' + e.message.slice(0, 100)); }
    await p.waitForTimeout(3500);
    try { await p.click('text=Cerrar', { timeout: 1500 }); } catch (e) {} try { await p.click('text=OK', { timeout: 1000 }); } catch (e) {} await p.waitForTimeout(800);
    const r = await p.evaluate(() => { const st = window.__getSt(), C = window.CLOCK; const us = Object.values(st.units); const nx = C.nextTurn(st.day, st.turn); return { day: st.day, turn: st.turn, kind: C.kind(st.turn), snow: st.snow, next: nx, n: us.length, placed: us.filter(u => u.hex).length, cfg: C.configId() }; });
    const ok = r.n > 0 && r.cfg === 'cc' && r.snow === false && r.next && /^\d{4}$/.test(r.turn) && r.day && /Jun$/.test(r.day);
    if (!ok) bad++; console.log(sc, ok ? 'OK' : 'BAD', JSON.stringify(r));
    await p.close();
  }
  console.log('errs', errs.slice(0, 8), 'bad', bad); await b.close(); process.exit(bad || errs.length ? 1 : 0);
})();
