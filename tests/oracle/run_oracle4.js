// Oráculo dinámico 3: partidas IA vs IA en el navegador; invariantes del reglamento comprobados con código propio sobre el estado de juego (sin usar funciones del motor):
//  5.1 límites de stacking (30 pasos Infantry/Weapons + 6 Vehicle/Carrier por hex y bando; transportados/remolcados no cuentan) al terminar cada fase;
//  5.2b nunca acaban una fase enemigos en el mismo hex; 10.0 pasos 0..máx (y un destruido no ocupa hex); 17.3 Suppressed y Paralyzed excluyentes;
//  4.1c / 9.1: un Fired no ha movido ni al revés en la misma fase; 24.1 un transportado va en el hex de su Carrier (vivo y del mismo bando);
//  22.0/23.0: tras un Asalto el hex objetivo queda con un solo bando; tras un Overrun no quedan atacantes dentro; 10.0e los pasos nunca aumentan en un ataque;
//  4.0/12.0: Point Fire quita como mucho tantos pasos como el resultado. Uso: node run_oracle3.js [seg] [escenarios] (servidor en :8766)
// ORÁCULO DINÁMICO 4 (Ronda 56): diferencial EN VIVO del Fuego de Área sobre partidas IA vs IA. Cada disparo real (A.fireArea0) se registra con el estado previo y se
// re-deriva con datos y código independientes del motor (roster.json, unit_types.json, tables.json, hexes.json, BFS de adyacencia propio): fuerza (11.1/11.3d/24.x), columna base,
// terreno×postura (11.3a/b), alcance (11.3c), stacking (11.3e), modificadores permitidos (11.4), columna final y resultado de la tabla. Uso: node run_oracle4.js [seg] [escenarios]
const fs = require('fs'), path = require('path'), AR = path.join(__dirname, '../../web/assets/');
const J = f => JSON.parse(fs.readFileSync(AR + f, 'utf8')), TB = J('tables.json'), UT = J('unit_types.json').types, HX = J('hexes.json'), RO = J('roster.json');
const { expectArea } = require('./area_oracle.js');
const GRP = {}, CAT = {}; for (const r of (Array.isArray(RO) ? RO : RO.units || Object.values(RO))) { GRP[r.uid] = r.group; CAT[r.uid] = r.category; }
const TERR = { clear: 'Open', obscured: 'Partly Protective', woods: 'Partly Protective', buildings: 'Partly Protective', village: 'Protective' };
const dcache = {}; const bfs = a => { if (dcache[a]) return dcache[a]; const d = { [a]: 0 }, q = [a]; for (let i = 0; i < q.length; i++) { const h = q[i]; for (const nb of Object.values(HX[h][5])) if (!(nb in d)) { d[nb] = d[h] + 1; q.push(nb); } } return dcache[a] = d; };

// ---- Modelo independiente de modificadores «otros» (Fire Table: Night/Illum/Twilight, Smoke, Arty Zone, Road, All Suppressed, P-2+, Firer Suppressed, Cross Fire) ----
const TT = TB.turn_track.turns, NIGHT = new Set(TT.night_hourly.map(x => x.replace(':', ''))), TWI = new Set(TT.twilight.map(x => x.replace(':', '')));
const clockKind = t => NIGHT.has(t) ? 'Night' : TWI.has(t) ? 'Twilight' : 'Day';          // Dawn 0700 y Dusk 1500: sin modificador
const hxy = h => HX[h].slice(0, 2);
const crossLines = (c, a, b) => {   // 11.4: líneas de 30° «on and between» por el ángulo menor; tol = desviación angular por redondeo a 1 px de hexes.json
  const br = e => { let ang = Math.atan2(e[1] - c[1], e[0] - c[0]) * 180 / Math.PI; if (ang < 0) ang += 360; return ang; };
  const dA = Math.hypot(a[0] - c[0], a[1] - c[1]), dB = Math.hypot(b[0] - c[0], b[1] - c[1]); const res = [];
  for (const tol of [0, 1]) { let lo = br(a) - (tol ? Math.atan2(1.5, dA) * 180 / Math.PI : 0), hi = br(b) + (tol ? Math.atan2(1.5, dB) * 180 / Math.PI : 0); const A0 = br(a), B0 = br(b);
    let l = Math.min(A0, B0), h = Math.max(A0, B0); let tl = tol ? Math.atan2(1.5, Math.min(dA, dB)) * 180 / Math.PI : 0, th = tl;
    if (h - l > 180) { const nl = h, nh = l + 360; l = nl; h = nh; }
    const n = Math.floor((h + th) / 30 + 1e-9) - Math.ceil((l - tl) / 30 - 1e-9) + 1; res.push(n); }
  return res; };   // [conteo exacto, conteo con tolerancia]
