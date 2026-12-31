// ORÁCULO de la UI de Consolidación (GD'42 1.3, Ronda 112): en el navegador real el humano ve un popup en su Command Phase, elige nº de pasos y origen/destino; sin botón automático.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 800 } }); let n = 0, bad = 0;
  const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: UI ${JSON.stringify(got)}, esperado ${JSON.stringify(exp)}`); };
  p.on('dialog', d => d.accept()); const errs = []; p.on('pageerror', e => errs.push(String(e)));
  await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
  await p.goto('http://localhost:8766/game.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { const e = document.getElementById('hSc'); e.value = '4.1'; e.dispatchEvent(new Event('change')); }); await p.click('#hAuto'); await p.waitForTimeout(2500);
  await p.evaluate(() => { document.getElementById('cG').value = '0'; document.getElementById('cS').value = '0'; });
  const setup = await p.evaluate(() => { const st = window.__getSt(); const us = Object.values(st.units).filter(u => u.side === 'german' && u.category === 'infantry' && u.hex && u.battalion && u.steps > 0);
    const a = us[0], bb = us.find(u => u !== a && u.battalion === a.battalion && u.type === a.type); if (!bb) return null; a.steps = 1; bb.steps = 2; bb.hex = a.hex; a.stepsMax = Math.max(a.stepsMax, 5); bb.stepsMax = Math.max(bb.stepsMax, 5); a.status = {}; bb.status = {};
    st.turn = '2200'; st.phase = 'command'; st.pendingConsol = [{ side: 'german', turn: '2200' }]; return { a: a.uid, b: bb.uid }; });
  eq('UI-setup', !!setup, true, 'hay dos unidades alemanas del mismo batallón y tipo');
  if (setup) {
    eq('UI-sin-botón', await p.evaluate(() => !document.getElementById('gdCons')), true, 'ya no existe el botón de consolidación automática');
    const r = await p.evaluate(() => { const ok = window.__consNext(); const ov = document.getElementById('csOv'); return { ok, has: !!ov, rows: ov ? ov.querySelectorAll('#csList select').length : 0, txt: ov ? ov.textContent : '' }; });
    eq('UI-popup', [r.ok, r.has, r.rows > 0, /1\.3/.test(r.txt), /Battalion Morale/.test(r.txt)], [true, true, true, true, true], 'se abre el popup con filas elegibles y la regla citada');
    const r2 = await p.evaluate((s) => { const st = window.__getSt(); const rows = [...document.querySelectorAll('#csList > div')]; const row = rows.find(d => d.textContent.includes(st.units[s.a].name) && d.textContent.indexOf(st.units[s.a].name) < d.textContent.indexOf('→')); if (!row) return { no: 1 }; row.querySelector('button').click(); return { a: st.units[s.a].steps, b: st.units[s.b].steps, hex: st.units[s.a].hex }; }, setup);
    eq('UI-pasar', [r2.a, r2.b, r2.hex], [0, 3, null], 'el humano elige pasar el paso: a eliminada (sin Battalion Morale), b con 3');
    const r3 = await p.evaluate(() => { document.getElementById('csOk').click(); const st = window.__getSt(); return { ov: !!document.getElementById('csOv'), pend: (st.pendingConsol || []).length }; });
    eq('UI-terminar', [r3.ov, r3.pend], [false, 0], 'Terminar cierra el popup y limpia la decisión pendiente');
  }
  // ---- Nieve (GD'42 1.1, Ronda 113): la tirada automática se anuncia con popup + OK y el HUD muestra la nieve
  { const pre = await p.evaluate(() => { const o = document.getElementById('snOk'); const had = !!o; if (o) o.click(); return had; }); eq('UI-nieve-inicio', pre, true, 'al empezar la partida (humanos) la tirada de la primera hora se anuncia con popup');
  { const r = await p.evaluate(() => { const st = window.__getSt(); st.snow = true; st.snowLog = { day: '29 Nov', turn: '0800', roll: 11, number: 9, snow: true }; st.pendingSnow = { turn: '0800', day: '29 Nov' }; const ok = window.__snowNext(); const ov = document.getElementById('snOv'); return { ok, has: !!ov, txt: ov ? ov.textContent : '', hud: document.body.textContent.includes('NIEVE') }; });
    eq('UI-nieve-popup', [r.ok, r.has, /= 11/.test(r.txt), /9\+/.test(r.txt), /NIEVE/.test(r.txt), /visibilidad máxima 3/.test(r.txt)], [true, true, true, true, true, true], 'popup con tirada, número y efectos');
    const r2 = await p.evaluate(() => { document.getElementById('snOk').click(); return { ov: !!document.getElementById('snOv'), pend: !!window.__getSt().pendingSnow }; }); eq('UI-nieve-OK', [r2.ov, r2.pend], [false, false], 'OK cierra y limpia');
    const r3 = await p.evaluate(() => { const st = window.__getSt(); st.snow = false; st.snowLog = { day: '29 Nov', turn: '0900', roll: 4, number: 9, snow: false }; st.pendingSnow = { turn: '0900', day: '29 Nov' }; window.__snowNext(); const t = (document.getElementById('snTxt') || {}).textContent || ''; const o = document.getElementById('snOk'); if (o) o.click(); return t; }); eq('UI-nieve-despejado', /Sin nieve esta hora/.test(r3), true, 'también se anuncia la hora sin nieve'); } }
  eq('UI-errores', errs, [], 'sin errores de página');
  console.log(`ui_consol_oracle: ${n} comprobaciones, ${bad} violaciones`); await b.close(); process.exit(bad ? 1 : 0);
})();
