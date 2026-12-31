// Omaha: llegadas del plan histórico de desembarco (olas por playa y desembarcos de transporte). Funciones puras sobre scenarios_main.plan_historico_desembarco.
(function (root) {
  const A = {};
  // Lanchas de una ola: lista expandida (cada barca es un elemento; las LCA con la misma carga forman grupo de lancha de hasta 3).
  A.wave = (plan, hhmm, beach) => { const w = plan.olas[hhmm]; if (!w || !w[beach]) return []; const out = []; for (const e of w[beach]) { if (e.nota) continue; for (let i = 0; i < e.n; i++) out.push({ beach, boat: e.boat, load: e.carga }); } return out; };
  A.beaches = (plan, hhmm) => plan.olas[hhmm] ? Object.keys(plan.olas[hhmm]) : [];
  A.notes = (plan, hhmm) => { const o = []; const w = plan.olas[hhmm] || {}; for (const b of Object.keys(w)) for (const e of w[b]) if (e.nota) o.push({ beach: b, nota: e.nota }); return o; };
  // Totales por tipo de embarcación de una ola (todas las playas)
  A.boatTotals = (plan, hhmm) => { const t = {}; for (const b of A.beaches(plan, hhmm)) for (const x of A.wave(plan, hhmm, b)) t[x.boat] = (t[x.boat] || 0) + 1; return t; };
  // Grupos de lancha: las LCA consecutivas con la misma carga (compañía) aterrizan juntas en el mismo sector (hasta 3).
  A.boatGroups = (plan, hhmm, beach) => { const g = []; for (const e of plan.olas[hhmm][beach] || []) { if (e.nota) continue; if (e.boat !== 'LCA') { for (let i = 0; i < e.n; i++) g.push({ boat: e.boat, n: 1, load: e.carga }); continue; } let left = e.n; while (left > 0) { const k = Math.min(3, left); g.push({ boat: 'LCA', n: k, load: e.carga }); left -= k; } } return g; };
  // Desembarco de transporte: clave "1000 6 Jun" para la primera y "1100".. para las siguientes del 6 de junio.
  A.transport = (plan, hhmm) => { const t = plan.desembarcos_de_transporte; if (t[hhmm + ' 6 Jun']) return t[hhmm + ' 6 Jun']; return t[hhmm] || null; };
  if (typeof module !== 'undefined') module.exports = A; else root.OMHARRIVALS = A;
})(typeof self !== 'undefined' ? self : this);
