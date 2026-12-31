// Movimiento terrestre (TCS 4.02 sección 20 + Terrain Effects Chart de GD'42).
(function (root) {
  const T = (typeof require !== 'undefined') ? require('./tables.js') : root.TCS;
  const MV = {};
  const num = s => { if (s === 'P') return Infinity; if (s === 'ot') return 0; if (s === '1/2') return 0.5; if (s === '1/3') return 1 / 3; const m = /^\+?(-?\d+)/.exec(s); return m ? +m[1] : 0; };
  const TERR = { clear: 'Clear', woods: 'Forest', orchard: 'Orchard', buildings: 'Buildings', village: 'Village', airfield: 'Airfield', hangars: 'Hangers' };
  const rowOf = name => T.data.gd42_terrain_effects.rows.find(r => r.terrain === name);
  const col = (row, cls, snow) => { const c = row[cls]; return snow ? c.snow : c.normal; };
  // hex: {terrain, hexsides:{DIR:[features]}} ; side: features cruzados al entrar; roadType: null|'primary'|'secondary'|'trail' si sigue carretera
  // cls: 'foot'|'tracked'|'wheeled'; infantry: bool (sólo Infantry cruza ríos); solidContours: nº de curvas sólidas en el hex que se entra
  MV.stepCost = ({ terrain, sideFeatures = [], roadType = null, cls, snow = false, infantry = true, solidContours = 0, bridgeOK = false, allMA }) => {
    let all = false;
    // 20.1e: siguiendo carretera se ignoran los demás costes de terreno y contornos
    if (roadType) {
      const rn = roadType === 'primary' ? 'Primary Road' : roadType === 'secondary' ? 'Secondary Road' : roadType === 'jtrail' ? 'Jungle Trail' : 'Trail';
      let c = num(col(rowOf(rn), cls, snow && roadType !== 'primary'));   // GD'42 2.3: el camino principal (primary) se mantiene sin nieve
      /* 20.1e: se ignoran también los costes de rasgos del lado de hex (arroyo/río): el camino los cruza por puente/vado; un puente destruido lo bloquea A.bridgeBlock */
      // BR TEM: Jungle Trail (pie 2, camión P): seguir el sendero es OPCIONAL; si el terreno del hex cuesta menos (claro a pie = 1) o el sendero está prohibido (camión P), se usa el coste del terreno sin sendero
      if (roadType === 'jtrail') { const w = MV.stepCost({ terrain, sideFeatures, roadType: null, cls, snow, infantry, solidContours, bridgeOK, allMA }); return (w.cost < c || c === Infinity) ? w : { cost: c, road: true }; }
      return { cost: c, road: true };
    }
    // 20.1c: Vehicles/Carriers/B-target Weapons no entran en hex con >1 contorno sólido
    if (cls !== 'foot' && solidContours > 1) return { cost: Infinity, why: 'contours' };
    let c = 0;
    const base = rowOf(TERR[terrain] || 'Clear'); const b = num(col(base, cls, snow));
    c = (b === 0 && col(base, cls, snow) === 'ot') ? num(col(rowOf('Clear'), cls, snow)) : b; // Buildings/Village: 'otro terreno' del hex (se asume despejado)
    for (const f of sideFeatures) {
      if (f === 'stream') c += num(col(rowOf('Stream'), cls, snow));
      else if (f === 'river' && /^all/.test(col(rowOf('River'), cls, snow))) { if (!infantry || cls !== 'foot') return { cost: Infinity, why: 'river' }; all = true; c += (allMA === undefined ? 0 : allMA); }   // BR TEM nota 2: sólo Inf/MG; gasta TODO el MA y hay que empezar con el MA entero
      else if (f === 'river') { const v = num(col(rowOf('River'), cls, snow)); if (v === Infinity || !infantry) return { cost: Infinity, why: 'river' }; c += v; } // nota 3*
      else if (f === 'hedge') { const v = num(col(rowOf('Hedgerow'), cls, snow)); if (v === Infinity) return { cost: Infinity, why: 'hedge' }; c += v; }   /* CC TEC: seto +2 a pie, P a vehículos (1.1.i) */
      else if (f === 'steep') { const v = num(col(rowOf('Steep Slope'), cls, snow)); if (v === Infinity) return { cost: Infinity, why: 'steep' }; c += v; }
    }
    c += solidContours * num(col(rowOf('Solid Contour Line'), cls, snow)); // 20.1b
    return all ? { cost: (allMA === undefined ? c : allMA), allMA: true } : { cost: c };
  };
  // 20.0c: si puede mover, siempre puede gastar todo su MA para mover UN hex a terreno no prohibido.
  MV.canEnter = (cost, mpLeft, mpFull) => cost !== Infinity && (cost <= mpLeft || mpLeft === mpFull);
  // Dijkstra sobre la adyacencia del mapa. map: {neighbors(id)->[{id, sideFeatures, roadType, solidContours}], terrain(id), enemyOccupied(id)}
  MV.reach = (start, ma, unit, map, snow, prev) => {
    const best = { [start]: 0 }, q = [[0, start]];
    while (q.length) {
      q.sort((a, b) => a[0] - b[0]); const [d, id] = q.shift(); if (d > best[id]) continue;
      for (const n of map.neighbors(id)) {
        if (map.blockStep && map.blockStep(id, n.id)) continue;
        if (map.enemyOccupied && map.enemyOccupied(n.id)) continue; // 20.0g
        const { cost, allMA } = MV.stepCost({ terrain: map.terrain(n.id), sideFeatures: n.sideFeatures, roadType: n.roadType, cls: unit.cls, snow, infantry: unit.infantry, solidContours: n.solidContours || 0, allMA: ma });
        if (allMA && !(d === 0 && unit.fullMA !== false)) continue;   // río BR: sólo desde el inicio con el MA entero
        const nd = d + cost + (map.extraCost && cost !== Infinity ? map.extraCost(n.id) : 0), full = unit.fullMA !== false; if (!(cost !== Infinity && (nd <= ma + 1e-9 || (full && d === 0)))) continue;   /* 20.0c: sólo con TODO el MA sin gastar se puede entrar en un hex que cuesta más que lo que queda */
        if (nd <= ma + 1e-9 || (full && d === 0 && cost !== Infinity)) { if (best[n.id] === undefined || nd < best[n.id]) { best[n.id] = nd; if (prev) prev[n.id] = id; q.push([nd, n.id]); } }
      }
    }
    return best;
  };
  if (typeof module !== 'undefined') module.exports = MV; else root.MOVE = MV;
})(typeof self !== 'undefined' ? self : this);
