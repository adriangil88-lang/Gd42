// ORÁCULO DE INICIATIVA CON CONTABILIDAD DE DADOS (Ronda 100) — TCS 2.0 «To determine Initiative for the Aircraft & Artillery Phase and the Action Phase, each player rolls one die. The player with the higher roll has the Initiative and chooses to be first or second for the phase in question. Re-roll any ties.»
// + GD'42 1.5a «The Soviet player always has the initiative in the first Action Phase.»
// Se registra el generador durante G.nextPhase en turnos completos y se exige: (I1) entrar en A&A / Action Phase 1 extrae un nº PAR de dados: pares empatados seguidos de UN par distinto (nunca se detiene en empate, nunca tira de más) ; (I2) la Iniciativa la tiene el que sacó más en el ÚLTIMO par — salvo la primera Action Phase de la partida, que es siempre del soviético aunque sus dados pierdan —; (I3) first/second respeta la decisión del ganador; (I4) A&A y Action usan SU tirada propia (dos tiradas por turno, independientes); (I5) action2 la juega el otro bando y no extrae dados; (I6) ninguna otra fase extrae dados; (I7) el informe `initiative` (a,b,winner) coincide con los dados; (I8) la 1.ª Action Phase usa la regla soviética una sola vez (st._firstDone).
// Convención pinneada: el 1.er dado de cada par es el del alemán y el 2.º el del soviético (2.0 no ordena a los jugadores; simétrico). Frecuencia: sobre 4000 iniciativas el ganador alemán debe estar entre 45 % y 55 % (control estadístico del d6 y de la re-tirada de empates).
const root = require('path').join(__dirname, '../..');
const T = require(root + '/web/src/engine/tables.js'); T.load(require(root + '/web/assets/tables.json'));
const G = require(root + '/web/src/engine/state.js');
const R = require(root + '/web/assets/roster.json'), UTj = require(root + '/web/assets/unit_types.json');
let n = 0, bad = 0; const seen = {}; const viol = (r, m) => { bad++; seen[r] = (seen[r] || 0) + 1; if (seen[r] <= 4) console.log('VIOL', r, m); };
let seed = (+process.argv[2] || 1) >>> 0; const rnd = k => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * k); };
let draws = []; T.setRng(() => { const v = rnd(1e6) / 1e6; draws.push(1 + Math.floor(v * 6)); return v; });
let choice = 'first'; G.initChoice = () => choice;
const cnt = { init: 0, ties: 0, firstSov: 0, second: 0, gw: 0, total: 0 };
for (const sc of ['4.1', '4.2', '4.3', '4.5']) for (let rep = 0; rep < 3; rep++) {
  const st = G.newGame(R, UTj.types, sc, { seed: rep + 1 }); delete st._firstDone; st.phase = 'command'; let firstActionDone = false, guard = 0;
  while (st.phase !== 'over' && guard++ < 400) {
    const prev = st.phase; choice = rnd(2) ? 'first' : 'second'; draws = []; G.nextPhase(st); const d = draws.slice();
    if (st.phase === 'over') break;
    const isInit = st.phase === 'airArty' || st.phase === 'action1', turnEnded = prev === G.PHASES[G.PHASES.length - 1];
    if (turnEnded) { /* G.endTurn: dados de nieve/morale (Ronda 99); aquí sólo se exige que NO haya pares de iniciativa de más: se valida con la 1.ª fase siguiente */ continue; }
    n++;
    if (!isInit) { if (d.length) viol('I6-dados-en-fase-sin-iniciativa', `${prev}→${st.phase}: ${d}`); if (st.phase === 'action2' && st.active !== (st.first === 'german' ? 'soviet' : 'german')) viol('I5-action2', `first ${st.first} active ${st.active}`); continue; }
    cnt.init++;
    if (d.length < 2 || d.length % 2) { viol('I1-nº-impar-de-dados', `${st.phase}: [${d}]`); continue; }
    const pairs = []; for (let i = 0; i < d.length; i += 2) pairs.push([d[i], d[i + 1]]);
    for (let i = 0; i < pairs.length - 1; i++) { n++; cnt.ties++; if (pairs[i][0] !== pairs[i][1]) viol('I1-par-distinto-no-final', `${st.phase}: [${d}]`); }
    const [a, b] = pairs[pairs.length - 1]; n++; if (a === b) viol('I1-termina-en-empate', `${st.phase}: [${d}]`);
    const rep_ = st.phase === 'airArty' ? st.initArt : st.initiative; n++;
    if (!rep_ || rep_.a !== a || rep_.b !== b) viol('I7-informe', `${st.phase}: dados ${a},${b} informe ${JSON.stringify(rep_)}`);
    let winner = a > b ? 'german' : 'soviet'; cnt.total++; if (winner === 'german') cnt.gw++;
    const isFirstAction = st.phase === 'action1' && !firstActionDone;
    if (isFirstAction) { firstActionDone = true; if (winner !== 'soviet') cnt.firstSov++; winner = 'soviet'; }
    n++; if (rep_ && rep_.winner !== winner) viol('I2-ganador', `${st.phase}${isFirstAction ? ' (1.ª Action Phase: soviético)' : ''}: dados ${a},${b} esperado ${winner}, motor ${rep_.winner}`);
    const wantFirst = choice === 'second' ? (winner === 'german' ? 'soviet' : 'german') : winner; if (choice === 'second') cnt.second++;
    const gotFirst = st.phase === 'airArty' ? st.firstArt : st.first; n++; if (gotFirst !== wantFirst) viol('I3-first/second', `${st.phase}: ganador ${winner} elige ${choice} ⇒ primero ${wantFirst}, motor ${gotFirst}`);
    if (st.phase === 'action1') { n++; if (st.active !== wantFirst) viol('I4-activo-en-action1', `${st.active} ≠ ${wantFirst}`); n++; if (st._firstDone !== true) viol('I8-_firstDone', String(st._firstDone)); }
  }
}
// control estadístico del d6 (sin la 1.ª Action Phase)
const pg = cnt.gw / cnt.total; n++; if (!(pg > 0.45 && pg < 0.55)) viol('I9-frecuencia', `ganador alemán ${(pg * 100).toFixed(1)} % de ${cnt.total}`);
n++; if (!cnt.ties || !cnt.second || !cnt.firstSov) viol('C0-cobertura', JSON.stringify(cnt));
console.log('initiative_dice_oracle: iniciativas', cnt.init, '| empates re-tirados', cnt.ties, '| «second» elegidos', cnt.second, '| 1.ª Action Phase ganada por dados alemanes y dada al soviético', cnt.firstSov, '| victorias alemanas', (pg * 100).toFixed(1) + ' %');
console.log('initiative_dice_oracle:', n, 'comprobaciones,', bad, 'violaciones', JSON.stringify(seen)); process.exit(bad ? 1 : 0);
