// Despliegue inicial: interpreta las zonas de texto de los escenarios (27.1a "w/i X", líneas, columnas) y coloca unidades respetando el stacking (5.1).
(function (root) {
  const D = {};
  const REF = /\b([WNS])\s?(\d{1,2})\.(\d\d)\b/gi;
  const refs = t => { const o = []; let m; REF.lastIndex = 0; while ((m = REF.exec(t || ''))) o.push(m[1].toUpperCase() + (+m[2]) + '.' + m[3]); return o; };
  const ALIAS = { 'bols. boryantino': 'Bolshoe Boryantino', 'boryantino': 'Bolshoe Boryantino' };
  D.townHex = (towns, name) => { const n = name.trim().toLowerCase().replace(/\.$/, ''); const a = ALIAS[n] ? ALIAS[n].toLowerCase() : n; const t = towns.find(x => x.name.toLowerCase() === a) || towns.find(x => x.name.toLowerCase().startsWith(a)); return t ? t.hex : null; };
  const DIRS = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0], 'north/east': [1, -1], 'north-east': [1, -1], northeast: [1, -1], 'south/east': [1, 1], southeast: [1, 1], 'south/west': [-1, 1], southwest: [-1, 1], 'north/west': [-1, -1], northwest: [-1, -1] };
  const dirOf = t => { const m = /on or (?:the )?((?:north|south)(?:[\/-]?(?:east|west))?|east|west|northeast|southeast|southwest|northwest)/i.exec(t) || /\b(north|south|east|west)(?:\/(east|west))?\s+of\b/i.exec(t); if (!m) return null; const k = m[2] ? (m[1] + '/' + m[2]).toLowerCase() : m[1].toLowerCase(); return DIRS[k] || DIRS[m[1].toLowerCase()] || null; };
  const within = (map, ids, hex, n) => { const seen = new Set([hex]); let fr = [hex]; for (let d = 0; d < n; d++) { const nx = []; for (const c of fr) for (const q of map.neighbors(c)) if (!seen.has(q.id)) { seen.add(q.id); nx.push(q.id); } fr = nx; } return ids.filter(h => seen.has(h)); };   // «w/i N of X» = a N hexes o menos (distancia de hexes exacta, 27.1a)
  D.exactZone = t => !!t && !/river|luchessa|^enter|road/i.test(t);   // el aviso de zona sólo para zonas sin meandros de río
  // Devuelve ids candidatos o null.
  // Canadian Crucible: zonas codificadas «cc:tok&tok» (intersección): cdb=Norrey · cdb1=Putot (CDB + 1 hex) · r=5@39.12|43.10 (a N hexes de alguno) · hex=20.31 · hexes=a,b,c
  D.ccZone = (text, map, ids) => {
    const V = root.GDVictory || (typeof require !== 'undefined' ? require('./victory.js') : null), data = (V && V.data && V.data.cdb ? V.data : (root.__victory || (typeof global !== 'undefined' && global.__victory))) || {}; let out = null;
    for (const tok of text.slice(3).split('&')) { const [k, v] = tok.split('='); let z;
      if (k === 'cdb') z = (data.cdb || {})[v]; else if (k === 'cdb1') { const c = (data.cdb || {})[v]; z = c && [...new Set(c.concat(c.flatMap(h => map.neighbors(h).map(n => n.id || n))))]; }
      else if (k === 'r') { const [n, hs] = v.split('@'); z = [...new Set(hs.split('|').flatMap(h => within(map, ids, h, +n)))]; }
      else if (k === 'rb') { const [n, hs] = v.split('@'); z = [...new Set(hs.split('|').flatMap(h => { const seen = new Set([h]); let fr = [h]; for (let d = 0; d < +n; d++) { const nx = []; for (const c of fr) for (const q of map.neighbors(c)) if (!seen.has(q.id) && !(q.sideFeatures || []).includes('river')) { seen.add(q.id); nx.push(q.id); } fr = nx; } return ids.filter(x => seen.has(x)); }))]; }   // «w/i N of X, este del río»: N hexes sin cruzar lados de río (Bloody Ridge)
      else if (k === 'rowlt') z = ids.filter(h => +h.split('.')[1] < +v);          // «al sur de xx.N»: filas < N (las filas crecen hacia el norte)
      else if (k === 'nocdb') { const all = new Set(Object.values(data.cdb || {}).flat()); z = ids.filter(h => !all.has(h)); }
      else if (k === 'far5cdb') { const all = Object.values(data.cdb || {}).flat(); const near = new Set(all.flatMap(h => within(map, ids, h, 4))); z = ids.filter(h => !near.has(h)); }   // ≥5 hexes de todo CDB (subconjunto estricto de «no más cerca de 5 hexes de unidad canadiense»: los canadienses se despliegan dentro de los CDB)
      else if (k === 'hex') z = [v]; else if (k === 'hexes') z = v.split(','); else return null;
      if (!z) return null; z = z.filter(h => map.hexes[h]); out = out ? out.filter(h => z.includes(h)) : z; }
    return out; };
  D.zone = (text, map, ids, towns) => {
    if (!text) return null; if (/^cc:/.test(text)) return D.ccZone(text, map, ids); const t = text.replace(/\s+/g, ' ');
    let m = /^w\/i (\d+)(?: hexes)? of (.+)/i.exec(t);
    if (m) { const r = +m[1], list = m[2].split(/ and\/or | and |, /i).flatMap(p => { const h = refs(p); if (h.length) return h; const th = D.townHex(towns, p.replace(/^the /i, '').replace(/ \(.*/, '').trim()); return th ? [th] : []; }); const lx = list.filter(h => map.hexes[h]); if (lx.length) return [...new Set(lx.flatMap(h => within(map, ids, h, r)))]; }
    m = /^at ([WNS]\d+\.\d\d)/i.exec(t); if (m) return refs(m[1]).filter(h => map.hexes[h]);
    m = /w\/i (?:the )?forest at ([WNS]\d+\.\d\d)/i.exec(t); if (m && map.hexes[refs(m[1])[0]]) return within(map, ids, refs(m[1])[0], 3).filter(h => map.terrain(h) === 'woods');
    return D.clauseZone(t, map, ids, towns);
  };
  // ---- Zonas geométricas EXACTAS por convención (27.1a: el libro las define sólo por «línea / río / columna / w/i»; los límites son los del mapa del escenario):
  //  · «on or <dir> of line A–B[–C]»: semiplano de la línea (poligonal) prolongada hasta el borde del mapa, hex de la línea incluido.
  //  · «<dir> of [the] [Luchessa] River»: hexes cuyo hexside de río más cercano en su misma columna queda al lado contrario (norte/sur).  «from A–B»: columnas entre A y B.
  //  · «<dir> of Wnn.xx»: columna completa (incluida sólo con «on or»).  «w/i N of X»: distancia de hexes.  Cláusulas separadas por «,», «(…)», «but» o «River … west of»: se intersecan; «or on road west of …» une.
  const XREF = /\b([WNS])\s?0?(\d{1,2})\.(\d\d|xx)\b/gi;
  const colX = (map, ids, sheet, col) => { const c = ids.filter(h => h[0] === sheet && h.slice(1).startsWith(col + '.')); return c.length ? c.reduce((s, h) => s + map.center(h)[0], 0) / c.length : null; };
  const refX = (map, ids, r) => /xx$/i.test(r[2]) ? colX(map, ids, r[0], r[1]) : (map.hexes[r[0] + r[1] + '.' + r[2]] ? map.center(r[0] + r[1] + '.' + r[2])[0] : null);
  const xrefs = t => { const o = []; let m; XREF.lastIndex = 0; while ((m = XREF.exec(t))) o.push([m[1].toUpperCase(), String(+m[2]), m[3].toLowerCase()]); return o; };
  D.riverMids = map => { if (map._riverMids) return map._riverMids; const ang = { N: -90, NE: -30, SE: 30, S: 90, SW: 150, NW: 210 }, o = [];
    for (const id in map.hexes) { const h = map.hexes[id], sd = h[3] || {}; for (const d in sd) if ((sd[d] || []).includes('river')) { const a = ang[d] * Math.PI / 180; let nx = Math.cos(a), ny = Math.sin(a); if (ny > 0) { nx = -nx; ny = -ny; } o.push([h[0] + Math.cos(a) * 47, h[1] + Math.sin(a) * 47, nx, ny]); } } return (map._riverMids = o); };
  // lado del río de un hex: -1 = norte, +1 = sur, según el hexside de río MÁS CERCANO y su normal orientada al norte (exacto en los hexes contiguos al río por construcción)
  D.riverSide = (map, h) => { const [cx, cy] = map.center(h); const M = D.riverMids(map); let best = null, bd = 1e18; for (const m of M) { const d = (m[0] - cx) ** 2 + (m[1] - cy) ** 2; if (d < bd) { bd = d; best = m; } } if (!best) return 0;
    // tangente LOCAL del río (PCA de los puntos medios de hexside en 330 px del más cercano): la normal de un solo hexside oblicuo no sirve, el río es una cadena en zigzag
    let sx = 0, sy = 0, k = 0; for (const m of M) if ((m[0] - best[0]) ** 2 + (m[1] - best[1]) ** 2 <= 330 * 330) { sx += m[0]; sy += m[1]; k++; } const mx = sx / k, my = sy / k; let a = 0, b = 0, c = 0; for (const m of M) if ((m[0] - best[0]) ** 2 + (m[1] - best[1]) ** 2 <= 330 * 330) { const x = m[0] - mx, y = m[1] - my; a += x * x; b += x * y; c += y * y; }
    const th = 0.5 * Math.atan2(2 * b, a - c); let nx = -Math.sin(th), ny = Math.cos(th); if (k < 3) { nx = best[2]; ny = best[3]; } if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; }
    return ((cx - best[0]) * nx + (cy - best[1]) * ny) > 0 ? -1 : 1; };
  D.lineSide = (map, pts, dir, h) => { const P = map.center(h); let bi = 0, bd = 1e18; for (let i = 0; i < pts.length - 1; i++) { const A = pts[i], B = pts[i + 1], dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy || 1; let t = ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy) / L2; if (i > 0) t = Math.max(0, t); if (i < pts.length - 2) t = Math.min(1, t); const qx = A[0] + t * dx, qy = A[1] + t * dy, d = Math.hypot(P[0] - qx, P[1] - qy); if (d < bd) { bd = d; bi = i; } }
    const A = pts[bi], B = pts[bi + 1], dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy) || 1; let nx = -dy / len, ny = dx / len; if (nx * dir[0] + ny * dir[1] < 0) { nx = -nx; ny = -ny; } return (P[0] - A[0]) * nx + (P[1] - A[1]) * ny >= -20; };
  const vgroup = (map, h) => { const out = new Set([h]), q = [h]; while (q.length) { const c = q.pop(); for (const n of map.neighbors(c)) { const id = n.id || n; if (!out.has(id) && map.terrain(id) === 'village') { out.add(id); q.push(id); } } } return out; };
  D.clauseZone = (t, map, ids, towns) => {
    t = t.replace(/\bN\/E\b/g, 'north/east');
    { const wm = /^w\/i (?!\d)(?!the forest)(.+)$/i.exec(t.trim()); if (wm && !/forest|entry area/i.test(t)) { const names = wm[1].replace(/\[[^\]]*\]/g, '').split(/,\s*(?:and )?|\s+and\/or\s+|\s+and\s+/i).map(x => x.trim()).filter(Boolean); const hs = names.map(nm => D.townHex(towns, nm)); if (hs.some(h => !h || !map.hexes[h])) return null; const z = new Set(hs.flatMap(h => [...vgroup(map, h)])); return ids.filter(h => z.has(h)); } }
    { const em = /^w\/i (\d+) of entry area (\w+)$/i.exec(t.trim()); if (em) { const ent = (root.GDState || (typeof require !== 'undefined' ? require('./state.js') : null)).entryHexes(map.hexes, em[2].toUpperCase()); const zs = new Set(ent.flatMap(h => within(map, ids, h, +em[1]))); return ids.filter(h => zs.has(h)); } }
    const alts = t.split(/ or on road /i); const main = alts[0]; const pieces = main.replace(/\(|\)/g, ',').split(/,| but |(?<=River) (?=(?:west|east|north|south) of)/i).map(x => x.trim()).filter(Boolean); const preds = [];
    for (const pc of pieces) { const dirm = /\b((?:on or )?(?:the )?)((?:north|south)(?:[\/-]?(?:east|west))?|east|west|northeast|southeast|southwest|northwest)\b[^.]*? of\b/i.exec(pc), dv = dirm ? (DIRS[dirm[2].toLowerCase().replace('-', '/')] || DIRS[dirm[2].toLowerCase()]) : null, incl = !!(dirm && /on or/i.test(dirm[1])), xr = xrefs(pc);
      let m;
      if (/\bline\b/i.test(pc) && xr.length >= 2 && dv) { const pts = xr.map(r => map.hexes[r[0] + r[1] + '.' + r[2]] && map.center(r[0] + r[1] + '.' + r[2])); if (pts.some(p => !p)) return null; preds.push(h => D.lineSide(map, pts, dv, h)); continue; }
      if (/river|luchessa/i.test(pc) && dv) { const rs = dv[1] < 0 ? -1 : dv[1] > 0 ? 1 : 0; if (!rs) return null; let lo = -1e9, hi = 1e9; const fm = /from /i.test(pc) && xr.length >= 2; if (fm) { const x1 = refX(map, ids, xr[0]), x2 = refX(map, ids, xr[1]); if (x1 == null || x2 == null) return null; lo = Math.min(x1, x2) - 47; hi = Math.max(x1, x2) + 47; }
        preds.push(h => { const x = map.center(h)[0]; return x >= lo && x <= hi && D.riverSide(map, h) === rs; }); continue; }
      if (dv && xr.length === 1) { const x0 = /xx/i.test(xr[0][2]) ? colX(map, ids, xr[0][0], xr[0][1]) : refX(map, ids, xr[0]); if (x0 == null) return null; const eps = incl ? 47 : -47; preds.push(h => { const x = map.center(h)[0]; return dv[0] < 0 ? x <= x0 + eps : x >= x0 - eps; }); continue; }
      if ((m = /w\/i (\d+) of (.+)/i.exec(pc))) { const hs = m[2].split(/ and\/or | and /i).map(p => D.townHex(towns, p.replace(/^the /i, '').trim())).filter(Boolean).filter(h => map.hexes[h]); if (!hs.length) return null; const zs = new Set(hs.flatMap(h => within(map, ids, h, +m[1]))); preds.push(h => zs.has(h)); continue; }
      return null; }
    if (!preds.length) return null; let out = ids.filter(h => preds.every(f => f(h)));
    if (alts[1]) { const sm = /west of (.+)$/i.exec(alts[1]), th = sm && D.townHex(towns, sm[1].trim()); if (!th || !map.hexes[th]) return null; const x0 = map.center(th)[0]; const road = h => Object.values(map.hexes[h][3] || {}).some(f => (f || []).some(k => /road/.test(k))); out = [...new Set(out.concat(ids.filter(h => road(h) && map.center(h)[0] < x0)))]; }
    return out; };
  // Curva aproximada del río (hexes con lado 'river'): y medio por tramo de x.
  D.riverY = map => { if (map._riverY) return map._riverY; const bins = {}, B = 188;
    for (const id in map.hexes) { const h = map.hexes[id]; const sides = h[3] || {}; if (Object.values(sides).some(f => (f || []).includes('river'))) { const k = Math.floor(h[0] / B); (bins[k] = bins[k] || []).push(h[1]); } }
    const ks = Object.keys(bins).map(Number).sort((a, b) => a - b), avg = a => a.reduce((x, y) => x + y, 0) / a.length;
    map._riverY = x => { const k = Math.floor(x / B); let best = null, bd = 1e9; for (const kk of ks) { const d = Math.abs(kk - k); if (d < bd) { bd = d; best = kk; } } return bd <= 3 ? avg(bins[best]) : null; }; return map._riverY; };
  // Límites de stacking 5.1: 30 pasos Inf/Weapons y 6 pasos Vehicle/Carrier por hex.
  // 24.2a: en Move Mode una unidad con Carrier integrado cuenta como llevada por un Carrier ficticio de 1 paso (2 si es objetivo Area con 3+ pasos): no cuenta para los 30 de Infantry/Weapons y sí sus pasos ficticios para los 6 de Vehicle/Carrier.
  const isVeh = x => x.category === 'vehicle' || x.category === 'carrier';
  const notional = x => !isVeh(x) && x.integrated && x.mode === 'move' && !x.mountedOn;
  D.vehW = x => isVeh(x) ? x.steps : notional(x) ? ((x.ty && x.ty.defense && x.ty.defense.target_class === 'Area' && x.steps >= 3) ? 2 : 1) : 0;
  D.infW = x => isVeh(x) || notional(x) ? 0 : x.steps;
  D.stackOk = (st, hex, u) => { const here = Object.values(st.units).filter(x => x.hex === hex && x.side === u.side && x.steps > 0 && !x.mountedOn && x.uid !== u.uid);
    const sum = f => here.reduce((s, x) => s + f(x), 0); return sum(D.vehW) + D.vehW(u) <= 6 && sum(D.infW) + D.infW(u) <= 30; };
  // Despliegue: además del stacking, el hex no puede contener unidades enemigas.
  D.deployOk = (st, hex, u) => !Object.values(st.units).some(x => x.hex === hex && x.side !== u.side && x.steps > 0 && !x.isMarker) && D.stackOk(st, hex, u);
  // 5.1d: al final de cada Action Phase el propietario destruye los pasos sobrantes de los hexes sobreapilados (la IA/automático: primero las unidades más débiles).
  D.overstackPick = null;   // gancho: (st, side, unidadesVivas, pasosEnExceso, 'veh'|'inf') -> unidad a la que quitar UN paso (null = orden por defecto: la de menos pasos)
  D.enforce = (st, opts = {}) => { const by = {}, out = []; const veh = x => x.category === 'vehicle' || x.category === 'carrier';   // 5.1: 6 pasos Vehicle/Carrier + 30 Infantry/Weapons; 5.1: mounted/towed no cuentan
    const ST = (typeof require !== "undefined") ? require("./status.js") : root.GDStatus;
    for (const u of Object.values(st.units)) if (u.hex && u.steps > 0 && !u.isMarker && !u.mountedOn && (!opts.onlyHex || u.hex === opts.onlyHex)) (by[u.hex + '|' + u.side] = by[u.hex + '|' + u.side] || []).push(u);
    for (const k in by) for (const [lim, W] of [[6, D.vehW], [30, D.infW]]) { if (opts.vehOnly && lim !== 6) continue; const us = by[k].filter(x => W(x) > 0); let tot = us.reduce((a, x) => a + W(x), 0);
      if (tot <= lim) continue; const side = k.split('|')[1], dflt = us.slice().sort((a, b) => a.steps - b.steps);
      while (tot > lim) { const live = us.filter(x => x.steps > 0 && W(x) > 0); if (!live.length) break;
        let x = null; if (D.overstackPick) { const p = D.overstackPick(st, side, live, tot - lim, lim === 6 ? 'veh' : 'inf'); if (p && live.includes(p)) x = p; }   // 5.0: «The owning player destroys the excess steps» => elige el dueño (humano: popup; IA: aprendida)
        if (!x) x = dflt.find(y => y.steps > 0 && W(y) > 0); const w0 = W(x); ST.lose(st, x, 1); tot -= w0 - (x.steps > 0 ? W(x) : 0); out.push(x.uid); } }   // 5.0: pasos destruidos = pérdidas (BM/VM, pasajeros)
    if (out.length && st.log) st.log.push({ t: 'overstack', uids: out }); return out; };
  // Coloca todas las líneas sin posicionar. opts: {rng, towns, prefer:'cover'|'open'}
  D.autoDeploy = (st, map, hexes, towns, rng = Math.random, prefer = {}) => {
    const ids = Object.keys(hexes); const placed = { german: [], soviet: [] }; let n = 0, miss = 0; const lastZone = {};
    for (const side of ['german', 'soviet']) for (const d of st.deploy[side]) {
      const unplaced = d.uids.filter(id => st.units[id] && !st.units[id].hex); if (!unplaced.length) continue;
      let zone = D.zone(d.location, map, ids, towns); if (zone && !zone.length) zone = null;
      if (!zone && lastZone[side]) zone = lastZone[side];          // sin zona: junto a la unidad previa
      if (!zone) { miss += unplaced.length; continue; }
      lastZone[side] = zone;
      const want = prefer[side] === 'cover' ? zone.filter(h => ['woods', 'village', 'buildings', 'obscured'].includes(map.terrain(h))) : zone;
      const pool = (want.length >= Math.ceil(unplaced.length / 2) ? want : zone).slice().sort(() => rng() - 0.5);
      let i = 0; for (const id of unplaced) { const u = st.units[id]; let tries = 0, h; while (tries++ < pool.length) { h = pool[i++ % pool.length]; if (D.deployOk(st, h, u)) break; h = null; } if (h) { u.hex = h; u.mode = u.category === 'vehicle' ? 'move' : 'fire'; n++; placed[side].push(id); } else miss++; }
    }
    return { placed: n, missing: miss };
  };
  if (typeof module !== 'undefined') module.exports = D; else root.GDDeploy = D;
})(typeof self !== 'undefined' ? self : this);
