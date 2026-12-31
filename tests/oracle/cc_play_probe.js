// IA vs IA en Canadian Crucible (?game=cc): corre cada escenario hasta el fin (o límite de segundos) y registra errores de página y resultado.
// Uso: node cc_play_probe.js [segundos] [escenarios,coma]
const { chromium } = require('playwright');
(async () => {
  const secs = +process.argv[2] || 60, scs = (process.argv[3] || '5.1,5.2,5.3,5.4,5.5,5.6,5.8').split(','); const b = await chromium.launch(); let bad = 0;
  for (const sc of scs) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = [];
    p.on('pageerror', e => errs.push((e.stack || e.message).split('\n').slice(0, 4).join(' | ').slice(0, 400)));
    await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
    await p.goto('http://localhost:8766/game.html?game=cc'); await p.waitForTimeout(2000);
    await p.evaluate(() => { window.__noAnim = true; });
    try { await p.selectOption('#hSc', sc); await p.evaluate(() => { for (const id of ['hG', 'hS']) { const e = document.getElementById(id); e.value = '3'; e.dispatchEvent(new Event('change')); } }); await p.click('#hAuto'); } catch (e) { errs.push('start ' + e.message.slice(0, 100)); }
    await p.waitForTimeout(800);
    let over = false; for (let t = 0; t < secs && !over; t++) { await p.waitForTimeout(1000); over = await p.evaluate(() => { const s = window.__getSt(); return s && s.phase === 'over'; }); }
    const r = await p.evaluate(() => { const s = window.__getSt(), info = document.getElementById('info'); const uu = Object.values(s.units), cnt = {}; for (const u of uu) { const k = u.side[0] + (u.hex ? 'M' : 'o') + (u.steps > 0 ? '' : 'X'); cnt[k] = (cnt[k] || 0) + 1; } const ar = s.arty ? Object.fromEntries(Object.entries(s.arty.side).map(([k, v]) => [k, { bats: Object.values(v.bats).map(b => b.name + ':' + b.mm + b.kind[0]).join(','), ammo: JSON.stringify(v.ammo) }])) : null; return { m0: s.minesStart, mines: Object.entries(s.mines || {}).map(([h, m]) => h + (m.breach ? 'b' : '')).join(','), ar: 0, nmis: s.arty ? s.arty.missions.length : 0, cnt, log: (s.log || []).length, day: s.day, turn: s.turn, phase: s.phase, txt: info ? info.textContent.slice(0, 160) : '' }; });
    if (errs.length) bad++; console.log(sc, over ? 'FIN' : 'sin fin', JSON.stringify(r), errs.length ? 'ERR ' + errs.slice(0, 2).join(' || ') : ''); await p.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