function otherModel(rc, fr, kindFire) {   // devuelve {def, opt:[...]}
  const ctx = rc.ctx, k = clockKind(rc.turn), d0 = bfs(rc.hex); let def = 0; const opt = [];
  const ill = k === 'Night' && ctx.illum.some(([h, r]) => d0[h] != null && d0[h] <= r);
  if (k === 'Night' && !ill) def -= 2; if ((k === 'Night' && ill) || k === 'Twilight') def -= 1;
  const bar = new Set(Object.entries(ctx.smoke).filter(([h, ks]) => ks.includes('barrage')).map(([h]) => h)), hasSm = h => (ctx.smoke[h] && ctx.smoke[h].length > 0) || Object.values(HX[h][5]).some(n => bar.has(n));
  const zone = new Set(); for (const m of ctx.cont) { zone.add(m.hex); if (m.bn || m.nb > 1) for (const n of Object.values(HX[m.hex][5])) zone.add(n); }
  const mort = rc.f.some(f => GRP[f.uid] === 'Mtr'), fh = rc.f.filter(f => (rc.used || []).includes(f.uid));
  const firerHexes = fh.filter(f => GRP[f.uid] !== 'Mtr').map(f => f.hex), mortHexes = fh.filter(f => GRP[f.uid] === 'Mtr').map(f => f.hex);
  const anyObs = mort ? ctx.friend : [];
  const sm = hasSm(rc.hex) || firerHexes.some(hasSm), smMaybe = !sm && (mortHexes.some(hasSm) || anyObs.some(hasSm));
  if (sm) def -= 1; else if (smMaybe) opt.push(-1);
  const az = zone.has(rc.hex) || firerHexes.some(h => zone.has(h)), azMaybe = !az && (mortHexes.some(h => zone.has(h)) || anyObs.some(h => zone.has(h)));
  if (az) def -= 2; else if (azMaybe) opt.push(-2);
  const infF = kindFire === 'area' && fr.some(f => f.cls === 'inf'); const tgAll = rc.t || rc.tsel || []; const tg = kindFire === 'area' ? tgAll.filter(x => x.tclass !== 'Point' && !(x.label === 'B-1' && infF)) : tgAll;
  if (tg.some(x => x.road)) def += 2;
  const allR0 = fr.every(f => f.range === 0);
  if (kindFire === 'area') { const lowF = fr.some(f => f.cls === 'inf' || f.cls === 'low');
    if (tg.length && tg.every(x => x.supp)) { if (!allR0) def -= 2; } else if (tg.some(x => x.supp) && !allR0) opt.push(-2);   // el conjunto vulnerable puede ser un subconjunto
    if (lowF && tgAll.some(x => x.cat === 'vehicle' && x.tclass === 'Point' && x.dv >= 2)) def -= 2; }
  else { if (tg.length && tg.every(x => x.supp)) def -= 2; else if (tg.some(x => x.supp)) opt.push(-2); }
  if (rc.f.filter(f => (rc.used || []).includes(f.uid)).some(f => f.supp)) def -= 2;
  // Cross Fire (11.4): sólo firers de Trayectoria Baja (11.2): no Mortar/IG/Artillería en mapa/trayectoria alta
  const low = fh.filter(f => { const t = UT[f.type], g = GRP[f.uid]; return t && t.fire && t.fire.trajectory !== 'high' && !['Mtr', 'IG'].includes(g) && (CAT[f.uid] !== 'artillery_onmap'); });
  let cf = 0, cfMaybe = false; const c = hxy(rc.hex);
  for (let i = 0; i < low.length; i++) for (let j = i + 1; j < low.length; j++) { if (low[i].hex === low[j].hex || low[i].hex === rc.hex || low[j].hex === rc.hex) continue; const [n0, n1] = crossLines(c, hxy(low[i].hex), hxy(low[j].hex)); if (n0 >= 5) cf = 4; else if (n1 >= 5) cfMaybe = true; }
  if (cf) def += 4; else if (cfMaybe) opt.push(4);
  return { def, opt, cf: !!cf }; }
