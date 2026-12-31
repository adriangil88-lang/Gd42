// Interfaz de partida: carga de escenario, panel de unidades por línea de despliegue y colocación sobre el mapa.
(async () => {
  const $ = id => document.getElementById(id);
  const cv = $('map'), cx = cv.getContext('2d'), stat = $('stat'), info = $('info'), side = $('side');
  const J = u => fetch(u).then(r => r.json());
  // Multi-juego TCS: ?game=<id> elige la carpeta de datos (gd42 = assets/, el resto assets/games/<id>/). Catálogo en assets/games/index.json.
  const GAMEID = (new URLSearchParams(location.search).get('game') || 'gd42').replace(/[^a-z0-9_]/g, ''); const AP = GAMEID === 'gd42' ? 'assets/' : 'assets/games/' + GAMEID + '/'; window.__gameId = GAMEID; window.__AP = AP; if (window.CLOCK && window.CLOCK.config) window.CLOCK.config(GAMEID);
  let SIDES = { german: ['Alemanes', 'Alemán', 'Alem'], soviet: ['Soviéticos', 'Soviético', 'Sov'] }, GTITLE = "Großdeutschland '42", GSUB = 'Tactical Combat Series · Luchessa, nov-dic 1942';
  try { const c0 = await J('assets/games/index.json'), g0 = c0.games.find(x => x.id === GAMEID); if (g0 && g0.sides) SIDES = g0.sides; if (g0 && g0.title) GTITLE = g0.title; if (g0 && g0.subtitle) GSUB = g0.subtitle; document.title = GTITLE; if (g0 && g0.noSnow) GDState.noSnow = true; } catch (e) {}
  const VWIN = { german: GAMEID === 'br' ? 'Victoria japonesa' : 'Victoria alemana', soviet: GAMEID === 'cc' ? 'Victoria canadiense' : GAMEID === 'br' ? 'Victoria de EE.UU.' : 'Victoria soviética', draw: 'Empate' };
  const SNP = side => SIDES[side][0], SNS = side => SIDES[side][1];
  { const pl = document.getElementById('pl'); if (pl) { pl.options[0].textContent = SNP('german'); pl.options[1].textContent = SNP('soviet'); } for (const [id, sd] of [['cG', 'german'], ['cS', 'soviet']]) { const el = document.getElementById(id); if (el) { el.title = SNP(sd); for (const o of el.options) o.textContent = o.textContent.replace(/^(Alem|Sov):/, SIDES[sd][2] + ':'); } } }
  try { const cat = await J('assets/games/index.json'), gm = document.getElementById('gm'), cur = cat.games.find(g => g.id === GAMEID); if (gm) { gm.innerHTML = cat.games.map(g => '<option value="' + g.id + '"' + (g.id === GAMEID ? ' selected' : '') + (g.ready ? '' : ' disabled') + '>' + g.short + (g.ready ? '' : ' (en preparación)') + '</option>').join(''); gm.onchange = () => { location.search = gm.value === 'gd42' ? '' : '?game=' + gm.value; }; } if (cur) document.title = cur.name; } catch (e) { /* sin catálogo: sólo GD'42 */ }
  const [tables, roster, typesF, pieces, hexes, elev, vict, gdata] = await Promise.all(['tables', 'roster', 'unit_types', 'pieces', 'hexes', 'elev', 'victory', 'gd42_data'].map(n => J(AP + n + '.json'))); window.__victory = vict; if (vict.entry_areas) GDState.entryAreas = vict.entry_areas; window.__gd = gdata;
  TCS.load(tables); const types = typesF.types;
  const tpl = {}; for (const p of pieces.units || Object.values(pieces).find(Array.isArray)) tpl[p.id] = p;
  const tplOf = {}; for (const r of roster.units) tplOf[r.uid] = tpl[r.template_id];
  try { GDAI.loadWeights(await J(AP + 'ai_weights.json')); } catch (e) { /* sin pesos entrenados */ }
  GDLearn.attach(GDAI);   // autoaprendizaje persistente (localStorage)
  HEX.data = hexes; let trees = null; try { trees = await J(AP + 'trees.json'); } catch (e) { /* sin máscaras de símbolos: LOS usa el hex entero */ } const map = HEXMAP.build(hexes, elev, trees);
  const bg = new Image(); bg.src = AP + 'map_half.jpg'; await new Promise(r => bg.onload = r);
  const imgs = {}; const img = n => imgs[n] || (imgs[n] = Object.assign(new Image(), { src: (window.CNT && window.CNT[n]) || AP + 'counters/' + n, onload: () => draw() }));
  let showTrail = true, orTarget = null, st = null, sel = null, play = false, act = 'move', reachSet = {}, lastRep = null, plSide = 'german', showGrid = false, hideUnits = false, sc = 0.2, ox = 0, oy = 0;
  const S = GAMEID === 'br' ? 1 : 0.5, CS = 66; // tamaño de ficha en px de mapa completo
  const scSel = $('sc'); for (const id of Object.keys(roster.scenarios)) scSel.add(new Option(id + ' ' + roster.scenarios[id].name, id));
  const load = () => { play = false; if (window.__navShow) setTimeout(window.__navShow, 0); if (st) GDActions.bind(null); reachSet = {}; $('bStart').hidden = false; for (const b of ['bMode','bFire','bAssault','bOver','bOps','bArt','bExit','bSmk','bRec','bSyr','impSel','bMnt','bDis','bGd','bNext']) $(b).hidden = true; st = GDState.newGame(roster, types, scSel.value, { withArrivals: true }); sel = null; stat.textContent = st.name + ' · ' + st.day + ' ' + st.turn + ' · ' + Object.keys(st.units).length + ' fichas'; panel(); draw(); };
  scSel.onchange = load; $('pl').onchange = e => { plSide = e.target.value; panel(); };
  window.__getSt = () => st;   // sondas de prueba (tests/oracle/cc_start_probe.js)
  const face = u => { const p = tplOf[u.uid]; if (!p || !p.images) return null; return p.images[u.mode === 'move' ? 'move' : 'fire'] || p.images.move || Object.values(p.images)[0]; };
  function panel() {
    if (!st) return; let h = '';
    for (const d of st.deploy[plSide]) {
      h += '<div class="ln">' + (d.line || '') + (d.location ? ' — ' + d.location : '') + '</div>';
      for (const id of d.uids) { const u = st.units[id]; if (!u) continue; const f = face(u);
        h += '<div class="u' + (u.hex ? ' placed' : '') + (sel === id ? ' sel' : '') + '" data-id="' + id + '">' + (f ? '<img src="' + ((window.CNT && window.CNT[f]) || AP + 'counters/' + f) + '">' : '') + '<span>' + u.name + '<br><small>' + u.steps + ' pasos' + (u.hex ? ' · ' + u.hex : '') + '</small></span></div>'; }
    }
    const pend = play ? GDState.pendingFor(st, plSide) : [];
    if (pend.length) { h += '<h3>Llegadas (toca y elige hex de entrada)</h3>'; for (const u of pend) { const f = face(u); h += '<div class="u' + (sel === u.uid ? ' sel' : '') + '" data-id="' + u.uid + '">' + (f ? '<img src="' + ((window.CNT && window.CNT[f]) || AP + 'counters/' + f) + '">' : '') + '<span>' + u.name + '<br><small>zona ' + u.pending + '</small></span></div>'; } }
    const arty = st.artillery[plSide]; if (arty.length) h += '<h3>Artillería fuera de mapa</h3>' + arty.map(a => '<div class="ln">' + a.battery + '</div>').join('');
    side.innerHTML = '<h3>' + SNP(plSide) + ': despliegue</h3>' + h;
    side.querySelectorAll('.u').forEach(e => e.ondblclick = () => zoomUnit(st.units[e.dataset.id]));
    side.querySelectorAll('.u').forEach(e => e.onclick = () => { sel = sel === e.dataset.id ? null : e.dataset.id; const u = sel && st.units[sel]; reachSet = {}; if (play && u && u.pending && !u.hex) for (const h of GDActions.entryHexes(st, map, hexes, u.pending, u.side)) if (GDDeploy.deployOk(st, h, u)) reachSet[h] = 0; panel(); draw(); });
  }
  let lastW = 0, lastH = 0, fitMode = true;
  const resize = () => { const pw = lastW, ph = lastH; lastW = cv.clientWidth; lastH = cv.clientHeight; cv.width = cv.clientWidth * devicePixelRatio; cv.height = cv.clientHeight * devicePixelRatio; draw(); };
  const TOP = () => cv.getBoundingClientRect().top;
  const toMap = (px, py) => [(px - ox) / sc, (py - oy) / sc]; const toScreen = (x, y) => [x * sc + ox, y * sc + oy];

  // ── Deslizamiento animado de fichas: se compara la posición de cada unidad con la del dibujo anterior ──
  let prevSt = null, prevHex = {}, anims = {}, animRaf = 0, animScale = 1, fx = null, replaying = false, skipRep = false;
  const ease = t => t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
  function updateAnims(now) {
    if (prevSt !== st) { prevSt = st; prevHex = {}; anims = {}; }
    for (const u of Object.values(st.units)) { const cur = u.hex || null, pv = prevHex[u.uid];
      if (pv && cur && pv !== cur && hexes[pv] && hexes[cur]) { const a = anims[u.uid], from = a ? animPos(u, hexes[pv], now, true) : [hexes[pv][0], hexes[pv][1]], to = hexes[cur], d = Math.hypot(to[0] - from[0], to[1] - from[1]) / 94;
        if (d <= 60 && !window.__noAnim) anims[u.uid] = { from, to, t0: now, dur: Math.min(900, 170 + 75 * d) * animScale }; else delete anims[u.uid]; }
      prevHex[u.uid] = cur; }
  }
  function animPos(u, h, now, peek) { const a = anims[u.uid]; if (!a) return [h[0], h[1]]; const t = (now - a.t0) / a.dur; if (t >= 1) { if (!peek) delete anims[u.uid]; return [h[0], h[1]]; } const e = ease(Math.max(0, t)); return [a.from[0] + (a.to[0] - a.from[0]) * e, a.from[1] + (a.to[1] - a.from[1]) * e]; }

  // ── Doble toque en un hex con varias fichas: se despliegan todas (toque en una = seleccionarla; fuera = cerrar) ──
  let fan = null, pendTap = null;
  const fanRects = () => { if (!fan) return []; const c = hexes[fan.hex], n = fan.uids.length, per = Math.min(5, n), W = CS * 1.2, rows = Math.ceil(n / per), x0_ = c[0] - (per * W) / 2, y0_ = c[1] - CS * 1.4 - rows * CS * 1.25;
    return fan.uids.map((id, i) => ({ id, x: x0_ + (i % per) * W + (W - CS) / 2, y: y0_ + Math.floor(i / per) * CS * 1.25 })); };
  function drawFan() { if (!fan || !st || hideUnits) return; const rs = fanRects(); if (!rs.length) return; const c = hexes[fan.hex];
    const minx = Math.min(...rs.map(r => r.x)) - 10, maxx = Math.max(...rs.map(r => r.x)) + CS + 10, miny = Math.min(...rs.map(r => r.y)) - 10, maxy = Math.max(...rs.map(r => r.y)) + CS + 24;
    cx.save(); cx.fillStyle = '#0d1116ee'; cx.strokeStyle = '#d6a84a'; cx.lineWidth = 2 / sc; cx.beginPath(); cx.roundRect(minx, miny, maxx - minx, maxy - miny, 10); cx.fill(); cx.stroke();
    cx.beginPath(); cx.moveTo(c[0], c[1] - CS * 0.4); cx.lineTo(c[0], maxy); cx.stroke();
    for (const r of rs) { const u = st.units[r.id]; if (!u) continue; const f = face(u); if (f) cx.drawImage(img(f), r.x, r.y, CS, CS);
      if (sel === r.id) { cx.strokeStyle = '#fff'; cx.lineWidth = 3 / sc; cx.strokeRect(r.x - 2, r.y - 2, CS + 4, CS + 4); }
      if (u.status.suppressed || u.status.paralyzed) { cx.fillStyle = u.status.paralyzed ? '#c00' : '#e90'; cx.fillRect(r.x, r.y, 10, 10); }
      cx.fillStyle = '#fff'; cx.font = '15px sans-serif'; cx.textAlign = 'center'; cx.fillText(u.steps + '/' + u.stepsMax + (u.mode === 'move' ? ' ▶' : ''), r.x + CS / 2, r.y + CS + 15); }
    cx.restore(); }
  function openFan(h) { const us = GDState.at(st, h).filter(u => !u.isMarker && u.steps > 0); if (us.length < 2) { tapRun2(h); return; } fan = { hex: h, uids: us.map(u => u.uid) }; info.textContent = h + ' · ' + us.length + ' fichas (toca una para seleccionarla; fuera para cerrar)'; draw(); }
  function fanTap(mx, my) { const r = fanRects().find(r => mx >= r.x && mx <= r.x + CS && my >= r.y && my <= r.y + CS + 20);
    if (!r) { fan = null; draw(); return; } const u = st.units[r.id]; if (!u) return; const me = play ? mine() : plSide;
    if (u.side === me) { sel = u.uid; reachSet = play && act === 'move' && u.mode === 'move' ? A_.reach(st, map, sel, undefined, ik()) : {}; panel(); }
    info.textContent = u.name + ' · ' + u.steps + '/' + u.stepsMax + ' pasos · ' + u.mode + (u.status.suppressed ? ' · Suprimida' : '') + (u.status.paralyzed ? ' · Paralizada' : ''); draw(); }
  const tapRun2 = h => { const c = hexes[h]; const p = toScreen(c[0], c[1]); tapRun(p[0], p[1]); };
  function draw() {
    const d = devicePixelRatio; cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#000'; cx.fillRect(0, 0, cv.width, cv.height);
    cx.setTransform(d * sc, 0, 0, d * sc, d * ox, d * oy); cx.drawImage(bg, 0, 0, bg.width / S, bg.height / S);
    const [x0, y0] = toMap(0, 0), [x1, y1] = toMap(cv.clientWidth, cv.clientHeight);
    if (showGrid && sc > 0.12) for (const id in hexes) { const h = hexes[id]; if (h[0] < x0 - 60 || h[0] > x1 + 60 || h[1] < y0 - 60 || h[1] > y1 + 60) continue; const c = HEX.corners(h[0], h[1]); cx.beginPath(); c.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.closePath(); cx.strokeStyle = '#0006'; cx.lineWidth = 1 / sc; cx.stroke(); }
    for (const h in reachSet) { const p = hexes[h]; if (!p) continue; const c = HEX.corners(p[0], p[1]); cx.beginPath(); c.forEach((q, i) => i ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1])); cx.closePath(); cx.fillStyle = '#d6a84a55'; cx.fill(); }
    if (!st) return; const now = performance.now(); updateAnims(now); if (hideUnits) return; const by = {};
    for (const u of Object.values(st.units)) if (u.hex && u.steps > 0) (by[u.hex] = by[u.hex] || []).push(u);
    for (const hx in by) { const h = hexes[hx]; if (!h || (!by[hx].some(u => anims[u.uid]) && (h[0] < x0 - 80 || h[0] > x1 + 80 || h[1] < y0 - 80 || h[1] > y1 + 80))) continue;
      by[hx].forEach((u, i) => { const f = face(u); if (!f) return; const o = Math.min(i, 4) * 7; const [px_, py_] = animPos(u, h, now);
        cx.save(); cx.shadowColor = '#000a'; cx.shadowBlur = 4 / sc; cx.drawImage(img(f), px_ - CS / 2 + o, py_ - CS / 2 - o, CS, CS); cx.restore();
        if (u.status.suppressed || u.status.paralyzed) { cx.fillStyle = u.status.paralyzed ? '#c00' : '#e90'; cx.fillRect(px_ - CS / 2 + o, py_ - CS / 2 - o, 10, 10); } });
      if (by[hx].length > 1 && sc > 0.2) { cx.fillStyle = '#fff'; cx.font = '16px sans-serif'; cx.fillText('×' + by[hx].length, h[0] + 14, h[1] + 36); } }
    if (showTrail && !replaying && !fx) drawTrail();
    if (fx) { cx.save(); cx.lineCap = 'round'; for (const f of fx.from) { const a = hexes[f], b = hexes[fx.to]; if (!a || !b) continue; cx.strokeStyle = fx.k === 'assault' ? '#ff9a1f' : '#ff3b30'; cx.lineWidth = (fx.k === 'assault' ? 9 : 5) / Math.max(sc, .25); cx.setLineDash(fx.k === 'assault' ? [] : [18, 12]); cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); }
      const b = hexes[fx.to]; if (b) { cx.setLineDash([]); cx.beginPath(); cx.arc(b[0], b[1], 52, 0, 7); cx.lineWidth = 6 / Math.max(sc, .25); cx.stroke(); } cx.restore(); }
    drawFan(); syncLand();
    if (Object.keys(anims).length && !animRaf) animRaf = requestAnimationFrame(() => { animRaf = 0; draw(); });
  }
  // Modo instructor: la IA (nivel 3, pesos aprendidos) propone la jugada sobre una COPIA de la partida; no se ejecuta nada.
  window.__advise = () => { if (!st || !play || st.phase === 'over') return 'No hay partida en curso.'; const side = st.active; if (!side) return 'Sin bando activo.'; const rolls = TCS.rolls, rng = TCS.rng, prof = GDAI.profile; let out = [];
    try { const txt = GDSaves.serialize(st), cp = GDSaves.deserialize(txt, types), before = {}; for (const u of Object.values(st.units)) before[u.uid] = u.hex; GDActions.bind(null); GDActions.bind(cp); GDActions.syncAll(cp); let q = 12345; TCS.setRng(() => (q = (q * 1664525 + 1013904223) % 4294967296) / 4294967296); GDAI.profile = null;
      const r = GDAI.playAction(cp, map, side, { level: 3, hexes, towns: window.__victory.towns, bridges: window.__victory.bridges });
      const mv = Object.values(cp.units).filter(u => u.side === side && u.hex && before[u.uid] !== u.hex && before[u.uid]); out.push('Consejo para ' + (side === 'german' ? 'alemanes' : 'soviéticos') + ' (simulado, no ejecutado):'); out.push('• Fuegos sugeridos: ' + r.fires.length + ' · asaltos: ' + (r.assaults ? r.assaults.length : 0)); for (const u of mv.slice(0, 12)) out.push('• Mover ' + u.uid + ': ' + before[u.uid] + ' → ' + u.hex); if (mv.length > 12) out.push('• … y ' + (mv.length - 12) + ' movimientos más'); if (!mv.length && !r.fires.length) out.push('• Mantener posiciones.');
    } catch (e) { out = ['No pude calcular un consejo: ' + e.message]; } finally { TCS.setRng(rng); TCS.rolls = rolls; GDAI.profile = prof; GDActions.bind(null); GDActions.bind(st); GDActions.syncAll(st); }
    return out.join('\n'); };
  window.__getSt = () => st; window.__getMeta = () => { try { return { game: gameLabel(), play, netOn }; } catch (e) { return {}; } };
  window.__dbg = () => { const by = {}; for (const u of Object.values(st.units)) if (u.hex && u.steps > 0 && !u.isMarker) (by[u.hex] = by[u.hex] || []).push(u.uid); const hx = Object.keys(by).find(k => by[k].length >= 2); if (!hx) return null; const c = hexes[hx];
    // centra el mapa en el hex y devuelve sus coordenadas de cliente
    sc = 0.4; ox = cv.clientWidth / 2 - c[0] * sc; oy = cv.clientHeight / 2 - c[1] * sc; draw(); return { hex: hx, n: by[hx].length, x: cv.clientWidth / 2, y: cv.clientHeight / 2 + TOP(), anims: Object.keys(anims).length, uids: by[hx] }; };
  window.__dbgMove = (uid, hx) => { st.units[uid].hex = hx; draw(); return Object.keys(anims).length; };
  // gestos + toque para colocar
  const ptrs = new Map(); let moved = 0, downAt = null;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; downAt = [e.clientX, e.clientY]; });
  cv.addEventListener('pointerup', e => { ptrs.delete(e.pointerId); if (moved < 6 && downAt) tap(e.clientX, e.clientY - TOP()); });
  cv.addEventListener('pointercancel', e => ptrs.delete(e.pointerId));
  cv.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId);
    if (ptrs.size === 1 && p) { moved += Math.abs(e.clientX - p[0]) + Math.abs(e.clientY - p[1]); fitMode = false; ox += e.clientX - p[0]; oy += e.clientY - p[1]; ptrs.set(e.pointerId, [e.clientX, e.clientY]); draw(); }
    else if (ptrs.size === 2 && p) { moved = 99; const o = [...ptrs.entries()].find(([k]) => k !== e.pointerId)[1]; const d0 = Math.hypot(p[0] - o[0], p[1] - o[1]); ptrs.set(e.pointerId, [e.clientX, e.clientY]); zoom(Math.hypot(e.clientX - o[0], e.clientY - o[1]) / d0, (e.clientX + o[0]) / 2, (e.clientY + o[1]) / 2 - TOP()); }
    else { const [mx, my] = toMap(e.clientX, e.clientY - TOP()), h = map.at(mx, my); info.textContent = h ? h + ' · ' + map.terrain(h) + ' · ' + Math.round(map.elevOf(h)) + ' m' : '—'; }
  });
  function zoom(k, a, b) { fitMode = false; const ns = Math.min(1.2, Math.max(0.05, sc * k)); k = ns / sc; ox = a - (a - ox) * k; oy = b - (b - oy) * k; sc = ns; draw(); }
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY - TOP()); }, { passive: false });
  // ===== Última jugada del rival iluminada: rutas de movimiento, fuegos y asaltos (como en Rally the Troops / BGA) =====
  function arrow(a, b, col, w, dash) { const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = 30 / Math.max(sc, .25); cx.strokeStyle = cx.fillStyle = col; cx.lineWidth = w / Math.max(sc, .25); cx.setLineDash(dash || []); cx.beginPath(); cx.moveTo(a[0], a[1]); cx.lineTo(b[0], b[1]); cx.stroke(); cx.setLineDash([]);
    cx.beginPath(); cx.moveTo(b[0], b[1]); cx.lineTo(b[0] - L * Math.cos(ang - .45), b[1] - L * Math.sin(ang - .45)); cx.lineTo(b[0] - L * Math.cos(ang + .45), b[1] - L * Math.sin(ang + .45)); cx.closePath(); cx.fill(); }
  function ring(p, col, r) { cx.strokeStyle = col; cx.lineWidth = 3.5 / Math.max(sc, .25); cx.beginPath(); cx.arc(p[0], p[1], r, 0, 7); cx.stroke(); }
  const rivalRec = () => { if (!st) return null; const o = (st.active || plSide) === 'german' ? 'soviet' : 'german'; return lastRec[o] || null; };
  function drawTrail() { const r = rivalRec(); if (!r || !r.ev.length) return; cx.save(); cx.lineCap = 'round'; cx.globalAlpha = .9;
    const mv = {}; for (const e of r.ev) if (e.k === 'move') { const m = mv[e.uid] || (mv[e.uid] = { from: e.from, to: e.to }); m.to = e.to; }   // una flecha por ficha: salida → llegada
    for (const m of Object.values(mv)) { const a = hexes[m.from], b = hexes[m.to]; if (!a || !b || m.from === m.to) continue; arrow(a, b, '#35c2ff', 4); ring(a, '#35c2ff66', 24); ring(b, '#35c2ff', 32); }
    const tg = {}; for (const e of r.ev) if (e.k !== 'move') { const t = tg[e.to + e.k] || (tg[e.to + e.k] = { k: e.k, to: e.to, from: new Set(), n: 0 }); (e.from || []).forEach(f => t.from.add(f)); t.n++; }
    for (const t of Object.values(tg)) { const b = hexes[t.to]; if (!b) continue; const col = t.k === 'assault' ? '#ff9a1f' : '#ff3b30';
      cx.globalAlpha = .45; for (const f of t.from) { const a = hexes[f]; if (a) arrow(a, b, col, t.k === 'assault' ? 7 : 2.5, t.k === 'assault' ? null : [18, 12]); }
      cx.globalAlpha = .95; ring(b, col, 40); if (t.n > 1 && sc > .15) { cx.fillStyle = col; cx.font = 'bold ' + Math.round(26 / Math.max(sc, .3)) + 'px sans-serif'; cx.fillText('×' + t.n, b[0] + 40, b[1] - 40); } }
    cx.restore(); }
  function trailSummary() { const r = rivalRec(); if (!r) return 'Aún no hay jugada previa del rival'; const n = k => k === 'move' ? new Set(r.ev.filter(e => e.k === 'move').map(e => e.uid)).size : r.ev.filter(e => e.k === k).length; return 'Rival (' + (r.side === 'german' ? 'alemán' : 'soviético') + '): ' + n('move') + ' fichas movidas · ' + n('fire') + ' fuegos · ' + n('assault') + ' asaltos' + (n('hit') ? ' · ' + n('hit') + ' bajas propias' : ''); }
  { const b = $('bTrail'); if (b) { try { showTrail = localStorage.getItem('gd42_trail') !== '0'; } catch (e) { /* */ } const sync = () => { b.classList.toggle('on', showTrail); b.title = 'Ilumina lo que hizo el rival en su último turno: azul = movimientos (flecha), rojo = fuego, naranja = asaltos. ' + trailSummary(); }; sync();
    b.onclick = () => { showTrail = !showTrail; try { localStorage.setItem('gd42_trail', showTrail ? '1' : '0'); } catch (e) { /* */ } sync(); info.textContent = showTrail ? trailSummary() : 'Rastro del rival oculto'; draw(); }; window.__trailSync = sync; } }
  // ===== Zoom de ficha (doble toque en un hex con una sola ficha, o doble clic en la lista de unidades) =====
  function zoomUnit(u) { if (!u) return; let ov = document.getElementById('zmOv'); if (ov) ov.remove(); const f = face(u), other = u.mode === 'move' ? 'fire' : 'move', p = tplOf[u.uid], f2 = p && p.images && p.images[other];
    ov = document.createElement('div'); ov.id = 'zmOv'; ov.style.cssText = 'position:fixed;inset:0;background:#000c;z-index:98;display:flex;align-items:center;justify-content:center;padding:16px';
    const stt = [u.status.suppressed ? 'Suprimida' : '', u.status.paralyzed ? 'Paralizada' : '', u.status.fired ? 'Ha disparado' : '', u.status.moved ? 'Ha movido' : ''].filter(Boolean).join(' · ');
    ov.innerHTML = '<div style="background:#1d2227;color:#e6e8ea;border:1px solid #5a6b85;border-radius:12px;padding:14px;max-width:min(92vw,520px);text-align:center;font:14px system-ui,sans-serif"><div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">' + (f ? '<img src="assets/counters/' + f + '" style="width:min(70vw,240px);height:auto;image-rendering:auto">' : '') + (f2 ? '<img src="assets/counters/' + f2 + '" style="width:min(70vw,240px);height:auto;opacity:.75">' : '') + '</div><div style="margin-top:8px;font-weight:600">' + esc2(u.name) + '</div><div style="color:#98a2ab;margin-top:4px">' + (u.hex ? 'Hex ' + u.hex + ' · ' : '') + u.steps + '/' + u.stepsMax + ' pasos · modo ' + (u.mode === 'move' ? 'movimiento' : 'fuego') + (stt ? '<br>' + stt : '') + '</div><button id="zmX" style="margin-top:10px">Cerrar</button></div>';
    document.body.appendChild(ov); const close = () => { ov.remove(); document.removeEventListener('keydown', key, true); }; const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }; document.addEventListener('keydown', key, true); ov.onclick = e => { if (e.target === ov || e.target.id === 'zmX') close(); }; }
  const esc2 = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let lastTap = null;
  function tap(px, py) {
    const [mx, my] = toMap(px, py), h = map.at(mx, my); if (!h || !st) { tapRun(px, py); return; }
    if (netOn && play && !artPick && st.phase !== 'over' && st.active !== mySide) { info.textContent = st.active ? 'Turno del rival: espera a que termine su fase' : 'Fase de Aviones y Artillería: planifica con el botón Artillería y pulsa Siguiente'; return; }
    if (fan) { fanTap(mx, my); return; }
    { const now = performance.now(), one = GDState.at(st, h).filter(u => !u.isMarker && u.steps > 0); if (lastTap && lastTap.h === h && now - lastTap.t < 380 && one.length === 1) { lastTap = null; zoomUnit(one[0]); return; } lastTap = { h, t: now }; }
    if (pendTap && pendTap.h === h) { clearTimeout(pendTap.t); pendTap = null; openFan(h); return; }
    if (pendTap) { clearTimeout(pendTap.t); const p = pendTap; pendTap = null; tapRun(p.px, p.py); }
    if (GDState.at(st, h).filter(u => !u.isMarker && u.steps > 0).length >= 2) { pendTap = { h, px, py, t: setTimeout(() => { const p = pendTap; pendTap = null; if (p) tapRun(p.px, p.py); }, 300) }; return; }
    tapRun(px, py); }
  function tapRun(px, py) {
    const [mx, my] = toMap(px, py), h = map.at(mx, my); if (!h) return;
    if (play && mineEntry) { const e = mineEntry; if (!reachSet[h]) { info.textContent = 'Hex no válido para el Minefield (21.1): elige uno de los hexes marcados'; return; }
      askThen('Colocar un Minefield en ' + h + ' (21.1)', () => { const r = GDOpSheet.placeMine(st, map, e, h); info.textContent = r.ok ? 'Minefield colocado en ' + h : 'No válido: ' + r.why; mineEntry = null; reachSet = {}; autosave(); if (!mineNext()) { hud(); panel(); draw(); runAI(); } }); return; }
    if (play && planDraft) { planTap(h); return; }
    if (play && artPick) { const a0 = artPick; askThen((a0.type === 'Sortie' ? 'Sortie aérea (' + a0.air + ')' : 'Misión de artillería ' + a0.type + (a0.bats ? ' · ' + a0.bats.join(', ') : '')) + ' sobre ' + h, () => artTarget(h)); return; }
    if (play) return playTap(h);
    if (sel) { const u = st.units[sel]; if (u.side === plSide) { if (!GDDeploy.deployOk(st, h, u)) { info.textContent = 'No válido: stacking 5.1 (30 pasos Inf/Weapons, 6 Vehicle) o hex enemigo'; return; } { const dl = st.deploy[plSide].find(d => d.uids.includes(sel)); const zn = dl && dl.location && GDDeploy.exactZone(dl.location) ? GDDeploy.zone(dl.location, map, Object.keys(hexes), (window.__victory || {}).towns || []) : null; if (zn && zn.length && !zn.includes(h) && !confirm('Set-up del escenario: «' + dl.location + '». El hex ' + h + ' queda fuera de esa zona (según el reglamento). ¿Colocar igualmente?')) return; } GDState.place(st, sel, h); const list = st.deploy[plSide].flatMap(d => d.uids); const i = list.indexOf(sel); sel = list.slice(i + 1).find(id => st.units[id] && !st.units[id].hex) || null; panel(); draw(); return; } }
    const here = GDState.at(st, h); info.textContent = h + ' · ' + map.terrain(h) + (here.length ? ' · ' + here.map(u => u.name).join(', ') : '');
  }
  const mine = () => st.active || plSide;


  // FAQ: reglas aplicables a la acción actualmente seleccionada (modo de acción, unidad y su estado)
  function faqContext() {
    const T = (id, label) => ({ doc: 'tcs', id, label }), G = (id, label) => ({ doc: 'gd', id, label }), it = [], u = sel && st && st.units[sel]; let title = 'Sin acción seleccionada';
    const ex = (k, f) => { if (!it.some(x => x.doc === f.doc && x.id === f.id)) it.push(f); };
    if (!st || !play) { it.push(T('2.0', 'Secuencia de juego'), T('4.0', 'Modos')); return { title: 'Partida no iniciada', it }; }
    const m = { move: ['Mover', [T('20.0', 'Movimiento'), T('20.1', 'Efectos del terreno'), T('20.2', 'Impulsos de vehículos'), T('15.2', 'Disparadores de Overwatch'), T('21.2', 'Cruzar campos de minas'), G('1.2', 'Notas de terreno (puentes, vados, pendientes)'), G('2.3', 'Restricciones de movimiento alemanas'), G('3.7', 'Flanco sur soviético')]],
      fire: ['Disparar', [T('11.0', 'Fuego de área'), T('12.0', 'Fuego puntual'), T('13.0', 'Acciones de fuego supresivo'), T('14.0', 'Acciones de fuego puntual'), T('9.0', 'Combate de fuego'), T('10.0', 'Pérdidas'), T('17.2', 'Chequeos de moral'), G('3.2', 'Morteros soviéticos'), G('3.4', 'Restricciones de tanques soviéticos')]],
      assault: ['Asaltar', [T('22.0', 'Combate de asalto'), T('17.4', 'Retirada Save Yourself'), T('17.2', 'Chequeos de moral'), G('3.6', 'Comisarios soviéticos')]],
      overrun: ['Overrun', [T('23.0', 'Combate de Overrun'), T('16.0', 'Tiradas AT'), T('15.0', 'Overwatch')]],
      smoke: ['Humo / Illum', [T('19.0', 'Humo'), T('26.2', 'Iluminación (Illum)'), T('24.3', 'Morteros'), T('24.5', 'Cañones de infantería')]],
      trp: ['Designar TRP', [G('2.1', 'Artillería alemana (TRP, 2.1a)'), T('18.4', 'Observación')]],
      artEnter: ['Entrada de artillería', [G('2.1', 'Artillería alemana (2.1b)'), T('24.6', 'Artillería en mapa')]] }[act];
    if (artPick || artOpen) { title = 'Aviones y Artillería'; it.push(T('18.0', 'Artillería'), T('18.3', 'Ejecución de misiones'), T('18.4', 'Observación'), T('18.7', 'Ajuste'), T('18.8', 'Marcadores de barrage'), T('25.0', 'Aviones'), G('2.1', 'Artillería alemana'), G('3.1', 'Artillería soviética'), G('2.2', 'Aviación alemana'), G('3.3', 'Aviación soviética')); }
    else if (m) { title = m[0]; for (const r of m[1]) ex(0, r); } else { title = 'Selección / movimiento'; for (const r of [T('20.0', 'Movimiento'), T('4.1', 'Cambio de modo'), T('4.2', 'Efectos del modo')]) ex(0, r); }
    let sub = ''; if (u) { sub = u.name + ' · modo ' + u.mode + ' · ' + u.steps + '/' + u.stepsMax + ' pasos';
      if (u.status.suppressed || u.status.paralyzed) { ex(0, T('17.5', 'Parálisis')); ex(0, T('17.7', 'Recuperación')); ex(0, T('17.2', 'Moral')); sub += u.status.paralyzed ? ' · Paralizada' : ' · Suprimida'; }
      if (u.category === 'vehicle') { ex(0, T('17.8', 'Moral de vehículos')); ex(0, T('20.2', 'Impulsos de vehículos')); } if (u.category === 'artillery_onmap') ex(0, T('24.6', 'Artillería en mapa'));
      if (u.group === 'Mtr') ex(0, T('24.3', 'Morteros')); if (u.group === 'AT') ex(0, T('24.4', 'Cañones AT')); if (u.group === 'IG') ex(0, T('24.5', 'Cañones de infantería')); if (u.group === 'AA') ex(0, T('24.7', 'Cañones AA'));
      if (/carrier|integ/i.test(u.type || '')) ex(0, T('24.2', 'Carriers integrados')); }
    if (!it.length) it.push(T('2.0', 'Secuencia de juego')); return { title: title + (sub ? ' — ' + sub : ''), it, sub }; }
  function showFaq() { const c = faqContext(); GDRules.faq(c.title, c.it, c.sub ? '' : 'Selecciona una unidad y una acción para ver reglas más concretas.'); }
  $('bFaq').onclick = showFaq;

  // ── Partidas guardadas y pantalla de inicio ──
  setTimeout(() => showHome(), 0);
  const gameLabel = () => st.name + ' · ' + st.day + ' ' + st.turn;
  const saveMeta = () => ({ gameId: st.gameId || (st.gameId = 'g' + Date.now().toString(36)), name: gameLabel(), scenario: st.scenario, phase: st.phase, play, plSide, artOpen, over: st.phase === 'over', controls: { german: ctl('german'), soviet: ctl('soviet') } });
  async function saveGame(kind, quiet) { if (!st) return; try { const id = await GDSaves.save(st, saveMeta(), kind); if (!quiet) info.textContent = 'Partida guardada (' + gameLabel() + ')'; return id; } catch (e) { if (!quiet) info.textContent = 'No se pudo guardar: ' + e.message; } }
  const autosave = () => { if (st && play && !replaying) saveGame('auto', true); };
  async function loadSaved(id) { const rec = await GDSaves.get(id); if (!rec) { info.textContent = 'Partida no encontrada'; return; }
    GDActions.bind(null); st = GDSaves.deserialize(rec.data, types); GDActions.syncAll(st); GDActions.bind(st); scSel.value = rec.scenario; $('cG').value = rec.controls.german; $('cS').value = rec.controls.soviet; plSide = rec.plSide || st.active || 'german'; $('pl').value = plSide;
    sel = null; reachSet = {}; fan = null; busy = false; play = !!rec.play; artPick = null; artOpen = !!rec.artOpen; st.learned = false;
    if (play) { GDOpSheet.map = map; GDVictory.load(window.__victory); map.smoke = h => GDSmoke.blocksLOS(st, h, map); GDLearn.begin(st, { german: ctl('german'), soviet: ctl('soviet') });
      for (const b of ['bMode','bFire','bAssault','bOver','bOps','bArt','bExit','bSmk','bRec','bSyr','impSel','bMnt','bDis','bGd','bNext']) $(b).hidden = false; $('bStart').hidden = true; if ($('bSave')) $('bSave').hidden = false; }
    else { $('bStart').hidden = false; for (const b of ['bMode','bFire','bAssault','bOver','bOps','bArt','bExit','bSmk','bRec','bSyr','impSel','bMnt','bDis','bGd','bNext']) $(b).hidden = true; }
    hideHome(); hud(); panel(); draw(); info.textContent = 'Partida cargada: ' + rec.name; if (play) { recStart(); runAI(); } }
  const fmtDate = ts => new Date(ts).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const ctlName = n => n ? 'IA ' + n : 'humano';
  function hideHome() { const h = $('home'); if (h) h.remove(); }
  async function showHome() {
    hideHome(); const list = await GDSaves.list().catch(() => []), el = document.createElement('div'); el.id = 'home';
    el.style.cssText = 'position:fixed;inset:0;z-index:90;background:#0b0e11f2;color:#e6e8ea;overflow:auto;font:14px system-ui,sans-serif;display:flex;justify-content:center';
    const scOpts = Object.keys(roster.scenarios).map(id => '<option value="' + id + '"' + (id === scSel.value ? ' selected' : '') + '>' + id + ' ' + roster.scenarios[id].name + '</option>').join(''), lv = '<option value="0">humano</option><option value="1">IA 1 (fácil)</option><option value="2">IA 2 (media)</option><option value="3">IA 3 (difícil, aprende)</option>';
    const rows = list.map(r => '<div style="display:flex;gap:8px;align-items:center;padding:8px 10px;border:1px solid #2c3640;border-radius:8px;margin:6px 0;background:#161b20"><div style="flex:1;min-width:0"><div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + (r.kind === 'auto' ? '⟳ ' : '★ ') + r.name + (r.over ? ' · terminada' : '') + '</div><div style="color:#98a2ab;font-size:12px">' + fmtDate(r.ts) + ' · Alem: ' + ctlName(r.controls && r.controls.german) + ' · Sov: ' + ctlName(r.controls && r.controls.soviet) + (r.kind === 'auto' ? ' · autoguardado' : ' · manual') + '</div></div><button class="hLoad" data-id="' + r.id + '">Cargar</button><button class="hDel" data-id="' + r.id + '" title="Borrar">✕</button></div>').join('');
    el.innerHTML = '<div style="width:100%;max-width:720px;padding:20px 16px 40px"><div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><h1 style="margin:0;color:#d6a84a;font-size:26px">' + GTITLE + '</h1><span style="color:#98a2ab">' + GSUB + '</span><span style="flex:1"></span>' + (st ? '<button id="hBack">Volver a la partida</button>' : '') + '</div>'
      + '<h3 style="color:#d6a84a;margin:22px 0 6px">Partidas guardadas</h3>' + (rows || '<div style="color:#98a2ab;padding:8px 0">Aún no hay partidas guardadas. Se autoguardan al terminar cada fase.</div>')
      + '<h3 style="color:#d6a84a;margin:22px 0 6px">Jugar en red (sin servidor)</h3>' + (netOn ? '<div style="color:#6c6">🟢 Conectado con el rival. ' + (isHost ? 'Elige escenario y bando abajo y empieza (o continúa la partida actual).' : 'Esperando a que el anfitrión inicie la partida…') + '</div>' + (isHost && play ? '<button id="hNetCont" style="margin-top:8px">Continuar la partida actual en red</button>' : '') : '<div style="display:flex;gap:8px;flex-wrap:wrap"><button id="hNetHost">Crear partida (anfitrión)</button><button id="hNetJoin">Unirme con un código</button></div><div style="color:#98a2ab;font-size:12px;margin-top:4px">Conexión directa entre navegadores (WebRTC): os pasáis un código una sola vez y luego se juega en tiempo real. Ambos con la app abierta.</div>')
      + (netOn && !isHost ? '' : '<h3 style="color:#d6a84a;margin:22px 0 6px">Nueva partida</h3><div style="display:grid;grid-template-columns:auto 1fr;gap:8px 10px;align-items:center;max-width:560px"><label>Juego</label><select id="hGm">' + (document.getElementById('gm') ? document.getElementById('gm').innerHTML : '') + '</select><label>Escenario</label><select id="hSc">' + scOpts + '</select><label>Mi bando</label><select id="hSide"><option value="german">' + SNP('german') + '</option><option value="soviet">' + SNP('soviet') + '</option></select><label>' + SNP('german') + '</label><select id="hG">' + lv + '</select><label>' + SNP('soviet') + '</label><select id="hS">' + lv + '</select></div>'
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button id="hAuto" style="background:#2f7d4b;color:#fff;padding:10px 16px">Empezar (despliegue automático)</button><button id="hManual" style="padding:10px 16px"' + (netOn ? ' hidden' : '') + '>Empezar y desplegar yo</button></div>')
      + '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:22px"><button id="hRules">Reglas</button><button id="hPdf">Reglamentos PDF</button><button id="hLearn">Estado de la IA que aprende</button><span id="hOff" style="color:#98a2ab;align-self:center;font-size:12px"></span></div></div>';
    document.body.appendChild(el); if ($('hPdf')) $('hPdf').onclick = () => window.GDPdf && GDPdf.open('gd', 1); if ($('hG')) { $('hG').value = $('cG').value; $('hS').value = $('cS').value; $('hSide').value = plSide; }
    if ($('offl')) $('hOff').textContent = $('offl').textContent;
    for (const b of el.querySelectorAll('.hLoad')) b.onclick = () => loadSaved(b.dataset.id);
    for (const b of el.querySelectorAll('.hDel')) b.onclick = async () => { if (b.dataset.arm !== '1') { b.dataset.arm = '1'; b.textContent = '¿Borrar?'; setTimeout(() => { b.dataset.arm = ''; b.textContent = '✕'; }, 3000); return; } await GDSaves.remove(b.dataset.id); showHome(); };
    if ($('hBack')) $('hBack').onclick = hideHome; $('hRules').onclick = () => GDRules.open(); $('hLearn').onclick = () => { hideHome(); $('bLearn').click(); };
    if ($('hGm')) $('hGm').onchange = () => { location.search = $('hGm').value === 'gd42' ? '' : '?game=' + $('hGm').value; };
    const start = async auto => { scSel.value = $('hSc').value; load(); const nt = netOn && isHost; $('cG').value = nt ? '0' : $('hG').value; $('cS').value = nt ? '0' : $('hS').value; plSide = $('hSide').value; $('pl').value = plSide; const mySd = plSide; hideHome(); panel(); if (auto || nt) { $('bAuto').click(); $('bStart').click(); } if (nt) { plSide = mySd; await netStartFromHere(); } };
    if ($('hAuto')) { $('hAuto').onclick = () => start(true); $('hManual').onclick = () => start(false); }
    if ($('hNetHost')) $('hNetHost').onclick = () => netWizard('host'); if ($('hNetJoin')) $('hNetJoin').onclick = () => netWizard('join'); if ($('hNetCont')) $('hNetCont').onclick = async () => { const sd = $('hSide').value; hideHome(); plSide = sd; await netStartFromHere(); }; }
  $('bHome').onclick = () => { autosave(); showHome(); };
  $('bSave').onclick = () => saveGame('manual');
  window.addEventListener('pagehide', autosave); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') autosave(); });

  // ── Móvil: vertical / horizontal. En horizontal (pantalla baja) el mapa ocupa todo y hay un desplegable de acciones ──
  const mqLand = matchMedia('(orientation: landscape) and (max-height: 540px)');
  const lchip = $('lchip'), lmenu = $('lmenu');
  function applyOrient() { const was = document.body.classList.contains('lscape'), cw0 = lastW, ch0 = lastH, c0 = cw0 && ch0 ? toMap(cw0 / 2, ch0 / 2) : null; document.body.classList.toggle('lscape', mqLand.matches); document.body.dataset.orient = innerWidth > innerHeight ? 'horizontal' : 'vertical';
    if (mqLand.matches && !was) { side.classList.add('hide'); $('bSide').classList.remove('on'); } if (!mqLand.matches) lmenu.classList.remove('show'); setTimeout(() => { const w = cv.clientWidth, h = cv.clientHeight; if (w !== cw0 || h !== ch0) { if (fitMode) { sc = Math.min(1.2, w / 8349 * 0.98); ox = (w - 8349 * sc) / 2; oy = 0; } else if (c0) { ox = w / 2 - c0[0] * sc; oy = h / 2 - c0[1] * sc; } } resize(); }, 30); }
  (mqLand.addEventListener ? mqLand.addEventListener('change', applyOrient) : mqLand.addListener(applyOrient)); addEventListener('orientationchange', () => setTimeout(applyOrient, 120));
  new MutationObserver(() => { lchip.textContent = stat.textContent; }).observe(stat, { childList: true, characterData: true, subtree: true }); lchip.textContent = stat.textContent;
  GDActions.assaultStep7 = (st_, map_, side, hex, stk) => { const c = ctl(side); if (c > 0) return GDAI.assaultStep7(st_, map_, side, c, stk); const out = {}; if (stk.some(u => u.mounted)) out.dismount = confirm('Asalto en ' + hex + ' (22.0 paso 7): ¿desmontar las unidades transportadas?\nAceptar = desmontar · Cancelar = seguir montadas'); if (stk.some(u => u.mode === 'move' && !u.mounted && u.ty && u.ty.fire)) out.fire = confirm('Asalto en ' + hex + ' (22.0 paso 7): ¿pasar a Fire Mode las unidades en Move Mode?\nAceptar = Fire Mode · Cancelar = quedarse en Move Mode'); return out; };
  GDActions.defSYRDecider = (st_, map_, dside, def, atk, hex) => { const c = ctl(dside); if (c > 0) return GDAI.defSYR(st_, map_, dside, c, def, atk); return confirm('Asalto sobre ' + hex + ': ¿SYR voluntario del defensor en lugar del Final Overwatch? (22.0 paso 2)\nAceptar = SYR · Cancelar = disparar Overwatch'); };
  GDState.initChoice = (st_, kind, winner) => { const c = ctl(winner); return c > 0 ? GDAI.initChoice(st_, kind, winner, c) : GDState.humanInitChoice(st_, kind, winner); };
  // 5.0: «The owning player destroys the excess steps»: humano = popup secuencial (Aceptar = quitar un paso a esa unidad; Cancelar = pasar a la siguiente); IA = peso aprendido; en red = orden por defecto.
  GDDeploy.overstackPick = (st_, side, live, excess, kind) => { const c = ctl(side); if (c > 0) return GDAI.overstackPick(st_, side, live, excess, kind, c); if (netOn) return null;
    for (let r = 0; r < 20; r++) for (const u of live) if (confirm('Sobreapilamiento (5.0): el hex ' + u.hex + ' de ' + (side === 'german' ? 'los alemanes' : 'los soviéticos') + ' excede el límite (' + (kind === 'veh' ? '6 pasos de Vehículos/Carriers' : '30 pasos de Infantería/Armas') + '): faltan ' + excess + ' paso(s) por destruir.\n¿Destruir 1 paso de «' + ((u.ty && u.ty.name) || u.uid) + '» (' + u.steps + ' pasos)?\nAceptar = sí · Cancelar = preguntar por la siguiente unidad')) return u;
    return null; };
  GDState.humanInitChoice = (st_, kind, winner) => { if (netOn) return 'first'; return confirm('Iniciativa (2.0): ' + (winner === 'german' ? 'el jugador alemán' : 'el jugador soviético') + ' gana la tirada para la ' + (kind === 'art' ? 'Fase de Aviones y Artillería' : 'Fase de Acción') + '.\nAceptar = ir PRIMERO · Cancelar = ir SEGUNDO') ? 'first' : 'second'; };
  // 15.0: «The firing player chooses whether to respond to the Trigger and which stack to fire»: IA = aprendida; humano = popup secuencial (Aceptar = dispara ese stack; Cancelar = siguiente; al final, no responde); en red = el de mayor fuerza.
  GDActions.owChoose = (st_, map_, side, trig, kind, opts, vs) => { const c = ctl(side); if (c > 0) return GDAI.owChoose(st_, map_, side, c, trig, kind, opts, vs); if (netOn) return opts[0].h;
    const nm = { move: 'Movimiento', fire: 'Fuego', recovery: 'Recuperación', final: 'Final' }[kind] || kind;
    for (const o of opts) if (confirm('Overwatch (15.0) · Trigger de ' + nm + ' en ' + trig + '.\n¿Disparar con el stack de ' + o.h + ' (' + o.units.map(u => ((u.ty && u.ty.name) || u.uid) + ' ×' + u.steps).join(', ') + ')?\nAceptar = disparar · Cancelar = ' + (o === opts[opts.length - 1] ? 'no responder' : 'ver el siguiente stack'))) return o.h;
    return null; };
  GDActions.owChooseFinal = (st_, map_, side, origin, units) => { const c = ctl(side); if (c > 0) return GDAI.owChooseFinal(st_, map_, side, c, origin, units); if (netOn) return true; return confirm('Overwatch Final (15.1d) contra el ' + 'Asalto/Overrun en ' + origin + ': ¿disparar con ' + units.map(u => ((u.ty && u.ty.name) || u.uid) + ' ×' + u.steps).join(', ') + '?\nAceptar = disparar · Cancelar = no responder'); };
  // 17.4d: el jugador dueño puede terminar la retirada en un hex Protective/Partly Protective (o seguir): humano = popup secuencial; IA = su heurística; en red = la de por defecto.
  // BR 3.4c: pérdidas del banzai japonés: la IA por peso aprendido; el humano elige la unidad que pierde cada paso
  GDStatus.banzaiPick = (st_, us, n) => { const c = ctl('german'); if (c > 0) return GDAI.banzaiPick(st_, us, n, c); if (netOn) return null;
    for (let r = 0; r < 20; r++) for (const u of us) if (confirm('Banzai (BR 3.4c): el stack pierde ' + n + ' paso(s).\n¿Pierde 1 paso «' + ((u.ty && u.ty.name) || u.name || u.uid) + '» (' + u.steps + ' pasos)?\nAceptar = sí · Cancelar = preguntar por la siguiente unidad')) return u; return null; };
  GDStatus.syrHuman = side => ctl(side) === 0 && !netOn;
  GDStatus.syrChoose = (st_, side, from, opts, dflt) => { const T_ = { woods: 'bosque', village: 'aldea', buildings: 'edificios', obscured: 'terreno cubierto', clear: 'campo abierto' };
    /* 17.4b/d: el dueño retira el stack hex a hex por cualquier ruta legal (recta, sin doubling back); en un hex Protective/Partly puede terminar aquí */
    const eqP = (a, b) => a.length === b.length && a.every((x, k) => x === b[k]);
    let pre = [], acc = false;   /* acc: el dueño aceptó algún diálogo */
    for (let guard = 0; guard < 40; guard++) {
      const here = pre.length ? opts.find(o => eqP(o.path, pre)) : null, nxt = [], seenN = new Set();
      for (const o of opts) if (o.path.length > pre.length && eqP(o.path.slice(0, pre.length), pre) && !seenN.has(o.path[pre.length])) { seenN.add(o.path[pre.length]); nxt.push(o); }
      const cand = [];   /* {label, apply} */
      if (here && nxt.length) cand.push({ end: true, o: here });
      for (const o of nxt) cand.push({ end: false, o });
      if (!cand.length) return pre.length ? pre : dflt;
      if (cand.length === 1) { const c = cand[0]; if (c.end) return c.o.path; pre = c.o.path.slice(0, pre.length + 1); if (c.o.path.length === pre.length && !opts.some(q => q.path.length > pre.length && eqP(q.path.slice(0, pre.length), pre))) return c.o.path; continue; }
      let took = null;
      for (let k = 0; k < cand.length && !took; k++) { const c = cand[k], o = c.o;
        if (c.end) { if (confirm('Retirada (SYR, 17.4d) desde ' + from + ': el stack está en ' + o.end + ' (' + (T_[o.terrain] || o.terrain) + ', Protective/Partly Protective, ' + o.len + ' hex' + (o.len > 1 ? 'es' : '') + ').\n¿Terminar la retirada aquí?\nAceptar = terminar aquí · Cancelar = ver la siguiente opción')) return o.path; }
        else { const h = o.path[pre.length]; if (confirm('Retirada (SYR, 17.4b/d) desde ' + from + ': ¿retirar el stack ' + (pre.length ? 'ahora ' : '') + 'al hex ' + h + ' (hex ' + (pre.length + 1) + ' de la ruta)?\nAceptar = ir a ' + h + ' · Cancelar = ver la siguiente opción')) { took = o; acc = true; pre = o.path.slice(0, pre.length + 1); } } }
      if (!took) { if (!acc) return dflt; const d = dflt && dflt.length >= pre.length && eqP(dflt.slice(0, pre.length), pre) ? dflt : null; if (d) return d; const f = cand[cand.length - 1].o; return f.path; }
      if (opts.some(o => eqP(o.path, pre)) && !opts.some(o => o.path.length > pre.length && eqP(o.path.slice(0, pre.length), pre))) return pre;
    }
    return dflt; };
  // GD'42 3.6 Comisarios: «may choose to lose a step (one per stack) and ignore the suppression»: decisión del dueño en el momento. IA = aprendida; humano = popup (Aceptar = pierde 1 paso esa unidad; Cancelar = siguiente / aceptar la supresión).
  GDStatus.commissarChoose = (st_, hex, stk, opts) => { const side = 'soviet', c = ctl(side); if (c > 0) return GDAI.commissarChoose(st_, side, c, stk, opts); if (netOn) return null;
    for (const u of stk) if (confirm('Comisario (GD\'42 3.6) en ' + hex + ': el stack ha recibido un resultado de Supresión.\n¿Perder 1 paso de «' + ((u.ty && u.ty.name) || u.uid) + '» (' + u.steps + ' pasos) para ignorar la supresión? (uno por stack y fase)\nAceptar = sí · Cancelar = ' + (u === stk[stk.length - 1] ? 'quedar Suppressed' : 'probar con la siguiente unidad'))) return u;
    return null; };
  // 17.1c: «If more than one battalion has units equidistant, the opposing player decides which battalion the eliminated unit is applied to»: humano rival = popup; IA = el de mayor Battalion Morale (más dañino); en red = ese mismo.
  GDState.bnTieChoose = (st_, u, ord, decider, val) => { if (ctl(decider) > 0 || netOn) return ord[0];
    for (const k of ord) if (confirm('Battalion Morale (17.1c): una unidad ' + (u.side === 'german' ? 'alemana' : 'soviética') + ' sin batallón («' + ((u.ty && u.ty.name) || u.uid) + '») ha sido eliminada y hay batallones equidistantes.\nComo jugador rival decides: ¿aplicarla al batallón «' + k + '» (BM actual ' + val(k) + ')?\nAceptar = ese batallón · Cancelar = ver el siguiente')) return k;
    return ord[0]; };
  // 9.2b: «P-firers... may choose either type of fire against B-targets»: IA = aprendida; humano = popup (Aceptar = Point Fire · Cancelar = Area Fire); en red = Point.
  GDActions.owFireType = (st_, map_, side, trig, kind, targets, firers) => { const c = ctl(side); if (c > 0) return GDAI.owFireType(st_, map_, side, c, trig, kind, targets, firers); if (netOn) return 'point';
    return confirm('Overwatch (9.2b): tus armas P (' + firers.map(u => (u.ty && u.ty.name) || u.uid).join(', ') + ') responden en ' + trig + ' y el blanco es un B-target (' + targets.map(u => (u.ty && u.ty.name) || u.uid).join(', ') + ').\n¿Con qué tipo de fuego?\nAceptar = Point Fire · Cancelar = Area Fire') ? 'point' : 'area'; };
  GDActions.owVehSYR = (st_, map_, side, vs, trig) => { const c = ctl(side); if (c > 0) return GDAI.owVehSYR(st_, map_, side, c, vs, trig); return confirm('Point Fire sobre ' + trig + ': ¿hacer una SYR con ' + vs.map(u => u.name || u.uid).join(', ') + ' en lugar de disparar Overwatch? (15.2h)\nAceptar = SYR de Vehicle · Cancelar = Overwatch normal'); };
  // 18.10b: «offers a Fire-based Overwatch Trigger at ONE hex containing an On-Map Artillery unit that participated»: el jugador que dispara elige el hex. IA = aprendida (agresión); humano = popup numérico; en red = el primero.
  GDActions.owTrigPicker = (st_, side, hexes, m) => { if (netOn) return hexes[0]; if (ctl(side) > 0) return GDAI.owTrigPick ? GDAI.owTrigPick(st_, side, ctl(side), hexes) : hexes[0]; const r = prompt('Artillería on-map (18.10b): la misión ofrece UN Trigger de Overwatch en un hex con artillería participante; elige el hex\n' + hexes.map((h, i) => (i + 1) + '. ' + h).join('\n') + '\nNúmero (vacío = el primero):'); const i = parseInt(r, 10) - 1; return hexes[i] || hexes[0]; };
  GDActions.igPicker = (st_, who, cands, gun) => { if (ctl(who) > 0) return GDAI.igPick ? GDAI.igPick(st_, who, ctl(who), cands, gun) : null; const nm = u => (u.name || u.uid) + ' (' + u.steps + ' pasos, ' + (u.ty.defense.label || '') + ')'; const r = prompt('Infantry Gun (24.5b): ' + (gun.name || gun.uid) + ' ataca un Point; elige el objetivo\n' + cands.map((u, i) => (i + 1) + '. ' + nm(u)).join('\n') + '\nNúmero (vacío = el más valioso):'); const i = parseInt(r, 10) - 1; return cands[i] || null; };
  // 16.0 AT Rolls: «each step ... can make one AT Roll against one Vehicle, Carrier or B-target step»: el atacante designa el objetivo de cada tirada. IA = aprendida; humano = popup (número); en red = el primero.
  GDActions.atPicker = (st_, who, cands, info) => { if (netOn) return null; if (ctl(who) > 0) return GDAI.atPick ? GDAI.atPick(st_, who, ctl(who), cands) : null; const nm = u => (u.name || u.uid) + ' (' + u.steps + ' pasos' + (u.ty && u.ty.defense && u.ty.defense.label ? ', ' + u.ty.defense.label : '') + ')'; const r = prompt('AT Roll (16.0) ' + info.roll + '/' + info.of + ': elige el paso objetivo\n' + cands.map((u, i) => (i + 1) + '. ' + nm(u)).join('\n') + '\nNúmero (vacío = el primero):'); const i = parseInt(r, 10) - 1; return cands[i] || null; };
  // 17.4l: «the owning player may, at his option, convert the SYR into a Paralyzed result» (SYR por Artillery Mission en la Aircraft & Artillery Phase): IA = aprendida; humano = popup (Aceptar = Paralyzed · Cancelar = SYR); en red = SYR.
  GDStatus.artSyrChoice = (st_, map_, hex, side) => { if (netOn) return false; if (ctl(side) > 0) return GDAI.artSyrChoice ? GDAI.artSyrChoice(st_, side, ctl(side)) : false; return confirm('Artillery Mission (17.4l): tu stack en ' + hex + ' recibe un resultado SYR.\n¿Convertirlo en Paralyzed (te quedas en el hex) en lugar de hacer la SYR?\nAceptar = Paralyzed · Cancelar = SYR'); };
  // 15.2c/15.2f: Overwatch: «the firing player may, at his discretion, use the terrain of the center of the hexside crossed rather than the terrain of the hex»: IA = aprendida (nivel); humano = popup (Aceptar = terreno del lado · Cancelar = terreno del hex); en red = el del hex.
  GDActions.owHexside = (st_, map_, side, trigHex, from, hexTerr, sideTerr, units) => { if (netOn) return false; if (ctl(side) > 0) return GDAI.owHexside ? GDAI.owHexside(st_, side, ctl(side)) : false; return confirm('Overwatch (15.2c/15.2f): el objetivo está en ' + trigHex + ' (terreno «' + hexTerr + '»), pero el lado de hex cruzado (desde ' + from + ') es «' + sideTerr + '».\n¿Usar el terreno del lado para la distancia de detección, la Fire Table y las Morale Checks?\nAceptar = terreno del lado · Cancelar = terreno del hex'); };
  // 16.1a/16.1f/22.0h AT Rolls: «No unit is ever required to make an AT Roll attack» y «before or after Area Fires as desired»: IA = aprendida; humano = popup numérico; en red = después del fuego de área (comportamiento por defecto).
  GDActions.atDecider = (st_, map_, side, us, hex, ctx) => { const dflt = ctx && ctx.defer ? 'before' : 'after'; if (netOn) return dflt; if (ctl(side) > 0) return GDAI.atDecide ? GDAI.atDecide(st_, map_, side, ctl(side), us, hex, ctx || {}) : dflt;
    const r = prompt('AT Rolls (16.0) contra ' + hex + ' con ' + us.map(u => (u.name || u.uid) + ' (' + u.steps + ')').join(', ') + '.\nNo son obligatorias: una tirada original de 3 o menos destruye un paso atacante (16.1e).\n1 = AT Rolls DESPUÉS del fuego de área\n2 = AT Rolls ANTES del fuego de área\n3 = SÓLO AT Rolls (sin fuego de área, 16.1g)\n0 = NO hacer AT Rolls\nNúmero (vacío = 1):'); if (r === null) return 'none'; const n = parseInt(r, 10); return n === 0 ? 'none' : n === 2 ? 'before' : n === 3 ? 'only' : 'after'; };
  GDActions.pfPicker = (st_, who, cands, role) => { if (ctl(who) > 0 || cands.length < 2) return null; const nm = u => (u.name || u.uid) + ' (' + u.steps + ' pasos)'; const r = prompt('Point Fire (10.0h): ' + (role === 'firer' ? 'elige el paso a destruir (atacante)' : 'elige el paso a perder (defensor)') + '\n' + cands.map((u, i) => (i + 1) + '. ' + nm(u)).join('\n') + '\nNúmero (vacío = automático):'); const i = parseInt(r, 10) - 1; return cands[i] || null; };
  // GD'42 2.4 / 3.8 (Reemplazos): el jugador elige a quién se añaden los pasos y dónde se coloca cada vehículo recuperado; la IA decide por autoaprendizaje (AI.replPick).
  GDRepl.picker = (st_, who, kind, cands, left, map_) => { if (ctl(who) > 0) return GDAI.replPick ? GDAI.replPick(st_, who, ctl(who), kind, cands, left, map_) : null;
    if (kind === 'inf' || kind === 'sveh') { const r = prompt('Reemplazos (' + (who === 'german' ? '2.4' : '3.8') + '): quedan ' + left + ' pasos. Elige la unidad que los recibe\n' + cands.map((u, i) => (i + 1) + '. ' + (u.name || u.uid) + ' en ' + u.hex + ' (' + u.steps + '/' + u.stepsMax + ')').join('\n') + '\nNúmero y, opcional, nº de pasos (p. ej. "2 1"; vacío = automático):'); if (r == null) return null; const m = String(r).trim().split(/\s+/), c = cands[parseInt(m[0], 10) - 1]; return c ? { uid: c.uid, n: parseInt(m[1], 10) || undefined } : null; }
    const r = prompt('Reemplazos de vehículos (2.4): quedan ' + left + ' pasos\n' + cands.map((o, i) => (i + 1) + '. ' + (o.t === 'ret' ? 'Devolver ' + (o.u.name || o.u.uid) + ' (hexes legales: ' + o.hexes.length + ')' : 'Añadir pasos a ' + (o.u.name || o.u.uid) + ' en ' + o.u.hex + ' (hasta ' + o.room + ')')).join('\n') + '\nNúmero (vacío = automático):'); const o = r == null ? null : cands[parseInt(r, 10) - 1]; if (!o) return null;
    if (o.t === 'add') return { uid: o.u.uid, t: 'add' };
    const h = prompt('Hex donde colocar ' + (o.u.name || o.u.uid) + ' (a ≤5 hexes de un Vehicle de su formación y a >8 de todo enemigo)\nLegales: ' + o.hexes.slice(0, 60).join(' ') + (o.hexes.length > 60 ? ' … (' + o.hexes.length + ')' : '') + '\nHex (vacío = el primero):'); const hx_ = h && o.hexes.find(x => x.toLowerCase() === String(h).trim().toLowerCase()); return { uid: o.u.uid, t: 'ret', hex: hx_ || o.hexes[0] }; };
  GDActions.areaPicker = (st_, who, cands, role) => { if (ctl(who) > 0) return null; const r = prompt('Area Fire (10.0f): ' + (role === 'first' ? 'primera baja: elige entre las unidades mayores' : role === 'def' ? 'defensor: elige la unidad que pierde un paso' : 'atacante: elige la unidad que pierde un paso') + '\n' + cands.map((u, i) => (i + 1) + '. ' + (u.name || u.uid) + ' (' + u.steps + ' pasos)').join('\n') + '\nNúmero (vacío = automático):'); const i = parseInt(r, 10) - 1; return cands[i] || null; };
  GDStatus.asSupDecider = (st_, map_, side, stk, hex) => { const c = ctl(side); if (c > 0) return GDAI.asSupChoice(st_, side, c, stk); return confirm('Asalto en ' + hex + ': segundo resultado Suppressed. ¿Perder un paso de la mayor unidad en lugar de hacer SYR? (22.0c)\nAceptar = perder un paso · Cancelar = SYR') ? 'step' : 'syr'; };
  const ik = () => { const u = sel && st && st.units[sel], v = $('impSel') && $('impSel').value; return u && u.category === 'vehicle' && v ? (v === 'rest' ? 'rest' : +v) : undefined; };   // 20.2: Vehicle Impulses
  if ($('impSel')) $('impSel').onchange = () => { reachSet = (play && act === 'move' && sel && st.units[sel].mode === 'move') ? A_.reach(st, map, sel, undefined, ik()) : {}; draw(); };
  // 24.1: montar / desmontar (Vehicles como Carriers)
  $('bMnt').onclick = () => { const p = sel && st.units[sel]; if (!p || !p.hex) { info.textContent = 'Selecciona la unidad que se sube'; return; }
    const cs = Object.values(st.units).filter(v => v.hex === p.hex && v.category === 'vehicle' && v.side === p.side && v.steps > 0 && !A_.canCarry(st, p, v)); if (!cs.length) { const v0 = Object.values(st.units).find(v => v.hex === p.hex && v.category === 'vehicle' && v.side === p.side); info.textContent = 'No se puede montar: ' + (v0 ? A_.canCarry(st, p, v0) : 'no hay Vehicle en el hex'); return; }
    let c = cs[0]; if (cs.length > 1) { const k = parseInt(prompt('¿En qué Vehicle? (número)\n' + cs.map((v, i) => (i + 1) + ': ' + v.name).join('\n'), '1'), 10); if (!(k >= 1 && k <= cs.length)) return; c = cs[k - 1]; }
    const r = A_.mount(st, p.uid, c.uid); info.textContent = r.ok ? p.name + ' monta en ' + c.name + ' (3 MP al Vehicle, 1 a la unidad)' : 'No se puede montar: ' + r.why; reachSet = {}; panel(); draw(); };
  $('bDis').onclick = () => { const p = sel && st.units[sel]; if (!p) return; const r = A_.dismount(st, p.uid); info.textContent = r.ok ? p.name + ' desmonta' : 'No se puede desmontar: ' + r.why; reachSet = {}; panel(); draw(); };
  const recBtn = () => { const u = sel && st && st.units[sel]; if (!u || !u.hex || u.side !== st.active) { info.textContent = 'Selecciona una unidad Suppressed/Paralyzed propia'; return; } if (!GDStatus.canRecover(st, u.hex, ARTMISSION.inAttackZone(st, map, u.hex), u.side)) { info.textContent = 'No puede recuperarse (17.7: ya recuperó en esta fase, Artillery Attack Zone o sin marcador)'; return; } const rr = GDActions.recoverStack(st, map, u.hex, u.side, false); info.textContent = 'Recuperación (17.7): Suppressed retirado / Paralyzed → Suppressed' + (rr.ow ? ' · ¡Overwatch de Recuperación del rival disparó!' : ''); try { render(); } catch (e) {} };
  $('bRec').onclick = recBtn;
  // 17.4 (1): SYR voluntaria en lugar de mover: la pila del hex de la unidad seleccionada (todas las no Suppressed/Paralyzed)
  if ($('bSyr')) $('bSyr').onclick = () => { const u = sel && st && st.units[sel]; if (!u || !u.hex || u.side !== st.active) { info.textContent = 'Selecciona una unidad propia (la SYR voluntaria afecta a todo su hex)'; return; }
    const stk = GDState.stackAt(st, u.hex, u.side).filter(x => !x.status.suppressed && !x.status.paralyzed); if (!window.confirm('SYR voluntaria (17.4) en lugar de mover: ' + stk.map(x => x.name || x.uid).join(', ') + '.\nRetroceden juntas 3 hexes (6 si son sólo Vehicles/Carriers), quedan Suppressed y no pueden mover más esta fase. Los Suppressed/Paralyzed se quedan.\n¿Hacerla?')) return;
    const r = GDActions.voluntarySYR(st, map, u.hex, u.side); info.textContent = r.ok ? 'SYR voluntaria: ' + r.r.moved.length + ' unidades retroceden' + (r.r.to ? ' a ' + r.r.to : '') + (r.r.destroyed.length ? ' · destruidas: ' + r.r.destroyed.length : '') : 'No se puede: ' + r.why; sel = null; reachSet = {}; try { render(); } catch (e) {} };
  const ACT_BTN = { fire: 'bFire', assault: 'bAssault', overrun: 'bOver', smoke: 'bSmk' };
  $('actSel').onchange = e => { const t = e.target.value; if (act !== 'move' && ACT_BTN[act]) $(ACT_BTN[act]).click(); else if (act !== 'move') act = 'move'; if (t !== 'move') { if (act !== t) $(ACT_BTN[t]).click(); } else { reachSet = sel && st && st.units[sel] && st.units[sel].mode === 'move' ? A_.reach(st, map, sel, undefined, ik()) : {}; draw(); } info.textContent = 'Acción: ' + e.target.selectedOptions[0].textContent; };
  const syncLand = () => { const v = ACT_BTN[act] || act === 'move' ? act : null; if (v && $('actSel').value !== v) $('actSel').value = v; $('lnext').hidden = $('bNext').hidden; };
  $('lnext').onclick = () => $('bNext').click();
  function buildLMenu() { lmenu.innerHTML = '<div class="lsec">Acciones y paneles</div>';
    for (const b of $('top').querySelectorAll('button')) { if (b.id === 'bNext' || b.hidden) continue; const c = document.createElement('button'); c.textContent = b.textContent; if (b.classList.contains('on')) c.classList.add('on'); c.onclick = () => { lmenu.classList.remove('show'); b.click(); }; lmenu.appendChild(c); }
    const sec = document.createElement('div'); sec.className = 'lsec'; sec.textContent = 'Opciones'; lmenu.appendChild(sec);
    for (const o of $('top').querySelectorAll('select')) { if (o.id === 'sc') continue; const c = document.createElement('select'); c.innerHTML = o.innerHTML; c.value = o.value; c.title = o.title || o.id; c.onchange = () => { o.value = c.value; o.dispatchEvent(new Event('change')); }; lmenu.appendChild(c); }
    for (const i of $('top').querySelectorAll('input[type=checkbox]')) { const l = document.createElement('label'), c = document.createElement('input'); c.type = 'checkbox'; c.checked = i.checked; c.onchange = () => { i.checked = c.checked; i.dispatchEvent(new Event('change')); }; l.append(c, i.parentElement.textContent.trim() || i.id); lmenu.appendChild(l); } }
  $('lmenuBtn').onclick = () => { if (lmenu.classList.contains('show')) { lmenu.classList.remove('show'); return; } buildLMenu(); lmenu.classList.add('show'); };
  cv.addEventListener('pointerdown', () => lmenu.classList.remove('show'));
  applyOrient();

  // ── Juego en red (WebRTC, sin servidor propio): estado completo tras cada acción del jugador activo; artillería simultánea por mitades ──
  let netOn = false, mySide = null, isHost = false, myReady = false, peerReady = false, lastHash = '', netDirty = false, netSeq = 0;
  const hashStr = t => { let h = 5381; for (let i = 0; i < t.length; i += 7) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return t.length + ':' + h; };
  const sideName = sd => sd === 'german' ? 'alemanes' : 'soviéticos';
  function setNetStat() { const e = $('netst'); if (e) { e.textContent = netOn ? '🟢 Red: ' + sideName(mySide) : ''; e.style.color = '#6c6'; } }
  async function pushState() { if (!netOn || !st) return; const txt = GDSaves.serialize(st), h = hashStr(txt); if (h === lastHash) return; lastHash = h; await GDNet.send({ t: 'state', d: txt, artOpen, seq: ++netSeq }); }
  const artSlice = () => ({ t: 'art', side: mySide, missions: st.arty.missions.filter(m => m.side === mySide), sideData: st.arty.side[mySide], air: st.air ? { sorties: st.air.sorties.filter(x => x.side === mySide), pool: st.air.pool[mySide], flown: st.air.flown[mySide] } : null });
  function netSendArt() { if (netOn && st && st.arty) GDNet.send(artSlice()); }
  function applyArt(m) { if (!st || !st.arty) return; const a = st.arty; a.missions = a.missions.filter(x => x.side !== m.side).concat(m.missions); a.side[m.side] = m.sideData;
    if (st.air && m.air) { st.air.sorties = st.air.sorties.filter(x => x.side !== m.side).concat(m.air.sorties); st.air.pool[m.side] = m.air.pool; st.air.flown[m.side] = m.air.flown; } }
  function netReady() { if (myReady) { info.textContent = 'Ya estás listo; esperando al rival…'; return; } myReady = true; netSendArt(); GDNet.send({ t: 'ready' }); info.textContent = 'Listo. Esperando al rival…'; maybeResolve(); }
  function maybeResolve() { if (myReady && peerReady && isHost) { myReady = peerReady = false; resolveArty(); pushState(); } }
  function netShow() { sel = null; reachSet = {}; fan = null; plSide = mySide; $('pl').value = plSide; $('pl').disabled = true; if (!artOpen) $('art').classList.remove('show'); hud(); panel(); draw(); }
  // En red no se graban eventos: el rastro del rival se reconstruye comparando el estado anterior y el recibido (movimientos y bajas).
  let netKey = '', netRec = null;
  function netDiff(old, nw) { if (!old || !nw || !mySide) return; const rv = mySide === 'german' ? 'soviet' : 'german'; if (nw.active !== rv) return; const k = nw.turn + '|' + nw.phase + '|' + nw.active;
    if (k !== netKey) { netKey = k; netRec = { side: rv, snap: null, ev: [] }; lastRec[rv] = netRec; }
    for (const u of Object.values(nw.units)) { const o = old.units[u.uid]; if (!o) continue;
      if (u.side === rv && u.hex && o.hex && u.hex !== o.hex && u.steps > 0) netRec.ev.push({ k: 'move', uid: u.uid, side: rv, from: o.hex, to: u.hex });
      if (u.side === mySide && o.hex && u.steps < o.steps) netRec.ev.push({ k: 'hit', to: o.hex, from: [] }); } }
  function netInstall(m, fresh) { const old0 = fresh ? null : st; GDActions.bind(null); st = GDSaves.deserialize(m.d, types); if (old0) netDiff(old0, st); GDActions.syncAll(st); GDActions.bind(st); artOpen = !!m.artOpen; lastHash = hashStr(m.d); busy = false; artPick = null;
    if (fresh) { play = true; scSel.value = m.scenario; $('cG').value = '0'; $('cS').value = '0'; GDOpSheet.map = map; GDVictory.load(window.__victory); map.smoke = h => GDSmoke.blocksLOS(st, h, map); myReady = peerReady = false;
      for (const b of ['bMode','bFire','bAssault','bOver','bOps','bArt','bExit','bSmk','bRec','bSyr','impSel','bMnt','bDis','bGd','bNext']) $(b).hidden = false; $('bStart').hidden = true; $('bSave').hidden = false; hideHome(); }
    else myReady = peerReady = false; setNetStat(); netShow();
    if (st.phase === 'over') { const r = GDVictory.evaluate(st, map); info.textContent = 'FIN · ' + VWIN[r.winner] + ' — ' + r.text; }
    else info.textContent = fresh ? 'Partida en red iniciada: juegas con los ' + sideName(mySide) : (st.active === mySide ? 'Tu turno' : (artOpen ? 'Fase de Aviones y Artillería' : 'Turno del rival')); }
  GDNet.on.msg = m => { if (m.t === 'start') { mySide = m.mySide; isHost = false; netOn = true; netInstall(m, true); } else if (!netOn) return; else if (m.t === 'state') netInstall(m, false); else if (m.t === 'art') { applyArt(m); if (!$('art').classList.contains('show')) return; ARTW(); } else if (m.t === 'ready') { peerReady = true; info.textContent = 'El rival está listo'; maybeResolve(); } };
  GDNet.on.close = () => { if (!netOn) return; netOn = false; $('pl').disabled = false; setNetStat(); info.textContent = 'Rival desconectado. La partida está autoguardada; puedes reconectar desde Inicio.'; autosave(); };
  async function netStartFromHere() { mySide = $('hSide') ? $('hSide').value : plSide; netOn = true; isHost = true; netSeq = 0; const txt = GDSaves.serialize(st); lastHash = hashStr(txt); setNetStat(); netShow();
    await GDNet.send({ t: 'start', d: txt, artOpen, scenario: st.scenario, mySide: mySide === 'german' ? 'soviet' : 'german' }); info.textContent = 'Partida en red iniciada: juegas con los ' + sideName(mySide); }
  setInterval(() => { if (!netOn || !netDirty || !st || !GDNet.connected()) return; netDirty = false; if (artOpen) { netSendArt(); return; } pushState(); }, 120);
  document.addEventListener('click', e => { if (!netOn || !play || !st) return; const b = e.target.closest && e.target.closest('button'); const myTurn = st.active === mySide, artAllowed = artOpen && ['bArt', 'bNext', 'lnext'].includes(b && b.id);
    if (b && ['bMode','bFire','bAssault','bOver','bOps','bExit','bSmk','bRec','bSyr','impSel','bMnt','bDis','bGd','bNext','lnext'].includes(b.id) && !myTurn && !artAllowed) { e.stopImmediatePropagation(); e.preventDefault(); info.textContent = 'Turno del rival: espera a que termine su fase'; return; }
    if (myTurn || artOpen) netDirty = true; }, true);
  document.addEventListener('pointerup', () => { if (netOn && st && (st.active === mySide || artOpen)) netDirty = true; }, true);
  // Asistente de conexión (anfitrión / invitado)
  async function netWizard(role) {
    if (!GDNet.supported()) { info.textContent = 'Este navegador no admite WebRTC'; return; }
    const w = document.createElement('div'); w.id = 'netW'; w.style.cssText = 'position:fixed;inset:0;z-index:120;background:#000c;display:flex;align-items:center;justify-content:center;padding:12px';
    w.innerHTML = '<div style="background:#1d2430;color:#eee;border:1px solid #5a6b85;border-radius:10px;max-width:560px;width:100%;max-height:92vh;overflow:auto;padding:14px;font:14px/1.45 system-ui,sans-serif"><b style="font-size:16px">' + (role === 'host' ? 'Crear partida en red (anfitrión)' : 'Unirme a una partida en red') + '</b><div id="nwBody" style="margin-top:8px"></div><div style="text-align:right;margin-top:10px"><button id="nwX" style="padding:6px 14px">Cerrar</button></div></div>';
    document.body.appendChild(w); const body = w.querySelector('#nwBody'), close = () => w.remove(); w.querySelector('#nwX').onclick = close;
    const ta = (id, ro, ph) => '<textarea id="' + id + '" ' + (ro ? 'readonly' : '') + ' placeholder="' + (ph || '') + '" style="width:100%;height:84px;font:11px monospace;background:#0f141a;color:#cfe;border:1px solid #3a4558;border-radius:6px;padding:6px"></textarea>';
    const copyBtn = id => '<button class="nwCp" data-t="' + id + '" style="padding:5px 10px">Copiar</button><button class="nwSh" data-t="' + id + '" style="padding:5px 10px;margin-left:6px">Compartir</button>';
    const bindCopy = () => { for (const b of w.querySelectorAll('.nwCp')) b.onclick = async () => { const t = w.querySelector('#' + b.dataset.t); t.select(); try { await navigator.clipboard.writeText(t.value); b.textContent = 'Copiado ✓'; } catch (e) { document.execCommand && document.execCommand('copy'); } };
      for (const b of w.querySelectorAll('.nwSh')) b.onclick = () => { const t = w.querySelector('#' + b.dataset.t).value; if (navigator.share) navigator.share({ text: t }).catch(() => {}); else b.textContent = 'Usa Copiar'; }; };
    GDNet.on.open = () => { netOn = true; setNetStat(); const wz = $('netW'); if (wz) wz.remove(); info.textContent = 'Conectado con el rival ✓'; if ($('home')) showHome(); };
    if (role === 'host') { body.innerHTML = '<div style="opacity:.8">Paso 1 · Envía este código a tu rival (mensaje, correo…):</div><div id="nwWait" style="margin:6px 0">Generando código…</div>';
      const code = await GDNet.host(); body.innerHTML = '<div style="opacity:.8">Paso 1 · Envía este código a tu rival (mensaje, correo…):</div>' + ta('nwOut', true) + copyBtn('nwOut') + '<div style="opacity:.8;margin-top:12px">Paso 2 · Pega aquí el código de respuesta que te devuelva:</div>' + ta('nwIn', false, 'código de respuesta…') + '<button id="nwGo" style="padding:6px 14px;margin-top:6px">Conectar</button><div id="nwSt" style="margin-top:8px;color:#e90"></div>';
      w.querySelector('#nwOut').value = code; bindCopy(); w.querySelector('#nwGo').onclick = async () => { try { w.querySelector('#nwSt').textContent = 'Conectando…'; isHost = true; await GDNet.accept(w.querySelector('#nwIn').value); } catch (e) { w.querySelector('#nwSt').textContent = 'Código no válido: ' + e.message; } }; }
    else { body.innerHTML = '<div style="opacity:.8">Paso 1 · Pega el código que te ha enviado el anfitrión:</div>' + ta('nwIn', false, 'código del anfitrión…') + '<button id="nwGo" style="padding:6px 14px;margin-top:6px">Generar respuesta</button><div id="nwOutBox"></div><div id="nwSt" style="margin-top:8px;color:#e90"></div>';
      w.querySelector('#nwGo').onclick = async () => { try { w.querySelector('#nwSt').textContent = 'Generando respuesta…'; isHost = false; const code = await GDNet.join(w.querySelector('#nwIn').value); w.querySelector('#nwOutBox').innerHTML = '<div style="opacity:.8;margin-top:12px">Paso 2 · Devuelve este código al anfitrión; la conexión se abrirá sola:</div>' + ta('nwOut', true) + copyBtn('nwOut'); w.querySelector('#nwOut').value = code; bindCopy(); w.querySelector('#nwSt').textContent = 'Esperando al anfitrión…'; } catch (e) { w.querySelector('#nwSt').textContent = 'Código no válido: ' + e.message; } }; }
  }
  // ── Confirmar mis acciones (opcional, desactivado por defecto; vale para 1 y 2 jugadores) ──
  const CONF_KEY = 'gd42_confirm_actions'; let confOn = false; try { confOn = localStorage.getItem(CONF_KEY) === '1'; } catch (e) { /* sin almacenamiento */ }
  const confirmOn = () => confOn;
  function askThen(text, fn) {
    if (!confOn) { fn(); return; }
    let ov = document.getElementById('cfOv'); if (ov) ov.remove();
    ov = document.createElement('div'); ov.id = 'cfOv'; ov.style.cssText = 'position:fixed;inset:0;background:#0007;z-index:99;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = '<div role="dialog" aria-modal="true" style="background:#1d2430;color:#eee;border:1px solid #5a6b85;border-radius:10px;max-width:420px;width:100%;padding:16px;font:14px sans-serif"><div style="font-weight:600;margin-bottom:6px">Confirmar acción</div><div id="cfTxt" style="margin-bottom:14px;line-height:1.4"></div><div style="display:flex;gap:10px;justify-content:flex-end"><button id="cfFaq" style="padding:8px 12px;margin-right:auto" title="Reglas aplicables a esta acción">FAQ</button><button id="cfNo" style="padding:8px 16px">Cancelar</button><button id="cfYes" style="padding:8px 16px;background:#2f7d4b;color:#fff;border:0;border-radius:6px">Confirmar</button></div></div>';
    document.body.appendChild(ov); ov.querySelector('#cfTxt').textContent = text;
    const close = () => { ov.remove(); document.removeEventListener('keydown', key, true); };
    const key = e => { if (document.getElementById('faqOv')) return; if (e.key === 'Escape') { e.preventDefault(); close(); info.textContent = 'Acción cancelada'; } else if (e.key === 'Enter') { e.preventDefault(); close(); fn(); } };
    document.addEventListener('keydown', key, true);
    ov.querySelector('#cfNo').onclick = () => { close(); info.textContent = 'Acción cancelada'; }; ov.querySelector('#cfYes').onclick = () => { close(); fn(); }; ov.querySelector('#cfFaq').onclick = showFaq; ov.querySelector('#cfYes').focus(); }
  // Resumen de la acción que ejecutaría un toque en el hex h (null = el toque sólo selecciona/consulta)
  function describeTap(h) { try {
    const here = GDState.at(st, h).filter(u => !u.isMarker), me = mine(), nm = ids => ids.map(i => st.units[i] && st.units[i].name).filter(Boolean).join(', '), foe = here.length && here[0].side !== me ? ' contra ' + here.map(u => u.name).join(', ') : '';
    if (sel && st.units[sel] && st.units[sel].pending && !st.units[sel].hex) return h in reachSet ? 'Desplegar ' + st.units[sel].name + ' en ' + h : null;
    if (act === 'naval') return 'Anotar bombardeo de ' + (GDArt.brShips(st)[navIdx] || '') + ' sobre ' + h;
    if (act === 'trp') return 'Designar TRP en ' + h;
    if (act === 'artEnter' && sel && st.units[sel]) return 'Entrada de artillería ' + st.units[sel].name + ' en ' + h;
    if (act === 'smoke' && sel && st.units[sel]) return 'Humo/Illum con ' + st.units[sel].name + ' sobre ' + h;
    if (act === 'fire' && sel && here.length && here[0].side !== me) { const ids = GDState.live(st, me).filter(u => u.hex && A_.canFire(u, A_.dist(map, u.hex, h, 12))).map(u => u.uid).filter(id => A_.dist(map, st.units[id].hex, st.units[sel].hex, 3) <= 1 || id === sel);
      return 'Disparar con ' + (nm(ids.length ? ids : [sel]) || st.units[sel].name) + ' sobre ' + h + foe; }
    if (act === 'assault' && sel && here.length && here[0].side !== me) { const o = st.units[sel]; return 'Asaltar ' + h + ' con ' + nm(GDState.live(st, me).filter(u => u.hex === o.hex).map(u => u.uid)) + foe; }
    if (act === 'overrun' && sel && orTarget) { const o = st.units[sel]; return 'Overrun sobre ' + orTarget + ' con ' + nm(GDState.live(st, me).filter(u => u.hex === o.hex).map(u => u.uid)) + ', saliendo por ' + h; }
    if (act === 'move' && sel && st.units[sel] && st.units[sel].mode === 'move' && h in reachSet) { const u = st.units[sel], c = reachSet[h]; return 'Mover ' + u.name + ' de ' + u.hex + ' a ' + h + (typeof c === 'number' ? ' (coste ' + c + ' MP)' : ''); }
    return null; } catch (e) { return null; } }
  { const ck = document.getElementById('chkConf'); if (ck) { ck.checked = confOn; ck.onchange = () => { confOn = ck.checked; try { localStorage.setItem(CONF_KEY, confOn ? '1' : '0'); } catch (e) { /* sin almacenamiento */ } info.textContent = confOn ? 'Confirmación de acciones ACTIVADA' : 'Confirmación de acciones desactivada'; }; } }
  function playTap(h) { const d = confirmOn() ? describeTap(h) : null; if (d) askThen(d, () => playTapRun(h)); else playTapRun(h); }
  function playTapRun(h) {
    const here = GDState.at(st, h).filter(u => !u.isMarker), me = mine();
    if (sel && st.units[sel] && st.units[sel].pending && !st.units[sel].hex) { if (h in reachSet) { const u = st.units[sel]; if (!GDActions.ccEntryOk(st, u, h)) { info.textContent = 'CC 2.7: cada Sherman debe entrar apilado con un Firefly de su unidad; coloca primero el Firefly y entra en su casilla'; return; } if (!GDActions.reinfCanEnter(st, map, u, h)) { info.textContent = 'MP insuficientes para entrar en ese hex (27.2a); entrará en un turno posterior (27.2f)'; return; } GDState.place(st, sel, h); GDActions.reinfCharge(st, map, u, h); u.pending = null; u.mode = 'move'; GDActions.reinfHazards(st, map, sel); sel = null; reachSet = {}; panel(); draw(); } return; }
    if (act === 'naval') { const ships = GDArt.brShips(st), r = GDArt.brNavalPlot(st, map, ships[navIdx], h); if (r.ok) { navIdx++; if (navIdx >= ships.length) { act = 'move'; reachSet = {}; info.textContent = 'Bombardeo naval anotado (3.2a): disparará a las ' + GDArt.brNavalTurn(st); } else info.textContent = 'Anotado. Objetivo para ' + ships[navIdx] + ' (hex despejado ≥10 m con LOS desde el borde oeste)'; } else info.textContent = r.why; draw(); return; }
    if (act === 'trp') { if (GDArt.setTRP(st, plSide, h)) info.textContent = 'TRP designado en ' + h + ' (GD\'42 2.1a)'; else info.textContent = 'Sólo el alemán usa TRPs'; act = 'move'; draw(); return; }
    if (act === 'artEnter' && sel && st.units[sel]) { const r = GDActions.enterArtillery(st, map, sel, h); info.textContent = r.ok ? 'La artillería entra en ' + h : 'No válido: ' + r.why; act = 'move'; panel(); draw(); return; }
    if (act === 'smoke' && sel && st.units[sel]) { const t = window.CLOCK.kind(st.turn) === 'Night' ? (window.confirm('¿Illum (Aceptar) o Smoke (Cancelar)?') ? 'Illum' : 'Smoke') : 'Smoke'; const r = A_.indirectSmoke(st, map, sel, h, t); info.textContent = r.ok ? t + (r.type === 'Smoke' ? (r.placed ? ' colocado en ' : ' falla (tirada ' + r.roll + ') en ') : ' en ') + h : 'No: ' + r.why; panel(); draw(); return; }
    if (act === 'fire' && sel && here.length && here[0].side !== me) {
      const ids = GDState.live(st, me).filter(u => u.hex && A_.canFire(u, A_.dist(map, u.hex, h, 12))).filter(u => A_.dist(map, u.hex, h, 12) <= 12).map(u => u.uid);
      const grp = ids.filter(id => A_.dist(map, st.units[id].hex, st.units[sel].hex, 3) <= 1 || id === sel);
      const pt = here.filter(u => u.ty && u.ty.defense && (u.ty.defense.target_class === 'Point' || u.ty.defense.target_class === 'B'));
      const pf = (grp.length ? grp : [sel]).filter(id => st.units[id].ty.fire && st.units[id].ty.fire.firer_class === 'P');
      if (pt.length && pf.length) { lastRep = A_.firePoint(st, map, pf, h, pt.map(u => u.uid)); if (lastRep.ok) { A_.resolveVMFails(st, map, [st.units[sel].hex], { syr: false }); info.textContent = 'Point Fire col ' + lastRep.colLabel + ' tirada ' + (lastRep.roll == null ? '— (a la izquierda de la columna 0: sin efecto, 11.0)' : lastRep.roll) + ' → ' + lastRep.result + ' · destruidos ' + lastRep.killed.length; reachSet = {}; panel(); draw(); return; } }
      lastRep = A_.fireArea(st, map, grp.length ? grp : [sel], h);
      info.textContent = lastRep.ok ? 'Fuego col ' + lastRep.colLabel + ' tirada ' + (lastRep.roll == null ? '— (a la izquierda de la columna 0: sin efecto, 11.0)' : lastRep.roll) + ' → ' + lastRep.result + (lastRep.moraleCheck ? ' · Moral ' + lastRep.moraleCheck.value + '/' + lastRep.moraleCheck.roll + ' → ' + lastRep.moraleCheck.result : '') : 'No se puede disparar: ' + lastRep.why;
      reachSet = {}; panel(); draw(); return;
    }
    if (act === 'assault' && sel && here.length && here[0].side !== me) {
      const o = st.units[sel], grp = GDState.live(st, me).filter(u => u.hex === o.hex).map(u => u.uid);
      const r = A_.assault(st, map, grp, h); lastRep = r;
      info.textContent = r.ok ? 'Asalto: ' + ({ attacker: 'el atacante toma el hex', defender: 'el defensor resiste', draw: 'sin resolver', repelled: 'rechazado por Overwatch' })[r.outcome] + (r.rounds ? ' · ' + r.rounds + ' rondas' : '') : 'No se puede asaltar: ' + r.why;
      sel = null; reachSet = {}; panel(); draw(); return;
    }
    if (act === 'overrun' && sel) {
      if (!orTarget && here.length && here[0].side !== me) { orTarget = h; info.textContent = 'Overrun sobre ' + h + ': toca el hex de salida'; return; }
      if (orTarget) { const o = st.units[sel], grp = GDState.live(st, me).filter(u => u.hex === o.hex).map(u => u.uid); const r = A_.overrun(st, map, grp, orTarget, h); orTarget = null;
        info.textContent = r.ok ? 'Overrun: ' + r.outcome + ' · salen ' + r.exited.length : 'No se puede: ' + r.why; sel = null; panel(); draw(); return; }
    }
    if (act === 'move' && sel && st.units[sel].mode === 'move' && h in reachSet) { { const mates = A_.stackMates ? A_.stackMates(st, sel) : []; const together = mates.length && ik() !== undefined && A_.impUsed && mates.some(o => A_.impUsed(o) > 0 || A_.impUsed(st.units[sel]) > 0) && confirm('20.2f: ¿mover junto con ' + mates.map(o => o.name).join(', ') + ' (pila nueva; Impulses gastados = los del que más haya gastado)?'); if (together) A_.moveStack(st, map, [sel].concat(mates.map(o => o.uid)), h, { impK: ik() }); else A_.move(st, map, sel, h, { impK: ik() }); } if (st.ccMoveWhy) { info.textContent = st.ccMoveWhy; st.ccMoveWhy = null; } const lg = (st.lastMove && st.lastMove.log) || []; if (lg.length) info.textContent = 'Overwatch: ' + lg.map(r => 'col ' + r.colLabel + ' → ' + r.result).join(' | '); sel = null; reachSet = {}; panel(); draw(); return; }
    const own = here.find(u => u.side === me); if (own) { sel = own.uid; reachSet = act === 'move' ? A_.reach(st, map, sel, undefined, ik()) : {}; info.textContent = own.name + ' · ' + own.steps + '/' + own.stepsMax + ' pasos · ' + own.mode + (own.status.suppressed ? ' · Suprimida' : '') + (own.status.paralyzed ? ' · Paralizada' : ''); panel(); draw(); }
    else info.textContent = h + ' · ' + map.terrain(h) + (here.length ? ' · ' + here.map(u => u.name + ' (' + u.steps + ')').join(', ') : '');
  }
  const release = () => { const r = GDState.releaseArrivals(st, st.active); if (r.length) info.textContent = r.length + ' unidades llegan: elige hex de entrada en el panel'; }, A_ = GDActions, hud = () => { undoBtn(); repBtn(); if (window.__mrBtn) window.__mrBtn(); stat.textContent = st.name + ' · ' + st.day + ' ' + st.turn + ' · ' + st.phase + (st.active ? ' · juegan ' + (st.active === 'german' ? 'alemanes' : 'soviéticos') : '') + (st.snow ? ' · NIEVE (visibilidad máx. 3)' : ''); };
  // CC 5.8 regla opcional (13th Field Regiment RCA al comienzo si AMBOS jugadores están de acuerdo): cada bando humano decide en un popup; cada bando IA decide por su peso aprendido; en red se usa «no».
  const isCC58 = st_ => window.CLOCK && window.CLOCK.configId && window.CLOCK.configId() === 'cc' && /^5\.8\b/.test(String(st_.scenario));
  const isCC57 = st_ => window.CLOCK && window.CLOCK.configId && window.CLOCK.configId() === 'cc' && /^5\.7\b/.test(String(st_.scenario));
  const optNorreyAgreed = st_ => { if (netOn) return false; for (const sd of ['german', 'soviet']) { const c = ctl(sd); if (c > 0) { if (!GDAI.optNorreyAgree(st_, sd, c)) return false; } else if (!confirm('Regla opcional del escenario 5.7: si ambos jugadores están de acuerdo, Norrey queda sin defender y sin control inicial canadiense (no la controla nadie), y la compañía C de los RR y sus unidades de apoyo se despliegan en el CDB de Bretteville.\n' + (sd === 'german' ? 'Jugador alemán' : 'Jugador canadiense') + ': ¿aceptas?\nAceptar = sí · Cancelar = no')) return false; } return true; };
  const optCDBAgreed = st_ => { if (netOn) return false; for (const sd of ['german', 'soviet']) { const c = ctl(sd); if (c > 0) { if (!GDAI.optCDBAgree(st_, sd, c)) return false; } else if (!confirm('Regla opcional del escenario 5.7: si ambos jugadores están de acuerdo, se ignoran todas las restricciones de los CDB para el jugador canadiense y las limitaciones a las hojas de operaciones alemanas (batallones de infantería distintos en la misma hoja).\n' + (sd === 'german' ? 'Jugador alemán' : 'Jugador canadiense') + ': ¿aceptas?\nAceptar = sí · Cancelar = no')) return false; } return true; };
  const opt13thAgreed = st_ => { if (netOn) return false; for (const sd of ['german', 'soviet']) { const c = ctl(sd); if (c > 0) { if (!GDAI.opt13thAgree(st_, sd, c)) return false; } else if (!confirm('Regla opcional del escenario 5.8: si ambos jugadores están de acuerdo, el jugador canadiense recibe el 13th Field Regiment RCA (105mm: 55 HE, 15 Humo) al comienzo del escenario, en vez de a las 1640.\n' + (sd === 'german' ? 'Jugador alemán' : 'Jugador canadiense') + ': ¿aceptas?\nAceptar = sí · Cancelar = no')) return false; } return true; };
  $('bStart').onclick = () => { if (lossGate()) return; play = true; GDActions.bind(st); GDOpSheet.map = map; GDVictory.load(window.__victory); GDVictory.initControl(st, map, window.__victory); st.command = $('chkCmd').checked; const fin0 = () => { if (GDArt.brShips(st).length) { st.naval = st.naval || { plots: {} }; if (ctl('german') > 0) GDAI.brNavalPlot(st, map, 'german', ctl('german')); st.naval.locked = true; $('bNav').hidden = true; } GDLearn.begin(st, { german: ctl('german'), soviet: ctl('soviet') }); A_.startTurn(st); GDOpSheet.turnCommand(st); GDState.startTurn(st); GDActions.commandConsolidate(st, map); GDState.nextPhase(st); GDState.nextPhase(st, { defer: true }); if (isCC58(st)) { st.opt13th = opt13thAgreed(st); } if (isCC57(st)) { st.optCDB = optCDBAgreed(st); st.optNorrey = optNorreyAgreed(st); if (st.optNorrey) GDVictory.applyOptNorrey(st, map, window.__victory); } GDArt.init(st, window.__gd); for (const sdB of ['soviet', 'german']) if (ctl(sdB) > 0 && (sdB === 'soviet' || (window.CLOCK && CLOCK.configId() === 'cc'))) GDAI.initialBarrages(st, map, sdB, ctl(sdB), Math.random); /* CC: pre-anotado de ambos bandos al comienzo (5.3 canadiense, 5.6 alemán) */ A_.initMines(st, map, window.__gd); GDAir.init(st, window.__gd, st.scenario); map.smoke = h => GDSmoke.blocksLOS(st, h, map); startArty(); for (const b of ['bMode','bFire','bAssault','bOver','bOps','bArt','bExit','bSmk','bRec','bSyr','impSel','bMnt','bDis','bGd','bNext']) $(b).hidden = false; $('bStart').hidden = true; $('bSave').hidden = false; plSide = st.active; $('pl').value = plSide; release(); hud(); panel(); draw(); autosave(); runAI(); }; const own = []; if (st.command) { const sc = (window.__gd.scenarios || []).find(x => x.id === st.scenario) || {}; for (const sd of ['german', 'soviet']) { const hist = GDOpSheet.historicalTypes((sc[sd] || {}).orders, sd), lv = ctl(sd);
      if (lv > 0) { GDOpSheet.initialSheets(st, sd, { types: GDAI.initialTypes(st, sd, lv, hist) }); }   // IA: decide según sus pesos aprendidos
      else if (confirm('Op Sheets iniciales de ' + (sd === 'german' ? 'los alemanes' : 'los soviéticos') + ' (1.4e / 27.1f).\n\nPropuesta según las órdenes históricas del escenario: ' + hist.map(t => (t.form ? t.form.join('/') + ' → ' : '') + t.type).join('; ') + '.\n\nAceptar = jugar con esas Op Sheets (implementadas antes de empezar).\nCancelar = dibujar tú las que quieras (de cualquier tipo, todas implementadas al empezar).')) GDOpSheet.initialSheets(st, sd, { types: hist });
      else own.push(sd); } }
    if (!own.length) fin0(); else { st.pregame = true; const next = () => { const sd = own.shift(); if (!sd) { st.pregame = false; fin0(); return; } plSide = sd; pregameCb = next; OPW(); }; next(); } };
  $('bMode').onclick = () => { if (!sel) return; const u = st.units[sel]; askThen('Cambiar ' + u.name + ' a modo ' + (u.mode === 'move' ? 'Fuego' : 'Movimiento'), () => { const mt = (A_.isDual(u) && u.mode !== 'move') ? (confirm('24.2b: ' + u.name + ' tiene Integrated Carrier.\nAceptar = movimiento de VEHÍCULO (MA ' + u.ty.move.ma_vehicle + ', objetivo B-' + (u.ty.move.vehicle_move_class === 'tracked' ? 1 : 0) + ')\nCancelar = movimiento a PIE (MA ' + u.ty.move.ma_foot + ')') ? 'vehicle' : 'foot') : undefined; if (A_.setMode(st, sel, u.mode === 'move' ? 'fire' : 'move', mt)) { reachSet = st.units[sel].mode === 'move' ? A_.reach(st, map, sel, undefined, ik()) : {}; draw(); panel(); } }); };
  $('bAssault').onclick = e => { act = act === 'assault' ? 'move' : 'assault'; $('bFire').classList.remove('on'); e.target.classList.toggle('on', act === 'assault'); reachSet = {}; draw(); };
  // GD'42: acciones específicas (1.2c puente, 1.3 consolidación, 2.1a TRP, 2.1b artillería on-map, 3.1e duración de planes)
  $('bGd').onclick = () => {
    const V = GDVictory, side = plSide, bridges = (V.data && V.data.bridges) || {}; let h = '<button id="gdClose" style="float:right">Cerrar</button><h3>GD\'42</h3>';
    for (const n of Object.keys(bridges)) { const b = (st.bridges || {})[n] || {}; h += '<div class="sh">Puente ' + n + ': ' + (b.destroyed ? 'DESTRUIDO · BRT ' + (Math.round((b.brt || 0) * 10) / 10) + '/8 h' : 'intacto') + (side === 'german' && !b.destroyed ? ' <button class="gdBr" data-n="' + n + '">Destruir</button>' : '') + '</div>'; }
    if (side === 'german') { h += '<div class="sh">TRPs (2.1a): ' + ((st.trp || []).join(', ') || 'ninguno') + ' <button id="gdTrp">Designar TRP</button></div>';
      const art = Object.values(st.units).filter(u => u.side === 'german' && u.category === 'artillery_onmap' && u.steps > 0);
      h += '<div class="sh">Artillería on-map (2.1b):' + art.map(u => '<div>' + u.name + ' · ' + (u.box ? 'en caja ' + u.box + ' <button class="gdEn" data-u="' + u.uid + '">Entrar</button>' : (u.hex || '—') + ' <button class="gdEx" data-u="' + u.uid + '">Salir</button>') + '</div>').join('') + '</div>'; }
    else { planDraft = null; const sdv = st.arty && st.arty.side.soviet, bs = sdv ? Object.values(sdv.bats).filter(b => b.kind === 'rocket' || /376/.test(b.name || '') || /376/.test(b.bn || '')) : [];
      if (!(window.CLOCK && CLOCK.configId() === 'cc')) h += '<div class="sh">Barrages preplaneados (3.1e): ' + (GDArt.plotStarted(st) ? 'escenario empezado: llegan al menos 6 h después de trazarse (errata)' : 'trazado libre al inicio del escenario') + '</div>';
      if (!(window.CLOCK && CLOCK.configId() === 'cc')) h += ((st.arty && st.arty.plans) || []).map(p => '<div>#' + p.id + ' ' + p.bats.join('+') + ' · ' + p.startDay + ' ' + p.start + ' · ' + p.duration + ' turno(s) · ' + p.path.join('→') + (p.done ? ' (hecho)' : p.fired ? ' (' + p.fired + '/' + p.duration + ')' : '') + '</div>').join('');
      if (bs.length) h += '<div class="sh">Unidad <select id="pbBat">' + bs.map(b => '<option>' + b.name + '</option>').join('') + '</select> inicio <select id="pbStart"></select> duración <select id="pbDur"><option>1</option><option>2</option><option>3</option></select> <label><input type="checkbox" id="pbFast"> Fast Fire</label> <label><input type="checkbox" id="pbCont"> Continuous</label> <button id="pbGo">Elegir hex objetivo</button></div>'; }
    if (window.CLOCK && CLOCK.configId() === 'cc' && st.arty && st.arty.side[side]) {   // CC 1.2.b: fuego de barrera pre-anotado (ambos jugadores)
      const sc = String(st.scenario).split(' ')[0], started = GDArt.plotStarted(st), okStart = (GDArt.CC_PREREG_START || {})[sc] === side, bsC = Object.values(st.arty.side[side].bats).filter(b => !b.plan);
      h += '<div class="sh">Fuego pre-anotado (CC 1.2.b): ' + (started ? 'empezada la partida: se traza con al menos 6 h de antelación' : okStart ? 'permitido al comienzo (cualquier turno, incluido el primero)' : 'ninguno al comienzo en este escenario') + '</div>';
      h += ((st.arty.plans) || []).filter(p => p.side === side).map(p => '<div>#' + p.id + ' ' + p.bats.join('+') + ' · ' + p.type + ' · ' + p.startDay + ' ' + p.start + ' · ' + p.duration + ' turno(s) · ' + p.path.join('→') + (p.done ? ' (hecho)' : p.fired ? ' (' + p.fired + '/' + p.duration + ')' : '') + '</div>').join('');
      if (bsC.length) h += '<div class="sh">Unidad <select id="pbBat">' + bsC.map(b => '<option>' + b.name + '</option>').join('') + '</select> inicio <select id="pbStart"></select> duración <select id="pbDur"><option>1</option><option>2</option><option>3</option></select> tipo <select id="pbType"><option value="HE">HE</option><option value="Smoke">Humo</option></select> <label><input type="checkbox" id="pbFast"> Fast Fire</label> <label><input type="checkbox" id="pbCont"> Continuous</label> <button id="pbGo">Elegir hex objetivo</button></div>'; }
    if (window.CLOCK && CLOCK.configId() === 'cc') { const vd = window.__victory || {}, decl = (vd.towns || []).filter(t => GDVictory.canDeclareLoss(st, map, t.name, side, vd).ok);   // CC 4.2.c
      h += '<div class="sh">Declarar población perdida (CC 4.2.c): ' + (decl.length ? decl.map(t => '<button class="ccDecl" data-t="' + t.name + '">' + t.name + '</button>').join(' ') : 'solo en la Fase de Mando, si el enemigo tiene una ficha en la población y tus unidades allí están sin asignar') + '</div>'; }
    if (window.CLOCK && CLOCK.configId() === 'cc' && GDActions.ccCanEmergency(st, map).ok && side === 'soviet') h += '<div class="sh">Reserva de emergencia (CC 5.7): <button id="ccEmg">Declarar el envío</button></div>';
    if (window.CLOCK && CLOCK.configId() === 'cc') { const zs = Object.keys(GDActions.CC_ZONES[side] || {}).filter(z => GDActions.ccZoneHexes(map, side, z).length), rp = (st.ccRally && st.ccRally[side]) || [];   // CC 1.4
      const ex = Object.values(st.units).filter(u => u.side === side && GDActions.ccCanExit(st, map, u.uid).ok), off = Object.values(st.units).filter(u => u.side === side && u.offmap && !u.hex && u.steps > 0);
      h += '<div class="sh">Puntos de Reunión (CC 1.4): ' + zs.map(z => '<label><input type="checkbox" class="ccRp" data-z="' + z + '"' + (rp.includes(String(z)) ? ' checked' : '') + '> ' + z + '</label>').join(' ') + '</div>';
      h += '<div class="sh">Salir del mapa (1 MP, unidades que fallan su hoja): ' + (ex.length ? ex.map(u => '<button class="ccExit" data-u="' + u.uid + '">' + (u.name || u.uid) + '</button>').join(' ') : 'ninguna elegible') + '</div>';
      if (off.length) h += '<div class="sh">Fuera del mapa: ' + off.map(u => (u.name || u.uid) + ' <select class="ccEz" data-u="' + u.uid + '">' + zs.flatMap(z => GDActions.ccZoneHexes(map, side, z)).map(x => '<option>' + x + '</option>').join('') + '</select> <button class="ccEnt" data-u="' + u.uid + '">Entrar</button>').join(' · ') + '</div>'; }
    $('ops').innerHTML = h; $('ops').classList.add('show');
    $('gdClose').onclick = () => $('ops').classList.remove('show');
    if ($('ccEmg')) $('ccEmg').onclick = () => askThen('Declarar el envío de la reserva de emergencia canadiense (CC 5.7): el alemán sube un nivel de victoria, el límite de infantería pasa a 3, +1 a la tirada de reserva, se suprimen las restricciones del CDB y entra una formación automáticamente', () => { const r = GDActions.ccDeclareEmergency(st, map); info.textContent = r.ok ? 'Reserva de emergencia enviada' + (r.sent ? ': entra ' + r.sent : '') : 'No se puede: ' + r.why; $('bGd').onclick(); draw(); autosave(); });
    for (const c of document.querySelectorAll('.ccRp')) c.onchange = () => { GDActions.ccSetRally(st, side, Array.from(document.querySelectorAll('.ccRp')).filter(x => x.checked).map(x => x.dataset.z)); $('bGd').onclick(); autosave(); };
    for (const b of document.querySelectorAll('.ccExit')) b.onclick = () => askThen('Sacar del mapa a ' + b.textContent + ' por su Punto de Reunión (CC 1.4, cuesta 1 MP)', () => { const r = GDActions.ccExitMap(st, map, b.dataset.u); info.textContent = r.ok ? 'Sale del mapa por la zona ' + r.zone : 'No se puede: ' + r.why; $('bGd').onclick(); draw(); autosave(); });
    for (const b of document.querySelectorAll('.ccEnt')) b.onclick = () => { const hx = document.querySelector('.ccEz[data-u="' + b.dataset.u + '"]').value; askThen('Entrar al mapa por ' + hx + ' (CC 1.4: paga el coste del primer hex)', () => { const r = GDActions.ccEnterMap(st, map, b.dataset.u, hx); info.textContent = r.ok ? 'Entra en ' + hx : 'No se puede: ' + r.why; $('bGd').onclick(); draw(); autosave(); }); };
    for (const b of document.querySelectorAll('.ccDecl')) b.onclick = () => askThen('Declarar que ' + b.dataset.t + ' pasa a estar controlada por el enemigo (CC 4.2.c)', () => { const r = GDVictory.declareLoss(st, map, b.dataset.t, side, window.__victory); info.textContent = r.ok ? b.dataset.t + ' pasa al control enemigo' : 'No se puede: ' + r.why; $('bGd').onclick(); draw(); autosave(); });
    for (const b of document.querySelectorAll('.gdBr')) b.onclick = () => askThen('Destruir el puente de ' + b.dataset.n, () => { const r = GDActions.destroyBridge(st, V, b.dataset.n); info.textContent = r.ok ? 'Puente destruido' : 'No se puede: ' + r.why; $('bGd').onclick(); draw(); });
    if ($('gdTrp')) $('gdTrp').onclick = () => { act = 'trp'; $('ops').classList.remove('show'); info.textContent = 'Pulsa el hex que será TRP'; };
    for (const b of document.querySelectorAll('.gdEx')) b.onclick = () => { const r = GDActions.exitArtillery(st, map, b.dataset.u); info.textContent = r.ok ? 'La artillería sale a la caja' : 'No se puede: ' + r.why; $('bGd').onclick(); draw(); };
    for (const b of document.querySelectorAll('.gdEn')) b.onclick = () => { sel = b.dataset.u; act = 'artEnter'; $('ops').classList.remove('show'); info.textContent = 'Pulsa un hex del borde este para entrar'; };
    if ($('pbBat')) { const fillStart = () => { const os = GDArt.startOptions(st, [$('pbBat').value], 40); $('pbStart').innerHTML = os.map(o => '<option value="' + o.day + '|' + o.t + '">' + o.day + ' ' + o.t + '</option>').join(''); };
      $('pbBat').onchange = fillStart; fillStart(); $('pbDur').value = String(window.__planDur || 1); $('pbDur').onchange = () => { window.__planDur = +$('pbDur').value; };
      $('pbGo').onclick = () => { const v = ($('pbStart').value || '').split('|'); if (v.length < 2) { info.textContent = 'No hay un inicio legal para esa unidad (3.1e)'; return; } planDraft = { side: (window.CLOCK && CLOCK.configId() === 'cc') ? side : 'soviet', type: $('pbType') ? $('pbType').value : undefined, bats: [$('pbBat').value], fast: $('pbFast').checked, cont: $('pbCont').checked, start: v[1], startDay: v[0], dur: +$('pbDur').value, path: [] }; $('ops').classList.remove('show'); info.textContent = 'Barrage ' + planDraft.bats[0] + ' (' + v[0] + ' ' + v[1] + ', ' + planDraft.dur + ' turno/s): toca el hex objetivo del turno 1'; }; }
  };
  $('bExit').onclick = () => { if (!sel || !GDVictory.canExit(st, map, sel)) { info.textContent = 'Selecciona una unidad soviética en el borde este (NE/SE) del mapa'; return; } if (confOn && !window.__cfExit) { askThen('Sacar ' + st.units[sel].name + ' del mapa por el borde', () => { window.__cfExit = 1; $('bExit').onclick(); window.__cfExit = 0; }); return; } if (GDVictory.exitUnit(st, map, sel)) { info.textContent = 'La unidad sale del mapa (brigadas/regimientos con >=25 pasos de infantería desplazan el nivel: ' + GDVictory.exitCount(st) + ')'; sel = null; panel(); draw(); } };
  $('bOver').onclick = e => { act = act === 'overrun' ? 'move' : 'overrun'; orTarget = null; $('bFire').classList.remove('on'); $('bAssault').classList.remove('on'); e.target.classList.toggle('on', act === 'overrun'); reachSet = {}; draw(); };
  // BR 3.2b: el jugador japonés elige cada turno si un cañón de 70mm actúa como Mortero (fp1, alcance 14) o Infantry Gun
  $('bM70').hidden = !(window.CLOCK && window.CLOCK.configId && window.CLOCK.configId() === 'br');
  $('bM70').onclick = () => { const u = sel && st.units[sel]; if (!u || !GDActions.brIs70(u)) { info.textContent = 'Selecciona un cañón de 70mm (BR 3.2b)'; return; }
    const mort = window.confirm('70mm: ¿Mortero (Aceptar: fuerza 1, alcance 14, fuego indirecto, sin Smoke/Illum) o Infantry Gun (Cancelar: valores de la ficha)?'); const r = GDActions.brMortarMode(u, mort); info.textContent = r.ok ? u.name + ' → ' + (mort ? 'Mortero' : 'Infantry Gun') : r.why; if (typeof draw === 'function') draw(); };
  // BR 3.2a: el japonés anota el objetivo de cada buque antes de que EE.UU. despliegue (modo 'naval': se resaltan los hexes elegibles)
  let navIdx = 0; $('bNav').hidden = true; const navShow = () => { $('bNav').hidden = !(window.CLOCK && window.CLOCK.configId && window.CLOCK.configId() === 'br' && st && window.ARTMISSION.brShips(st).length > 0 && !play); };
  window.__navShow = navShow; navShow();
  $('bNav').onclick = () => { const ships = GDArt.brShips(st); if (!ships.length) return; navIdx = 0; act = 'naval'; reachSet = {}; for (const h of Object.keys(map.hexes)) if (GDArt.brNavalEligible(map, h)) reachSet[h] = true; info.textContent = 'Objetivo para ' + ships[0] + ': toca un hex resaltado (despejado ≥10 m con LOS desde el borde oeste)'; draw(); };
  $('bSmk').onclick = e => { act = act === 'smoke' ? 'move' : 'smoke'; $('bAssault').classList.remove('on'); $('bFire').classList.remove('on'); e.target.classList.toggle('on', act === 'smoke'); reachSet = {}; info.textContent = act === 'smoke' ? 'Selecciona un mortero (>=80mm) o cañón de infantería (>=100mm) y toca el hex' : ''; draw(); };
  $('bFire').onclick = e => { act = act === 'fire' ? 'move' : 'fire'; $('bAssault').classList.remove('on'); e.target.classList.toggle('on', act === 'fire'); reachSet = (act === 'move' && sel) ? A_.reach(st, map, sel, undefined, ik()) : {}; draw(); };
  const ctl = side => +$(side === 'german' ? 'cG' : 'cS').value;
  // 21.1 Minefields de una Prepared Defense implementada: si el bando lo juega un humano, elige él el hex (marcados en el mapa); la IA lo decide el motor.
  // GD'42 1.4g(4)/2.5: al implementarse un Attack soviético, el jugador elige el pueblo VP alemán que nombra (popup); la IA lo decide con sus pesos aprendidos (objPick)
  // BR 2.6: «recuperar terreno perdido» (único Attack de EE.UU. posible de noche): la IA decide por el peso aprendido; el humano elige en un popup
  GDOpSheet.brChooseRecapture = (st_, sheet, lost) => { const c = ctl(sheet.side); if (c > 0) return GDAI.brRecapPick(st_, sheet.side, c, sheet, lost, map); if (netOn && sheet.side !== mySide) return null;
    const a = parseInt(window.prompt('BR 2.6: de noche el EE.UU. sólo puede atacar para recuperar terreno perdido. «' + sheet.name + '»: ¿hex a recuperar? (0 = ataque normal, que de noche no puede implementarse)\n' + lost.map((h, i) => (i + 1) + ') ' + h).join('\n'), '0'), 10); return a >= 1 && a <= lost.length ? lost[a - 1] : null; };
  GDOpSheet.chooseObjective = (st_, sheet, cands) => { const side = sheet.side, c = ctl(side); if (c > 0) return GDAI.pickObjective(st_, side, c, sheet, cands); if (netOn && side !== mySide) return null;
    const txt = cands.map((t, i) => (i + 1) + '. ' + t.name + ' (' + t.vp + ' VP, a ' + t.dist + ' hexes)').join('\n'); const a = parseInt(prompt('Op Sheet de ataque «' + sheet.name + '» (GD\'42 1.4g(4)): elige el pueblo VP alemán que será su objetivo y que se anunciará al alemán (2.5):\n' + txt, '1'), 10); return cands[(a >= 1 && a <= cands.length ? a : 1) - 1]; };
  GDOpSheet.deferNight = side => !ctl(side) && (!netOn || side === mySide);
  GDOpSheet.deferMines = side => !ctl(side) && (!netOn || side === mySide);
  // GD'42 1.1: la tirada de nieve de la Command Phase (2 dados del soviético vs el número del Day Record Track) es automática: se anuncia ANTES de seguir, con botón OK, a quien juegue en este dispositivo
  let snowOpen = false;
  function snowNext() {
    if (!play || !st || !st.pendingSnow) return false; if (snowOpen) return true; const e = st.pendingSnow, L = st.snowLog;
    if (!L || ctl('german') > 0 && ctl('soviet') > 0 || netOn && ctl(mySide) > 0) { st.pendingSnow = null; return false; } snowOpen = true;
    let ov = document.getElementById('snOv'); if (ov) ov.remove(); ov = document.createElement('div'); ov.id = 'snOv'; ov.style.cssText = 'position:fixed;inset:0;background:#0009;z-index:99;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = '<div role="dialog" aria-modal="true" style="background:#1d2430;color:#eee;border:1px solid #5a6b85;border-radius:10px;max-width:420px;width:100%;padding:16px;font:14px sans-serif"><div style="font-weight:600;margin-bottom:6px">Tirada de nieve (GD\'42 1.1)</div><div id="snTxt" style="margin-bottom:12px"></div><button id="snOk" style="padding:8px 14px">OK</button></div>';
    document.body.appendChild(ov); ov.querySelector('#snTxt').textContent = 'Command Phase ' + L.day + ' ' + L.turn + ': el soviético tira 2 dados = ' + L.roll + ' y el número de nieve del Day Record Track es ' + L.number + '+. ' + (L.snow ? 'NIEVE: coste de movimiento de nieve, visibilidad máxima 3 hexes y −2 columnas en la Artillery Adjustment Table durante toda la hora; las salidas aéreas no usadas se pierden.' : 'Sin nieve esta hora.');
    ov.querySelector('#snOk').onclick = () => { ov.remove(); snowOpen = false; if (st.pendingSnow === e) st.pendingSnow = null; autosave(); hud(); panel(); draw(); if (!snowNext()) runAI(); }; return true;
  }
  // CC 2.9: el repliegue nocturno de los 1st Hussars es automático: se anuncia con OK (humano en este dispositivo) antes de continuar
  let nwOpen = false;
  function ccNightNext() {
    if (!play || !st || !st.pendingCCNight) return false; if (nwOpen) return true; const e = st.pendingCCNight;
    if (ctl('soviet') > 0 || netOn && ctl(mySide) > 0 && mySide !== 'soviet') { st.pendingCCNight = null; return false; } nwOpen = true;
    const ov = document.createElement('div'); ov.id = 'nwOv'; ov.style.cssText = 'position:fixed;inset:0;background:#0009;z-index:99;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = '<div role="dialog" aria-modal="true" style="background:#1d2430;color:#eee;border:1px solid #5a6b85;border-radius:10px;max-width:420px;width:100%;padding:16px;font:14px sans-serif"><div style="font-weight:600;margin-bottom:6px">Repliegue nocturno (CC 2.9)</div><div id="nwTxt" style="margin-bottom:12px"></div><button id="nwOk" style="padding:8px 14px">OK</button></div>';
    document.body.appendChild(ov); ov.querySelector('#nwTxt').textContent = 'Primer turno de noche: ' + e.units.length + ' unidad(es) del 1º de Húsares fallan automáticamente en su hoja de operaciones y deben abandonar el mapa lo antes posible (CC 1.4). No pueden volver a entrar antes del primer turno de amanecer del día siguiente.';
    ov.querySelector('#nwOk').onclick = () => { ov.remove(); nwOpen = false; if (st.pendingCCNight === e) st.pendingCCNight = null; autosave(); hud(); panel(); draw(); if (!ccNightNext()) runAI(); }; return true;
  }
  // CC 5.7: decisión OPCIONAL del jugador alemán: traer / retirar el 12 SS Flak Bn (popup en la Fase de Mando; la IA decide con el peso aprendido ccFlak)
  let flOpen = false;
  function ccFlakNext() {
    if (!play || !st || !st.pendingCCFlak) return false; if (flOpen) return true; const e = st.pendingCCFlak;
    if (ctl('german') > 0 || netOn && ctl(mySide) > 0 && mySide !== 'german') { st.pendingCCFlak = null; return false; } flOpen = true;
    const ov = document.createElement('div'); ov.id = 'flOv'; ov.style.cssText = 'position:fixed;inset:0;background:#0009;z-index:99;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = '<div role="dialog" aria-modal="true" style="background:#1d2430;color:#eee;border:1px solid #5a6b85;border-radius:10px;max-width:440px;width:100%;padding:16px;font:14px sans-serif"><div style="font-weight:600;margin-bottom:6px">12 SS Flak Bn (CC 5.7)</div><div id="flTxt" style="margin-bottom:12px"></div><div id="flBtns" style="display:flex;gap:8px;flex-wrap:wrap"></div></div>';
    document.body.appendChild(ov); const tx = ov.querySelector('#flTxt'), bt = ov.querySelector('#flBtns');
    const close = msg => { ov.remove(); flOpen = false; if (st.pendingCCFlak === e) st.pendingCCFlak = null; if (msg) info.textContent = msg; autosave(); hud(); panel(); draw(); if (!ccFlakNext()) runAI(); };
    const btn = (t, f) => { const b = document.createElement('button'); b.textContent = t; b.style.padding = '8px 14px'; b.onclick = f; bt.appendChild(b); };
    if (e.off) { tx.textContent = 'Puedes traer al mapa las ' + e.off + ' piezas del 12 SS Flak Bn. Entrarían por las Zonas 3–6 dentro de una hoja de operaciones implementada y no podrían ejecutar misiones de artillería el turno en que entran. ¿Las traes ahora?';
      btn('Traerlas al mapa', () => { const r = GDActions.ccFlakBring(st); close(r.ok ? 'El 12 SS Flak Bn entra (' + r.n + ' piezas): colócalas en las Zonas 3–6' : 'No se pudo: ' + r.why); }); btn('No ahora', () => close('')); }
    else { tx.textContent = 'Tienes ' + e.on + ' pieza(s) del 12 SS Flak Bn en el mapa. Pueden volver fuera del mapa mediante su hoja de operaciones o por instrucciones de fallo; después esperarán una hora antes de efectuar misiones de artillería. ¿Las retiras?';
      btn('Retirarlas del mapa', () => { const r = GDActions.ccFlakExit(st); close(r.ok ? 'El 12 SS Flak Bn sale del mapa (' + r.n + ' piezas); espera una hora para volver a disparar' : 'No se puede: ' + r.why); }); btn('Dejarlas', () => close('')); }
    return true;
  }
  // GD'42 1.5b: «Players may assign step losses in any manner desired within the given formation» ⇒ decisión del dueño en el Set up (popup con reparto por unidad); la IA reparte con su peso aprendido `lossSpread`; el rival remoto, el reparto por defecto.
  let lossOpen = false;
  const lossHuman = side => !ctl(side) && (!netOn || side === mySide);
  const lossMk = uid => GDState.makeUnit(roster.units.find(r => r.uid === uid), types);
  function lossGate() {
    if (!st || !st.setupLoss) return false; if (lossOpen) return true;
    for (const e of st.setupLoss.slice()) { if (e.done) continue; const tot = e.uids.reduce((a, u) => a + e.orig[u], 0); if (lossHuman(e.side) && e.uids.length > 1 && e.n > 0 && e.n < tot) continue;
      if (ctl(e.side) > 0 && e.uids.length > 1 && e.n > 0 && e.n < tot) GDState.setupLossSet(st, e.id, GDAI.setupLossPlan(st, e.side, ctl(e.side), e), lossMk); e.done = true; }
    const e = st.setupLoss.find(x => !x.done); if (!e) { GDState.setupLossClose(st); return false; }
    lossOpen = true; const names = {}; for (const u of e.uids) { const r = roster.units.find(x => x.uid === u); names[u] = (r && (r.name || r.template_name)) || u; }
    const plan = Object.assign({}, e.plan); let ov = document.getElementById('lsOv'); if (ov) ov.remove(); ov = document.createElement('div'); ov.id = 'lsOv'; ov.style.cssText = 'position:fixed;inset:0;background:#0009;z-index:99;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = '<div role="dialog" aria-modal="true" style="background:#1d2430;color:#eee;border:1px solid #5a6b85;border-radius:10px;max-width:460px;width:100%;max-height:90vh;overflow:auto;padding:16px;font:14px sans-serif"><div style="font-weight:600;margin-bottom:6px">Bajas de Set up (GD\'42 1.5b)</div><div id="lsTxt" style="margin-bottom:8px"></div><div id="lsRows"></div><div id="lsSum" style="margin:8px 0"></div><button id="lsSp" style="padding:6px 10px">Parejo</button> <button id="lsCo" style="padding:6px 10px">Concentrar</button> <button id="lsOk" style="padding:8px 14px">OK</button></div>';
    document.body.appendChild(ov); ov.querySelector('#lsTxt').textContent = SNS(e.side) + ' · ' + e.line + ': quita ' + e.n + ' paso(s) de tipo ' + e.kind + ' entre estas unidades, como quieras (1.5b; sustituye a 27.1e).';
    const redraw = () => { const sum = Object.values(plan).reduce((a, b) => a + b, 0); ov.querySelector('#lsRows').innerHTML = e.uids.map(u => '<div style="display:flex;gap:6px;align-items:center;margin:2px 0"><span style="flex:1">' + names[u] + ' (' + e.orig[u] + ' pasos)</span><button data-m="' + u + '">−</button><b style="min-width:2ch;text-align:center">' + (plan[u] || 0) + '</b><button data-p="' + u + '">+</button></div>').join('');
      ov.querySelector('#lsSum').textContent = 'Total: ' + sum + ' / ' + e.n; ov.querySelector('#lsOk').disabled = sum !== e.n;
      ov.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const u = b.dataset.m; if ((plan[u] || 0) > 0) plan[u]--; redraw(); });
      ov.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const u = b.dataset.p; if ((plan[u] || 0) < e.orig[u] && Object.values(plan).reduce((a, c) => a + c, 0) < e.n) plan[u] = (plan[u] || 0) + 1; redraw(); }); };
    ov.querySelector('#lsSp').onclick = () => { for (const k of Object.keys(plan)) delete plan[k]; Object.assign(plan, GDState.setupLossSpread(e.orig, e.uids, e.n)); redraw(); };
    ov.querySelector('#lsCo').onclick = () => { for (const k of Object.keys(plan)) delete plan[k]; Object.assign(plan, GDState.setupLossDefault(e.orig, e.uids, e.n)); redraw(); };
    ov.querySelector('#lsOk').onclick = () => { const r = GDState.setupLossSet(st, e.id, plan, lossMk); if (!r.ok) { ov.querySelector('#lsSum').textContent = r.why; return; } e.done = true; ov.remove(); lossOpen = false; panel(); draw(); if (!lossGate()) $('bStart').onclick(); };
    redraw(); return true; }
  window.__lossGate = () => lossGate();
  window.__snowNext = () => snowNext();
  GDActions.ccAILevel = side => ctl(side);
  GDActions.deferConsol = side => !ctl(side) && (!netOn || side === mySide);
  // GD'42 1.3: Consolidación nocturna en la Command Phase. El jugador elige origen, destino y nº de pasos (popup); termina con «Terminar».
  let consOpen = false;
  function consNext() {
    if (!play || !st) return false; const q = st.pendingConsol || [], e = q.find(x => GDActions.deferConsol(x.side)); if (!e) { consOpen = false; return false; } if (consOpen) return true;
    const opts = () => GDActions.consolidateOptions(st, map, e.side); if (!opts().length) { st.pendingConsol = q.filter(x => x !== e); return consNext(); }
    consOpen = true; let ov = document.getElementById('csOv'); if (ov) ov.remove(); ov = document.createElement('div'); ov.id = 'csOv'; ov.style.cssText = 'position:fixed;inset:0;background:#0009;z-index:99;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = '<div role="dialog" aria-modal="true" style="background:#1d2430;color:#eee;border:1px solid #5a6b85;border-radius:10px;max-width:520px;width:100%;max-height:90vh;overflow:auto;padding:16px;font:14px sans-serif"><div style="font-weight:600;margin-bottom:6px">Consolidación nocturna (GD\'42 1.3)</div><div style="margin-bottom:8px">Mismo batallón y tipo, apiladas o adyacentes, sin Suppressed/Paralyzed. Elige cuántos pasos pasan de una unidad a otra (las eliminadas así no cuentan para Battalion Morale).</div><div id="csList"></div><button id="csOk" style="padding:8px 14px;margin-top:10px">Terminar</button></div>';
    document.body.appendChild(ov);
    const fill = () => { const l = ov.querySelector('#csList'); l.innerHTML = ''; const cur = opts(); if (!cur.length) { l.textContent = 'No quedan consolidaciones posibles.'; return; }
      for (const o of cur) { const a = st.units[o.from], b = st.units[o.to], row = document.createElement('div'); row.style.cssText = 'display:flex;gap:6px;align-items:center;margin:4px 0;flex-wrap:wrap';
        const sel = document.createElement('select'); for (let k = 1; k <= o.max; k++) { const op = document.createElement('option'); op.value = k; op.textContent = k + (k === 1 ? ' paso' : ' pasos'); sel.appendChild(op); }
        const bt = document.createElement('button'); bt.textContent = 'Pasar'; bt.style.padding = '6px 10px'; row.append(document.createTextNode(a.name + ' (' + a.steps + ') → ' + b.name + ' (' + b.steps + '/' + b.stepsMax + ') '), sel, bt); l.appendChild(row);
        bt.onclick = () => { const r = GDActions.consolidate(st, map, o.from, o.to, +sel.value); info.textContent = r.ok ? 'Consolidados ' + r.moved + ' pasos' : 'No se puede: ' + r.why; fill(); draw(); }; } };
    fill(); ov.querySelector('#csOk').onclick = () => { ov.remove(); consOpen = false; st.pendingConsol = (st.pendingConsol || []).filter(x => x !== e); autosave(); hud(); panel(); draw(); if (!consNext()) runAI(); }; return true;
  }
  window.__consNext = () => consNext();
  let mineEntry = null; window.__mineNext = () => mineNext(); window.__nightNext = () => nightNext(); window.__radioNext = () => radioNext(); window.__tapHex = h => tapRun2(h);
  // GD'42 2.5: interceptación de radio — se anuncia al alemán humano el pueblo objetivo de cada Attack soviética que se implementa
  let radioOpen = false;
  function radioNext() {
    if (!play || !st) return false; const q = st.pendingRadio || []; if (!q.length) { radioOpen = false; return false; }
    const ger = !ctl('german') && (!netOn || mySide === 'german'); if (!ger) { st.pendingRadio = []; radioOpen = false; return false; } if (radioOpen) return true;
    const e = q[0]; radioOpen = true; let ov = document.getElementById('rdOv'); if (ov) ov.remove(); ov = document.createElement('div'); ov.id = 'rdOv'; ov.style.cssText = 'position:fixed;inset:0;background:#0009;z-index:99;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = '<div role="dialog" aria-modal="true" style="background:#1d2430;color:#eee;border:1px solid #5a6b85;border-radius:10px;max-width:440px;width:100%;padding:16px;font:14px sans-serif"><div style="font-weight:600;margin-bottom:6px">Interceptación de radio (GD\'42 2.5)</div><div id="rdTxt" style="margin-bottom:12px"></div><button id="rdOk" style="padding:8px 18px">OK</button></div>';
    document.body.appendChild(ov); ov.querySelector('#rdTxt').textContent = 'Una Op Sheet de ataque soviética («' + e.name + '») ha sido implementada. Su objetivo es el pueblo ' + e.village + ' (' + e.hex + '). No se conocen las unidades ni las rutas.';
    ov.querySelector('#rdOk').onclick = () => { ov.remove(); radioOpen = false; st.pendingRadio = (st.pendingRadio || []).filter(x => x !== e); autosave(); if (!radioNext()) runAI(); }; return true;
  }
  // GD'42 1.5e: retirada de Minefields. Alemán humano: popup en su Command Phase (cualquier minefield). Soviético humano: botón en su Action Phase (los que no estén a <=10 hexes de una unidad alemana)
  let mrOpen = false, mrMode = null;
  function mineRmOpen(side, cmd) {
    const list = GDActions.removableMines(st, map, side); if (!list.length) { info.textContent = '1.5e: no hay Minefields que puedas retirar'; return false; } mrOpen = true; mrMode = cmd ? 'command' : 'action';
    let ov = document.getElementById('mrOv'); if (ov) ov.remove(); ov = document.createElement('div'); ov.id = 'mrOv'; ov.style.cssText = 'position:fixed;inset:0;background:#0009;z-index:99;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = '<div role="dialog" aria-modal="true" style="background:#1d2430;color:#eee;border:1px solid #5a6b85;border-radius:10px;max-width:440px;width:100%;max-height:80vh;overflow:auto;padding:16px;font:14px sans-serif"><div style="font-weight:600;margin-bottom:6px">Retirar Minefields (GD\'42 1.5e)</div><div id="mrTxt" style="margin-bottom:10px"></div><div id="mrList"></div><button id="mrOk" style="padding:8px 18px;margin-top:10px">Terminar</button></div>';
    document.body.appendChild(ov); ov.querySelector('#mrTxt').textContent = side === 'german' ? 'Command Phase alemana: puedes retirar los Minefield que quieras.' : 'Action Phase soviética: puedes retirar los Minefield que no estén a ≤10 hexes de una unidad alemana.';
    const fill = () => { const l = ov.querySelector('#mrList'); l.innerHTML = ''; const cur = GDActions.removableMines(st, map, side); if (!cur.length) { l.textContent = 'No quedan Minefields retirables.'; return; }
      cur.forEach(h => { const r = document.createElement('div'); r.style.cssText = 'display:flex;justify-content:space-between;align-items:center;margin:4px 0'; const t = document.createElement('span'); t.textContent = 'Minefield en ' + h; const b = document.createElement('button'); b.textContent = 'Retirar'; b.style.padding = '6px 12px';
        b.onclick = () => { const x = GDActions.removeMine(st, map, side, h); info.textContent = x.ok ? 'Minefield retirado de ' + h + ' (1.5e)' : x.why; autosave(); draw(); fill(); }; r.append(t, b); l.appendChild(r); }); };
    fill(); ov.querySelector('#mrOk').onclick = () => { ov.remove(); mrOpen = false; if (cmd) st.pendingMineRm = null; autosave(); hud(); panel(); draw(); if (!cmd) mrBtn(); else runAI(); }; return true;
  }
  function mineRmNext() { if (!play || !st || !st.pendingMineRm) return false; const e = st.pendingMineRm; if (!GDOpSheet.deferMines(e.side)) return false; if (mrOpen) return true; if (!mineRmOpen(e.side, true)) { st.pendingMineRm = null; return false; } return true; }
  function mrBtn() { const b = $('bMineRm'); if (!b) return; const side = st && st.active; b.hidden = !(play && st && side === 'soviet' && /^action/.test(st.phase) && ctl && !ctl('soviet') && (!netOn || mySide === 'soviet') && GDActions.removableMines(st, map, 'soviet').length); }
  { const b = $('bMineRm'); if (b) b.onclick = () => { if (!mrOpen && st && st.active === 'soviet') mineRmOpen('soviet', false); }; }
  window.__mineRmNext = () => mineRmNext(); window.__mrBtn = () => mrBtn();
  // GD'42 1.4f: tras fallar la parada nocturna, las unidades no blindadas eligen Hasty Defense o instrucciones de fallo (popup para el humano)
  let nightOpen = false;
  function nightNext() {
    if (!play || !st) return false; const q = st.pendingNight || [], e = q.find(x => GDOpSheet.deferNight(x.side));
    if (!e) { nightOpen = false; return false; } if (nightOpen) return true; nightOpen = true;
    const names = e.ids.map(i => st.units[i] && st.units[i].name).filter(Boolean).join(', ');
    let ov = document.getElementById('ngOv'); if (ov) ov.remove(); ov = document.createElement('div'); ov.id = 'ngOv'; ov.style.cssText = 'position:fixed;inset:0;background:#0009;z-index:99;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = '<div role="dialog" aria-modal="true" style="background:#1d2430;color:#eee;border:1px solid #5a6b85;border-radius:10px;max-width:440px;width:100%;padding:16px;font:14px sans-serif"><div style="font-weight:600;margin-bottom:6px">Parada nocturna (GD\'42 1.4f)</div><div id="ngTxt" style="margin-bottom:12px"></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button id="ngH" style="padding:8px 14px">Hasty Defense inmediata</button><button id="ngF" style="padding:8px 14px">Instrucciones de fallo</button></div></div>';
    document.body.appendChild(ov); ov.querySelector('#ngTxt').textContent = SNS(e.side) + ': la Op Sheet «' + e.name + '» ha fallado por la hora de parada. Sus vehículos quedan Unassigned. Para ' + names + ' elige: implementar ya una Hasty Defense o ejecutar las instrucciones de fallo.';
    const done = c => { ov.remove(); nightOpen = false; const r = GDOpSheet.resolveNight(st, e, c); info.textContent = c === 'hasty' ? (r.hasty ? 'Hasty Defense implementada (1.4f)' : 'No se pudo crear la Hasty Defense: ' + (r.why || '') + ' — instrucciones de fallo') : 'Instrucciones de fallo (1.4f)'; autosave(); hud(); panel(); draw(); if (!nightNext()) runAI(); };
    ov.querySelector('#ngH').onclick = () => done('hasty'); ov.querySelector('#ngF').onclick = () => done('failure'); return true;
  }
  function mineNext() {
    if (!play || !st) return false; const q = st.pendingMines || [], e = q.find(x => GDOpSheet.deferMines(x.side));
    if (!e) { mineEntry = null; return false; }
    const a = st.units[e.a], b = st.units[e.b], c = a && b && a.hex && b.hex ? GDOpSheet.mineCands(st, map, e.side, a, b) : [];
    if (!c.length) { st.pendingMines = q.filter(x => x !== e); info.textContent = '21.1: no hay hex legal para ese Minefield'; return mineNext(); }
    mineEntry = e; reachSet = {}; c.forEach(x => reachSet[x.h] = 1); plSide = e.side; $('pl').value = plSide;
    info.textContent = '21.1 Minefield (' + (e.side === 'german' ? 'alemán' : 'soviético') + '): elige un hex marcado — ≤4 hexes de ' + e.a + ' y ' + e.b + ', ≥5 hexes de todo enemigo (' + c.length + ' hexes legales)'; hud(); panel(); draw(); return true;
  }
  // Autoaprendizaje: al terminar la partida se actualizan los pesos de los bandos controlados por la IA (niveles 2 y 3)
  function learnEnd(r) { if (st.learned) return; st.learned = true; try { const w = r.winner, rw = {}; let prog = 0; const towns = (window.__victory.towns || []).filter(t => t.vp > 0);
      if (towns.length) { const sov = Object.values(st.units).filter(u => u.side === 'soviet' && u.hex && u.steps > 0); prog = 100 * (1 - Math.min(1, Math.min(...towns.map(t => Math.min(...sov.map(u => GDActions.dist(map, u.hex, t.hex, 40)).concat([40])))) / 40)); }
      for (const side of Object.keys(GDLearn.cur)) rw[side] = GDLearn.rewardFromState(st, side, w, prog); const sm = GDLearn.end(rw); $('bLearn').title = 'IA: ' + sm.partidas + ' partidas aprendidas'; } catch (e) { console.error(e); } }
  let learnArm = 0; $('bLearn').onclick = () => { const sm = GDLearn.summary(), k = Object.entries(sm.conjuntos).map(([n, c]) => n + ': ' + c.partidas + ' partidas, ' + c.victorias + ' victorias, línea base ' + c.base).join(' · ') || 'sin datos aún';
    if (learnArm && Date.now() - learnArm < 5000) { GDLearn.reset(); learnArm = 0; info.textContent = 'Aprendizaje de la IA reiniciado'; return; } learnArm = Date.now(); info.textContent = 'IA autoaprendizaje — ' + sm.partidas + ' partidas totales · ' + k + ' · (pulsa otra vez en 5 s para REINICIAR)'; };


  // ===== Registro del turno, cámara guiada y repetición (velocidad ×1 / ×½) =====
  let curRec = null; const lastRec = {}; const sleep = ms => new Promise(r => setTimeout(r, skipRep ? 0 : ms));
  let spd = '1'; try { spd = localStorage.getItem('gd42_spd') || '1'; } catch (e) { /* sin almacenamiento */ }
  { const sp = $('spdSel'); if (sp) { sp.value = spd; sp.onchange = () => { spd = sp.value; try { localStorage.setItem('gd42_spd', spd); } catch (e) { /* */ } }; } }
  const tsOf = v => v === '0' ? 0 : v === '0.5' ? 2 : 1;
  function recEnd() { if (curRec && curRec.ev.length) lastRec[curRec.side] = curRec; curRec = null; A_.rec = null; }
  function recStart() { recEnd(); if (!st || !st.active || st.phase === 'over' || netOn) return; curRec = { side: st.active, snap: GDSaves.serialize(st), ev: [] }; A_.rec = curRec.ev; }
  function repBtn() { const b = $('bRep'), sp = $('spdSel'); if (!b || !sp) return; { const t = $('bTrail'); if (t) { t.hidden = !play; if (window.__trailSync) window.__trailSync(); } } sp.hidden = !(play && !netOn); b.hidden = !(play && !netOn); if (replaying) { b.textContent = '⏭ Saltar'; b.disabled = false; return; } const o = st && (st.active || plSide) === 'german' ? 'soviet' : 'german'; b.textContent = '▶ Repetir rival'; b.disabled = !(lastRec[o] && lastRec[o].snap); }
  function camTo(ids, ts) { const ps = ids.map(h => hexes[h]).filter(Boolean); if (!ps.length) return Promise.resolve(); const xs = ps.map(p => p[0]), ys = ps.map(p => p[1]), mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
    const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 520, nsc = Math.min(.75, Math.max(.22, Math.min(cv.clientWidth, cv.clientHeight) / span)), nox = cv.clientWidth / 2 - mx * nsc, noy = cv.clientHeight / 2 - my * nsc;
    fitMode = false; if (skipRep || !ts) { sc = nsc; ox = nox; oy = noy; draw(); return Promise.resolve(); }
    const s0 = sc, x0 = ox, y0 = oy, dur = 450 * ts, t0 = performance.now(); return new Promise(res => { const f = () => { const t = Math.min(1, (performance.now() - t0) / dur), e = ease(t); sc = s0 + (nsc - s0) * e; ox = x0 + (nox - x0) * e; oy = y0 + (noy - y0) * e; draw(); if (t < 1 && !skipRep) requestAnimationFrame(f); else res(); }; f(); }); }
  async function present(rec, ts, title) {
    if (!rec || !rec.ev.length || replaying) return; replaying = true; skipRep = false; animScale = ts || 1; const real = st, rSel = sel, rReach = reachSet, rFan = fan, rBusy = busy; busy = true; sel = null; reachSet = {}; fan = null;
    try { st = GDSaves.deserialize(rec.snap, types); GDActions.syncAll(st); repBtn(); draw();
      const total = rec.ev.length; let n = 0;
      for (const e of rec.ev) { if (skipRep) break; n++; info.textContent = title + ' · ' + n + '/' + total;
        if (e.k === 'move') { await camTo([e.from, e.to], ts); const u = st.units[e.uid]; if (u) { u.hex = e.to; draw(); } const d = Math.hypot(hexes[e.to][0] - hexes[e.from][0], hexes[e.to][1] - hexes[e.from][1]) / 94; await sleep(Math.min(900, 170 + 75 * d) * ts + 150 * ts); }
        else { await camTo([...e.from, e.to], ts); fx = e; draw(); await sleep(750 * ts); fx = null; draw(); } }
    } catch (err) { console.error(err); }
    fx = null; st = real; sel = rSel; reachSet = rReach; fan = rFan; busy = rBusy; replaying = false; skipRep = false; animScale = 1; repBtn(); draw(); }
  $('bRep').onclick = () => { if (replaying) { skipRep = true; return; } if (busy || !st) return; const o = (st.active || plSide) === 'german' ? 'soviet' : 'german', r = lastRec[o]; if (!r) { info.textContent = 'Aún no hay un turno previo del rival que repetir'; return; } if (!r.snap) { info.textContent = 'En partida en red no hay repetición animada; usa «Rastro rival»'; return; }
    present(r, tsOf(spd) || 1, 'Repetición: turno ' + (o === 'german' ? 'alemán' : 'soviético')).then(() => { info.textContent = 'Repetición terminada'; }); };
  for (const ev of ['click', 'pointerdown', 'pointerup', 'wheel']) document.addEventListener(ev, e => { if (!replaying) return; const id = e.target && e.target.id; if (id === 'bRep' || id === 'spdSel') return; e.stopImmediatePropagation(); if (ev !== 'wheel') e.preventDefault(); }, true);
  window.addEventListener('keydown', e => { if (replaying && e.key === 'Escape') skipRep = true; });
  // ===== Deshacer acciones del turno propio (instantáneas del estado; los dados se vuelven a tirar al repetir) =====
  const U = { stack: [], pending: null, key: '' };
  const undoKey = () => st ? st.turn + '|' + st.phase + '|' + st.active + '|' + (st.day || '') : '';
  const undoOK = () => st && play && !netOn && !artOpen && st.phase !== 'over' && st.active && ctl(st.active) === 0;
  function undoFinalize() { const p = U.pending; U.pending = null; if (!p || !st) return; if (p.key !== undoKey()) { U.stack = []; U.key = undoKey(); return; }
    const now = GDSaves.serialize(st); if (now === p.txt) return; U.stack.push({ txt: p.txt, rolled: TCS.rolls !== p.rolls, evn: p.evn }); if (U.stack.length > 60) U.stack.shift(); }
  function undoTake() { if (!st || replaying) return; const k = undoKey(); if (k !== U.key) { U.stack = []; U.pending = null; U.key = k; }
    undoFinalize(); if (undoOK() && !busy) U.pending = { txt: GDSaves.serialize(st), rolls: TCS.rolls, key: k, evn: curRec ? curRec.ev.length : 0 }; undoBtn(); }
  function undoBtn() { const b = $('bUndo'); if (!b) return; b.hidden = !(play && !netOn); b.textContent = 'Deshacer' + (U.stack.length ? ' (' + U.stack.length + ')' : ''); b.disabled = !U.stack.length; }
  function undoRestore(txt) { const learned = st.learned; GDActions.bind(null); st = GDSaves.deserialize(txt, types); GDActions.syncAll(st); GDActions.bind(st); st.learned = learned; map.smoke = h => GDSmoke.blocksLOS(st, h, map); sel = null; reachSet = {}; fan = null; hud(); panel(); draw(); }
  function undoDo() { if (!undoOK() || busy) return; undoFinalize(); if (!U.stack.length) { undoBtn(); return; } const top = U.stack[U.stack.length - 1];
    const go = () => { const e = U.stack.pop(); U.pending = null; undoRestore(e.txt); if (curRec) curRec.ev.length = Math.min(curRec.ev.length, e.evn || 0); info.textContent = 'Acción deshecha' + (e.rolled ? ' (había tiradas: al repetirla el resultado aleatorio puede ser distinto)' : ''); undoBtn(); };
    if (top.rolled) askThen('Deshacer una acción con tirada de dados. Si la repites, el resultado (y lo que obtenga el rival) puede ser distinto. ¿Deshacer?', go); else go(); }
  document.addEventListener('pointerup', e => { if (e.target && e.target.closest && e.target.closest('#bUndo')) return; if (e.target === cv) undoTake(); }, true);
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button'); if (!b || b.id === 'bUndo') return; undoTake(); }, true);
  $('bUndo').onclick = undoDo;
  function advance() { recEnd(); A_.endActionPhase(st, st.active); GDState.nextPhase(st); GDVictory.updateControl(st, GDVictory.trackedHexes(map, window.__victory, st.scenario), map); const finish = () => { const r = GDVictory.evaluate(st, map); learnEnd(r); hud(); info.textContent = 'FIN · ' + VWIN[r.winner] + ' — ' + r.text; panel(); draw(); autosave(); }; if (st.phase === 'over') { finish(); return; } if (st.phase === 'cleanup') { for (const u of Object.values(st.units)) { /* limpieza */ } GDState.nextPhase(st); if (st.phase === 'over') { GDVictory.updateControl(st, GDVictory.trackedHexes(map, window.__victory, st.scenario), map); finish(); return; } A_.startTurn(st); if (st.command) GDOpSheet.turnCommand(st); GDOpSheet.commandMines(st); GDActions.commandConsolidate(st, map); GDState.nextPhase(st); GDState.nextPhase(st, { defer: true }); startArty(); } plSide = netOn ? mySide : (st.active || plSide); $('pl').value = plSide; sel = null; reachSet = {}; if (st.active) release(); recStart(); hud(); panel(); draw(); autosave(); runAI(); }
  $('bNext').onclick = () => { if (busy) return; if (mrOpen) return; if (radioOpen) return; if (nightOpen) { info.textContent = 'Primero decide la Hasty Defense (1.4f)'; return; } if (mineEntry) { info.textContent = 'Primero coloca el Minefield (21.1): pulsa uno de los hexes marcados'; return; } if (artOpen) { if (netOn) { netReady(); return; } askThen('Resolver la fase de Aviones y Artillería con las misiones colocadas', resolveArty); return; } if (st.active && ctl(st.active)) return; askThen('Terminar la fase de acción de ' + (st.active === 'german' ? 'los alemanes' : st.active === 'soviet' ? 'los soviéticos' : 'este bando') + ' y pasar a la siguiente', advance); };
  let busy = false;
  function runAI() { if (st.startPending && !artOpen) GDState.beginAction(st); if (snowOpen || snowNext() || consOpen || consNext() || nwOpen || ccNightNext() || flOpen || ccFlakNext() || mrOpen || mineRmNext() || radioOpen || radioNext() || nightOpen || nightNext() || mineEntry || mineNext()) return;
    if (busy || !play || st.phase === 'over') return; if (!netOn && ctl('german') && ctl('soviet')) { if (artOpen) { resolveArty(); return; } if (!st.active) { advance(); return; } }
    if (!st.active || !ctl(st.active)) return; if (artOpen) { if (!ctl('german') || !ctl('soviet')) { info.textContent = 'Fase de Aviones y Artillería: coloca misiones y pulsa «Resolver artillería» (o Siguiente)'; return; } resolveArty(); } busy = true; info.textContent = 'IA jugando…';
    setTimeout(async () => { let msg = ''; try { const side = st.active; GDLearn.observe(st, side); const r = GDAI.playAction(st, map, side, { level: ctl(side), hexes, towns: window.__victory.towns, bridges: window.__victory.bridges }); msg = 'IA ' + side + ': ' + r.fires.length + ' fuegos, ' + r.moves + ' movimientos, ' + r.assaults.length + ' asaltos';
      const rec = curRec; recEnd(); const ts = tsOf(spd); if (ts && rec && rec.ev.length) { busy = false; await present(rec, ts, 'Turno de la IA (' + (side === 'german' ? 'alemanes' : 'soviéticos') + ')'); } } catch (e) { msg = 'Error IA: ' + e.message; console.error(e); } info.textContent = msg; busy = false; panel(); draw(); setTimeout(advance, 400); }, 30);
  }
  // ---- Artillería (18.0) ----
  const GDArt = window.ARTMISSION; let artPick = null, artOpen = false;
  function startArty() {
    if (!st.arty) { if (st.startPending) GDState.beginAction(st); return; } GDArt.newTurn(st); artOpen = true; const rng = Math.random; GDArt.activatePlans(st, map);   /* barrages pre-anotados de ambos bandos (también del jugador humano): se resuelven al principio de la fase */ if (GDRepl.due(st)) { const rr = GDRepl.rollRaw(); if (ctl('german') === 0) alert('Reemplazos alemanes (GD\'42 2.4, turno 0300)\nTirada de 2 dados: ' + rr[0] + ' → ' + rr[0] + ' pasos de Infantry/MG GD.\nTirada de 1 dado: ' + rr[1] + ' → mitad redondeada hacia arriba = ' + Math.ceil(rr[1] / 2) + ' pasos de vehículo de la dead pile (a ≤5 hexes de un Vehicle de su formación y a >8 de todo enemigo).\nPulsa OK para repartirlos.'); const rp = GDRepl.auto(st, map, rr); info.textContent = 'Reemplazos alemanes (0300): ' + rp.infSteps + ' pasos de infantería/MG, ' + rp.vehBack + ' vehículos recuperados'; } if (st.hourlyLog && (st.hourlyLog.bn.length || st.hourlyLog.vm.length)) { const hl = st.hourlyLog; info.textContent = (info.textContent ? info.textContent + ' · ' : '') + 'Moral horaria (17.1d/17.8d): ' + hl.bn.filter(x => x.ok).length + '/' + hl.bn.length + ' batallones y ' + hl.vm.filter(x => x.ok).length + '/' + hl.vm.length + ' formaciones de vehículos recuperan'; st.hourlyLog = null; } if (GDRepl.dueSov(st)) { const rr2 = GDRepl.rollRawSov(); if (ctl('soviet') === 0) alert('Reemplazos soviéticos (GD\'42 3.8, 0300)\nTirada de 3 dados: ' + rr2[0] + ' pasos de Infantry/MG.\nTirada de 1 dado: ' + rr2[1] + ' pasos de vehículo para contadores multipaso con bajas.\nPulsa OK para repartirlos.'); const rs = GDRepl.autoSoviet(st, rr2, map); info.textContent = (info.textContent ? info.textContent + ' · ' : '') + 'Reemplazos soviéticos (0300): ' + rs.infSteps + ' pasos de infantería/MG, ' + rs.vehSteps + ' de vehículo (GD\'42 3.8)'; } const arr = GDAir.startTurn(st); if (arr.length) info.textContent = arr[0].roll != null && window.CLOCK.configId() === 'br' ? 'Aircraft Availability (2d6): ' + arr[0].roll + ' → ' + (arr.filter(a => a.type).map(a => a.n + ' ' + a.type).join(', ') || 'sin aviones') : 'Llegan aviones: ' + arr.map(a => a.n + ' ' + a.type).join(', ');
    for (const sd of [st.firstArt || st.first, (st.firstArt || st.first) === 'german' ? 'soviet' : 'german']) { GDArt.removeContinuous(st, sd); if (ctl(sd)) { GDAI.sorties(st, map, sd, ctl(sd), rng); GDAI.artillery(st, map, sd, ctl(sd), rng); } }
    if (ctl('german') && ctl('soviet')) resolveArty();
    else if (st.arty.missions.length) info.textContent = 'Fase de Aviones y Artillería: coloca tus misiones (botón Artillería) o pasa para resolver';
  }
  function resolveArty() {
    if (!artOpen || !st.arty) return; artOpen = false; if (st.startPending) GDState.beginAction(st);   /* 2.0: la A&A va antes de los pasos 1-2 de la Action Phase */  artPick = null; $('art').classList.remove('show'); const ar = GDAir.resolve(st, map, types, { aaPick: (side, cs, so) => { if (netOn) return cs[0]; if (ctl(side)) return GDAI.aaPick ? GDAI.aaPick(st, side, ctl(side), cs) : cs[0]; const r = window.prompt('25.1e: Sortie enemiga sobre ' + so.hex + '. Sólo UN cañón AA puede defender; elige cuál\n' + cs.map((u, i) => (i + 1) + '. ' + (u.ty && u.ty.name || u.uid) + ' en ' + u.hex + ' (' + u.steps + ' pasos)').join('\n') + '\nNúmero (vacío = el primero):'); return cs[parseInt(r, 10) - 1] || cs[0]; }, aaGate: (side, aa, so) => ctl(side) ? GDAI.aaGate(st, side, ctl(side)) : (netOn && side !== mySide) ? true : window.confirm('25.1e: Sortie enemiga sobre ' + so.hex + '. ¿Comprometes el cañón AA ' + (aa.ty && aa.ty.name || aa.uid) + ' en ' + aa.hex + '? (queda Fired y provoca un Trigger de Overwatch contra él)') }); const r = GDArt.resolve(st, map, { autoSuppress: (side, cs) => ctl(side) ? GDAI.autoSuppress(st, side, ctl(side), cs) : (netOn && side !== mySide) ? [] : (window.confirm('18.8a: ¿Auto-suprimir tus unidades en ' + cs.join(', ') + ' (en o junto a una Attack Zone)?') ? cs : []), vehToMove: (side, cs) => ctl(side) ? GDAI.vehToMove(st, side, ctl(side), cs) : (netOn && side !== mySide) ? [] : (window.confirm('18.9d: ¿Pasar a Move Mode tus Vehicles ' + cs.map(i => st.units[i].name || i).join(', ') + ' que están en la Attack Zone de un Barrage?') ? cs : []) }); if (ar.length) r.air = ar;
    const lost = r.ffe.hexes.reduce((a, h) => a + (h.area && h.area.lost ? h.area.lost.length : 0), 0) + r.ffe.hexes.reduce((a, h) => a + h.points.filter(p => p.kill).length, 0);
    if (r.air) info.textContent = 'Aviones: ' + r.air.map(a => a.type + (a.ok ? ' impacta ' : ' falla ') + a.hex).join(', '); if (r.adjust.length || r.ffe.smoke.length) info.textContent = (r.air ? info.textContent + ' · ' : '') + 'Artillería: ' + r.adjust.length + ' misiones (' + r.adjust.map(a => a.result + (a.offMap ? ' [fuera del mapa: sin efecto, 1.1c]' : '')).join(', ') + '), bajas ' + lost; panel(); draw(); setTimeout(runAI, 50);
  }
  // GD'42 3.1e + errata 9/10: trazado de barrages preplaneados. planDraft = {bats, start, startDay, dur, fast, cont, path}; cada toque añade el hex objetivo del turno k (<=3 hexes del anterior).
  function planStart(bats, fast, cont, h, start, startDay, dur) { const o = GDArt.startOptions(st, bats, 1)[0]; if (!o && !start) { info.textContent = 'No hay un inicio legal para ese barrage (3.1e: 6 h tras trazarlo / tras el último turno de ejecución)'; return; }
    planDraft = { bats, fast: !!fast, cont: !!cont, start: start || o.t, startDay: startDay || o.day, dur: dur || window.__planDur || 1, path: [] }; planTap(h); }
  function planTap(h) { const d = planDraft; if (d.path.length && GDActions.dist(map, d.path[d.path.length - 1], h) > 3) { info.textContent = 'Errata 3.1e/10: el objetivo se desplaza como mucho 3 hexes por turno desde ' + d.path[d.path.length - 1] + ' (tocar el mismo lo mantiene)'; return; }
    d.path.push(h); if (d.path.length < d.dur) { info.textContent = 'Barrage ' + d.bats.join('+') + ': turno ' + d.path.length + ' en ' + h + '. Toca el hex del turno ' + (d.path.length + 1) + '/' + d.dur + ' (≤3 hexes de ' + h + '; el mismo lo mantiene)'; draw(); return; }
    planDraft = null; const r = GDArt.plot(st, map, { side: d.side || 'soviet', type: d.type, bats: d.bats, hex: d.path[0], path: d.path, start: d.start, startDay: d.startDay, duration: d.dur, fast: d.fast, continuous: d.cont });
    info.textContent = r.ok ? 'Barrage trazado: ' + d.bats.join('+') + ' · ' + d.startDay + ' ' + d.start + ' · ' + d.dur + ' turno(s) · ' + d.path.join('→') : 'No válido: ' + r.why; autosave(); draw(); }
  function artTarget(h) {
    const a = artPick; artPick = null; if (a.type === 'Sortie') { const r = GDAir.place(st, map, { side: plSide, type: a.air, hex: h, mode: 'area' }); info.textContent = r.ok ? 'Sortie ' + a.air + ' sobre ' + h : 'No válida: ' + r.why; ARTW(); draw(); return; }
    const obs = GDArt.observers(st, map, plSide, h);
    const pre = GDActions.artPreOnly(st, plSide, a);   // GD'42 3.1: sólo preplaneado
    let r; if (pre) { planStart(a.bats, a.fast, a.cont, h); ARTW(); draw(); return; }
    else r = GDArt.place(st, map, { side: plSide, type: a.type, bats: a.bats, hex: h, observer: obs[0], fast: a.fast, continuous: a.cont });
    info.textContent = r.ok ? 'Misión ' + a.type + ' colocada en ' + h + ' (coste ' + r.cost + ' BF)' : 'No válida: ' + r.why; ARTW(); draw();
  }
  const ARTW = () => { const side = plSide, sd = st.arty.side[side]; let h = '<button id="artClose" style="float:right">Cerrar</button><h3>Artillería · ' + SNP(side) + '</h3>';
    h += '<div class="ln">Munición: ' + Object.keys(sd.ammo).map(k => k + ' ' + Object.entries(sd.ammo[k]).map(([a, b]) => a + ' ' + b).join('/')).join(' · ') + '</div>';
    for (const b of Object.values(sd.bats)) { const pl = st.arty.missions.find(m => m.side === side && m.bats.includes(b.name));
      h += '<div class="sh"><b style="color:var(--ink)">' + b.name + '</b> · ' + (b.kind === 'rocket' ? 'Cohetes' : (b.mm ? b.mm + 'mm ' : '') + (b.kind === 'battalion' ? 'batallón' : 'batería')) + (pl ? ' · misión ' + pl.type + ' → ' + pl.hex : b.used ? ' · usada' : ' <button data-hm="' + b.name + '">HE</button>' + (b.kind === 'rocket' ? '' : '<button data-sm="' + b.name + '">Humo</button>' + (window.CLOCK.kind(st.turn) === 'Night' && !b.illUsed ? '<button data-il="' + b.name + '">Illum</button>' : '') + '' + (b.mm <= 122 ? '<button data-ff="' + b.name + '">Fast</button>' : '') + '<button data-cf="' + b.name + '">Continuous</button>') ) + (b.kind === 'rocket' && !pl && !b.used ? '' : '') + '</div>'; }
    if (st.air) { h += '<h3>Aviones</h3>' + (GDAir.available(st, side).map(([t, n]) => '<div class="sh"><b style="color:var(--ink)">' + t + '</b> × ' + n + (GDAir.canPlace(st, side) && GDAir.usable(st, side, t) > 0 ? ' <button data-air="' + t + '">Sortie (Area)</button>' : (GDAir.usable(st, side, t) <= 0 && n > 0 && GDAir.canPlace(st, side) ? ' · recibida este turno: sale desde el siguiente' : ' · no puede salir este turno')) + '</div>').join('') || '<div class="ln">Sin salidas disponibles</div>') + '<div class="ln">Colocadas: ' + st.air.sorties.filter(x => x.side === side).map(x => x.type + '→' + x.hex).join(', ') + '</div>'; }
    $('art').innerHTML = h + '<button id="artGo" style="margin-top:8px">Resolver artillería</button>'; $('art').classList.add('show');
    const pick = (n, type, fast, cont) => { const b = sd.bats[n]; artPick = { type: b.kind === 'rocket' ? 'Rocket' : type, bats: [n], fast, cont }; $('art').classList.remove('show'); info.textContent = 'Toca el hex objetivo (' + artPick.type + (fast ? ' Fast' : '') + (cont ? ' Continuous' : '') + ')'; };
    document.querySelectorAll('[data-hm]').forEach(x => x.onclick = () => pick(x.dataset.hm, 'HE', false, false)); document.querySelectorAll('[data-il]').forEach(x => x.onclick = () => pick(x.dataset.il, 'Illum', false, false)); document.querySelectorAll('[data-sm]').forEach(x => x.onclick = () => pick(x.dataset.sm, 'Smoke', false, false));
    document.querySelectorAll('[data-ff]').forEach(x => x.onclick = () => pick(x.dataset.ff, 'HE', true, false)); document.querySelectorAll('[data-cf]').forEach(x => x.onclick = () => pick(x.dataset.cf, 'HE', false, true));
    document.querySelectorAll('[data-air]').forEach(x => x.onclick = () => { artPick = { type: 'Sortie', air: x.dataset.air }; $('art').classList.remove('show'); info.textContent = 'Toca el hex objetivo de la Sortie ' + x.dataset.air; });
    $('artClose').onclick = () => $('art').classList.remove('show'); $('artGo').onclick = () => { resolveArty(); };
  };
  $('bArt').onclick = () => { if (!artOpen) { info.textContent = 'Las misiones sólo se colocan en la fase de Aviones y Artillería (inicio de turno)'; return; } ARTW(); };
  // ---- Op Sheets (6.0) ----
  let pregameCb = null, planDraft = null;
  const OPW = () => { const side = plSide, OP = GDOpSheet, sheets = OP.sheets(st, side);
    const forms = {}; for (const u of Object.values(st.units)) if (u.side === side && u.hex && u.steps > 0 && !u.isMarker && !u.battery) { const k = (u.moraleGroup || u.formation || '?'); (forms[k] = forms[k] || []).push(u.uid); }
    let h = '<button id="opsClose" style="float:right">Cerrar</button><h3>Op Sheets · ' + SNP(side) + ' · CPR ' + (GAMEID === 'cc' ? GDOpSheet.ccRating(st, side, []) : GAMEID === 'br' ? GDOpSheet.brRating(st, side, []) : side === 'german' ? 2 : '3/5/7') + '</h3>';
    for (const s of sheets) h += '<div class="sh"><b style="color:var(--ink)">' + s.name + '</b> · ' + s.type + ' · ' + s.units.length + ' unidades · tamaño ' + s.size + ' · ' + (s.state !== 'open' ? s.state : s.implemented ? 'IMPLEMENTADA' : 'en preparación · ' + s.weighted + ' turnos ponderados') + (s.preliminary ? ' · Preliminary' : '') + ((s.reserve || []).length ? ' · reserva ' + s.reserve.length : '') + ((s.committing || []).length ? ' · comprometidas ' + s.committing.length : '') + (s.state === 'open' ? ' <button data-rs="' + s.id + '">Reservar ½</button>' + ((s.reserve || []).length ? '<button data-cm="' + s.id + '">Comprometer reserva</button>' : '') : '') + (s.state === 'open' && s.implemented ? ' <button data-ok="' + s.id + '">Éxito</button><button data-fail="' + s.id + '">Fallo</button>' : '') + '</div>';
    // 6.13: cambios en una hoja abierta (quitar sin implementar, éxito/fallo parcial, añadir unidades)
    for (const s of sheets) if (s.state === 'open') { h += '<details class="sh"><summary>6.13 · ' + s.name + ': cambiar unidades</summary><div style="max-height:150px;overflow:auto">' + s.units.map(id => '<label><input type="checkbox" class="opu" data-s="' + s.id + '" value="' + id + '"> ' + (st.units[id] ? st.units[id].name || id : id) + (st.units[id] && st.units[id].joinSheet === s.id ? ' (esperando su tirada 6.13c)' : '') + '</label>').join('') + '</div>' +
        (s.implemented ? '<button data-pok="' + s.id + '">Éxito de las marcadas (6.13a)</button><button data-pfail="' + s.id + '">Fallo de las marcadas (6.13a/6.11d)</button>' : '<button data-scr="' + s.id + '">Quitar las marcadas (6.13b)</button>') +
        '<div>Añadir unidades (' + (s.implemented ? '6.13c: tirada propia' : '6.13d: reduce los turnos ponderados') + '): ' + Object.keys(forms).map(k => '<label><input type="checkbox" class="opa" data-s="' + s.id + '" value="' + k + '"> ' + k.split('/').slice(-3).join(' / ') + '</label>').join('') + ' <button data-add="' + s.id + '">Añadir</button></div></details>'; }
    h += '<h3>Nueva Op Sheet</h3><select id="opType">' + OP.TYPES.map(t => '<option>' + t + '</option>').join('') + '</select> <input id="opName" placeholder="nombre">' + (side === 'soviet' && GAMEID === 'gd42' ? ' <span style="opacity:.7">Comisarios (GD\'42 3.6): se decide en el momento (popup)</span><span id="opCom" hidden></span>' : ' <label><input type="checkbox" id="opPre"> Preliminary (6.14a)</label>') + ' <button id="opNew">Crear</button><div style="max-height:40vh;overflow:auto;margin-top:6px">';
    for (const k in forms) h += '<label><input type="checkbox" class="opf" value="' + k + '"> ' + k.split('/').slice(-3).join(' / ') + ' <small>(' + forms[k].length + ')</small></label>';
    $('ops').innerHTML = h + '</div>'; $('ops').classList.add('show');
    $('opsClose').onclick = () => { $('ops').classList.remove('show'); if (pregameCb) { const f = pregameCb; pregameCb = null; f(); } };
    if ($('opCom')) { $('opCom').value = (st.commissar && st.commissar.soviet) || 'assault'; $('opCom').onchange = () => { st.commissar = Object.assign(st.commissar || {}, { soviet: $('opCom').value }); }; }
    $('opNew').onclick = () => { const ids = [...document.querySelectorAll('.opf:checked')].flatMap(c => forms[c.value]); const r = OP.create(st, side, { type: $('opType').value, uids: ids, name: $('opName').value || undefined }); if (!r.ok) info.textContent = 'No se puede crear: ' + r.why; else { if (($('opPre') && $('opPre').checked)) r.sheet.preliminary = true; if (st.pregame) OP.implement(st, r.sheet); } OPW(); };
    document.querySelectorAll('[data-rs]').forEach(b => b.onclick = () => { const sh = sheets.find(s => s.id == b.dataset.rs); const r = OP.setReserve(st, sh, sh.units.slice(Math.ceil(sh.units.length / 2))); info.textContent = r.ok ? 'Reserva designada (' + sh.reserve.length + ' unidades; Die Roll Check al comprometer, 6.14d)' : r.why; OPW(); });
    document.querySelectorAll('[data-cm]').forEach(b => b.onclick = () => { const sh = sheets.find(s => s.id == b.dataset.cm); OP.commitReserve(st, sh, sh.reserve.slice()); info.textContent = 'Reserva comprometida: tira el Die Roll Check cada Command Phase'; OPW(); });
    const marked = id => [...document.querySelectorAll('.opu[data-s="' + id + '"]:checked')].map(c => c.value);
    document.querySelectorAll('[data-scr]').forEach(b => b.onclick = () => { const r = OP.scratch(st, sheets.find(s => s.id == b.dataset.scr), marked(b.dataset.scr)); info.textContent = r.ok ? 'Unidades quitadas; el Size no cambia (6.13b)' : r.why; OPW(); });
    document.querySelectorAll('[data-pok]').forEach(b => b.onclick = () => { const ids = marked(b.dataset.pok); if (ids.length) OP.succeed(st, sheets.find(s => s.id == b.dataset.pok), ids); OPW(); });
    document.querySelectorAll('[data-pfail]').forEach(b => b.onclick = () => { const ids = marked(b.dataset.pfail); if (ids.length) OP.fail(st, sheets.find(s => s.id == b.dataset.pfail), ids); OPW(); });
    document.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const id = b.dataset.add, sh = sheets.find(s => s.id == id), uids = [...document.querySelectorAll('.opa[data-s="' + id + '"]:checked')].flatMap(c => forms[c.value]); const r = OP.addUnits(st, sh, uids); info.textContent = r.ok ? (sh.implemented ? 'Unidades añadidas: no funcionan hasta superar su tirada (6.13c)' : 'Unidades añadidas; turnos ponderados ajustados a ' + sh.weighted + ' (6.13d)') : r.why; OPW(); });
    document.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => { OP.succeed(st, sheets.find(s => s.id == b.dataset.ok)); OPW(); });
    document.querySelectorAll('[data-fail]').forEach(b => b.onclick = () => { OP.fail(st, sheets.find(s => s.id == b.dataset.fail)); OPW(); });
  };
  $('bOps').onclick = OPW;
  $('bSide').onclick = e => { side.classList.toggle('hide'); e.target.classList.toggle('on'); };
  $('bUnits').onclick = e => { hideUnits = !hideUnits; e.target.classList.toggle('on', hideUnits); e.target.textContent = hideUnits ? 'Mostrar fichas' : 'Ocultar fichas'; info.textContent = hideUnits ? 'Mapa sin fichas (sólo visual: la partida no cambia)' : 'Fichas visibles'; draw(); };
  $('bGrid').onclick = e => { showGrid = !showGrid; e.target.classList.toggle('on', showGrid); draw(); };
  // Despliegue automático provisional: coloca cada línea alrededor de su hex indicado si el texto lo contiene (p. ej. W16.29).
  $('bAuto').onclick = () => { const vd = window.__victory; const r = GDDeploy.autoDeploy(st, map, hexes, vd.towns, Math.random, { german: 'cover' }); stat.textContent = st.name + ' · colocadas ' + r.placed + (r.missing ? ' · sin zona ' + r.missing : ''); panel(); draw(); };
  addEventListener('resize', resize); sc = Math.min(cv.clientWidth / 8349, cv.clientHeight / 6476) * 0.95; load(); resize();
})();

;(function(){const b=document.getElementById('bPdf');if(b)b.onclick=()=>window.GDPdf&&GDPdf.open('gd',1);})();
;(function(){try{if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)&&location.hostname!=='')navigator.serviceWorker.register('sw.js').catch(()=>{});}catch(e){}})();
