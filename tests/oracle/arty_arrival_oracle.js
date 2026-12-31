// ORÁCULO DE ARTILLERÍA DE REFUERZO EN CAMPAÑA (Ronda 103) — método nuevo: relee el TEXTO de la Order of Arrival (gd42_order_of_arrival.txt) y de la tabla «Artillery» del reglamento (rules.json docs[0] bloques «Artillery» alemán y soviético)
// y comprueba, con la secuencia real de G.releaseArrivals, qué baterías pasan a poder disparar fuera de mapa:
//   Alemanes: «The following batteries may be available to the German player (see scenario rules and Reinforcement Table)»: 4-II-GD, 5-II-GD, 6-II-GD (fila «II-GD Arty (3xBty)»), 7-II-253, 3-II-253, 2-I-74 llegan por la tabla; disponibles al llegar su pieza.
//   Soviéticos: «reinforcement Artillery Battalions become available when any battalion of the formation they are attached to enters play»: 461 Art (1st Mech Bde, fila «1 MB»), 464 Art (10th Mech Bde, fila «10 MB»), 1-695 Art (1319th Regt. = fila «185th Rifle»).
//   Escenarios sueltos: sólo las baterías de su Set up (no se añade nada); la batería sin pieza colocada en mapa no puede disparar (24.6e / «batería sin unidades en mapa»).
// El esperado se deriva del texto; el motor se consulta sólo a través de G.newGame / G.releaseArrivals / AM.init / AM.place.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js'), AM = require(root + '/web/src/engine/artmission.js');
const R = require(root + '/web/assets/roster.json'), UT = require(root + '/web/assets/unit_types.json'), D = require(root + '/web/assets/gd42_data.json'), RU = require(root + '/web/assets/rules.json');
const LR = require('./los_oracle.js'), map = LR.map;
let n = 0, bad = 0; const seen = {}; const viol = (r, m) => { bad++; seen[r] = (seen[r] || 0) + 1; if (seen[r] <= 4) console.log('VIOL', r, m); };
const ooa = fs.readFileSync(path.join(__dirname, 'data/gd42_order_of_arrival.txt'), 'utf8').replace(/\r/g, '');
// ---- tabla de baterías del reglamento
const blk = RU.docs[0].blocks.filter(b => /^Artillery\s/.test(b.t || ''));
const germ = blk.find(b => /German player/.test(b.t)).t, sov = blk.find(b => /Soviet player/.test(b.t)).t;
const gBat = [...germ.replace(/\s+-/g, '-').replace(/-\s+(\d)/g, '-$1').matchAll(/\b(\d+-(?:I|II|III)-(?:GD|186|120|253|74))\b/g)].map(m => m[1]);
n++; if (gBat.length !== 13) viol('T0-tabla-alemana', gBat.length + ' baterías');
const sBat = [...sov.matchAll(/\b(1-695|1-376|2-376|461|463|464|1-405|2-405)\b/g)].map(m => m[1]);
n++; if (new Set(sBat).size !== 8) viol('T0-tabla-soviética', [...new Set(sBat)].join(','));
// ---- filas de artillería de la Order of Arrival (alemana): texto -> baterías
const gRows = []; { let day = null; for (const raw of ooa.split(/^Soviet Order of Arrival/m)[0].split('\n')) { const line = raw.replace(/\t+/g, ' ').trim(); let m = /^(\d{1,2} (?:Nov|Dec)) (Start|\d{4}) (.*)$/.exec(line), time, rest;
  if (m) { day = m[1]; time = m[2]; rest = m[3]; } else { m = /^(\d{4}) (.*)$/.exec(line); if (m) { time = m[1]; rest = m[2]; } }
  if (time && /\bArt\b|Arty|Btt?y/.test(rest) && !/^Ammo/.test(rest)) { const names = /II-GD Arty/.test(rest) ? gBat.filter(b => /-II-GD$/.test(b)) : gBat.filter(b => rest.includes(b)); gRows.push({ day, time, names, rest }); } } }
n++; if (gRows.length !== 4 || gRows.reduce((a, r) => a + r.names.length, 0) !== 6) viol('T1-filas-alemanas', JSON.stringify(gRows.map(r => r.rest + '→' + r.names)));
// soviéticos: fila de llegada -> batería (texto de la tabla «Attached to»)
const sovRule = [[/^1 MB\b/, '461'], [/^10 MB\b/, '464'], [/^185th Rifle\b/, 'I-695']];
const sRows = []; { let day = null; const sec = ooa.split(/^Soviet Order of Arrival/m)[1]; for (const raw of sec.split('\n')) { const line = raw.replace(/\t+/g, ' ').trim(); let m = /^(\d{1,2} (?:Nov|Dec)) (Start|\d{4}) (.*)$/.exec(line), time, rest;
  if (m) { day = m[1]; time = m[2]; rest = m[3]; } else { m = /^(\d{4}) (.*)$/.exec(line); if (m) { time = m[1]; rest = m[2]; } }
  if (time && time !== 'Start') for (const [re, b] of sovRule) if (re.test(rest)) sRows.push({ day, time, bat: b, rest }); } }
