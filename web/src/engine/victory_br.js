// Bloody Ridge (TCS #14): PV japoneses por control de 4 rasgos (BR 4.0) y niveles de victoria por escenario (5.2–5.5). Sólo se usa con victory.json `br`.
// Internamente: japoneses = 'german', Marines = 'soviet'. Control (4.0): los japoneses lo ganan siendo los últimos en ocupar por completo (todos los hexes) el rasgo; EE.UU. lo recupera igual. LEDGER: «último en ocupar por completo» se aproxima con el control por hex que mantiene V.updateControl.
(function (root) {
  const R = typeof require !== 'undefined';
  const V = R ? require('./victory.js') : root.GDVictory;
  const win = (w, text, extra) => Object.assign({ winner: w, text }, extra || {});
  const all = (st, hexes, side) => hexes.every(h => (st.control || {})[h] === side);
  V.brFeatureOwner = (st, t) => { st.brOwner = st.brOwner || {}; const o = st.brOwner[t.name]; if (all(st, t.hexes, 'german')) st.brOwner[t.name] = 'german'; else if (all(st, t.hexes, 'soviet')) st.brOwner[t.name] = 'soviet'; else if (!o) st.brOwner[t.name] = 'soviet'; return st.brOwner[t.name]; };
  V.brVP = (st, data) => { let vp = 0; const det = []; for (const t of data.towns) if (V.brFeatureOwner(st, t) === 'german') { vp += t.vp; det.push(t.name + ' ' + t.vp); } return { vp, det }; };
  // 5/11 destruida: todos los pasos de N, O y P (unidades de la batería 105mm)
  V.brArtyDestroyed = st => { const a = Object.values(st.units).filter(u => u.side === 'soviet' && /-5-11 Mar 105mm$/.test(String(u.name))); return a.length > 0 && a.every(u => u.steps <= 0); };
  V.brMarines25Entered = st => Object.values(st.units).some(u => u.side === 'soviet' && /-2-5 Mar/.test(String(u.name)) && (u.hex || u.steps <= 0 || u.everOnMap));
  V.evaluateBR = (st, map, data) => {
    const sc = String(st.scenario).slice(0, 3), cfg = (data.scenarios || {})[sc]; if (!cfg) return win('draw', 'Escenario sin evaluador');
    const { vp, det } = V.brVP(st, data); let idx = cfg.bands.find(b => vp >= b[0] && vp <= b[1]); idx = idx ? idx[2] : 3;
    let shift = 0; const why = [];
    if (cfg.shift_arty && V.brArtyDestroyed(st)) { shift -= 1; why.push('5/11 destruida: un nivel hacia Japón'); }
    if (cfg.shift_25 && !V.brMarines25Entered(st)) { shift += 1; why.push('2/5 Marines no entran: un nivel hacia EE.UU.'); }
    idx = Math.max(0, Math.min(6, idx + shift));
    if (cfg.major_by_shift_only && idx === 0 && shift >= 0) idx = 1;   // 5.5: la mayor japonesa sólo se alcanza por desplazamiento
    const label = data.ladder[idx], w = idx < 3 ? 'german' : idx > 3 ? 'soviet' : 'draw';
    return win(w, label + ' · ' + vp + ' PV japoneses' + (det.length ? ' (' + det.join(', ') + ')' : '') + (why.length ? ' · ' + why.join('; ') : ''), { vp, level: label, levelIdx: idx });
  };
  const ev1 = V.evaluate; V.evaluate = (st, map, data = V.data) => (data && data.br ? V.evaluateBR(st, map, data) : ev1(st, map, data));
  if (typeof module !== 'undefined') module.exports = V;
})(typeof self !== 'undefined' ? self : this);
