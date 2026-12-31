// Campaña CC 5.7: Reemplazos nocturnos (2400) con dados forzados. Oráculo independiente: casos construidos a mano a partir del texto de «Reemplazos».
const A = require('../../web/src/engine/actions.js'), Cl = require('../../web/src/engine/clock.js'); Cl.config('cc');
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('VIOL', m); } };
const mk = (uid, name, side, cat, steps, max, hex) => ({ uid, name, side, category: cat, steps, stepsMax: max, hex });
const base = () => ({ scenario: '5.7', units: { a: mk('a', 'A-RR-7 Inf', 'soviet', 'infantry', 2, 5, '1.01'), b: mk('b', 'A-RR-7 Inf', 'soviet', 'infantry', 4, 5, '1.01'), c: mk('c', 'A-RR-7 Inf', 'soviet', 'infantry', 0, 5, null), w: mk('w', 'A-RR-7 MG', 'soviet', 'weapon', 1, 2, '1.01'),
  v1: mk('v1', '1-I-12Pz Panther', 'german', 'vehicle', 1, 3, '2.02'), v2: mk('v2', '1-I-12Pz Panther', 'german', 'vehicle', 0, 3, null) } });
let st = base(); let r = A.ccReplacements(st, [6, 6]);   // orden: german primero (clave ordenada) y luego soviet
ok(r.find(x => x.side === 'soviet').roll === 6 && r.find(x => x.side === 'soviet').steps === 2, 'mitad de 6 = 3 pasos, pero sólo caben 2 (la sección no puede quedar completa)');
ok(st.units.a.steps === 4 && st.units.b.steps === 4 && st.units.c.steps === 0 && st.units.w.steps === 1, 'infantería hasta max−1; eliminada y arma pesada sin reemplazo');
ok(st.units.v1.steps === 3 && st.units.v2.steps === 1 && st.ccVehReplaced.german === 3, 'vehículos: añadir y reconstruir ficha eliminada junto a otra de la compañía; reemplazados no cuentan como pérdida');
st = base(); r = A.ccReplacements(st, [1, 1]); ok(r.every(x => x.steps === 1), 'd6=1 → ceil(1/2)=1');
st = base(); r = A.ccReplacements(st, [5, 4]); ok(r.find(x => x.side === 'german').steps === 3 && r.find(x => x.side === 'soviet').steps === 2, 'd6=5→3 (alemán, 3 pasos aprovechables), d6=4→2');
st = base(); for (const u of Object.values(st.units)) if (u.name.startsWith('A-RR')) { u.hex = null; if (u.category === 'infantry') u.steps = Math.min(u.steps, 1); } r = A.ccReplacements(st, [2, 6]);
ok(r.find(x => x.side === 'soviet').roll === 6 && r.find(x => x.side === 'soviet').steps === 6, 'compañía entera fuera del tablero: tirada sin dividir (6 pasos; 2 secciones × 3 hasta max−1)');
st = base(); st.scenario = '5.1'; ok(A.ccReplacements(st, [6, 6]).length === 0, 'sólo en 5.7');
// Reserva operacional (texto 5.7): 5+ con modificadores; límite −2; trip wire
const V = require('../../web/src/engine/victory.js'); Cl.config('cc'); V.data = { reserve: { '5.7': [{ id: '1Hus', uids: ['h1'], windows: [['8 Jun', '1200']] }, { id: '1CS', uids: ['s1'], windows: [['8 Jun', '0300']] }, { id: 'QOR', uids: ['q1'], windows: [['9 Jun', '1700']] }] } };
const rs = () => ({ scenario: '5.7', day: '8 Jun', turn: '0400', control: {}, units: { h1: mk('h1', 'A-1 Hus Sherman', 'soviet', 'vehicle', 3, 3, null), s1: mk('s1', 'A-CS-7 Inf', 'soviet', 'infantry', 3, 3, null), q1: mk('q1', 'A-QOR-8 Inf', 'soviet', 'infantry', 3, 3, null), g: mk('g', 'x', 'german', 'infantry', 3, 3, '5.10') } });
st = rs(); let q = A.ccReserve(st, 4); ok(q && q.sent === null, 'd6=4 sin modificadores: no llega nadie');
q = A.ccReserve(st, 5); ok(q.sent === '1CS' && st.units.s1.pending === 'A', '5 envía una formación disponible (1 CS desde 0300; 1º Húsares aún no, ventana 1200)');
q = A.ccReserve(st, 5); ok(q.mod === -1 && q.sent === null, 'tras enviar una: modificador −1, 5−1=4 no basta');
st = rs(); st.units.g.hex = '5.30'; q = A.ccReserve(st, 4); ok(q.trip === true && q.mod === 1 && q.sent === '1CS', 'Trip Wire +1 (hex xx.30 incluido): 4+1=5');
st = rs(); st.ccRes = { sent: ['a', 'b', 'c'], trip: false }; q = A.ccReserve(st, 6); ok(q.fail && q.sent === null, 'modificador < −2: fracasa aunque salga 6');
st = rs(); st.ccEmergencyReserve = true; q = A.ccReserve(st, 4); ok(q.mod === 1 && q.sent === '1CS', 'reserva de emergencia +1');
st = rs(); st.turn = '1300'; q = A.ccReserve(st, 6); ok(q.sent === '1Hus', 'Húsares disponibles desde 1200'); q = A.ccReserve(st, 6); ok(q.mod === -1 && q.sent === '1CS', 'segunda formación con −1 (6−1=5 aún envía)');
// Muerte súbita 0600/1800 (5.7): evaluación sustituida (V.evaluate) para aislar la regla de fin inmediato
{ const G = require('../../web/src/engine/state.js'), K = require('../../web/src/engine/clock.js'); const ev = V.evaluate; let lvl = 'Mayor alemana';
  V.evaluate = () => ({ level: lvl }); G.mapRef = {};
  const run = (turn, l) => { lvl = l; const t = JSON.parse(JSON.stringify({ scenario: '5.7', day: '9 Jun', turn, phase: 'end', units: {}, arrivals: [], last: '1800 10 Jun' })); try { const nx = null; const r = G.endTurn(t); return { over: r.phase === 'over', turn: r.turn, nx }; } catch (e) { return /turn_track/.test(String(e)) ? { over: false, turn: 'startTurn' } : { err: String(e).slice(0, 80) }; } };
  for (const [from, l, exp] of [['0540', 'Mayor alemana', true], ['1740', 'Abrumadora alemana', true], ['0540', 'Menor alemana', false], ['0520', 'Mayor alemana', false]]) { const r = run(from, l); if (r.err) { ok(false, 'endTurn ' + r.err); continue; } ok(r.over === exp, 'muerte súbita desde ' + from + ' con ' + l + ' → ' + exp + ' (turno ' + r.turn + ')'); }
  V.evaluate = ev; }
console.log('LEDGER: reparto de pasos de reemplazo automático (el reglamento deja elegir al jugador: gancho A.ccReplPick, sin popup todavía); sin refuerzos por horario del 12 SS ni zona de entrada elegida (siempre A; sin popup), sin VET, repliegue 1º Húsares nocturno; muerte súbita 0600/1800 verificada sólo por el probe.');
console.log('cc_campaign_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
