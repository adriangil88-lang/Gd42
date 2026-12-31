// Omaha: refuerzos alemanes variables (tablas por escenario) y Formation DR / Pz Lehr DR (tablero del módulo). Funciones puras sobre tablas.
(function (root) {
  const R = {};
  // Convierte "2-8" / "10" en [lo,hi]
  const rng = k => { const p = String(k).split('-').map(Number); return [p[0], p[p.length - 1]]; };
  // Busca la fila de una tabla {rango: texto} para una tirada de 2d6. Devuelve null si ninguna cubre; lanza si más de una (tabla ambigua).
  R.lookup = (table, roll) => { const hit = Object.keys(table).filter(k => { const [a, b] = rng(k); return roll >= a && roll <= b; }); if (hit.length > 1) throw new Error('tabla ambigua en ' + roll + ': ' + hit.join(' | ')); return hit.length ? { key: hit[0], text: table[hit[0]] } : null; };
  // Tirada de la tabla variable del escenario → efecto normalizado
  R.variableEffect = (table, roll) => { const h = R.lookup(table, roll); if (!h) return { effect: 'none-covered' }; const t = h.text; if (/^No Effect/i.test(t)) return { effect: 'none', key: h.key }; if (/Release/i.test(t)) return { effect: 'release', key: h.key }; if (/Table (\d)/.test(t)) return { effect: 'table', table: +t.match(/Table (\d)/)[1], key: h.key }; if (/Variable Reinforcement/i.test(t)) return { effect: 'formationDR', key: h.key }; return { effect: 'unknown', text: t }; };
  // Formation DR / Pz Lehr DR: null si la fila está en blanco en el tablero (LEDGER)
  R.formationDR = (mod, roll) => { const h = R.lookup(mod.formation_dr, roll); if (!h || /en blanco/.test(h.text)) return { blank: true, roll }; return h.text === 'Pz Lehr DR' ? { next: 'pz_lehr' } : { unit: h.text }; };
  R.pzLehrDR = (mod, roll) => { const h = R.lookup(mod.pz_lehr_dr, roll); if (!h || /en blanco/.test(h.text)) return { blank: true, roll }; return { unit: h.text }; };
  if (typeof module !== 'undefined') module.exports = R; else root.OMHREINF = R;
})(typeof self !== 'undefined' ? self : this);
