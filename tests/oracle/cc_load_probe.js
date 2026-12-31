const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 800 } });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + (e.stack||e.message).slice(0, 500))); p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)); });
  p.on('requestfailed', r => errs.push('REQFAIL ' + r.url().slice(-60)));
  p.on('response', r => { if (r.status() >= 400) errs.push('HTTP' + r.status() + ' ' + r.url().slice(-70)); });
  await p.goto('http://localhost:8766/game.html?game=cc'); await p.waitForTimeout(6000);
  console.log('gameId', await p.evaluate(() => window.__gameId), 'AP', await p.evaluate(() => window.__AP));
  console.log(errs.slice(0, 15)); await p.screenshot({ path: '/tmp/cc_load.png' }); await b.close();
})();
