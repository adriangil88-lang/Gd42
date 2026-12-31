// Oráculo dinámico 3: partidas IA vs IA en el navegador; invariantes del reglamento comprobados con código propio sobre el estado de juego (sin usar funciones del motor):
//  5.1 límites de stacking (30 pasos Infantry/Weapons + 6 Vehicle/Carrier por hex y bando; transportados/remolcados no cuentan) al terminar cada fase;
//  5.2b nunca acaban una fase enemigos en el mismo hex; 10.0 pasos 0..máx (y un destruido no ocupa hex); 17.3 Suppressed y Paralyzed excluyentes;
//  4.1c / 9.1: un Fired no ha movido ni al revés en la misma fase; 24.1 un transportado va en el hex de su Carrier (vivo y del mismo bando);
//  22.0/23.0: tras un Asalto el hex objetivo queda con un solo bando; tras un Overrun no quedan atacantes dentro; 10.0e los pasos nunca aumentan en un ataque;
//  4.0/12.0: Point Fire quita como mucho tantos pasos como el resultado. Uso: node run_oracle3.js [seg] [escenarios] (servidor en :8766)
const { chromium } = require('playwright');
(async () => {
  const secs = +process.argv[2] || 60, scs = (process.argv[3] || '4.1,4.2,4.3,4.5').split(','); const viol = {}, ex = {}; let checks = 0, phases = 0, assaults = 0, points = 0;
  const b = await chromium.launch();
  for (const sc of scs) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
    await p.goto('http://localhost:8766/game.html'); await p.waitForTimeout(1500);
    await p.evaluate(() => {
      window.__noAnim = true; window.__V = []; window.__cnt = { syr: 0, checks: 0, phases: 0, assaults: 0, points: 0 };
      const V = (id, m) => { if (window.__V.length < 400) window.__V.push([id, m]); };
      const live = st => Object.values(st.units).filter(u => u.hex && !u.offmap && u.steps > 0 && !u.isMarker);
      const isVeh = u => u.category === 'vehicle' || u.category === 'carrier';
      const A = window.GDActions;
      const snap = (st, hex) => Object.fromEntries(Object.values(st.units).map(u => [u.uid, [u.steps, u.hex, u.side, !!(u.mounted && u.mountedOn && u.mountedOn.carrier)]]));
      const wrap = (name, fn) => { const o = A[name]; A[name] = function (...a) { const st = a[0], before = snap(st); const r = o.apply(this, a); try { fn(st, a, r, before); } catch (e) { V('wrap-' + name, e.message); } return r; }; };
      for (const nm of ['assault', 'overrun']) wrap(nm, (st, a, r, before) => { window.__cnt.assaults++; const hex = nm === 'assault' ? a[3] : a[3];
        for (const u of Object.values(st.units)) if (before[u.uid] && u.steps > before[u.uid][0]) V('10.0e-pasos-suben', `${nm}: ${u.uid} ${before[u.uid][0]}→${u.steps}`);
        if (nm === 'assault') { const sides = new Set(live(st).filter(u => u.hex === hex && !u.mounted).map(u => u.side)); if (sides.size > 1) V('22.0-un-solo-bando', `hex ${hex} termina con ambos bandos`); }
        else { const ids = a[2] || []; for (const id of ids) { const u = st.units[id]; if (u && u.steps > 0 && u.hex === hex) V('23.0-overrun-sale', `${id} sigue en el hex overrun ${hex}`); } } });
      { const o = A.firePoint; A.firePoint = function (...a) { const st = a[0], map = a[1]; let pre = null; try { const tg0 = st.units[(a[4] || [])[0]]; if (tg0) pre = { tsd: tg0.side, th: a[3], rng: Object.fromEntries((a[2] || []).map(id => { const f = st.units[id]; return [id, f && f.hex ? [A.dist(map, f.hex, a[3]), A.spotRange(st, map, tg0.side, a[3], f)] : null]; })) }; } catch (e) { }
          const r = o.apply(this, a); try { if (pre && r && r.ok) for (const id of (r.firers || [])) { const x = pre.rng[id]; if (x && x[0] > x[1] + 1e-9) V('7.1b-spotting', `PFA de ${id} a ${pre.th} d=${x[0]} > Spotting Range ${x[1]} (estado previo al disparo)`); } } catch (e) { V('wrap-spot', e.message); } return r; }; }
      wrap('firePoint', (st, a, r, before) => { if (!r || !r.ok) return; window.__cnt.points++; const tgt = a[4] || []; let lost = 0; for (const u of Object.values(st.units)) if (before[u.uid] && u.side !== before[u.uid][2]) { } for (const id of tgt) if (before[id] && !before[id][3]) lost += Math.max(0, before[id][0] - st.units[id].steps);
        if (lost > (r.kills || 0) && !(r.vehSyr && r.vehSyr.length && r.vehSyr.some(x => x.r && x.r.destroyed && x.r.destroyed.length || x.r && x.r.mines && x.r.mines.length || x.r && x.r.ow && x.r.ow.length))) V('12.2e-pasos', `Point Fire: quitó ${lost} pasos con resultado de ${r.kills} | killed=${JSON.stringify(r.killed)} tgt=${JSON.stringify(tgt.map(id => [id, before[id] && before[id][0], st.units[id].steps, st.units[id].type]))}vsyr=${JSON.stringify((r.vehSyr || []).map(x => [x.hex, x.uids, x.r && x.r.destroyed, x.r && x.r.mines])).slice(0, 300)} ow=${r.ow ? JSON.stringify(Object.keys(r.ow)) + JSON.stringify((r.ow.log || r.ow.fired || '')).slice(0, 300) : 'no'} turn=${st.turn}`); });
      // los avisos obligatorios (popup + OK) bloquean la partida: se aceptan automáticamente (OK/Aceptar/Continuar o la primera opción de los popups de decisión)
      setInterval(() => { for (const d of document.querySelectorAll('div')) { if (getComputedStyle(d).position !== 'fixed' || d.offsetHeight < 50) continue; const bs = [...d.querySelectorAll('button')].filter(b => b.offsetParent); if (!bs.length) continue;
        const ok = bs.find(b => /^(ok|aceptar|continuar|entendido|siguiente|fin)/i.test(b.innerText.trim())) || bs.find(b => b.id === 'ngF') || (/Overwatch|Asalto|Retirada|decid|Elige|elige/i.test(d.innerText) ? bs[0] : null); if (ok) { ok.click(); break; } } }, 250);
      window.__trace = []; for (const [mod, nm] of [[window.GDActions,'A'],[window.GDStatus,'S']]) for (const k of Object.keys(mod)) if (typeof mod[k] === 'function' && /move|syr|retreat|assault|overrun|exit|board|mount|unload|carry|dismount|load|trail|declare/i.test(k)) { const o = mod[k]; mod[k] = function (...a) { window.__trace.push(nm + '.' + k + ':' + a.filter(x => typeof x === 'string').join(',')); if (window.__trace.length > 400) window.__trace.shift(); return o.apply(this, a); }; }
      { const S0 = window.GDStatus, o = S0.syr; S0.syr = function (st, map, hex, threats, opts = {}) { const stackBefore = Object.values(st.units).filter(u => u.hex === hex && u.steps > 0 && u.side === opts.side).map(u => u.uid), enemyHexes = new Set(Object.values(st.units).filter(u => u.side !== opts.side && u.steps > 0 && u.hex).map(u => u.hex));
          const r = o.apply(this, arguments); window.__cnt.syr = (window.__cnt.syr || 0) + 1;
          try { if (r.to) { const cd = (a, b) => { const A = map.center(a), B = map.center(b); return Math.hypot(A[0] - B[0], A[1] - B[1]) / 94; }; const thr = (threats || []).filter(Boolean); const mv = r.moved.map(id => st.units[id]);
            const fast = mv.length && mv.every(u => u.category === 'vehicle' || u.category === 'carrier' || (u.mounted && u.mountedOn) || u.towed || (/_integ/.test(u.type || '') && u.mode === 'move' && u.moveType === 'vehicle')); /* 17.4c: carried/towed e Integrated Carrier en Vehicle Movement */ const hd = Math.round(cd(hex, r.to));
            if (enemyHexes.has(r.to)) V('17.4c-hex-enemigo', `SYR termina en hex enemigo ${r.to}`);
            if (hd > (fast ? 6 : 3)) V('17.4c-distancia', `SYR avanza ${hd} hexes (máx ${fast ? 6 : 3})`);
            const A2 = window.GDActions, own0 = mv[0], sp = new Set(thr); for (const e of Object.values(st.units)) if (e.side !== opts.side && e.hex && e.steps > 0 && !e.isMarker && !sp.has(e.hex) && stackBefore.length && own0) { const d = cd(hex, e.hex), obs = Object.assign(Object.create(own0), { hex }); if (d <= 12 && A2.canSee(st, map, hex, e.hex) && A2.los(hex, e.hex, map, {}).clear && d <= A2.spotRange(st, map, e.side, e.hex, obs)) sp.add(e.hex); }   // 17.4e: todos los enemigos detectados desde el hex inicial
            if (sp.size && Math.min(...[...sp].map(t => cd(r.to, t))) < Math.min(...[...sp].map(t => cd(hex, t))) - 1e-6) V('17.4e-más-cerca', `SYR acaba más cerca del enemigo spotted (${hex}→${r.to})`);
            if (new Set(mv.map(u => u.hex)).size > 1) V('17.4a-un-stack', 'el stack se separó'); const pl = (r.path || []).length; if (r.path && r.path.length && thr.length) { const C = map.center(hex); let vx = 0, vy = 0; for (const t of thr) { const T = map.center(t), dx = C[0] - T[0], dy = C[1] - T[1], l = Math.hypot(dx, dy); if (l > 1e-6) { vx += dx / l; vy += dy / l; } }
          if (Math.hypot(vx, vy) > 1e-6 && Math.min(...thr.map(t => cd(hex, t))) > 1e-6) { const P = map.center(r.path[0]), ex = P[0] - C[0], ey = P[1] - C[1], ang = Math.acos((ex * vx + ey * vy) / (Math.hypot(ex, ey) * Math.hypot(vx, vy))) * 180 / Math.PI; window.__cnt.syrAng = window.__cnt.syrAng || []; window.__cnt.syrAng.push(Math.round(ang)); if (ang > 121) window.__cnt.syrAngHigh = (window.__cnt.syrAngHigh || 0) + 1; /* informativo: el motor sustituye el hex opuesto si 17.4b (bloqueo) o 17.4d/e (sin retirada válida desde él) lo impiden; la sustitución exacta la demuestra syr_oracle (1198 casos) */ } } if (r.path) { let prev = hex; for (const h of r.path) { if (cd(prev, h) > 1.2) V('17.4c-no-contiguo', `${prev}→${h}`); prev = h; } } const infDied = (r.destroyed || []).some(id => st.units[id] && st.units[id].category !== 'vehicle' && st.units[id].category !== 'carrier' && !st.units[id].mounted); /* 17.4c: el límite lo fija el stack al empezar el SYR; infantería dismontada que muere en la ruta no lo cambia */ if (pl < (fast && !infDied ? 6 : 3) && !['woods', 'buildings', 'village', 'obscured'].includes(map.terrain(r.to))) V('17.4c-corto', `SYR de ${pl} hexes (<${fast ? 6 : 3}) acabando en ${map.terrain(r.to)} (no Protective/Partly) ${hex}→${r.to} fast=${fast} mv=${mv.map(u => u.type).join(',')}`); if (r.to === hex) V('17.4-no-mueve', 'SYR sin moverse');
            for (const u of mv) if (u.steps > 0 && !u.mounted && u.mode !== 'move' && u.mode !== 'fire') V('17.4-modo', u.uid); }
          } catch (e) { V('wrap-syr', e.message); } return r; }; }
      { const A0 = window.GDActions, o = A0.move; A0.move = function (st, map, uid, hex, opts) { const u = st.units[uid], from = u && u.hex, mp0 = u ? (u.mpUsed || 0) : 0, mode0 = u && u.mode, moved0 = u && u.status && u.status.moved; const r = o.apply(this, arguments);
          try { if (r && r.ok !== false && u && from && u.hex && u.hex !== from) { window.__cnt.moves = (window.__cnt.moves || 0) + 1; const cd = (a, b) => { const A = map.center(a), B = map.center(b); return Math.hypot(A[0] - B[0], A[1] - B[1]) / 94; };
            if (Object.values(st.units).some(e => e.side !== u.side && e.steps > 0 && e.hex === u.hex && !e.mounted) && !(opts && opts.assault)) V('20.0g-hex-enemigo', `${uid} entró en ${u.hex} ocupado por el enemigo`);
            if (mode0 !== 'move') V('20.0a-modo', `${uid} movió en modo ${mode0}`); if ((u.mpUsed || 0) > (u.ma || 0) + 1e-9 && !(mp0 === 0 && cd(from, u.hex) < 1.2 && r.path && r.path.length <= 1)) V('20.0c-MA', `${uid} gastó ${u.mpUsed} > MA ${u.ma} (${from}→${u.hex}) imp=${u.imp} mp0=${mp0} mode0=${mode0} impKind=${u.status && u.status.impKind} cost=${r.cost} path=${JSON.stringify(r.path)} turn=${st.turn}`);
            if ((u.status.pfa || 0) > 0 && u.category !== 'vehicle' && u.category !== 'carrier') V('14.1c-PFA-y-mover', `${uid} movió tras hacer PFA`);
            if (st.command !== false && !u.assigned && !u.prelim && u.rally && map.hexes[u.rally] && r.path) {   // 6.3c (Unassigned, sin excepciones)
              const A2 = window.GDActions, d0 = cd(from, u.rally), d1 = cd(u.hex, u.rally);
              if (d0 <= 5 && d1 > 5 + 1e-6) V('6.3c-envelope', `${uid} acaba a ${d1.toFixed(1)} del RP (empezó a ${d0.toFixed(1)} ≤ 5)`);
              if (d0 > 5) { if (d1 > d0 + 1e-6) V('6.3c-más-lejos-RP', `${uid} acaba más lejos del RP`);
                const E = new Set(), obs = h => Object.assign(Object.create(u), { hex: h }); for (const ph of [from].concat(r.path.map(x => x.id || x))) for (const e of Object.values(st.units)) { if (e.side === u.side || !e.hex || e.steps <= 0 || e.isMarker || E.has(e)) continue; const d = cd(ph, e.hex); if (d <= 12 && A2.canSee(st, map, ph, e.hex) && A2.los(ph, e.hex, map, {}).clear && d <= A2.spotRange(st, map, e.side, e.hex, obs(ph))) E.add(e); }
                if (E.size && Math.min(...[...E].map(e => cd(u.hex, e.hex))) < Math.min(...[...E].map(e => cd(from, e.hex))) - 1e-6) V('6.3c-más-cerca-enemigo', `${uid} acaba más cerca del enemigo detectado (${from}→${u.hex})`); } }
            if (u.status.fired || u.status.atSFA) V('20.0a-SFA-previo', `${uid} movió tras SFA`); } } catch (e) { V('wrap-move', e.message); } return r; }; }
      const G = window.GDState;
      const unitChecks = st => { for (const u of Object.values(st.units)) { if (u.isMarker) continue;
          if (u.steps < 0 || u.steps > u.stepsMax) V('10.0-pasos', `${u.uid} steps ${u.steps}/${u.stepsMax}`);
          if (u.steps <= 0 && u.hex && !u.offmap) V('10.0c-destruido-con-hex', u.uid);
          if (u.status && u.status.suppressed && u.status.paralyzed) V('17.3-supp+para', u.uid);
          if (u.mounted && u.mounted !== 'towed' && u.steps > 0 && u.mountedOn) { const c = st.units[u.mountedOn.uid]; if (!c || c.steps <= 0 || c.hex !== u.hex || c.side !== u.side) V('24.1-transportado', `${u.uid} en ${u.hex}, carrier ${c ? c.hex + '/' + c.steps : 'inexistente'} ${u.mountedOn.uid} traza ${window.__trace.filter(t => t.includes(u.uid) || t.includes(u.mountedOn.uid) || !/^A\.(move|trailStep)/.test(t)).slice(-8).join(' < ')} mounted=${JSON.stringify(u.mounted)}`); } } };
      const endOfPhase = st => { const key = st.turn + '|' + st.phase + '|' + (st.active || ''); window.__cnt.phases++; unitChecks(st); const L = live(st); const by = {};
        for (const u of L) { const k = u.hex + '|' + u.side; by[k] = by[k] || { inf: 0, veh: 0, sides: u.side, hex: u.hex }; if (u.mounted) continue; if (isVeh(u)) by[k].veh += u.steps; else if (u.integrated && u.mode === 'move' && !u.mountedOn) by[k].veh += (u.ty && u.ty.defense && u.ty.defense.target_class === 'Area' && u.steps >= 3) ? 2 : 1;   /* 24.2a: Carrier ficticio */ else by[k].inf += u.steps; }
        const hexSides = {}; for (const u of L) { (hexSides[u.hex] = hexSides[u.hex] || new Set()).add(u.side); }
        for (const [h, sd] of Object.entries(hexSides)) if (sd.size > 1 && !L.filter(u => u.hex === h).every(u => u.mounted)) V('5.2b-enemigos-juntos', `${h} al acabar ${key}`);
        for (const o of Object.values(by)) { if (o.inf > 30) V('5.1-stacking-inf', `${o.hex} ${o.sides}: ${o.inf} pasos (${key})`); if (o.veh > 6) V('5.1-stacking-veh', `${o.hex} ${o.sides}: ${o.veh} pasos (${key})`); } };
      const on = G.nextPhase; G.nextPhase = function (st) { try { endOfPhase(st); } catch (e) { V('wrap-nextPhase', e.message); } return on.call(this, st); };
      setInterval(() => { const st = window.__getSt && window.__getSt(); if (st && st.units) { window.__cnt.checks++; try { unitChecks(st); } catch (e) { } } }, 700);
    });
    await p.evaluate(x => { const e = document.getElementById('hSc'); e.value = x; e.dispatchEvent(new Event('change')); }, sc);
    await p.evaluate(() => { for (const id of ['hG', 'hS']) { const e = document.getElementById(id); if (e) { e.value = '3'; e.dispatchEvent(new Event('change')); } } });   // controles de la ventana de inicio: IA para los dos bandos
    await p.click('#hAuto'); await p.waitForTimeout(600);
    await p.evaluate(() => { for (const id of ['cG', 'cS']) { const e = document.getElementById(id); e.value = '3'; e.dispatchEvent(new Event('change')); } });   // al empezar el juego reinicia los selectores a «humano»: se ponen las dos IA después
    for (let t = 0; t < secs; t++) { await p.waitForTimeout(1000); if (await p.evaluate(() => { const s = window.__getSt(); return s && s.phase === 'over'; })) break; }
    if (process.env.DUMP) console.log(await p.evaluate(() => { const st = window.__getSt(); return JSON.stringify([st && st.turn, st && st.phase, st && st.active]) + ' ' + [...document.querySelectorAll('div')].filter(d => getComputedStyle(d).position === 'fixed' && d.offsetHeight > 50).map(d => d.innerText.slice(0, 300) + ' [' + [...d.querySelectorAll('button')].map(b => b.innerText + '#' + b.id).join('|') + ']').join('\n---\n'); }));
    const V = await p.evaluate(() => window.__V), cnt = await p.evaluate(() => window.__cnt); checks += cnt.checks; phases += cnt.phases; assaults += cnt.assaults; points += cnt.points;
    for (const [id, m] of V) { viol[id] = (viol[id] || 0) + 1; (ex[id] = ex[id] || []).length < 3 && ex[id].push(sc + ' ' + m); }
    console.log(sc, 'muestras', cnt.checks, 'fases', cnt.phases, 'asaltos/overruns', cnt.assaults, 'point fires', cnt.points, 'SYR', cnt.syr, 'moves', cnt.moves, 'ang', JSON.stringify((cnt.syrAng || []).reduce((a, x) => (a[x] = (a[x] || 0) + 1, a), {})), errs.length ? 'ERRORES JS ' + errs.slice(0, 2) : ''); await p.close();
  }
  await b.close();
  console.log('TOTAL muestras', checks, 'fases', phases, 'asaltos', assaults, 'point', points, '| violaciones:', JSON.stringify(viol)); for (const k in ex) console.log(k, '\n   ' + ex[k].join('\n   '));
  process.exitCode = Object.keys(viol).length ? 1 : 0;
})();
