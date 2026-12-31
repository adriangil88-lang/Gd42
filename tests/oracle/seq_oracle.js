// ORÁCULO de la SECUENCIA DE JUEGO (Ronda 58): TCS 2.0 + Turn Record Track + GD'42 1.1/1.5a, escrito desde el texto de `tables.json` (sequence_of_play, turn_track) y las reglas 2.0, 7.0a, 17.1d, 26.1d, 26.2c.
// Ejecuta el motor real (G.newGame / G.nextPhase / G.endTurn) con dados fijos y compara con la secuencia independiente.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const root = require('path').join(__dirname, '../..'), TB = require(root + '/web/assets/tables.json');
const G = require(root + '/web/src/engine/state.js'), K = require(root + '/web/src/engine/clock.js'), T = require(root + '/web/src/engine/tables.js');
const R = require(root + '/web/assets/roster.json'), UTj = require(root + '/web/assets/unit_types.json');
let n = 0, bad = 0; const viol = (r, m) => { bad++; console.log('VIOL', r, m); }, eq = (r, got, exp, w) => { n++; if (JSON.stringify(got) !== JSON.stringify(exp)) viol(r, `${w}: motor ${JSON.stringify(got)}, texto ${JSON.stringify(exp)}`); };
const other = s => s === 'german' ? 'soviet' : 'german';
// ---- 2.0 fases del turno (de sequence_of_play): Command, Aircraft & Artillery, Action x2, Clean Up
const SOP = TB.sequence_of_play; eq('2.0-tabla', [!!SOP.command_phase_exact, !!SOP.aircraft_artillery_phase, SOP.action_phases.length >= 5, SOP.clean_up_phase.length], [true, true, true, 3], 'la tabla trae las 5 fases');
eq('2.0-fases', G.PHASES, ['command', 'airArty', 'action1', 'action2', 'cleanup'], 'orden de fases');
// ---- 2.0 Iniciativa: una tirada POR FASE (A&A y Action), el ganador ELIGE ser primero o segundo, empates se repiten
const seq = vals => { let i = 0; return () => vals[i++ % vals.length]; };
const fresh = () => { const st = G.newGame(R, UTj.types, '4.1', { seed: 1 }); st.units = st.units; return st; };
{ const st = fresh(); T.setRng && T.setRng(Math.random); G.initChoice = null; G.startTurn(st, seq([3, 3, 5, 2])); st._firstDone = true; G.initChoice = null;
  // empates: K.initiative repite hasta que difieran
  const r = K.initiative(seq([4, 4, 6, 1, 2, 2, 3, 5])); eq('2.0-empate', [r.a, r.b, r.winner], [6, 1, 'a'], 'los empates se repiten'); }
{ // dos tiradas distintas, un ganador que elige primero/segundo
  for (const [choice, kind] of [['first', 'art'], ['second', 'art'], ['first', 'act'], ['second', 'act']]) {
    const st = fresh(); st._firstDone = true; G.startTurn(st); const calls = []; G.initChoice = (s, k, w, roll) => { calls.push([k, w, roll.a, roll.b]); return k === kind ? choice : 'first'; };
    const rolls = [[6, 2], [2, 6]]; let q = 0; const oldInit = K.initiative; K.initiative = () => { const [a, b] = rolls[q++]; return { a, b, winner: a > b ? 'a' : 'b' }; };
    G.nextPhase(st); G.nextPhase(st); K.initiative = oldInit; G.initChoice = null;
    eq('2.0-dos-tiradas', calls.map(c => c[0]), ['art', 'act'], 'una tirada al empezar la A&A y otra al empezar la Action Phase');
    const winArt = 'german', winAct = 'soviet';   // tirada 6-2: gana a (alemán); 2-6: gana b (soviético)
    eq('2.0-ganador-art', [st.initArt.winner, st.initArt.choice], [winArt, kind === 'art' ? choice : 'first'], 'ganador de A&A');
    eq('2.0-primero-art', st.firstArt, (kind === 'art' && choice === 'second') ? other(winArt) : winArt, 'orden en la A&A: el ganador elige');
    eq('2.0-ganador-act', [st.initiative.winner, st.initiative.choice], [winAct, kind === 'act' ? choice : 'first'], 'ganador de Action');
    eq('2.0-primero-act', [st.first, st.active, st.phase], [(kind === 'act' && choice === 'second') ? other(winAct) : winAct, (kind === 'act' && choice === 'second') ? other(winAct) : winAct, 'action1'], 'el ganador elige ir primero o segundo en la Action Phase'); } }
