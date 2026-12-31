// Omaha: estado de la fase de desembarco (reloj + olas históricas + supervivencia + dispersión + hex de playa). Los datos se inyectan.
(function (root) {
  const S = {};
  const need = n => (typeof require !== 'undefined' ? require(n) : null);
  const CLOCK = need('./clock.js') || root.CLOCK, LAND = need('./landing.js') || root.OMHLANDING, ARR = need('./omh_arrivals.js') || root.OMHARRIVALS;
  // data = { plan, beachMap, tideCols }; opts = { day, t, pillboxes }
  S.create = (data, opts) => ({ data, day: opts.day || '6 Jun', t: opts.t || '0640', pillboxes: opts.pillboxes, landed: [], sunk: [], offmap: [], log: [], waveDone: {} });
  S.pbBoxes = st => st.pillboxes;
  // d6/d2 = funciones de dado inyectadas (para sembrar).
  S.resolveWave = (st, rng) => {
    const w = st.t; if (!st.data.plan.olas[w] || st.waveDone[w]) return [];
    CLOCK.config('omaha'); st.waveDone[w] = true; const out = [];
    for (const beach of ARR.beaches(st.data.plan, w)) for (const g of ARR.boatGroups(st.data.plan, w, beach)) {
      const kind = g.boat === 'Dukw' ? 'Dukw class I' : g.boat; // clase del Dukw según carga: LEDGER (class I por defecto)
      const survivors = []; for (let i = 0; i < g.n; i++) { const r = rng.d6() + rng.d6(); const s = LAND.survives(kind, r, st.pillboxes); survivors.push(s.ok); if (!s.ok) st.sunk.push({ w, beach, boat: g.boat, load: g.load, roll: r }); }
      const ok = survivors.filter(Boolean).length; if (!ok) continue;
      const sector = LAND.dispersion(beach, rng.d6(), st.data.beachMap);
      if (sector === 'Off Map') { st.offmap.push({ w, beach, boat: g.boat, load: g.load, n: ok }); continue; }
      const L = LAND.landingHex(sector, rng.d6(), w, st.data.beachMap, st.data.tideCols);
      const rec = { w, beach, sector, boat: g.boat, n: ok, load: g.load, hex: L.hex, col: L.col, line: L.line }; st.landed.push(rec); out.push(rec);
    }
    st.log.push({ t: w, landed: out.length }); return out;
  };
  S.nextTurn = st => { CLOCK.config('omaha'); const n = CLOCK.nextTurn(st.day, st.t); st.day = n.day; st.t = n.t; return n; };
  if (typeof module !== 'undefined') module.exports = S; else root.OMHSTATE = S;
})(typeof self !== 'undefined' ? self : this);