const nm = r => r.rest.slice(0, 30);
let regs = 0, steps = 0, singles = 0, aliveChecks = 0;
const dnum = d => { const [k, m] = d.split(' '); return (m === 'Dec' ? 30 : 0) + +k; };
for (const id of ['4.1', '4.2', '4.3', '4.4', '4.5', '4.6', '4.7', '4.8', '4.9', '4.10']) {
  const camp = AM.CAMPAIGN[id] !== undefined, st = G.newGame(R, UT.types, id, { seed: 1 }); AM.init(st, D);
  const start0 = { german: Object.keys(st.arty.side.german.bats), soviet: Object.keys(st.arty.side.soviet.bats) };
  const have = { german: new Set(start0.german), soviet: new Set(start0.soviet) };
  const arr = st.arrivals.slice().sort((a, b) => dnum(a.day) * 10000 + +a.time - dnum(b.day) * 10000 - +b.time);
  const [fh, ...fd] = st.firstTurn ? [st.firstTurn] : []; const f = R.scenarios[id].first.split(' '), fk = dnum(f.slice(1).join(' ')) * 10000 + +f[0];
  for (const a of arr) { if (dnum(a.day) * 10000 + +a.time < fk) continue; st.day = a.day; st.turn = a.time; const before = { german: Object.keys(st.arty.side.german.bats), soviet: Object.keys(st.arty.side.soviet.bats) };
    // esperado: filas del texto en este instante (sólo campaña; las llegadas anteriores al primer turno nunca se liberan, G.dueArrivals)
    const exp = { german: [], soviet: [] };
    if (camp && dnum(a.day) * 10000 + +a.time >= fk) { for (const r of gRows) if (r.day === a.day && r.time === a.time && a.side === 'german') exp.german.push(...r.names); for (const r of sRows) if (r.day === a.day && r.time === a.time && a.side === 'soviet') exp.soviet.push(r.bat); }
    const rel = G.releaseArrivals(st, a.side); steps++;
    for (const sd of ['german', 'soviet']) { const after = Object.keys(st.arty.side[sd].bats), added = after.filter(x => !before[sd].includes(x)), want = exp[sd].filter(x => !before[sd].includes(x));
      n++; if (JSON.stringify(added.slice().sort()) !== JSON.stringify(want.slice().sort())) viol('R1-baterías-de-refuerzo', `${id} ${a.day} ${a.time} ${sd}: motor +[${added}] texto +[${want}]`); regs += added.length;
      // st.artillery (panel/guardado) coherente con st.arty
      n++; if (JSON.stringify(st.artillery[sd].map(b => b.battery).filter((x, i, ar) => ar.indexOf(x) === i).sort()) !== JSON.stringify([...new Set(after)].sort())) viol('R2-st.artillery', `${id} ${a.day} ${a.time} ${sd}: ${st.artillery[sd].map(b => b.battery)} vs ${after}`);
      // una batería alemana de refuerzo recién llegada NO puede disparar mientras su pieza sigue fuera de mapa (24.6e); una vez colocada con 2 pasos sí pasa ese filtro
      if (sd === 'german') for (const nme of added) { const b = st.arty.side.german.bats[nme]; const gun = st.units[b.onmap[0]]; aliveChecks++;
        const r1 = AM.place(st, map, { side: 'german', type: 'HE', bats: [nme], hex: Object.keys(map.hexes)[500] }); n++; if (r1.ok || !/sin unidades en mapa/.test(r1.why || '')) viol('R3-batería-sin-pieza', `${id} ${nme}: ${JSON.stringify(r1).slice(0, 120)}`);
        gun.hex = Object.keys(map.hexes)[10]; gun.pending = null; gun.steps = Math.max(2, gun.steps); st.arty.side.german.bats[nme].used = false; const r2 = AM.place(st, map, { side: 'german', type: 'HE', bats: [nme], hex: Object.keys(map.hexes)[500] }); n++; if (/sin unidades en mapa/.test(r2.why || '')) viol('R4-batería-con-pieza', `${id} ${nme}: ${r2.why}`);
        gun.hex = null; gun.pending = 'NE'; } }
  }
  // esperado final: baterías de Set up + las de refuerzo del texto con hora >= primer turno (sólo campaña) [las soviéticas sólo por formación]
  if (!camp) { singles++; n++; for (const sd of ['german', 'soviet']) if (JSON.stringify(Object.keys(st.arty.side[sd].bats).sort()) !== JSON.stringify(start0[sd].slice().sort())) viol('S1-escenario-suelto', `${id} ${sd}: cambian las baterías`); }
  else { const must = { german: gRows.filter(r => dnum(r.day) * 10000 + +r.time >= fk).flatMap(r => r.names), soviet: sRows.filter(r => dnum(r.day) * 10000 + +r.time >= fk).map(r => r.bat) };
    for (const sd of ['german', 'soviet']) for (const b of must[sd]) { n++; if (!st.arty.side[sd].bats[b]) viol('F1-batería-faltante', `${id} ${sd} ${b} nunca queda disponible`); } }
}
console.log(`arty_arrival_oracle: ${steps} llegadas liberadas | baterías de refuerzo registradas ${regs} | comprobaciones de pieza/mapa ${aliveChecks} | escenarios sueltos ${singles}`);
if (!regs || !aliveChecks || !singles) viol('Z0-cobertura', 'alguna rama no se ejercitó');
// L1 LÍMITE PINNEADO: «1-695 Art» (en los datos «I-695») se vincula a «1319th Regt.» = fila «185th Rifle» (el regimiento 1319 es el único de la 185 RD en la tabla); 461→«1 MB», 464→«10 MB» por «Attached to» 1st/10th Mech Bde.
// L2 LÍMITE PINNEADO: no se pone munición propia a las baterías de refuerzo: la munición es la reserva por calibre (fila Ammo de la Order of Arrival), ya cubierta por errata_oracle.
// L3 LÍMITE PINNEADO: las baterías soviéticas de la tabla que figuran en el Set up de un escenario (461 en 4.5/4.7/4.8/4.10, I-695 en 4.8/4.10) no se vuelven a registrar (idempotente).
console.log('arty_arrival_oracle:', n, 'comprobaciones,', bad, 'violaciones', JSON.stringify(seen)); process.exit(bad ? 1 : 0);
