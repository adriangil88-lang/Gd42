// Omaha: desembarco (OMH landing chart + mapa de playas). Funciones puras; los datos se pasan como parámetro.
(function (root) {
  const L = {};
  const CRAFT = { LCA: 'LCA', Rhino: 'Rhino', LCI: 'LCI', LCT: 'LCT', Dukw: 'Dukw' };
  const SURV = { LCA: [2, 12], Rhino: [2, 11], LCI: [2, 11], LCT: [2, 11], 'Dukw class II': [2, 5], 'Dukw class I': [2, 8], 'DD Tank': [2, 4] };
  // Modificador por Pill Boxes que quedan (chart): 0-5 → -1, 6-13 → 0, 14-20 → +1, 21+ → +2. Solo afecta a LCA/Rhino/LCI/LCT.
  L.pbModifier = n => n <= 5 ? -1 : n <= 13 ? 0 : n <= 20 ? 1 : 2;
  // Línea de marea (1..7) de una hora hhmm; null si no está.
  L.tideLine = (tideLines, hhmm) => { const t = String(hhmm).padStart(4, '0').slice(0, 2) + '00'; for (const k of Object.keys(tideLines)) if (tideLines[k].includes(t)) return +k; return null; };
  // Supervivencia: tirada 2d6 (+/- PB Modifier solo para lanchas con pb_mod) ≤ máximo => sobrevive.
  L.survives = (craft, roll2d6, pbLeft) => { const r = SURV[craft]; if (!r) throw new Error('lancha desconocida ' + craft); const pb = craft in SURV && ['LCA', 'Rhino', 'LCI', 'LCT'].includes(craft) ? L.pbModifier(pbLeft) : 0; const v = roll2d6 + pb; return { value: v, ok: v <= r[1] }; };
  // Sector de llegada: la dispersión se tira por el sector OBJETIVO (rumbo); die 1..6 → sector real.
  L.dispersion = (beach, die, beachMap) => { const t = beachMap.dispersion_d6[beach]; if (!t) throw new Error('rumbo desconocido ' + beach); return t[String(die)]; };
  // Columna de un sector y hex de desembarco: die 1..6 elige columna W→E (Fox Red 8: 1-2, 3-4, 5-6).
  L.landingHex = (sector, die, hhmm, beachMap, tideCols) => {
    if (sector === 'Off Map') return null;
    const cols = beachMap.columnas_por_sector[sector]; if (!cols) throw new Error('sector desconocido ' + sector);
    const idx = cols.length === 3 ? Math.ceil(die / 2) - 1 : die - 1;
    const line = L.tideLine(beachMap.tide_lines, hhmm); if (!line) return null;
    return { col: cols[idx], line, hex: tideCols[cols[idx]].hex_por_linea[line - 1], interpolada: !!tideCols[cols[idx]].interpolada };
  };
  if (typeof module !== 'undefined') module.exports = L; else root.OMHLANDING = L;
})(typeof self !== 'undefined' ? self : this);
