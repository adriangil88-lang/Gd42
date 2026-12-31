// Oráculo dinámico 2: durante partidas IA vs IA en el navegador intercepta ajuste de artillería, columna, AT Rolls y Sorties aéreas
// y los contrasta con las tablas impresas (printed_tables.js / fórmulas del texto). Uso: node run_oracle2.js [seg] [escenarios,coma] (servidor :8765)
const { chromium } = require('playwright'), { expectAdj } = require('./printed_tables.js');
(async () => {
  const secs = +process.argv[2] || 60, scs = (process.argv[3] || '4.1,4.2,4.3,4.5').split(','), viol = {}, ex = {}, cnt = { adj: 0, col: 0, at: 0, air: 0 };
  const b = await chromium.launch();
  for (const sc of scs) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
    await p.goto('http://localhost:8766/game.html'); await p.waitForTimeout(1500);
    await p.evaluate(() => {
      window.__noAnim = true; document.getElementById('hG').value = '3'; document.getElementById('hS').value = '3'; window.__L = { adj: [], col: [], at: [], air: [], ow: [], as: [], air2: [], cb: [], cmd: [] }; window.__owctx = [];
      const R = window.ARTY, oa = R.adjust; R.adjust = (c, r) => { const x = oa(c, r); window.__L.adj.push({ c, r: x.roll, res: x.result }); return x; };
      const oc = R.column; R.column = a => { const x = oc(a); const st = window.__getSt(); window.__L.col.push({ a: JSON.parse(JSON.stringify(a)), x, snow: !!(st && st.snow) }); return x; };
      const Q = window.ATROLL, oq = Q.roll; Q.roll = (t, h, f, raw) => { const x = oq(t, h, f, raw); window.__L.at.push({ t, h: !!h, f: JSON.parse(JSON.stringify(f || {})), x }); return x; };
      const Y = window.GDAir, oy = Y.resolve; Y.resolve = (...a) => {
        try { const [st0, map0, types0] = a; if (st0.air && window.__rr == null) { window.__rr = 0; const cl = JSON.parse(JSON.stringify(st0)); const hs = []; const uh = Object.values(cl.units).filter(u => u.hex && u.steps > 0).map(u => u.hex); for (let i = 0; i < 12; i++) hs.push(uh.length && i % 3 ? uh[Math.floor(Math.random() * uh.length)] : Object.keys(map0.hexes)[Math.floor(Math.random() * 6430)]);
          cl.air.sorties = hs.map((h, i) => ({ side: i % 2 ? 'german' : 'soviet', type: i % 2 ? 'Ju-87' : 'IL-2', hex: h, mode: 'area', state: 'placed' })); const snap = hs.map(h => ({ hex: h, ter: map0.hexes[h][2], roads: (map0.hexes[h][4] || []).length, units: Object.values(cl.units).filter(u => u.hex === h && u.steps > 0 && !u.isMarker && !u.offmap).map(u => ({ cat: u.category, carrier: !!u.carrier, mode: u.mode })), smoke: !!window.GDSmoke.hasSmoke(cl, h, map0), zone: !!(cl.arty && (cl.arty.cont || []).some(c => c.hex === h)) }));
          const rolls = hs.map(() => 1 + Math.floor(Math.random() * 6)); const rep2 = oy(cl, map0, types0, { noAA: true, rolls: rolls.slice() }); window.__L.air2.push({ snap, rolls, rep: JSON.parse(JSON.stringify(rep2)) }); window.__rr = null; } } catch (e) { window.__rr = null; window.__L.air2.push({ err: String(e) }); }
        try { const [st0, map0] = a; if (window.__cb == null) { window.__cb = 1; const G2 = window.GDActions; const hexes = {}; for (const u of Object.values(st0.units)) if (u.hex && u.steps > 0 && !u.isMarker && !u.offmap) (hexes[u.hex] = hexes[u.hex] || []).push(u);
          const tries = []; for (const h in hexes) { const us = hexes[h]; const sd = us[0].side; if (us.some(u => u.side !== sd)) continue; for (const n of map0.neighbors(h)) { const en = hexes[n.id]; if (en && en[0].side !== sd) tries.push({ from: h, to: n.id, side: sd }); } }
          for (let k = 0; k < 14 && tries.length; k++) { const t = tries[Math.floor(Math.random() * tries.length)]; const kind = k % 2 ? 'overrun' : 'assault'; const cl = JSON.parse(JSON.stringify(st0)); G2.bind(cl);
            const att = Object.values(cl.units).filter(u => u.hex === t.from && u.steps > 0 && !u.isMarker && !u.offmap); att.forEach(u => { u.mode = 'move'; u.mpUsed = 0; if (u.status) { u.status.moved = false; u.status.assaulted = false; } u.phaseHex = u.hex; });
            const exits = map0.neighbors(t.to).map(x => x.id).filter(x => x !== t.from && !Object.values(cl.units).some(u => u.hex === x && u.steps > 0 && u.side !== t.side && !u.isMarker)); const ex = exits[0];
            const before = { att: att.map(u => ({ uid: u.uid, steps: u.steps, cat: u.category, carrier: !!u.carrier, mounted: !!u.mounted, group: u.group, par: !!u.status.paralyzed })), def: Object.values(cl.units).filter(u => u.hex === t.to && u.side !== t.side && u.steps > 0 && !u.isMarker).map(u => ({ uid: u.uid, steps: u.steps })) };
            let r = null, err = null; const stepsBefore = {}; for (const u of Object.values(cl.units)) stepsBefore[u.uid] = u.steps;
            try { r = kind === 'assault' ? G2.assault(cl, map0, att.map(u => u.uid), t.to, {}) : (ex ? G2.overrun(cl, map0, att.map(u => u.uid), t.to, ex, {}) : null); } catch (e) { err = String(e && e.stack || e).slice(0, 300); }
            const mixed = []; const by = {}; for (const u of Object.values(cl.units)) if (u.hex && u.steps > 0 && !u.isMarker && !u.offmap) (by[u.hex] = by[u.hex] || new Set()).add(u.side); for (const h in by) if (by[h].size > 1) mixed.push(h);
            const grew = Object.values(cl.units).filter(u => u.steps > stepsBefore[u.uid]).map(u => u.uid);
            window.__L.cb.push({ kind, t, ex, before, ok: !!(r && r.ok), outcome: r && r.outcome, exited: (r && r.exited) || [], defLeft: Object.values(cl.units).filter(u => u.hex === t.to && u.side !== t.side && u.steps > 0 && !u.isMarker).length, why: r && r.why, err, mixed, grew, attAfter: att.map(u => ({ uid: u.uid, hex: u.hex, steps: u.steps })) }); }
          G2.bind(st0); window.__cb = null; } } catch (e) { window.__cb = null; window.__L.cb.push({ err: String(e).slice(0, 200) }); }
        const rep = oy(...a); for (const r of rep) if (r.roll != null) window.__L.air.push(JSON.parse(JSON.stringify(r))); return rep; };
      const G = window.GDActions, oo = G.owCycle, of = G.fireArea;
      G.owCycle = (st, map, trigSide, trigHex, kind, opts) => { window.__owctx.push({ trigSide, trigHex, kind }); try { return oo(st, map, trigSide, trigHex, kind, opts); } finally { window.__owctx.pop(); } };
      G.fireArea = (st, map, ids, hex, opts) => { const ctx = window.__owctx[window.__owctx.length - 1]; const o = opts && opts.overwatch && ctx ? { ctx, hex, ids: ids.slice(), before: ids.map(i => { const u = st.units[i]; return { uid: i, side: u.side, hex: u.hex, mode: u.mode, steps: u.steps, sup: !!u.status.suppressed, par: !!u.status.paralyzed, fired: !!u.status.fired, group: u.group, range: u.ty && u.ty.fire && u.ty.fire.range, name: u.ty && u.ty.name }; }) } : null; const r = of(st, map, ids, hex, opts); if (o) { o.after = ids.map(i => !!st.units[i].status.fired); const adj = {}; for (const id of Object.keys(map.hexes)) adj[id] = 0; o.dist = {}; for (const b of o.before) o.dist[b.uid] = window.__hexDist(map, b.hex, hex); o.ok = !!(r && r.ok); window.__L.ow.push(o); } return r; };
      const snap = (st, ids) => ids.map(i => { const u = st.units[i]; return u && { uid: i, side: u.side, hex: u.hex, mode: u.mode, steps: u.steps, cat: u.category, group: u.group, assigned: u.assigned, name: u.ty && u.ty.name }; }).filter(Boolean);
      for (const nm of ['assault', 'overrun']) { const oa = G[nm]; G[nm] = (st, map, uids, hex, opts) => { const before = snap(st, uids), sc = !!st.command; const pre = uids.map(i => !!(st.units[i] && st.units[i].status.assaulted)); const r = oa(st, map, uids, hex, opts); const took = uids.map((i, k) => !pre[k] && !!(st.units[i] && st.units[i].status.assaulted)); before.forEach((b, k) => { b.took = took[k]; }); const sides = {}; for (const u of Object.values(st.units)) if (u.hex === hex && u.steps > 0 && !u.isMarker) sides[u.side] = (sides[u.side] || 0) + 1; window.__L.as.push({ nm, before, hex, cmd: sc, ok: !!(r && r.ok), sides, dist: before.map(b => window.__hexDist(map, b.hex, hex)) }); return r; }; }
      { const OPS = window.GDOpSheet, oc2 = OPS.commandPhase; OPS.commandPhase = (st, side, want, rng) => { const night = window.CLOCK.kind(st.turn) === 'Night';
          const pre = OPS.sheets(st, side).filter(s => s.state === 'open' && !s.implemented).map(s => ({ id: s.id, type: s.type, w: s.weighted, units: s.units.map(id => { const u = st.units[id]; return u && { assigned: !!u.assigned, prelim: !!u.prelim, fired: !!u.firedLast, veh: u.category === 'vehicle' && !u.carrier, alive: u.steps > 0 }; }).filter(Boolean) }));
          const rep = oc2(st, side, want, rng); window.__L.cmd.push({ side, night, pre, rep: JSON.parse(JSON.stringify(rep)), post: OPS.sheets(st, side).map(s => ({ id: s.id, w: s.weighted, impl: s.implemented, size: s.size })) }); return rep; }; }
      window.__hexDist = (map, a, b) => { if (a === b) return 0; const cu = id => { const c = map.hexes[id], q = Math.round(c[0] / 81.358); return [q, Math.round(c[1] / 93.96 - q * 0.5)]; }; const p = cu(a), q = cu(b), dq = p[0] - q[0], dr = p[1] - q[1]; return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2; };   // distancia por geometría del tablero (el BFS de adyacencia no sirve entre hojas del mapa)
    });
    await p.evaluate(x => { const e = document.getElementById('hSc'); e.value = x; e.dispatchEvent(new Event('change')); }, sc);
    await p.click('#hAuto'); await p.waitForTimeout(600); await p.evaluate(() => { for (const id of ['cG', 'cS']) { const e = document.getElementById(id); e.value = '3'; e.dispatchEvent(new Event('change')); } });
    for (let t = 0; t < secs; t++) { await p.waitForTimeout(1000); if (await p.evaluate(() => { const s = window.__getSt(); return s && s.phase === 'over'; })) break; }
    const L = await p.evaluate(() => window.__L);
    const bad = (id, m) => { viol[id] = (viol[id] || 0) + 1; (ex[id] = ex[id] || []).length < 2 && ex[id].push(sc + ' ' + m); };
    for (const e of L.adj) { cnt.adj++; if (e.c < 1 || e.c > 13) bad('ART-COLRANGE', 'col ' + e.c); else if (expectAdj(e.c, e.r) !== e.res) bad('ART-ADJ', `col ${e.c} roll ${e.r}: motor ${e.res} ≠ impreso ${expectAdj(e.c, e.r)}`); }
    for (const e of L.col) { cnt.col++; const a = e.a; let c = a.start + (a.spotterPrepDefense ? 1 : 0) - (a.spotterUnassignedOrMove ? 2 : 0) + (a.spotterHigher40 ? 1 : 0); if (a.night) c -= a.illuminated ? 2 : 4; if (a.twilight) c -= 2; if (a.snow) c -= 2; c -= a.range >= 7 ? 2 : a.range >= 4 ? 1 : 0; c = Math.max(1, Math.min(13, c));
      if (c !== e.x) bad('ART-COL', `${JSON.stringify(a)} motor ${e.x} ≠ ${c}`); if (!!a.snow !== e.snow) bad('ART-SNOW', 'columna sin la nieve del estado'); if (a.night && a.twilight) bad('ART-COL', 'Night y Twilight a la vez'); }
    const BASE = { Open: [9, 10], 'Billiard Table': [9, 10], 'Partly Protective': [8, 9], Protective: [7, 8] };
    for (const e of L.at) { cnt.at++; const f = e.f, bs = BASE[e.t]; if (!bs) { bad('AT-TERRAIN', 'terreno ' + e.t); continue; } const need = e.h ? bs[1] : bs[0];
      const mod = (f.smoke ? 1 : 0) - (f.stackedWithInfantry ? 3 : 0) - (f.firerSuppressed ? 2 : 0) - (f.artyZone ? 2 : 0) + (f.lowVisibility && !f.illuminated ? 1 : 0) + (f.roadMoving ? 1 : 0) + (f.targetBOrP1P2 ? 1 : 0);
      if (e.x.need !== need || e.x.modified !== e.x.raw + mod || e.x.kill !== (e.x.raw + mod >= need) || e.x.attackerStepLost !== (e.x.raw <= 3)) bad('AT-ROLL', JSON.stringify(e)); }
    for (const e of L.ow) { cnt.ow = (cnt.ow || 0) + 1; if (new Set(e.before.map(u => u.hex)).size > 1) bad('OW-15.0', 'responden varias pilas a un Trigger'); for (let i = 0; i < e.before.length; i++) { const u = e.before[i], d = e.dist[u.uid], k = e.ctx.kind;
      if (u.side === e.ctx.trigSide) bad('OW-SIDE', 'unidad del propio bando dispara OW ' + u.uid);
      if (u.mode !== 'fire') bad('OW-MODE', `${u.name} modo ${u.mode} (${k})`); if (u.steps <= 0) bad('OW-DEAD', u.uid);
      if (u.sup || u.par) bad('OW-15.3a', `${u.name} suprimida/paralizada dispara ${k}`);
      if (u.fired && d > 1 && u.group !== 'MG' && (k === 'move' || k === 'fire')) bad('OW-15.3b', `${u.name} con Fired dispara a rango ${d} (${k})`);
      if (u.group === 'Mtr' && u.fired) bad('OW-MTR-FIRED', `${u.name} Mortar con Fired dispara ${k}`);
      if (u.range != null && d > u.range) bad('OW-RANGE', `${u.uid} ${u.group} ${u.hex}->${e.hex} rango ${d} > ${u.range} (${k})`);
      if (!u.fired && e.after[i]) bad('OW-15.3k', `${u.name} marcada Fired tras Overwatch (${k})`); } }
    for (const e of L.as) { cnt.as = (cnt.as || 0) + 1; if (e.ok && Object.keys(e.sides).length > 1) bad('ASSAULT-END', `${e.nm} termina con ambos bandos en ${e.hex}`);
      if (e.ok) e.before.forEach((u, i) => { if (!u.took && e.nm === 'assault') return; if (e.nm === 'assault') { if (u.mode !== 'move') bad('ASSAULT-22.0a', `${u.name} no está en Move Mode`); if (e.cmd && u.assigned === false) bad('ASSAULT-22.0j', `${u.name} sin asignar asalta`); }
        if (e.dist[i] !== 1) bad('ASSAULT-ADJ', `${u.name} a distancia ${e.dist[i]} de ${e.hex}`); }); }
    for (const e of L.air2) { if (e.err) { bad('AIR-ERR', e.err); continue; } e.rep.forEach((r, i) => { cnt.air2 = (cnt.air2 || 0) + 1; const sn = e.snap.find(x => x.hex === r.hex);
      const base = /^(clear)$/.test(sn.ter) ? 3 : (sn.ter === 'obscured' ? 5 : sn.ter === 'woods' && sn.roads === 0 ? 7 : 5);   // 25.2: Open 3 / Partly o Protective 5 / full woods sin camino 7
      if (sn.smoke || sn.zone) { if (r.ok !== false) bad('AIR-AUTOFAIL', 'sortie en humo/zona debe fallar ' + JSON.stringify(sn)); return; }
      if (r.base !== base) bad('AIR-BASE', `${r.hex} ${sn.ter} roads=${sn.roads}: motor ${r.base} ≠ ${base}`);
      const m0 = (sn.units.some(u => u.cat === 'vehicle' || u.carrier) ? 1 : 0) + (sn.units.some(u => u.mode === 'move') ? 1 : 0);
      const hit = e.rep.slice(0, i).some(q => q.hits && q.hits.length); if (hit ? r.mod > m0 : (r.mod !== m0 && r.mod !== m0 - 1)) bad('AIR-MOD', `${r.hex}: motor ${r.mod}, esperado ${m0} o ${m0 - 1} (sin observador)`);
      if (r.ok !== (r.roll + r.mod >= r.base)) bad('AIR-OK', JSON.stringify(r)); }); }
    for (const e of L.cb) { cnt.cb = (cnt.cb || 0) + 1; if (e.err) { bad('CB-ERR', e.err); continue; }
      if (e.mixed.length) bad('CB-MIXED', `${e.kind} deja ambos bandos en ${e.mixed.join(',')} (${e.t.from}->${e.t.to}, ok=${e.ok} ${e.outcome})`);
      if (e.grew.length) bad('CB-STEPS', 'pasos aumentan ' + e.grew.join(','));
      if (e.ok && e.kind === 'overrun') { const at = e.attAfter.filter(a => a.steps > 0);
        if (e.outcome === 'defender-holds' && at.some(a => a.hex === e.t.to)) bad('OVERRUN-22.0', 'atacante queda en el hex con el defensor');
        if (e.outcome === 'cleared' && e.defLeft) bad('OVERRUN-CLEARED', 'cleared con defensores');
        /* 23.0h: tras salir, el Overwatch de salida (23.0i) puede provocar SYR: la posición final no es comprobable */
        if (at.some(a => a.hex !== e.t.from && a.hex !== e.t.to && a.hex !== e.ex)) { /* retirada por SYR u otro: permitido */ } }
    }
    { const COLS = { 'Prep.Defense': [1, 12, 18, 24, 30, 36, 42, 49, 56, 63, 71], Attack: [1, 6, 9, 12, 16, 22, 28, 34, 42, 52, 61], 'Hasty Defense': [1, 3, 6, 9, 12, 17, 22, 26, 32, 40, 45], Move: [1, 2, 4, 6, 8, 12, 15, 18, 22, 28, 34] };
      const ROWS = [[61, 52, 44, 35, 32, 24, 24, 21, 14, 12, 11], [63, 56, 52, 44, 35, 32, 25, 22, 21, 14, 12], [64, 63, 55, 52, 44, 35, 31, 26, 24, 21, 14], [65, 64, 63, 55, 52, 44, 36, 32, 31, 24, 21], [66, 65, 64, 62, 56, 52, 45, 42, 34, 32, 24], [null, 65, 65, 64, 62, 56, 52, 46, 43, 34, 32], [null, null, 65, 65, 64, 62, 56, 53, 51, 44, 35], [null, null, null, 65, 65, 63, 62, 56, 54, 52, 46], [null, null, null, null, 65, 64, 63, 62, 56, 54, 52]];
      for (const e of L.cmd) for (const r of e.rep) { if (r.sheet == null || r.skipped || r.weighted == null) continue; cnt.cmd = (cnt.cmd || 0) + 1; const p = e.pre.find(x => x.id === r.sheet); if (!p) continue;
        const us = p.units; let m = 3; if (us.some(u => u.assigned || u.prelim) || e.night) m = 2; if (us.some(u => u.fired)) m = 1; if (us.length && us.every(u => u.veh) && p.type !== 'Prep.Defense') m *= 3;
        if (r.weighted !== p.w + m) bad('CMD-6.9d/e', `hoja ${p.id} ${p.type} ${e.side}: WT ${p.w}→${r.weighted}, esperado +${m}`);
        if (e.side === 'german' && r.cpr !== 2) bad('CMD-GD42-1.4a', 'CPR alemán ' + r.cpr); if (e.side === 'soviet' && r.size !== 0) bad('CMD-GD42-1.4b', 'Size soviético ' + r.size);
        if (e.side === 'soviet' && /Defense/.test(p.type) && r.cpr !== 3) bad('CMD-GD42-1.4b', 'CPR soviético defensivo ' + r.cpr); if (e.side === 'soviet' && !/Defense/.test(p.type) && r.cpr !== 5 && r.cpr !== 7) bad('CMD-GD42-1.4b', 'CPR soviético ofensivo ' + r.cpr);
        if (r.need != null) { let col = -1; COLS[p.type].forEach((t, i) => { if (t <= r.weighted) col = i; }); const row = r.cpr + r.size; const need = row >= 1 && row <= 9 ? ROWS[row - 1][col] : (row > 9 ? ROWS[8][col] : null); if (need !== r.need) bad('CMD-6.9f', `${p.type} WT${r.weighted} fila${row}: motor ${r.need} ≠ ${need}`); if (r.ok !== (r.roll >= r.need)) bad('CMD-6.9f-ok', JSON.stringify(r)); } } }
    for (const e of L.air) { cnt.air++; if (e.ok !== (e.roll + e.mod >= e.base)) bad('AIR-SORTIE', JSON.stringify(e)); if (e.roll < 1 || e.roll > 6) bad('AIR-D6', JSON.stringify(e)); }
    console.log(sc, 'adj', L.adj.length, 'col', L.col.length, 'AT', L.at.length, 'aire', L.air.length, 'OW', L.ow.length, 'AS', L.as.length, 'AIR2', L.air2.length, 'CB', L.cb.length, 'CMD', L.cmd.length, errs.length ? 'ERRORES JS ' + errs.slice(0, 2) : ''); await p.close();
  }
  await b.close(); console.log('TOTAL', JSON.stringify(cnt), '| violaciones:', JSON.stringify(viol)); for (const k in ex) console.log(k, ex[k].join('\n   '));
  process.exitCode = Object.keys(viol).length ? 1 : 0;
})();
