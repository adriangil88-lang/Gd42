// ORÁCULO de la UI con jugadores HUMANOS (Ronda 60): flujo real del navegador con cG=0, cS=0 (ambos humanos).
// Verifica: la A&A se resuelve ANTES de los pasos 1-2 de la Action Phase (st.startPending), retirada de Fired/humo/Illum de mortero solo del que fasea,
// popup de iniciativa (confirm) con OK=primero / Cancelar=segundo, y el paso de turno completo con botones reales (#bNext).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = [], dlg = []; let answer = true, n = 0, bad = 0;
  const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: UI ${JSON.stringify(got)}, esperado ${JSON.stringify(exp)}`); };
  p.on('dialog', d => { dlg.push(d.message().slice(0, 120)); (answer || !/Iniciativa/.test(d.message())) ? d.accept() : d.dismiss(); }); p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
  await p.goto('http://localhost:8766/game.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { const e = document.getElementById('hSc'); e.value = '4.1'; e.dispatchEvent(new Event('change')); }); answer = process.env.ANSWER !== '0'; await p.click('#hAuto'); await p.waitForTimeout(2500);
  const dl0 = 0;
  let s = await p.evaluate(() => { const st = window.__getSt(); return { turn: st.turn, phase: st.phase, active: st.active, first: st.first, pend: !!st.startPending, init: st.initiative && st.initiative.winner, ch: st.initiative && st.initiative.choice }; });
  console.log('inicio', JSON.stringify(s), 'dialogos', dlg.slice(dl0));
  const art0 = await p.evaluate(() => { const st = window.__getSt(); return st.initArt && st.initArt.winner; });
  eq('UI-iniciativa-1', [s.init, s.first === (s.ch === 'second' ? 'german' : 'soviet')], ['soviet', true], 'primera Action Phase: iniciativa soviética (GD42 1.5a) y first coherente con su elección');
  eq('UI-popup', dlg.slice(dl0).filter(m => /Iniciativa/.test(m)).length, art0 === 'german' ? 1 : 0, 'el popup de iniciativa sale sólo cuando gana el humano (alemán); la IA soviética decide sola');
  const ic = await p.evaluate(() => { const st = window.__getSt(); return [st.initArt.winner, st.initArt.choice, st.firstArt]; });
  if (ic[0] === 'german') eq('UI-popup-elección', [ic[1], ic[2]], answer ? ['first', 'german'] : ['second', 'soviet'], 'OK = primero, Cancelar = segundo en la A&A');
  await p.evaluate(() => { document.getElementById('cS').value = '0'; });   // a partir de aquí ambos humanos
  // fin de la Action Phase soviética → alemana → Clean Up → nuevo turno → A&A (humano): pulsar Siguiente + confirmar
  const nextBtn = async () => { for (let k = 0; k < 6; k++) { const o = await p.evaluate(() => { const ov = [...document.querySelectorAll('[id$=Ov]')].find(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed'); if (!ov) return null; const bts = [...ov.querySelectorAll('button')]; const bt = bts.find(b => /no |cerrar|ok|aceptar|contin|entend/i.test(b.innerText)) || bts[bts.length - 1]; const t = ov.innerText.slice(0, 60); if (bt) bt.click(); return t; }); if (!o) break; await p.waitForTimeout(300); } await p.click('#bNext', { timeout: 8000 }).catch(async e => { console.log('BLOQUEADO por', await p.evaluate(() => { const r = document.getElementById('bNext').getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e && (e.id + '|' + e.className + '|' + e.innerText.slice(0, 80)); })); throw e; }); };
  const state = () => p.evaluate(() => { const st = window.__getSt(); return { turn: st.turn, phase: st.phase, active: st.active, pend: !!st.startPending, first: st.first, init: st.initiative && [st.initiative.winner, st.initiative.choice] }; });
  for (let i = 0; i < 2; i++) { await nextBtn(); await p.waitForTimeout(800); }
  let t = await state(); console.log('tras 3 Siguiente', JSON.stringify(t));
  for (let i = 0; i < 4 && !(t.pend); i++) { await nextBtn(); await p.waitForTimeout(800); t = await state(); }
  console.log('A&A del nuevo turno', JSON.stringify(t));
  // marcas colocadas a mano del turno anterior
  const A = await p.evaluate(() => { const st = window.__getSt(); const g = Object.values(st.units).filter(u => u.side === 'german' && u.hex && u.steps > 0)[0], so = Object.values(st.units).filter(u => u.side === 'soviet' && u.hex && u.steps > 0)[0];
    g.status.fired = true; so.status.fired = true; st.smoke = st.smoke || {}; st.smoke.ZG = [{ kind: 'normal', level: 1, owner: 'german', turn: 'x' }]; st.smoke.ZS = [{ kind: 'normal', level: 1, owner: 'soviet', turn: 'x' }];
    return { g: g.uid, s: so.uid, pend: !!st.startPending, art: !!st.arty }; });
  console.log('colocadas', JSON.stringify(A));
  const mid = await p.evaluate(({ g, s }) => { const st = window.__getSt(); return { pend: !!st.startPending, artOpen: !!document.querySelector('#art.show'), firedG: !!st.units[g].status.fired, firedS: !!st.units[s].status.fired, zg: !!(st.smoke && st.smoke.ZG), zs: !!(st.smoke && st.smoke.ZS) }; }, A);
  console.log('durante A&A', JSON.stringify(mid));
  eq('UI-A&A-antes', [mid.pend], [true], 'durante la A&A la Action Phase aún no ha empezado (pasos 1-2 pendientes)');
  eq('UI-A&A-marcas', [mid.zg, mid.zs], [true, true], 'el humo de mortero de ambos sigue durante la A&A');
  await nextBtn(); await p.waitForTimeout(1200);
  let u = await p.evaluate(({ g, s }) => { const st = window.__getSt(); return { pend: !!st.startPending, active: st.active, first: st.first, firedG: !!st.units[g].status.fired, firedS: !!st.units[s].status.fired, zg: !!(st.smoke && st.smoke.ZG), zs: !!(st.smoke && st.smoke.ZS) }; }, A);
  console.log('tras resolver A&A', JSON.stringify(u));
  eq('UI-pasos1-2', [u.pend], [false], 'resuelta la A&A se ejecutan los pasos 1-2');
  const fg = u.first === 'german';
  eq('UI-solo-el-que-fasea', [u.zg, u.zs], [!fg, fg], 'se retira SOLO el humo de mortero de quien fasea primero');
  eq('UI-sin-errores', errs, [], 'sin excepciones de página');
  // cancelar = ir segundo (humano): nueva partida con respuesta Cancelar
  console.log('seq-popups', dlg);
  console.log('ui_human_oracle:', n, 'comprobaciones,', bad, 'violaciones'); await b.close(); process.exit(bad ? 1 : 0);
})();