const subsetSums = opt => { let S = new Set([0]); for (const o of opt) S = new Set([...S, ...[...S].map(x => x + o)]); return S; };
const roundN = x => Math.floor(x + 0.5);
const PAT = /^(\d+)(?:-(\d+))?(\+)?$/;
function verify(REC, sc) { const V = []; const bad = (id, m) => V.push([id, sc + ' ' + m]);
  const cols = TB.fire_table.columns;
  for (const rc of REC) { const r = rc.r, tag = rc.turn + ' ' + rc.hex; const spec = [];
    // firers
    const fi = rc.f.filter(f => rc.used.includes(f.uid)).map(f => { const t = UT[f.type], fire = t && t.fire, g = GRP[f.uid], cat = f.cat; if (!fire) return null; const d = (bfs(f.hex)[rc.hex] != null) ? bfs(f.hex)[rc.hex] : null;
      const cls = cat === 'infantry' ? 'inf' : (g === 'Mtr' ? 'mortar' : (fire.trajectory === 'high' ? 'high' : 'low')); let str = fire.strength;
      if (cat === 'vehicle' || cat === 'artillery_onmap' || ['AT', 'IG', 'AA'].includes(g)) str = fire.strength * f.steps; else if ((g === 'Mtr' || cat === 'carrier') && f.steps < f.max) str = Math.round(fire.strength / 2 + 0.01);
      return { uid: f.uid, cls, strength: str, range: d, steps: f.steps, g, cat }; });
    if (fi.some(x => !x || x.range == null)) { continue; }
    // 24.4: AT Guns en Área = mitad de su fuerza sumada, redondeada arriba
    const at = fi.filter(x => x.g === 'AT'); let fr = fi.filter(x => x.g !== 'AT'); if (at.length) fr.push({ cls: 'low', strength: Math.ceil(at.reduce((a, x) => a + x.strength, 0) / 2), range: at[0].range, steps: 1 });
    let strength = 0, half = 0; for (const f of fr) { strength += f.strength; if (f.cls === 'inf') { if (f.range === 0) strength += f.steps; else if (f.range === 1) half += f.steps / 2; } } strength = roundN(strength + half);
    if (strength !== r.strength) { bad('11.3d-fuerza', `${tag}: motor ${r.strength} vs independiente ${strength} (${fr.map(f => f.cls + f.strength + '@' + f.range).join(',')})`); continue; }
    // columna base
    const lab = cols.map(c => PAT.exec(String(c))); let base = lab.findIndex(m => m && strength >= +m[1] && strength <= (m[3] ? Infinity : (m[2] ? +m[2] : +m[1]))); if (base < 0) base = strength > 0 ? cols.length - 1 : 0;
    if (base !== r.baseCol) bad('11.0-col-base', `${tag}: fuerza ${strength} → ${base} vs motor ${r.baseCol}`);
    // terreno × postura
    const terrain = TERR[HX[rc.hex][2]] || 'Open'; const infP = fr.some(f => f.cls === 'inf'), vulP = x => x.tclass !== 'Point' && !(x.label === 'B-1' && infP); let tg = rc.t.filter(x => vulP(x) && !x.mnt); if (!tg.length) tg = rc.t.filter(vulP); /* 11.3b: se ignoran Point y unidades montadas/transportadas */ const posture = tg.some(x => x.mode === 'move') ? 'Move' : (tg.length && tg.every(x => x.dug) ? 'Dug In' : 'Fire');
    const cell = TB.target_terrain_posture.rows[terrain][posture]; const lowF = fr.some(f => f.cls === 'inf' || f.cls === 'low');
    if (r.shifts.terrain !== cell[0] && !(lowF && r.shifts.terrain === cell[1])) bad('11.3a/b-terreno', `${tag}: ${terrain}/${posture} esperado ${cell} vs motor ${r.shifts.terrain} firers=${JSON.stringify(fr.map(f => f.cls + ':' + (f.uid || 'AT')))} usados=${rc.used} tg=${JSON.stringify(rc.t.map(x => x.type + '/' + x.mode + '/' + x.tclass))}`);
    // alcance
    const rcI = TB.area_fire_range.range_columns, rk = { inf: 'Inf', low: 'Low', high: 'High', mortar: 'Mortar' };
    const rIdx = x => rcI.findIndex(c => { const m = PAT.exec(c); return x >= +m[1] && x <= (m[3] ? Infinity : (m[2] ? +m[2] : +m[1])); });
    const rng = Math.min(...fr.map(f => TB.area_fire_range.rows[rk[f.cls]][rIdx(f.range)]));
    if (rng !== r.shifts.range) bad('11.3c-alcance', `${tag}: esperado ${rng} (${fr.map(f => f.cls + '@' + f.range)}) vs motor ${r.shifts.range}`);
    // stacking: pasos contados con varias lecturas admisibles de 11.3e
    const cnt = ts => ts.reduce((a, x) => a + x.steps, 0), infF = fr.some(f => f.cls === 'inf'), vul = x => x.tclass !== 'Point' && !(x.label === 'B-1' && infF), opts = new Set([cnt(rc.t.filter(x => vul(x) && !x.mountedIn))]);   // 11.3e: sin Point, sin llevadas dentro de un Carrier, sin B-1 inafectables
    const sm = n => { const row = TB.area_target_stacking.rows.find(q => { const m = PAT.exec(String(q.steps).replace(/\s/g, '')); return m && n >= +m[1] && n <= (m[3] ? Infinity : (m[2] ? +m[2] : +m[1])); }) || TB.area_target_stacking.rows[TB.area_target_stacking.rows.length - 1]; return [row.mod, row.star ? 0 : row.mod]; };
    const spotted = cell[0] === cell[1] ? null : (r.shifts.terrain === cell[0] ? true : (r.shifts.terrain === cell[1] ? false : null)), indirect = fi.every(f => f.g === 'Mtr' || f.cat === 'artillery_onmap');   // nota * de la tabla 11.3e: Mortars, Artillery o ningún objetivo spotted
    const okStack = [...opts].some(n => { const [m, ms] = sm(n); if (m === ms) return r.shifts.stacking === m; if (spotted === false || indirect) return r.shifts.stacking === m; if (spotted === true) return r.shifts.stacking === 0; return r.shifts.stacking === m || r.shifts.stacking === 0; }); if (!okStack) bad('11.3e-stacking', `${tag}: aplicado ${r.shifts.stacking}, pasos posibles ${[...opts]}`);
    // otros modificadores: combinaciones permitidas
    { const M = otherModel(rc, fr, 'area'); if (!subsetSums(M.opt).has(r.shifts.other - M.def)) bad('11.4/Tabla-otros', `${tag}: other motor ${r.shifts.other} vs esperado ${M.def} (+opcionales ${JSON.stringify(M.opt)}) turno ${rc.turn} cf=${M.cf} dbg=${rc.dbg}`); }
    // aritmética final y tabla
    const raw = r.baseCol + r.shifts.terrain + r.shifts.range + r.shifts.stacking + r.shifts.other;
    if (raw < 0) { if (!r.offTable || r.steps) bad('11.0-izquierda', `${tag}: col ${raw} debía ser sin efecto`); continue; }
    const col = Math.min(cols.length - 1, raw); if (col !== r.col) bad('11.0-col-final', `${tag}: ${raw} → ${col} vs motor ${r.col}`);
    const dg = String(r.roll).split('').map(Number); if (!(dg.length === 2 && dg.every(x => x >= 1 && x <= 6))) bad('4.0-d66', `${tag}: tirada ${r.roll}`);
    // resultado: re-lectura independiente de la tabla
    let res = null; for (const [name, byCol] of Object.entries(TB.fire_table.rows_roll_ranges_by_column_index)) { const s = byCol[cols[col]]; if (s == null) continue; const m = /^(?:UNCERTAIN:\s*)?(\d+)(?:\.\.(\d+))?/.exec(String(s)); if (!m) continue; const a = +m[1], b = m[2] ? +m[2] : a; if (r.roll >= a && r.roll <= b) { res = name; break; } }
    if (res != null && res !== r.result) bad('11.0-resultado', `${tag}: col ${cols[col]} roll ${r.roll}: tabla ${res} vs motor ${r.result}`); }
  return V; }

