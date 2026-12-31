// ORÁCULO R142 de la UI (CC, fuego pre-anotado de ambos bandos): el panel «GD'42/acciones» (bGd) de CADA bando muestra el estado del pre-anotado del escenario
// (5.3 canadiense y 5.6 alemán «permitido al comienzo»; resto «ninguno») y el formulario (unidad, inicio, duración, HE/Humo, Fast, Continuous) sólo con artillería sin plan; sin errores de página.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let n = 0, bad = 0; const eq = (r, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; console.log('VIOL', r, 'UI', JSON.stringify(g), 'esperado', JSON.stringify(e)); } };
  const run = async sc => { const p = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
    await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
    await p.goto('http://localhost:8766/game.html?game=cc'); await p.waitForTimeout(1500);
    await p.evaluate(sc => { const e = document.getElementById('hSc'); e.value = sc; e.dispatchEvent(new Event('change')); document.getElementById('hG').value = '0'; document.getElementById('hS').value = '0'; }, sc);
    await p.click('#hAuto'); await p.waitForTimeout(2500);
    for (let i = 0; i < 20; i++) { const ov = await p.evaluate(() => { const o = document.getElementById('lsOv'); if (!o) return false; const sp = document.getElementById('lsSp'); if (sp) sp.click(); document.getElementById('lsOk').click(); return true; }); if (!ov) break; await p.waitForTimeout(300); }
    await p.waitForTimeout(1500); const out = {};
    for (const side of ['german', 'soviet']) { await p.evaluate(s => { const e = document.getElementById('pl'); e.value = s; e.dispatchEvent(new Event('change')); }, side); await p.click('#bGd'); await p.waitForTimeout(300);
      out[side] = await p.evaluate(() => { const o = document.getElementById('ops'); const t = o ? o.innerText : ''; return { head: /Fuego pre-anotado \(CC 1\.2\.b\): ([^\n]*)/.exec(t) ? /Fuego pre-anotado \(CC 1\.2\.b\): ([^\n]*)/.exec(t)[1] : null, form: !!document.getElementById('pbBat'), type: !!document.getElementById('pbType'), old: /Barrages preplaneados \(3\.1e\)/.test(t) }; }); await p.evaluate(() => { const c = document.getElementById('gdClose'); if (c) c.click(); }); }
    await p.close(); return { out, errs }; };
  for (const [sc, perm] of [['5.3', 'soviet'], ['5.6', 'german'], ['5.1', null]]) { const x = await run(sc);
    for (const side of ['german', 'soviet']) { const h = x.out[side]; eq(sc + ' ' + side + ' encabezado', /permitido al comienzo/.test(h.head || '') ? 'permitido' : /ninguno al comienzo/.test(h.head || '') ? 'ninguno' : String(h.head), side === perm ? 'permitido' : 'ninguno'); eq(sc + ' ' + side + ' formulario con HE/Humo y sin el texto de GD42', [h.form, h.type, h.old], [true, true, false]); }
    eq(sc + ' sin errores de página', x.errs, []); }
  console.log('LEDGER PU: la selección del hex objetivo con el ratón reutiliza planTap (probado en GD\'42); aquí se verifica el panel por bando.');
  console.log('cc_prereg_ui_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); await b.close(); process.exit(bad ? 1 : 0);
})();