// ---- GD'42 1.5a: «The Soviet player always has the initiative in the first Action Phase» (aunque pierda la tirada; sigue eligiendo)
{ const st = fresh(); G.startTurn(st); const oldInit = K.initiative; K.initiative = () => ({ a: 6, b: 1, winner: 'a' }); let asked = null; G.initChoice = (s, k, w) => { if (k === 'act') asked = w; return 'second'; };
  G.nextPhase(st); G.nextPhase(st); eq('GD42-1.5a', [asked, st.initiative.winner, st.first], ['soviet', 'soviet', 'german'], 'primera Action Phase: iniciativa soviética (elige ir segundo)');
  // segundo turno: gana la tirada (alemán)
  G.nextPhase(st); G.nextPhase(st); G.nextPhase(st); G.endTurn(st); G.nextPhase(st); G.nextPhase(st); K.initiative = oldInit; G.initChoice = null;
  eq('GD42-1.5a', st.initiative.winner, 'german', 'a partir de la segunda Action Phase manda la tirada'); }
// ---- Reloj: sucesión de turnos (Turn Record Track) y cambio de día en 2400→0100
{ const TT = TB.turn_track.turns, t2 = x => x.replace(':', '').replace(/\(.*\)/, '');
  const order = [...TT.day_20_minute.map(t2)]; const track = ['0700'].concat(order.filter(x => x !== '0700'));
  const exp = ['0700']; for (let m = 7 * 60 + 20; m <= 15 * 60; m += 20) exp.push(String(Math.floor(m / 60)).padStart(2, '0') + String(m % 60).padStart(2, '0')); exp.push('1600'); for (let h = 17; h <= 24; h++) exp.push(String(h) + '00'); for (let h = 1; h <= 6; h++) exp.push('0' + h + '00');
  eq('TRT-día', K.dayTurns().map(x => x.t).concat(K.nightPre().map(x => x.t)), exp, 'turnos 0700..1500 cada 20 min, 1600, 1700..2400 y 0100..0600 horarios');
  const cls = t => TT.night_hourly.map(t2).includes(t) ? 'Night' : TT.twilight.map(t2).includes(t) ? 'Twilight' : TT.dawn.map(t2).includes(t) ? 'Dawn' : TT.dusk.map(t2).includes(t) ? 'Dusk' : 'Day';
  for (const t of exp) eq('TRT-tipo', K.kind(t), cls(t), 'tipo de turno ' + t);
  let day = '29 Nov', t = '0700', seen = [], days = [];
  for (let i = 0; i < exp.length - 1; i++) { const nx = K.nextTurn(day, exp[i]); const j = exp.indexOf(exp[i]); seen.push(nx.t === exp[j + 1]); if (exp[i] === '2400') days.push(nx.day); else if (nx.day !== day) days.push('CAMBIO-INDEBIDO ' + exp[i]); }
  eq('TRT-sucesión', seen.every(Boolean), true, 'cada turno sigue al anterior en la pista'); eq('TRT-día', days, ['30 Nov'], 'el día avanza sólo de 2400 a 0100');
  eq('TRT-visibilidad', [K.visibility('0100', false), K.visibility('0600', false), K.visibility('0700', false), K.visibility('1000', false), K.visibility('1000', true)], [2, 5, 10, Infinity, 3], 'visibilidad: Night 2, Twilight 5, Dawn/Dusk 10, día ilimitada, nieve 3'); }
