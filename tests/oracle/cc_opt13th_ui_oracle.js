// ORÁCULO R136 de la UI (CC 5.8, regla OPCIONAL «Si ambos jugadores están de acuerdo, el jugador canadiense recibe el 13th Field Regiment RCA al comienzo del escenario»):
// humano vs humano: popup (confirm) a CADA bando humano; sólo con los dos «Aceptar» el 13th y su munición están desde el primer turno; un «Cancelar» (de cualquiera) lo deja a las 1640; en otros escenarios no sale el popup.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); let n = 0, bad = 0;
  const eq = (r, got, exp) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) { bad++; console.log('VIOL', r, 'UI', JSON.stringify(got), 'esperado', JSON.stringify(exp)); } };
  const run = async (sc, answers) => { const p = await b.newPage({ viewport: { width: 1280, height: 800 } }), msgs = []; let k = 0;
    p.on('dialog', d => { msgs.push(d.message()); const a = /13th Field Regiment/.test(d.message()) ? answers[k++] : true; (a === undefined || a) ? d.accept() : d.dismiss(); });   // los demás popups (Op Sheets iniciales…) se aceptan p.on('pageerror', e => msgs.push('ERR ' + e));
    await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
    await p.goto('http://localhost:8766/game.html?game=cc'); await p.waitForTimeout(1500);
    await p.evaluate(sc => { const e = document.getElementById('hSc'); e.value = sc; e.dispatchEvent(new Event('change')); document.getElementById('hG').value = '0'; document.getElementById('hS').value = '0'; }, sc);
    await p.click('#hAuto'); await p.waitForTimeout(2500);
    for (let i = 0; i < 20; i++) { const ov = await p.evaluate(() => { const o = document.getElementById('lsOv'); if (!o) return false; const sp = document.getElementById('lsSp'); if (sp) sp.click(); document.getElementById('lsOk').click(); return true; }); if (!ov) break; await p.waitForTimeout(200); }
    await p.waitForTimeout(1500);
    const r = await p.evaluate(() => { const s = window.__getSt(); return s && s.arty ? { opt: !!s.opt13th, bats: Object.keys(s.arty.side.soviet.bats), he: (s.arty.side.soviet.ammo['105mm'] || {}).HE || 0, pending: !!(s.arty.pending && !s.arty.pending.done) } : null; });
    if (!r) console.log('DEBUG msgs', JSON.stringify(msgs).slice(0, 900));
    const pop = msgs.filter(m => /13th Field Regiment/.test(m)); await p.close(); return { r, pop }; };
  const sc58 = '5.8';
  let x = await run(sc58, [true, true]); eq('5.8 ambos aceptan: 2 popups (alemán y canadiense)', x.pop.length, 2); eq('5.8 ambos aceptan: opción activa, 13th desde el inicio con 55 HE', [x.r.opt, x.r.bats, x.r.he, x.r.pending], [true, ['13th Field Regt RCA'], 55, false]);
  eq('popup 1 = alemán; popup 2 = canadiense', [/Jugador alemán/.test(x.pop[0]), /Jugador canadiense/.test(x.pop[1])], [true, true]);
  x = await run(sc58, [false]); eq('5.8 el alemán cancela: sólo 1 popup y nada al inicio (llega a las 1640)', [x.pop.length, x.r.opt, x.r.bats, x.r.pending], [1, false, [], true]);
  x = await run(sc58, [true, false]); eq('5.8 el canadiense cancela: 2 popups y nada al inicio', [x.pop.length, x.r.opt, x.r.bats, x.r.pending], [2, false, [], true]);
  x = await run('5.7', [true, true]); eq('5.7: sin popup de la regla opcional', x.pop.length, 0);
  console.log('cc_opt13th_ui_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); await b.close(); process.exit(bad ? 1 : 0);
})();
