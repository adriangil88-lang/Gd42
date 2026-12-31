// Entrenamiento del autoaprendizaje de la IA de BR: partidas IA(3) vs IA(3) en Chromium con contexto persistente (localStorage gd42_ai_learn_v1_br). Uso: node tools/br_train.js <segundos> <escenarios,coma> [dir]
const { chromium } = require('playwright');
(async () => {
  const secs = +process.argv[2] || 540, scs = (process.argv[3] || '5.2,5.3,5.4').split(','), dir = process.argv[4] || '/tmp/br_train_ctx'; const t0 = Date.now();
  const ctx = await chromium.launchPersistentContext(dir, { viewport: { width: 1280, height: 800 } }); let g = 0, log = [];
  while ((Date.now() - t0) / 1000 < secs - 25) {
    const sc = scs[g % scs.length]; const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e.message).slice(0, 160)));
    await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
    await p.goto('http://localhost:8766/game.html?game=br'); await p.waitForTimeout(1500); await p.evaluate(() => { window.__noAnim = true; });
    await p.selectOption('#hSc', sc); await p.evaluate(() => { for (const id of ['hG', 'hS']) { const e = document.getElementById(id); e.value = '3'; e.dispatchEvent(new Event('change')); } }); await p.click('#hAuto'); await p.waitForTimeout(500);
    let over = false, last = null; const t1 = Date.now(); while (!over && (Date.now() - t0) / 1000 < secs - 10) { await p.waitForTimeout(1000); last = await p.evaluate(() => { const s = window.__getSt(); return s && { over: s.phase === 'over', day: s.day, turn: s.turn }; }); over = last && last.over; }
    log.push({ sc, over, s: Math.round((Date.now() - t1) / 1000), errs: errs.slice(0, 1) }); await p.close(); g++; if (!over) break;
  }
  const state = await (async () => { const p = await ctx.newPage(); await p.goto('http://localhost:8766/game.html?game=br'); const r = await p.evaluate(() => localStorage.getItem('gd42_ai_learn_v1_br')); await p.close(); return r; })();
  require('fs').writeFileSync(dir + '/learn_state.json', state || 'null'); const o = state ? JSON.parse(state) : null;
  console.log(JSON.stringify({ log, games: o && o.games, sets: o && Object.fromEntries(Object.entries(o.sets).map(([k, v]) => [k, { n: v.n, wins: v.wins, b: +v.b.toFixed(2) }])) })); await ctx.close();
})();
