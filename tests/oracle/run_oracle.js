// Auditoría con oráculo: juega IA vs IA en el navegador, captura cada Fuego de Área del motor y lo contrasta con area_oracle.js.
// Uso: node run_oracle.js [segundos por escenario] [escenarios separados por coma]   (requiere servidor en :8765)
const { chromium } = require('playwright'), { expectArea } = require('./area_oracle.js'), { expectMorale } = require('./morale_oracle.js'), T = require('../../web/assets/tables.json');
(async () => {
  const secs = +process.argv[2] || 60, scs = (process.argv[3] || '4.1,4.2,4.3,4.5,4.6').split(','), viol = {}, ex = {}; let total = 0, totalM = 0;
  const b = await chromium.launch();
  for (const sc of scs) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
    await p.goto('http://localhost:8766/game.html'); await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__noAnim = true; window.__fa = []; window.__mc = []; { const M = window.MORALE, om = M.check; M.check = (u, bm, fl, roll) => { const r = om(u, bm, fl, roll); window.__mc.push(JSON.parse(JSON.stringify({ u, bm, fl: fl || {}, roll: r.roll, v: r.value, res: r.result }))); return r; }; } const F = window.FIRE, o = F.area; F.area = (f, t, m, roll) => { const r = o(f, t, m, roll); window.__fa.push(JSON.parse(JSON.stringify({ f, t, m: m || {}, to: (m || {}).terrainOverride, r }))); return r; }; hG.value = '3'; hS.value = '3'; });
    await p.evaluate(x => { const e = document.getElementById('hSc'); e.value = x; e.dispatchEvent(new Event('change')); }, sc);
    await p.click('#hAuto'); await p.waitForTimeout(600); await p.evaluate(() => { for (const id of ['cG', 'cS']) { const e = document.getElementById(id); e.value = '3'; e.dispatchEvent(new Event('change')); } });
    let n = 0; for (let t = 0; t < secs; t++) { await p.waitForTimeout(1000); if (await p.evaluate(() => { const s = window.__getSt(); return s && s.phase === 'over'; })) break; }
    const log = await p.evaluate(() => window.__fa); n = log.length; total += n; const mlog = await p.evaluate(() => window.__mc); totalM += mlog.length;
    for (const L of mlog) { const e = expectMorale(T, { units: L.u, bm: L.bm, flags: L.fl, roll: L.roll }); const bad = []; if (e.unknownFlag) bad.push('MOR-VALUE bandera sin fila en la tabla: ' + e.unknownFlag); else { if (e.value !== L.v) bad.push('MOR-VALUE valor motor ' + L.v + ' ≠ oráculo ' + e.value); if (e.result !== L.res) bad.push('MOR-ROLL resultado motor ' + L.res + ' ≠ oráculo ' + e.result); } for (const m of bad) { const id = m.split(' ')[0]; viol[id] = (viol[id] || 0) + 1; (ex[id] = ex[id] || []).length < 2 && ex[id].push(sc + ' ' + m + ' ' + JSON.stringify({ u: L.u, bm: L.bm, fl: L.fl })); } }
    for (const L of log) {
      const e = expectArea(T, { firers: L.f, target: L.t, mods: L.m, terrainOverride: L.to, roll: L.r.roll });
      const got = { strength: L.r.strength, col: L.r.colLabel, result: L.r.result };
      const bad = []; if (got.strength !== e.strength) bad.push('ROUND/INF-BONUS fuerza motor ' + got.strength + ' ≠ oráculo ' + e.strength);
      if (e.left) { if (got.result !== 'No Effect') bad.push('AREA-LEFT: columna ' + e.rawCol + ' (<0) debe ser Sin efecto; motor dio ' + got.result); }
      else { if (got.col !== e.colLabel) bad.push('columna final motor ' + got.col + ' ≠ oráculo ' + e.colLabel); if (got.result !== e.result) bad.push('resultado motor ' + got.result + ' ≠ oráculo ' + e.result); }
      for (const m of bad) { const id = m.split(/[ :]/)[0]; viol[id] = (viol[id] || 0) + 1; (ex[id] = ex[id] || []).length < 2 && ex[id].push(sc + ' ' + m + ' ' + JSON.stringify({ f: L.f, t: L.t, m: L.m })); }
    }
    console.log(sc, 'fuegos de área auditados:', n, errs.length ? 'ERRORES JS ' + errs.slice(0, 2) : ''); await p.close();
  }
  await b.close();
  console.log('TOTAL auditados: fuegos de área', total, '· pruebas de moral', totalM, '| violaciones:', JSON.stringify(viol)); for (const k in ex) console.log(k, ex[k].join('\n   '));
  process.exitCode = Object.keys(viol).length ? 1 : 0;
})();
