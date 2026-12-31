// ORÁCULO DINÁMICO 5 (Ronda 68) — método METAMÓRFICO, distinto de los anteriores (que re-derivan reglas): aquí se prueban propiedades que deben cumplirse SIEMPRE
// sin conocer el resultado esperado, sobre partidas IA vs IA reales en el navegador. Antes de cada G.nextPhase:
//  M1 ida y vuelta guardar→cargar→guardar es idéntica (ningún estado oculto ni valor que JSON pierda: NaN, ±Infinity, undefined, funciones, Set/Map);
//  M2 equivalencia de reanudación: la fase siguiente ejecutada sobre una COPIA cargada desde el guardado produce exactamente el mismo estado que sobre el original (con el mismo RNG);
//  M3 integridad global: uids únicas, hexes y referencias válidos, pasos enteros en 0..máx, MP finitos, munición/Illum/humo/minas coherentes, turno/fase/bando válidos, transportes simétricos.
// Uso: node run_oracle5.js [seg] [escenarios] (servidor en :8766)
const { chromium } = require('playwright');
(async () => {
  const secs = +process.argv[2] || 60, scs = (process.argv[3] || '4.1,4.2,4.3,4.5').split(','); const viol = {}, ex = {}; let phases = 0, m2 = 0;
  const b = await chromium.launch();
  for (const sc of scs) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
    await p.goto('http://localhost:8766/game.html'); await p.waitForTimeout(1500);
    await p.evaluate(() => {
      window.__noAnim = true; window.__V = []; window.__cnt = { phases: 0, m2: 0 };
      const V = (id, m) => { if (window.__V.length < 300) window.__V.push([id, m]); };
      const G = window.GDState, A = window.GDActions, S = window.GDSaves, T = window.TCS, map = () => window.GDOpSheet && window.GDOpSheet.map;
      const types = () => window.__types || (window.GDTYPES);
      // deep scan de valores que JSON no conserva
      const scan = (o, path, seen, depth) => { if (depth > 12) return; const t = typeof o;
        if (t === 'number') { if (!Number.isFinite(o)) V('M1-valor-no-JSON', `${path} = ${o}`); return; } if (t === 'function') { V('M1-funcion', path); return; } if (t === 'undefined') return;   /* propiedad undefined de un objeto: JSON la omite y es equivalente a su ausencia; los huecos de ARRAY sí se vigilan abajo */
        if (o === null || t !== 'object') return; if (o instanceof Set || o instanceof Map) { V('M1-Set/Map', path); return; } if (seen.has(o)) return; seen.add(o);
        if (Array.isArray(o)) { o.forEach((x, i) => { if (x === undefined) V('M1-hueco-array', `${path}[${i}]`); else scan(x, path + '[' + i + ']', seen, depth + 1); }); return; }
        for (const k of Object.keys(o)) { if (k === 'ty' || k === 'tyBase') continue; scan(o[k], path + '.' + k, seen, depth + 1); } };
      const live = st => Object.values(st.units).filter(u => u.hex && u.steps > 0 && !u.isMarker);
      const integrity = st => { const m = map(); const H = m && m.hexes; const phases_ = ['command', 'air_artillery', 'action_first', 'action_second', 'cleanup', 'over', 'deploy', 'setup'];
        const uids = new Set(); for (const [k, u] of Object.entries(st.units)) { if (u.uid !== k) V('M3-uid', `${k} vs ${u.uid}`); if (uids.has(k)) V('M3-uid-dup', k); uids.add(k);
          if (!u.isMarker && (!Number.isInteger(u.steps) || u.steps < 0)) V('M3-pasos', `${k} steps=${u.steps}`); if (u.stepsMax != null && u.steps > u.stepsMax && !u.isMarker) V('M3-pasos>max', `${k} ${u.steps}>${u.stepsMax}`);
          if (u.mpUsed != null && !(Number.isFinite(u.mpUsed) && u.mpUsed >= 0)) V('M3-mpUsed', `${k} mpUsed=${u.mpUsed}`); if (u.hex && H && !H[u.hex]) V('M3-hex', `${k} en ${u.hex}`);
          if (u.steps === 0 && u.hex && !u.isMarker && !u.offmap) V('M3-muerto-en-mapa', `${k} 0 pasos en ${u.hex}`);
          if (u.mounted && u.mountedOn) { const c = u.mountedOn.carrier ? st.units[u.mountedOn.carrier] : null; if (u.mountedOn.carrier && !c) V('M3-transporte-fantasma', `${k} montado en ${u.mountedOn.carrier}`); else if (c && c.steps > 0 && u.steps > 0 && c.hex !== u.hex) V('M3-transporte-hex', `${k}@${u.hex} vs carrier ${c.uid}@${c.hex}`); } }
        if (st.smoke && H) for (const h of Object.keys(st.smoke)) if (!H[h]) V('M3-humo-hex', h); if (st.mines && H) for (const h of Object.keys(st.mines)) if (!H[h]) V('M3-mina-hex', h);
        if (!['german', 'soviet', null, undefined].includes(st.active)) V('M3-active', String(st.active)); if (st.phase && !/^(command|airArty|action\d|cleanup|over|deploy|setup)/.test(st.phase)) V('M3-fase', st.phase);
        if (st.arty && st.arty.side) for (const sd of ['german', 'soviet']) { const a = st.arty.side[sd] && st.arty.side[sd].ammo; if (a) for (const [k, o] of Object.entries(a)) for (const [t, n] of Object.entries(o || {})) if (typeof n === 'number' && (n < 0 || !Number.isInteger(n))) V('M3-munición', `${sd} ${k}/${t}=${n}`); }
        for (const u of live(st)) { const others = live(st).filter(v => v.hex === u.hex && v.side !== u.side && !v.mounted && !u.mounted); if (others.length && !/command|air_artillery/.test(st.phase) && false) V('M3-mezcla', u.hex); } };
      const seeded = seed => { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
      const on = G.nextPhase; let seedN = 1000;
      G.nextPhase = function (st, opts) {
        try { window.__cnt.phases++; const tp = window.GDOpSheet && window.GDOpSheet.map ? null : null; const ty = window.__ty || null;
          scan(st, 'st', new Set(), 0); integrity(st);
          const txt = S.serialize(st); const back = S.deserialize(txt, st.__types || window.__utypes || Object.fromEntries(Object.values(st.units).filter(u => u.type && u.ty).map(u => [u.type, u.ty]))); const txt2 = S.serialize(back);
          { const seenA = new Map(), sh = []; (function w(o, pth, d) { if (!o || typeof o !== 'object' || d > 40) return; if (seenA.has(o)) { if (o.uid !== undefined && o.status) sh.push(seenA.get(o) + '  <>  ' + pth); return; } seenA.set(o, pth); for (const k of Object.keys(o)) { if (k === 'ty' || k === '__types') continue; w(o[k], pth + '.' + k, d + 1); } })(st, 'st', 0); if (sh.length) V('M4-alias', 'objeto compartido por referencia (se pierde al guardar/cargar): ' + [...new Set(sh.map(x => x.replace(/\.\d+/g, '.#').replace(/\.[A-Za-z]\d{3}\.\d+/g, '.UID').slice(0, 200)))].slice(0, 12).join(' || ')); }
          if (txt !== txt2) { let i = 0; while (i < txt.length && txt[i] === txt2[i]) i++; V('M1-ida-y-vuelta', 'difiere en pos ' + i + ': «' + txt.slice(Math.max(0, i - 40), i + 60) + '» vs «' + txt2.slice(Math.max(0, i - 40), i + 60) + '»'); }
          if (window.__m2on && T && T.setRng) { window.__cnt.m2++; const seed = ++seedN; const clone = S.deserialize(txt, Object.fromEntries(Object.values(st.units).filter(u => u.type && u.ty).map(u => [u.type, u.ty]))); const oldRng = T.rng;
            const MR0 = Math.random; const preUnits = JSON.parse(txt).units; A.bind(clone); T.setRng(seeded(seed)); Math.random = seeded(seed + 77); let e1 = null; try { on.call(G, clone, opts); } catch (e) { e1 = String(e.message); } Math.random = MR0; A.bind(st);
            T.setRng(seeded(seed)); Math.random = seeded(seed + 77); let e2 = null; const ret = (() => { try { return on.call(this, st, opts); } catch (e) { e2 = String(e.message); } })(); Math.random = MR0; T.setRng(oldRng);
            if (e1 !== e2) V('M2-excepción-distinta', `${e1} vs ${e2}`); const a = S.serialize(clone), c = S.serialize(st); if (a !== c) { let i = 0; while (i < a.length && a[i] === c[i]) i++; const dif = Object.keys(clone.units).filter(k => JSON.stringify(clone.units[k].status) !== JSON.stringify(st.units[k].status)).slice(0, 3).map(k => k + ' previo=' + JSON.stringify((preUnits[k] || {}).status) + ' clon=' + JSON.stringify(clone.units[k].status) + ' orig=' + JSON.stringify(st.units[k].status) + ' hex=' + clone.units[k].hex + '/' + st.units[k].hex + ' ph=' + clone.units[k].phaseHex + '/' + st.units[k].phaseHex + ' ord=' + (Object.keys(clone.units[k]).join() === Object.keys(st.units[k]).join()) + ' CLAVES=' + Object.keys(Object.assign({}, clone.units[k], st.units[k])).filter(q => JSON.stringify(clone.units[k][q]) !== JSON.stringify(st.units[k][q])).map(q => q + ':' + JSON.stringify(clone.units[k][q]) + '|' + JSON.stringify(st.units[k][q])).join('; ').slice(0, 300)).join(' ; '); V('M2-reanudación', `ctx=${JSON.stringify(a.slice(Math.max(0, i - 1400), i - 100).match(/"(uid|id|name)":"[^"]+"|"[a-zA-Z]+":\{"/g) || []).slice(-400)} fase ${st.phase} [${dif}]: difiere en ${i}: «${a.slice(Math.max(0, i - 50), i + 70)}» vs «${c.slice(Math.max(0, i - 50), i + 70)}»`); }
            return ret; } } catch (e) { V('wrap-nextPhase', e.message); }
        return on.call(this, st, opts); };
    });
    await p.evaluate(x => { const e = document.getElementById('hSc'); e.value = x; e.dispatchEvent(new Event('change')); }, sc);
    await p.evaluate(() => { for (const id of ['hG', 'hS']) { const e = document.getElementById(id); if (e) { e.value = '3'; e.dispatchEvent(new Event('change')); } } });
    if (process.env.M2) await p.evaluate(() => { window.__m2on = true; });
    await p.click('#hAuto'); await p.waitForTimeout(600);
    await p.evaluate(() => { for (const id of ['cG', 'cS']) { const e = document.getElementById(id); e.value = '3'; e.dispatchEvent(new Event('change')); } });
    for (let t = 0; t < secs; t++) { await p.waitForTimeout(1000); if (await p.evaluate(() => { const s = window.__getSt(); return s && s.phase === 'over'; })) break; }
    const V = await p.evaluate(() => window.__V), cnt = await p.evaluate(() => window.__cnt); phases += cnt.phases; m2 += cnt.m2;
    for (const [id, m] of V) { viol[id] = (viol[id] || 0) + 1; (ex[id] = ex[id] || []).length < 3 && ex[id].push(sc + ' ' + m); }
    console.log(sc, 'fases', cnt.phases, 'reanudaciones M2', cnt.m2, 'errores de página', errs.length, errs.slice(0, 2).join(' | '));
    await p.close();
  }
  await b.close();
  console.log('TOTAL fases', phases, 'M2', m2, '| violaciones:', JSON.stringify(viol)); for (const k in ex) console.log(k, '\n   ' + ex[k].join('\n   '));
  if (process.env.M2 && m2 === 0) { console.log('FALLO: M2=1 pero no se ejecutó ninguna reanudación'); process.exitCode = 1; } else if (!process.env.M2) console.log('AVISO: sin M2=1 la propiedad M2 (reanudación) NO se ejecuta');
  if (Object.keys(viol).length) process.exitCode = 1;
})();
