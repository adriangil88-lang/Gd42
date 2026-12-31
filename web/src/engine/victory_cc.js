// Canadian Crucible (TCS 4.01): condiciones de victoria por escenario (CC 4.2 y 5.1–5.8). Sólo se usa si victory.json trae `scenarios` (juego cc).
// «soviet» = bando canadiense (interno). El control (4.2.b/c) lo mantiene GDVictory.updateControl; los pasos perdidos se miden contra la foto inicial st.ccInit.
(function (root) {
  const R = typeof require !== 'undefined';
  const V = R ? require('./victory.js') : root.GDVictory, A = R ? require('./actions.js') : root.GDActions;
  const win = (w, text, extra) => Object.assign({ winner: w, text }, extra || {});
  // Foto de pasos al empezar (la primera llamada de updateControl): sirve para contar «pasos perdidos» (las bajas de despliegue y los refuerzos aún no entrados no cuentan).
  V.ccSnapshot = st => { if (st.ccInit) return; st.ccInit = {}; for (const u of Object.values(st.units)) if (!u.isMarker) st.ccInit[u.uid] = u.steps; };
  V.ccLoss = (st, side, pred) => { let n = 0; for (const u of Object.values(st.units)) { if (u.side !== side || u.isMarker || (pred && !pred(u))) continue; const i = (st.ccInit || {})[u.uid]; if (i != null) n += Math.max(0, i - Math.max(0, u.steps)); } if (pred && st.ccVehReplaced && st.ccVehReplaced[side] && pred({ category: 'vehicle' })) n = Math.max(0, n - st.ccVehReplaced[side]); return n; };
  const live = (st, side) => Object.values(st.units).filter(u => u.side === side && u.hex && u.steps > 0 && !u.isMarker);
  const within = (st, map, side, hex, d) => live(st, side).filter(u => A.dist(map, u.hex, hex) <= d);
  const townHexes = (data, name) => ((data.towns || []).find(t => t.name === name) || { hexes: [] }).hexes;
  const owner = (st, data, name) => { const hs = townHexes(data, name), c = hs.map(h => (st.control || {})[h]); if (c.length && c.every(x => x === 'soviet')) return 'soviet'; if (c.length && c.every(x => x === 'german')) return 'german'; return null; };
  const LV = ['Abrumadora alemana', 'Mayor alemana', 'Menor alemana', 'Menor canadiense', 'Mayor canadiense', 'Abrumadora canadiense'];
  const dayNum = d => parseInt(String(d), 10);
  V.ccOwner = (st, data, name) => owner(st, data, name);
  V.ccKeyTowns = (st, data) => ['Norrey', 'Bretteville', 'Putot'].filter(n => owner(st, data, n) === 'german').length;
  V.evaluateCC = (st, map, data) => {
    const sc = String(st.scenario).slice(0, 3), G = V.ccLoss(st, 'german'), C = V.ccLoss(st, 'soviet'), own = n => owner(st, data, n);
    const info = { germanLoss: G, canadianLoss: C };
    switch (sc) {
      case '5.1': { const o = own('Norrey');
        if (o === 'german' && G <= 30) return win('german', 'Victoria mayor alemana: controla Norrey y pierde ' + G + ' pasos (≤30)', info);
        if (o === 'german' && G <= 45) return win('german', 'Victoria menor alemana: controla Norrey y pierde ' + G + ' pasos (≤45)', info);
        if (o === 'soviet' && C <= 10) return win('soviet', 'Victoria mayor canadiense: controla Norrey y pierde ' + C + ' pasos (≤10)', info);
        if (o === 'soviet' && C <= 25) return win('soviet', 'Victoria menor canadiense: controla Norrey y pierde ' + C + ' pasos (≤25)', info);
        return win('draw', 'Ningún nivel del 5.1 se cumple (Norrey: ' + (o || 'sin dueño') + ', pasos alemanes ' + G + ', canadienses ' + C + ')', info); }
      case '5.2': { const near = (h, d) => within(st, map, 'soviet', h, d).length, at = live(st, 'soviet').filter(u => u.category === 'weapon' && u.ty && u.ty.fire && u.ty.fire.firer_class === 'P' && A.dist(map, u.hex, '6.17') <= u.ty.fire.range && A.los(u.hex, '6.17', map, {}).clear);
        const ok = [near('6.17', 3) === 0, at.length === 0, own('Putot') === 'german', near('11.28', 2) === 0, live(st, 'german').some(u => u.hex === '11.28')];
        if (ok.every(Boolean)) return win('german', 'Victoria mayor alemana: puente Brouay, Putot y 11.28 en su poder', info);
        const putotG = townHexes(data, 'Putot').filter(h => (st.control || {})[h] === 'german').length;
        if (ok[0] && ok[1] && putotG >= 5 && G <= 25) return win('german', 'Victoria menor alemana: puente Brouay despejado, ' + putotG + ' hexes de Putot y ' + G + ' pasos perdidos (≤25)', info);
        return win('soviet', 'Victoria canadiense (condiciones alemanas no cumplidas)', info); }
      case '5.3': { if (own('Putot') !== 'soviet') return win('german', 'Victoria alemana: los canadienses no controlan Putot', info);
        if (C <= 15) return win('soviet', 'Victoria mayor canadiense: controla Putot y pierde ' + C + ' pasos (≤15)', info);
        if (C <= 30) return win('soviet', 'Victoria menor canadiense: controla Putot y pierde ' + C + ' pasos (16–30)', info);
        if (C <= 50) return win('draw', 'Empate: controla Putot y pierde ' + C + ' pasos (31–50)', info);
        return win('german', 'Victoria alemana: los canadienses pierden ' + C + ' pasos (>50)', info); }
      case '5.4': { const hs = townHexes(data, 'Bretteville'), n = hs.filter(h => (st.control || {})[h] === 'german').length;
        if (own('Bretteville') === 'german') return win('german', 'Victoria mayor alemana: controla Bretteville', info);
        if ((st.control || {})['30.25'] === 'german' && n >= 7) return win('german', 'Victoria menor alemana: controla 30.25 y ' + (n - 1) + ' hexes más de Bretteville', info);
        return win('soviet', 'Victoria canadiense (alemanes controlan ' + n + ' hexes de Bretteville)', info); }
      case '5.5': { const inside = live(st, 'soviet').filter(u => townHexes(data, 'Norrey').includes(u.hex)).length;   // LEDGER: el CDB (límite defensivo) no está mapeado; se usa el pueblo
        if (own('Norrey') === 'german' && !inside) return win('german', 'Victoria mayor alemana: controla Norrey sin canadienses dentro', info);
        if (own('Norrey') === 'german') return win('german', 'Victoria menor alemana: controla Norrey', info);
        return win('soviet', 'Victoria canadiense: los alemanes no controlan Norrey', info); }
      case '5.6': { const rowOf = h => parseInt(String(h).split('.')[1], 10), south = live(st, 'soviet').filter(u => rowOf(u.hex) < 15).length;   // LEDGER: «al sur de la línea xx.15» = filas < 15
        if (own('Norrey') === 'german' && !south && G <= 25) return win('german', 'Victoria mayor alemana: controla Norrey, sin canadienses al sur de xx.15 y ' + G + ' pasos perdidos (≤25)', info);
        if (!within(st, map, 'soviet', '39.11', 3).length && G <= 15) return win('german', 'Victoria menor alemana: sin canadienses a 3 hexes de 39.11 y ' + G + ' pasos perdidos (≤15)', info);
        return win('soviet', 'Victoria canadiense', info); }
      case '5.7': { const g = ['Norrey', 'Bretteville', 'Putot'].filter(n => own(n) === 'german').length; let i = { 3: 1, 2: 2, 1: 3, 0: 4 }[g];
        const lt = st.day != null && (dayNum(st.day) > 9 || (dayNum(st.day) === 9 && +st.turn >= 600)), veh = V.ccLoss(st, 'german', u => u.category === 'vehicle');
        if (i === 1 && lt) i = 0; if (st.ccEmergencyReserve) i = Math.max(0, i - 1); if (veh >= 40) i = Math.min(5, i + 1);
        const w = i <= 2 ? 'german' : 'soviet';
        return win(w, 'Nivel de victoria: ' + LV[i] + ' (pueblos alemanes ' + g + ', vehículos alemanes perdidos ' + veh + (st.ccEmergencyReserve ? ', reserva de emergencia' : '') + ')', Object.assign({ level: LV[i] }, info)); }
      case '5.8': { const ex = st.ccExited || { inf: 0, tankSteps: 0 }, ctl = ['17.05', '16.02'].flatMap(h => [h].concat(map.neighbors(h).map(n => n.id || n))).every(h => (st.control || {})[h] === 'soviet');   // LEDGER: la salida por la Zona 2 depende de zonas de entrada aún no medidas
        return ex.inf >= 2 && ex.tankSteps >= 5 && ctl ? win('soviet', 'Victoria canadiense: salida por la Zona 2 y control de 17.05 y 16.02', info) : win('german', 'Victoria alemana (salidas ' + ex.inf + ' secc. / ' + ex.tankSteps + ' pasos; control ' + (ctl ? 'sí' : 'no') + ')', info); }
      default: return win('draw', 'Escenario sin evaluador', info);
    }
  };
  const ev0 = V.evaluate; V.evaluate = (st, map, data = V.data) => (data && data.scenarios ? V.evaluateCC(st, map, data) : ev0(st, map, data));
  if (typeof module !== 'undefined') module.exports = V;
})(typeof self !== 'undefined' ? self : this);
