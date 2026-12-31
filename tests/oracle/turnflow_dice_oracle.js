// ORÁCULO DE DADOS DEL FLUJO DE TURNO (Ronda 99) — método nuevo: la Ronda 98 sólo cubrió acciones del jugador; aquí se audita lo que el motor tira al empezar CADA turno (G.endTurn → G.startTurn):
//   GD'42 1.1 Nieve: en cada turno de hora completa se tiran 2 dados (suma >= número de nieve del día ⇒ nieve);
//   TCS 17.1d/17.8d Recuperación horaria de Battalion/Vehicle Morale: 1 dado por formación con valor >= 1 (si dado <= valor, valor-1: se quita 1 platoon, o 3 otras unidades si no quedan platoons);
//   17.1e/17.8d: las formaciones con una unidad en Attack Op Sheet implementada con misión de ataque no tiran; 26.1d: de noche sólo en turnos pares (2000,2200,2400,0200,0400,0600).
// El esperado se recalcula DESDE EL TEXTO (tabla de nieve de tables.json, reglas arriba) sobre una copia del estado, con el flujo de dados REGISTRADO: se exige que el nº de extracciones sea exactamente 2 (hora completa) + nº de formaciones elegibles, y que cada resultado coincida.
// Convención pinneada (el reglamento no la fija): los dados se asignan a las formaciones en el orden Battalion Morale → Vehicle Morale, por orden de creación (equivalente en probabilidad; 17.1d dice «separately for each»).
const root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js'), K = require(root + '/web/src/engine/clock.js');
const R = require(root + '/web/assets/roster.json'), UTj = require(root + '/web/assets/unit_types.json');
let n = 0, bad = 0; const seen = {}; const viol = (r, m) => { bad++; seen[r] = (seen[r] || 0) + 1; if (seen[r] <= 4) console.log('VIOL', r, m); };
let seed = (+process.argv[2] || 1) >>> 0; const rnd = k => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * k); };
let draws = []; T.setRng(() => { const v = rnd(1e6) / 1e6; draws.push(1 + Math.floor(v * 6)); return v; });
const SNOW = { '29 Nov': 9, '30 Nov': 10, '1 Dec': 9, '2 Dec': 8, '3 Dec': 10, '4 Dec': 11 };   // transcrito de la Day Record Track (tables.json turn_track.snow_days), verificado abajo contra el dato
for (const [d, v] of Object.entries(T.data.turn_track.snow_days)) { n++; if (SNOW[d] !== parseInt(v, 10)) viol('S0-tabla-nieve', d + ' ' + v); }
// 26.1d «even Night turns (2000, 2200, 2400, etc.)»: turnos Night (1700–0500 en este juego) de hora par; coincide con la paridad ordinal desde el primer turno nocturno (1700=1.º ⇒ 1800=2.º…).
const isEvenNight = (t, night) => night && (+t.slice(0, 2)) % 2 === 0;   // 2400 → hora 24 (par)
const bnv = b => b.inf + Math.floor(b.other / 3);
let turns = 0, snowRolls = 0, hourly = 0, reductions = 0, excluded = 0, nightSkips = 0;
for (const sc of ['4.1', '4.2', '4.3', '4.5']) for (let rep = 0; rep < 3; rep++) {
  const st = G.newGame(R, UTj.types, sc, { seed: rep + 1 }); st._firstDone = true; st.opsheets = st.opsheets || { german: [], soviet: [] };
  // formaciones: infantería (BM) y vehículos (VM) presentes, con valores aleatorios
  const inf = {}, veh = {}; for (const u of Object.values(st.units)) { if (u.isMarker || !u.moraleGroup) continue; if (u.moraleKind === 'vehicle') veh[G.vmKey(u)] = 1; else inf[u.moraleGroup] = u; }
  if (rep === 2) { st.day = '29 Nov'; st.turn = '1700'; st.firstTurn = '1700'; st.last = '0500 30 Nov'; }   // tramo nocturno: 1800…0500 (26.1d)
  st.bm = {}; st.vm = {}; for (const g of Object.keys(inf)) st.bm[g] = { inf: rnd(4), other: rnd(7), counted: 0 };
  for (const g of Object.keys(veh)) st.vm[g] = { vm: rnd(4), track: [], used: 0 };
  // Attack Op Sheet implementada con misión de ataque para un par de formaciones de infantería (17.1e); una unidad en reserva NO excluye
  const gs = Object.keys(inf); const exclG = new Set(); st.opsheets = { german: [], soviet: [] };
  for (const g of gs.slice(0, 3)) { const u = inf[g]; if (rnd(2)) { st.opsheets[u.side].push({ implemented: true, state: 'open', type: 'Attack', units: [u.uid], reserve: [] }); exclG.add(g); } else if (rnd(2)) st.opsheets[u.side].push({ implemented: true, state: 'open', type: 'Attack', units: [u.uid], reserve: [u.uid] }); }
  { const vs = Object.values(st.units).filter(u => !u.isMarker && u.moraleKind === 'vehicle' && u.moraleGroup).slice(0, 40); for (const u of vs) if (rnd(6) === 0) { st.opsheets[u.side].push({ implemented: true, state: 'open', type: 'Attack', units: [u.uid], reserve: [] }); exclG.add(G.vmKey(u)); } }   // 17.8d: el Vehicle Morale de la formación con una unidad en Attack Op Sheet no se recupera
  let guard = 0;
  while (st.phase !== 'over' && guard++ < 400) {
    const bm0 = JSON.parse(JSON.stringify(st.bm)), vm0 = JSON.parse(JSON.stringify(st.vm)), turnPrev = st.turn, dayPrev = st.day;
    const nx = K.nextTurn(st.day, st.turn); if (!nx) break; draws = []; G.endTurn(st); if (st.phase === 'over') break; turns++;
    const t = st.turn, day = st.day, full = t.endsWith('00'), hhmm = +t, night = K.kind(t) === 'Night';
    if (t !== nx.t || day !== nx.day) viol('T0-avance-turno', `${dayPrev} ${turnPrev} → ${day} ${t} (esperado ${nx.day} ${nx.t})`);
    let di = 0; const exp = {};
    if (full) { const sum = draws[0] + draws[1]; di = 2; snowRolls++; n++; exp.snow = sum >= SNOW[day]; if (st.snow !== exp.snow) viol('S1-nieve', `${day} ${t}: dados ${draws[0]}+${draws[1]}=${sum} número ${SNOW[day]} ⇒ ${exp.snow}, motor ${st.snow}`); }
    else if (st.snow !== undefined && st.snow !== (turnPrev && st.snow)) { /* la nieve no se re-tira fuera de hora completa: se conserva */ }
    // morale horaria
    const doHourly = full && t !== st.firstTurn && !(night && !isEvenNight(t, night)); if (full && t !== st.firstTurn && night && !isEvenNight(t, night)) nightSkips++;
    const bmE = JSON.parse(JSON.stringify(bm0)), vmE = JSON.parse(JSON.stringify(vm0)); let elig = 0;
    if (doHourly) { hourly++;
      for (const k of Object.keys(bmE)) { const b = bmE[k]; if (bnv(b) < 1) continue; if (exclG.has(k)) { excluded++; continue; } const d = draws[di++]; elig++; n++; if (d <= bnv(b)) { reductions++; if (b.inf > 0) b.inf--; else b.other -= 3; } }
      for (const k of Object.keys(vmE)) { const f = vmE[k]; if (f.vm < 1) continue; if (exclG.has(k)) { excluded++; continue; } const d = draws[di++]; elig++; n++; if (d <= f.vm) { reductions++; f.vm--; } } }
    n++; if (draws.length !== di) viol('H1-nº-de-dados', `${day} ${t}: extracciones ${draws.length}, esperadas ${di} (nieve ${full ? 2 : 0} + formaciones elegibles ${elig}; morale ${doHourly})`);
    for (const k of Object.keys(bmE)) { n++; if (bmE[k].inf !== st.bm[k].inf || bmE[k].other !== st.bm[k].other) viol('H2-BM', `${day} ${t} ${k}: esperado ${bmE[k].inf}/${bmE[k].other}, motor ${st.bm[k].inf}/${st.bm[k].other} (antes ${bm0[k].inf}/${bm0[k].other}, dados ${draws})`); }
    for (const k of Object.keys(vmE)) { n++; if (vmE[k].vm !== st.vm[k].vm) viol('H3-VM', `${day} ${t} ${k}: esperado ${vmE[k].vm}, motor ${st.vm[k].vm} (antes ${vm0[k].vm})`); }
    // refresco: la hora completa de noche impar nunca modifica el morale
    if (!doHourly) for (const k of Object.keys(bm0)) { n++; if (bm0[k].inf !== st.bm[k].inf || bm0[k].other !== st.bm[k].other) viol('H4-sin-tirada-modifica', `${day} ${t} ${k}`); }
  }
}
// L3 LÍMITE PINNEADO (ambigüedad 17.1e/17.8d): una unidad de infantería/arma con la MISMA clave de formación que un grupo de vehículos (p. ej. Fla.GD) en una Attack Op Sheet bloquea también la recuperación del Vehicle Morale de esa formación (el motor trata la formación como un todo); el reglamento no distingue.
// L2 LÍMITE PINNEADO: las claves de Vehicle Morale (formación o compañía, `G.vmKey`) las aporta el motor; su corrección la cubre morale_oracle.
// L1 LÍMITE PINNEADO dentro del oráculo: el turno inicial (st.firstTurn) no hace tirada horaria (todo el morale empieza en 0, 17.1); las Attack Op Sheets se inyectaron directamente en st.opsheets (la creación real la cubre fuzz_cmd_oracle).
console.log('turnflow_dice_oracle: turnos', turns, '| tiradas de nieve', snowRolls, '| turnos con morale horaria', hourly, '| reducciones', reductions, '| formaciones excluidas por Attack Op Sheet', excluded, '| horas nocturnas impares omitidas', nightSkips);
if (!snowRolls || !hourly || !reductions || !excluded || !nightSkips) viol('C0-cobertura', 'alguna rama no se ejercitó');
console.log('turnflow_dice_oracle:', n, 'comprobaciones,', bad, 'violaciones', JSON.stringify(seen)); process.exit(bad ? 1 : 0);
