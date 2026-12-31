// BR 5.5: «2400 13 Sept: 2/5 Marine available with implemented Reserve Op Sheet. May enter via Entry Hex D». IA vs IA: vigila cuándo (día/turno) se ve la primera ficha -2-5 Mar en mapa y que no antes de las 2400.
const { chromium } = require('playwright');
(async () => {
  const secs = +process.argv[2] || 500, seed = process.argv[3] || '3'; const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = [];
  p.on('pageerror', e => errs.push(String(e.message).slice(0, 200)));
  await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
  await p.goto('http://localhost:8766/game.html?game=br'); await p.waitForTimeout(2000); await p.evaluate(() => { window.__noAnim = true; });
  await p.selectOption('#hSc', '5.5'); await p.evaluate(() => { for (const id of ['hG', 'hS']) { const e = document.getElementById(id); e.value = '3'; e.dispatchEvent(new Event('change')); } }); await p.click('#hAuto').catch(() => {});
  await p.waitForTimeout(800); let first = null, last = null, over = false, early = null;
  for (let t = 0; t < secs && !over; t++) { await p.waitForTimeout(1000);
    const r = await p.evaluate(() => { const s = window.__getSt(); if (!s) return null; const u25 = Object.values(s.units).filter(u => u.side === 'soviet' && /-2-5 Mar/.test(u.name)); return { day: s.day, turn: s.turn, over: s.phase === 'over', on: u25.filter(u => u.hex).length, n: u25.length, pend: u25.filter(u => u.pending).length, hexes: [...new Set(u25.filter(u => u.hex).map(u => u.hex))].slice(0, 6) }; });
    if (!r) continue; last = r; over = r.over; if (r.on && !first) first = r; }
  console.log(JSON.stringify({ first, last, errs: errs.slice(0, 3) })); await b.close();
})();