function verifyPoint(REP, sc) { const V = []; const bad = (id, m) => V.push([id, sc + ' ' + m]); const cols = TB.fire_table.columns;
  const DM = d => d >= 3 ? 3 : d === 2 ? 2 : d === 1 ? 1 : d === 0 ? 0 : d === -1 ? -2 : d === -2 ? -4 : d === -3 ? -8 : d === -4 ? -12 : null;
  const dmT = {}; for (const q of TB.point_fire_differential.rows) dmT[String(q.differential)] = q.modifier;
  const lab = TB.fire_table.headers.p_fire_steps_label_by_column;
  for (const rc of REP) { const r = rc.r, tag = rc.turn + ' ' + rc.hex; const fr = rc.f.filter(f => rc.used.includes(f.uid)); if (!fr.length) continue;
    const pSteps = fr.reduce((a, f) => a + f.steps, 0), pMin = Math.min(...fr.map(f => UT[f.type].fire.strength));
    let base = -1; cols.forEach((c, i) => { const l = lab[c]; if (!l) return; const m = PAT.exec(l); if (pSteps >= +m[1] && pSteps <= (m[3] ? Infinity : (m[2] ? +m[2] : +m[1]))) base = i; });
    if (base !== r.baseCol) bad('12.0-col-base', `${tag}: ${pSteps} pasos P → col ${base} vs motor ${r.baseCol}`);
    const tg = rc.tsel.filter(t => t.tclass === 'Point' || t.tclass === 'B'); if (!tg.length) continue;
    const pDef = Math.max(...tg.map(t => t.tclass === 'B' ? +(/B-(\d)/.exec(t.label) || [0, 0])[1] : t.dv)); const dm = DM(pMin - pDef);
    if (dm !== r.shifts.differential) bad('12.1c-diferencial', `${tag}: P ${pMin} - def ${pDef} → ${dm} vs motor ${r.shifts.differential}`);
    const d1 = pMin - pDef; const key = d1 >= 3 ? '+3 or higher' : d1 > 0 ? '+' + d1 : String(d1); if (dmT[key] !== undefined && dmT[key] !== r.shifts.differential) bad('12.1c-tabla', `${tag}: tabla impresa ${dmT[key]} vs motor ${r.shifts.differential}`);
    const posture = tg.some(t => t.mode === 'move') ? 'Move' : tg.every(t => t.dug) ? 'Dug In' : 'Fire'; const terrain = TERR[HX[rc.hex][2]] || 'Open'; const cell = TB.target_terrain_posture.rows[terrain][posture];
    if (r.shifts.terrain !== cell[0]) bad('12.1a-terreno', `${tag}: ${terrain}/${posture} esperado ${cell[0]} vs motor ${r.shifts.terrain}`);
    const cats = fr.map(f => { const d = bfs(f.hex)[rc.hex], R = UT[f.type].fire.range; return d <= Math.ceil(R / 2) ? 'Close' : d <= R ? 'Nominal' : 'Long'; }), cat = ['Long', 'Nominal', 'Close'].find(c => cats.includes(c));
    if (TB.point_fire_range.rows[cat] !== r.shifts.range) bad('12.1b-alcance', `${tag}: ${cat} → ${TB.point_fire_range.rows[cat]} vs motor ${r.shifts.range}`);
    { const frp = fr.map(f => ({ range: bfs(f.hex)[rc.hex], cls: 'low' })); const M = otherModel(rc, frp, 'point'); if (!subsetSums(M.opt).has(r.shifts.other - M.def)) bad('12.1/Tabla-otros', `${tag}: other motor ${r.shifts.other} vs esperado ${M.def} (+opcionales ${JSON.stringify(M.opt)}) turno ${rc.turn} cf=${M.cf}`); }
    const raw = r.baseCol + r.shifts.differential + r.shifts.terrain + r.shifts.range + r.shifts.other; if (raw < 0) { if (r.kills) bad('11.0-izquierda-P', tag); continue; }
    const col = Math.min(cols.length - 1, raw); if (col !== r.col) bad('11.0-col-final-P', `${tag}: ${raw}→${col} vs ${r.col}`);
    let res = null; for (const [name, byCol] of Object.entries(TB.fire_table.rows_roll_ranges_by_column_index)) { const s = byCol[cols[col]]; if (s == null) continue; const m = /^(?:UNCERTAIN:\s*)?(\d+)(?:\.\.(\d+))?/.exec(String(s)); if (!m) continue; const a = +m[1], b = m[2] ? +m[2] : a; if (r.roll >= a && r.roll <= b) { res = name; break; } }
    if (res != null && res !== r.result) bad('11.0-resultado-P', `${tag}: tabla ${res} vs motor ${r.result}`);
    const k = /^-(\d+) step/.exec(r.result || ''); if ((k ? +k[1] : 0) !== r.kills) bad('12.2-kills', `${tag}: ${r.result} → ${r.kills}`); }
  return V; }
