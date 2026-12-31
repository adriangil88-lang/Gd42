// BR 3.4c: elección de pérdidas del banzai con el jugador humano japonés, en Chromium real: los diálogos nativos se contestan con clic de Playwright (accept/dismiss) a través del callback REAL de producción (GDStatus.banzaiPick enlazado en game.js).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = [], dlg = [];
  p.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
  await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
  await p.goto('http://localhost:8766/game.html?game=br'); await p.waitForTimeout(2000);
  await p.selectOption('#hSc', '5.2'); await p.evaluate(() => { const g = document.getElementById('hG'), s = document.getElementById('hS'); g.value = '0'; s.value = '3'; g.dispatchEvent(new Event('change')); s.dispatchEvent(new Event('change')); });
  await p.click('#hManual'); await p.waitForTimeout(1500);
  const setup = await p.evaluate(() => { const st = window.__getSt(); const hex = '10.10'; const g = Object.values(st.units).filter(u => u.side === 'german' && u.category !== 'vehicle' && !u.isMarker && u.steps > 0).slice(0, 3); for (const u of g) { u.hex = hex; u.pending = null; } const us = Object.values(st.units).filter(u => u.side === 'german' && u.hex === hex && u.category !== 'vehicle'); return { hex, ctl: +document.getElementById('cG').value, ids: us.map(u => u.uid), steps: us.map(u => u.steps), hasHook: typeof window.GDStatus.banzaiPick === 'function' }; });
  let step = 0; p.on('dialog', async d => { dlg.push(d.message().split('\n')[0] + ' | ' + d.message().split('\n')[1]); step++; if (step === 1) await d.dismiss(); else await d.accept(); });   // 1.º diálogo: Cancelar (pasa a la siguiente unidad); 2.º: Aceptar (pierde ésa)
  const res = await p.evaluate(hex => { const st = window.__getSt(); const before = Object.values(st.units).filter(u => u.side === 'german' && u.hex === hex && u.category !== 'vehicle').map(u => [u.uid, u.steps]); const r = window.GDStatus.brBanzai(st, hex, 'Suppressed', { side: 'german', fromAssault: true, initiator: true }); const after = Object.values(st.units).filter(u => u.side === 'german' && u.hex === hex && u.category !== 'vehicle').map(u => [u.uid, u.steps]); return { r, before, after }; }, setup.hex);
  const lostUid = res.r && res.r.lost && res.r.lost[0]; const diffs = res.before.filter((x, i) => (res.after.find(a => a[0] === x[0]) || [0, 0])[1] !== x[1]).map(x => x[0]);
  console.log(JSON.stringify({ setup, dlgCount: dlg.length, dlg, lost: res.r && res.r.lost, diffs, segundaUnidadPierde: lostUid === setup.ids[1], errs: errs.slice(0, 3) }));
  const ok = setup.ctl === 0 && setup.hasHook && dlg.length === 2 && lostUid === setup.ids[1] && diffs.length === 1 && diffs[0] === lostUid && !errs.length; console.log(ok ? 'BANZAI CLIC REAL OK' : 'BANZAI CLIC REAL FALLA'); await b.close(); process.exit(ok ? 0 : 1);
})();