// ---- 7.0a / GD'42 1.1: tirada de clima sólo en la Command Phase de cada turno «-00»; 17.1d/26.1d: recuperación de moral por hora, de noche sólo en turnos pares
{ let rolls = []; const oldR = K.rollSnow; K.rollSnow = (d, s) => { rolls.push(1); return oldR(d, s); };
  const full = [], nonfull = []; const st0 = fresh(); for (const t of ['0700', '0720', '0740', '0800', '1000', '1020', '1040', '1100', '1500', '1600', '1700', '2000', '2400', '0100', '0600']) { const st = fresh(); st.day = '29 Nov'; st.turn = t; rolls = []; G.startTurn(st); (t.endsWith('00') ? full : nonfull).push(rolls.length); }
  K.rollSnow = oldR; eq('7.0a-clima', [full.every(x => x === 1), nonfull.every(x => x === 0)], [true, true], 'el Weather se tira sólo en los turnos que acaban en 00'); }
{ const M = require(root + '/web/src/engine/morale.js'); const res = {};
  for (const t of ['0700', '0800', '1100', '1700', '1800', '1900', '2000', '2100', '2200', '2300', '2400', '0100', '0200', '0300', '0400', '0500', '0600']) { const st = fresh(); st.day = '29 Nov'; st.turn = t; st.firstTurn = '0000'; st.bm = { X: { inf: 5, other: 0, counted: 0 } }; st.vm = {}; const out = G.hourlyMorale(st, [1]); res[t] = out.bn.length; }
  const full = ['0700', '0800', '1100', '1800', '2000', '2200', '2400', '0200', '0400', '0600'], none = ['1700', '1900', '2100', '2300', '0100', '0300', '0500'];   // Ronda 99: 1800 es turno Night de hora par
  eq('17.1d-hora', full.map(t => res[t]), full.map(() => 1), 'recuperación de BM en cada hora completa (de día y en turnos nocturnos pares)'); eq('26.1d-impares', none.map(t => res[t]), none.map(() => 0), 'de noche sólo en turnos pares: nada en 1700, 1900, 2100, 2300, 0100, 0300, 0500'); }
// ---- 2.0 Action Phase 1): los Fired markers se retiran al empezar la Action Phase de su DUEÑO (no antes) — también a través del cambio de turno
{ const st = fresh(); G.initChoice = (s, k, w) => 'first'; const oldInit = K.initiative; K.initiative = () => ({ a: 6, b: 1, winner: 'a' });
  const mk = (uid, side) => ({ uid, side, hex: 'W1.01', steps: 3, stepsMax: 3, mode: 'fire', status: { fired: true, atSFA: true, dugIn: true }, category: 'infantry' }); st.units = { g: mk('g', 'german'), s: mk('s', 'soviet') }; st._firstDone = true; st.phase = 'command';
  G.nextPhase(st); G.nextPhase(st);   // airArty, action1 (first = alemán)
  eq('2.0-Action-1', [st.first, !!st.units.g.status.fired, !!st.units.s.status.fired], ['german', false, true], 'al empezar la Action Phase del alemán se retiran SUS Fired, no los del soviético');
  G.nextPhase(st); eq('2.0-Action-1', [st.active, !!st.units.s.status.fired, !!st.units.s.status.atSFA], ['soviet', false, false], 'al empezar la del soviético se retiran los suyos');
  st.units.s.status.fired = true; st.units.g.status.fired = true;   // el segundo jugador dispara en su fase
  G.nextPhase(st); G.endTurn(st); eq('2.0-Fired-turno', [!!st.units.s.status.fired, !!st.units.g.status.fired, st.units.g.status.dugIn], [true, true, true], 'el cambio de turno NO retira los Fired (siguen hasta la Action Phase de su dueño); Dug In se conserva');
  G.nextPhase(st); G.nextPhase(st); eq('2.0-Action-1', [st.first, !!st.units.g.status.fired, !!st.units.s.status.fired], ['german', false, true], 'nuevo turno: el primero retira los suyos; los del otro siguen durante su fase');
  K.initiative = oldInit; G.initChoice = null; }
console.log('seq_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