const { chromium } = require('playwright');
(async () => {
  const secs = +process.argv[2] || 60, scs = (process.argv[3] || '4.1,4.2,4.3,4.5').split(','); const viol = {}, ex = {}; let checks = 0, phases = 0, assaults = 0, points = 0;
  const b = await chromium.launch();
  for (const sc of scs) {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => { localStorage.setItem('gd42_spd', '0'); localStorage.setItem('gd42_tut', '1'); });
    await p.goto('http://localhost:8766/game.html'); await p.waitForTimeout(1500);
    await p.evaluate(() => {
      window.__noAnim = true; window.__REC = []; window.__cnt = { checks: 0, phases: 0, assaults: 0, points: 0 };

      const cap = (st, side) => { const sm = {}; for (const [h, v] of Object.entries(st.smoke || {})) sm[h] = (Array.isArray(v) ? v : [v]).map(m => m.kind);
        return { smoke: sm, illum: Object.entries((st.arty && st.arty.illum) || {}).map(([h, v]) => [h, (v && v.r) || 5]), cont: ((st.arty && st.arty.cont) || []).map(m => ({ hex: m.hex, bn: !!m.battalion, nb: (m.bats || []).length })),
          friend: Object.values(st.units).filter(u => u.side === side && u.hex && u.steps > 0 && !u.isMarker).map(u => u.hex) }; };
      const A = window.GDActions, o = A.fireArea0;
      A.fireArea0 = function (st, map, uids, hex, opts) {
        let pre = null; try { const fs = uids.map(id => st.units[id]).filter(Boolean); const side = fs.length ? fs[0].side : null;
          pre = { turn: st.turn, dbg: (() => { try { return JSON.stringify(A.fireMods(st, map, fs, hex, Object.values(st.units).filter(u => u.hex === hex && u.side !== side && u.steps > 0 && !u.isMarker))); } catch (e) { return 'err'; } })(), ctx: cap(st, side), hex, ow: !!(opts && opts.overwatch), smoke: !!(st.smoke && st.smoke[hex]),
            f: fs.map(u => ({ uid: u.uid, type: u.type, cat: u.category, steps: u.steps, max: u.stepsMax, hex: u.hex, mode: u.mode, supp: !!(u.status && (u.status.suppressed || u.status.paralyzed)) })),
            t: Object.values(st.units).filter(u => u.hex === hex && u.side !== side && u.steps > 0 && !u.isMarker).map(u => ({ uid: u.uid, type: u.type, cat: u.category, steps: u.steps, mode: u.mode, dug: !!(u.status && u.status.dugIn), mountedIn: !!(u.mountedOn && u.mountedOn.carrier), mnt: !!u.mountedOn, supp: !!(u.status && (u.status.suppressed || u.status.paralyzed)), road: !!(u.status && u.status.roadMoving), dv: u.ty && u.ty.defense && u.ty.defense.value, tclass: u.ty && u.ty.defense && u.ty.defense.target_class, label: u.ty && u.ty.defense && u.ty.defense.label })) }; } catch (e) { }
        const r = o.apply(this, arguments);
        try { if (pre && r && r.ok && r.strength != null && window.__REC.length < 3000) { pre.used = (r.firers || []).slice(); pre.r = { strength: r.strength, baseCol: r.baseCol, shifts: r.shifts, col: r.col, roll: r.roll, result: r.result, steps: r.steps, offTable: !!r.offTable }; window.__REC.push(pre); } } catch (e) { }
        return r; };
      { const op = A.firePoint; window.__REP = [];
        A.firePoint = function (st, map, uids, hex, tuids, opts) { let pre = null; try { const fs = uids.map(id => st.units[id]).filter(Boolean); const side = fs.length ? fs[0].side : null;
            pre = { turn: st.turn, ctx: cap(st, side), hex, f: fs.map(u => ({ uid: u.uid, type: u.type, steps: u.steps, hex: u.hex, mode: u.mode, supp: !!(u.status && (u.status.suppressed || u.status.paralyzed)) })), tsel: (tuids || []).map(id => st.units[id]).filter(t => t && t.hex === hex).map(t => ({ uid: t.uid, supp: !!(t.status && (t.status.suppressed || t.status.paralyzed)), road: !!(t.status && t.status.roadMoving), steps: t.steps, mode: t.mode, dug: !!(t.status && t.status.dugIn), tclass: t.ty && t.ty.defense && t.ty.defense.target_class, dv: t.ty && t.ty.defense && t.ty.defense.value, label: t.ty && t.ty.defense && t.ty.defense.label })), tall: Object.values(st.units).filter(u => u.hex === hex && u.side !== side && u.steps > 0 && !u.isMarker).map(t => ({ uid: t.uid, mode: t.mode, dug: !!(t.status && t.status.dugIn), tclass: t.ty && t.ty.defense && t.ty.defense.target_class, supp: !!(t.status && (t.status.suppressed || t.status.paralyzed)), road: !!(t.status && t.status.roadMoving) })) }; } catch (e) { }
          const r = op.apply(this, arguments);
          try { if (pre && r && r.ok && r.kind === 'point' && window.__REP.length < 3000) { pre.used = (r.firers || []).slice(); pre.r = { baseCol: r.baseCol, shifts: r.shifts, col: r.col, roll: r.roll, result: r.result, kills: r.kills, offTable: !!r.offTable }; window.__REP.push(pre); } } catch (e) { }
          return r; }; }
      window.__cnt.n = 0;
    });
    await p.evaluate(x => { const e = document.getElementById('hSc'); e.value = x; e.dispatchEvent(new Event('change')); }, sc);
    await p.evaluate(() => { for (const id of ['hG', 'hS']) { const e = document.getElementById(id); if (e) { e.value = '3'; e.dispatchEvent(new Event('change')); } } });   // controles de la ventana de inicio: IA para los dos bandos
    await p.click('#hAuto'); await p.waitForTimeout(600);
    await p.evaluate(() => { for (const id of ['cG', 'cS']) { const e = document.getElementById(id); e.value = '3'; e.dispatchEvent(new Event('change')); } });   // al empezar el juego reinicia los selectores a «humano»: se ponen las dos IA después
    for (let t = 0; t < secs; t++) { await p.waitForTimeout(1000); if (await p.evaluate(() => { const s = window.__getSt(); return s && s.phase === 'over'; })) break; }
    if (process.env.DUMP) console.log(await p.evaluate(() => { const st = window.__getSt(); return JSON.stringify([st && st.turn, st && st.phase, st && st.active]) + ' ' + [...document.querySelectorAll('div')].filter(d => getComputedStyle(d).position === 'fixed' && d.offsetHeight > 50).map(d => d.innerText.slice(0, 300) + ' [' + [...d.querySelectorAll('button')].map(b => b.innerText + '#' + b.id).join('|') + ']').join('\n---\n'); }));
    const REC = await p.evaluate(() => window.__REC), REP = await p.evaluate(() => window.__REP), V = verify(REC, sc).concat(verifyPoint(REP, sc)), cnt = { checks: REC.length, phases: 0, assaults: 0, points: 0 }; checks += cnt.checks + REP.length; phases += cnt.phases; assaults += cnt.assaults; points += cnt.points;
    for (const [id, m] of V) { viol[id] = (viol[id] || 0) + 1; (ex[id] = ex[id] || []).length < 3 && ex[id].push(sc + ' ' + m); }
    console.log(sc, 'disparos de Área', REC.length, 'Point', REP.length,  errs.length ? 'ERRORES JS ' + errs.slice(0, 2) : ''); await p.close();
  }
  await b.close();
  console.log('TOTAL disparos', checks, '| violaciones:', JSON.stringify(viol)); for (const k in ex) console.log(k, '\n   ' + ex[k].join('\n   '));
  process.exitCode = Object.keys(viol).length ? 1 : 0;
})();
