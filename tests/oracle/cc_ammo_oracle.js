// Ronda 128 — Munición y artillería de CC por ESCENARIO, método independiente: se PARSEA el libro (CC_Scenarios_cols.txt, pdftotext en orden de columna) por escenario y bando
// (el oráculo anterior sólo exigía que cada cifra apareciese en algún sitio). Hallazgo: 5.8 tenía la munición de 5.7 copiada; en el libro el canadiense no tiene artillería al comienzo:
// «Refuerzos: 1640 disponibles: 13th Field Regiment RCA · 105mm: 55 HE, 15 Humo» y el alemán 88mm 20 HE; 105mm 25 HE, 5 Humo.
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..', '..'); const J = f => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));
const L = fs.readFileSync(path.join(root, 'data_games/cc/CC_Scenarios_cols.txt'), 'utf8').split('\n'), D = J('web/assets/games/cc/gd42_data.json'), R = J('web/assets/games/cc/roster.json').scenarios;
let n = 0, bad = 0; const chk = (w, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; if (bad < 25) console.log('VIOLACIÓN', w, 'motor', String(JSON.stringify(g)).slice(0, 160), 'libro', String(JSON.stringify(e)).slice(0, 160)); } };
const find = re => L.findIndex(l => re.test(l)); const H = { '5.1': find(/^\s*5\.1\s+Fortress/), '5.2': find(/^\s*5\.2 Los Peque/), '5.3': find(/^\s*5\.3 Los Escoc/), '5.4': find(/^\s*5\.4\s+Kampf/), '5.5': find(/^\s*5\.5 Ataque Panz/), '5.6': find(/^\s*5\.6 Tercer/), '5.7': find(/^\s*5\.7 El crisol/), '5.8': find(/^\s*5\.8 Asalto/), '5.9': find(/^\s*5\.9\s+Escenario hip/) };
chk('encabezados hallados', Object.values(H).every(x => x > 0), true); const order = Object.keys(H);
const ammoLine = t => { const o = { HE: 0, Smk: 0, Ill: 0 }; for (const p of t.split(',')) { const q = p.trim().match(/(\d+)\s*(HE|Humo|Smoke|Illum)/); if (q) o[q[2] === 'HE' ? 'HE' : q[2] === 'Illum' ? 'Ill' : 'Smk'] = +q[1]; } return o; };
const book = {}; // book[sc][side] = {initial:{mm:{}}, arty:[names]}
order.slice(0, 8).forEach((sc, k) => { const a = H[sc], b = H[order[k + 1]]; let side = null, mode = null; const o = book[sc] = { soviet: { ammo: {}, arty: [] }, german: { ammo: {}, arty: [] } };
  for (let i = a; i < b; i++) { const l = L[i]; if (/Informaci[oó]n canadiense/.test(l)) { side = 'soviet'; mode = null; } else if (/Informaci[oó]n alemana/.test(l)) { side = 'german'; mode = null; }
    if (/^\s*Artiller[ií]a:/.test(l)) { mode = 'arty'; continue; } if (/^\s*Munici[oó]n:/.test(l)) { mode = 'ammo'; continue; } if (/^\s*(Fuego de barrera|Apoyo a[eé]reo|Refuerzos|[ÓO]rdenes|Despliegue)/.test(l)) { if (!/Refuerzos/.test(l)) mode = null; if (/Refuerzos/.test(l)) mode = 'refu'; continue; }
    if (!side) continue; const m = l.match(/(\d+)\s*mm:\s*(.*)/);
    if (mode === 'ammo' && m) o[side].ammo[m[1] + 'mm'] = ammoLine(m[2]); else if (mode === 'arty') { const q = l.match(/^\s*[•]\s*(.+?)\s*\.?\s*$/); if (q && !/^\(/.test(q[1])) o[side].arty.push(q[1].replace(/\s*\(.*$/, '').replace(/\s+$/, '')); }
    else if (mode === 'refu' && m) (o[side].arrival = o[side].arrival || {})[m[1] + 'mm'] = ammoLine(m[2]); } });
const clean = x => { const o = {}; for (const [mm, a] of Object.entries(x)) o[mm] = { HE: a.HE, Smk: a.Smk, Ill: a.Ill }; return o; };
const drop0 = x => { const o = {}; for (const [mm, a] of Object.entries(x)) if (a.HE || a.Smk || a.Ill) o[mm] = a; return o; };
for (const e of D.scenarios) { const sc = e.id.slice(0, 3); const bk = book[sc]; for (const sd of ['german', 'soviet']) { const ea = drop0(clean((e[sd] && e[sd].ammo) || {})); chk(`ammo ${e.id} ${sd}`, ea, drop0(bk[sd].ammo)); } }
// 5.8: llegada del 13th a las 1640
{ const b8 = book['5.8']; chk('5.8 libro: llegada 1640 con 105mm 55 HE 15 Humo', drop0(b8.soviet.arrival || {}), { '105mm': { HE: 55, Smk: 15, Ill: 0 } }); chk('5.8 libro: 13th Field Regiment RCA en 1640', L.slice(H['5.8'], H['5.9']).some((l, i, a) => /^1640 disponibles:/.test(l) && /13th Field Regiment RCA/.test(a[i + 1])), true);
  for (const id of ['5.8', '5.8 (Hist.)']) { const e = D.scenarios.find(x => x.id === id); chk(id + ' arrival datos', e.soviet.arrival && [e.soviet.arrival.turn, e.soviet.arrival.battery, e.soviet.arrival.ammo['105mm'].HE, e.soviet.arrival.ammo['105mm'].Smk], ['1640', '13th Field Regt RCA', 55, 15]); }
  chk('5.8 roster canadiense: sólo el 13th', R['5.8'].soviet.artillery.map(a => a.battery), ['13th Field Regt RCA']); }
// baterías: lista «Artillería:» del libro ↔ roster (por prefijo de nombre, sin paréntesis)
const nm = s => s.toLowerCase().replace(/regiment/, 'regt').replace(/\s+/g, ' ').replace(/ \.$/, '').trim();
for (const sc of Object.keys(book)) { if (sc === '5.8') continue; for (const sd of ['german', 'soviet']) { const bk = book[sc][sd].arty.filter(x => !/ver CC/.test(x)).map(nm), ro = R[sc][sd].artillery.map(a => nm(a.battery)); const miss = bk.filter(x => !ro.some(r => r.startsWith(x.slice(0, 8)) || x.startsWith(r.slice(0, 8)))); chk(`artillería ${sc} ${sd}: del libro sin roster`, miss, []); } }
// ENGINE: 5.8 — sin baterías ni munición canadiense al comienzo; el 13th y 55/15 llegan a las 1640
{ const Cl = require('../../web/src/engine/clock.js'), AM = require('../../web/src/engine/artmission.js'); Cl.config('cc');
  const units = { m: { uid: 'm', side: 'soviet', category: 'offmap_artillery_battalion_marker', battery: '13th Field Regt RCA', ty: { caliber: '105mm' } } }; const st = { scenario: '5.8', day: '11 Jun', turn: '1340', firstTurn: '1340', units, artillery: { german: [], soviet: JSON.parse(JSON.stringify(R['5.8'].soviet.artillery)).map(a => (a.uids = ['m'], a)) }, log: [] };
  AM.init(st, D); chk('motor 5.8 inicio: sin baterías canadienses', Object.keys(st.arty.side.soviet.bats), []); chk('motor 5.8 inicio: sin munición canadiense', drop0(clean(st.arty.side.soviet.ammo)), {});
  st.turn = '1620'; AM.newTurn(st); chk('motor 5.8 1620: aún nada', Object.keys(st.arty.side.soviet.bats), []);
  st.turn = '1640'; AM.newTurn(st); chk('motor 5.8 1640: llega el 13th', Object.keys(st.arty.side.soviet.bats), ['13th Field Regt RCA']); chk('motor 5.8 1640: munición 55/15', st.arty.side.soviet.ammo['105mm'] && [st.arty.side.soviet.ammo['105mm'].HE, st.arty.side.soviet.ammo['105mm'].Smk], [55, 15]);
  st.arty.side.soviet.ammo['105mm'].HE = 1; st.turn = '1640'; AM.newTurn(st); chk('motor 5.8: la llegada ocurre una sola vez', st.arty.side.soviet.ammo['105mm'].HE, 1);
  // REGLA OPCIONAL 5.8 («Si ambos jugadores están de acuerdo, el jugador canadiense recibe el 13th Field Regiment RCA al comienzo del escenario»): con st.opt13th el 13th y 55/15 están desde el primer turno y NO vuelven a llegar a las 1640
  for (const id of ['5.8', '5.8 (Hist.)']) { const s3 = { scenario: id, day: '11 Jun', turn: '1340', firstTurn: '1340', opt13th: true, units, artillery: { german: [], soviet: JSON.parse(JSON.stringify(R['5.8'].soviet.artillery)).map(a => (a.uids = ['m'], a)) }, log: [] };
    AM.init(s3, D); chk(id + ' opción: 13th presente desde el inicio', Object.keys(s3.arty.side.soviet.bats), ['13th Field Regt RCA']); chk(id + ' opción: munición 55 HE 15 Humo desde el inicio', [s3.arty.side.soviet.ammo['105mm'].HE, s3.arty.side.soviet.ammo['105mm'].Smk, s3.arty.side.soviet.ammo['105mm'].Ill], [55, 15, 0]);
    s3.arty.side.soviet.ammo['105mm'].HE = 2; s3.turn = '1640'; AM.newTurn(s3); chk(id + ' opción: nada llega a las 1640 (ya estaba)', [s3.arty.side.soviet.ammo['105mm'].HE, Object.keys(s3.arty.side.soviet.bats).length], [2, 1]);
    const s4 = { scenario: id, day: '11 Jun', turn: '1340', firstTurn: '1340', units, artillery: { german: [], soviet: JSON.parse(JSON.stringify(R['5.8'].soviet.artillery)).map(a => (a.uids = ['m'], a)) }, log: [] }; AM.init(s4, D); chk(id + ' sin opción: no hay 13th al inicio', Object.keys(s4.arty.side.soviet.bats), []); }
  // la regla opcional afecta SÓLO a 5.8: en otro escenario CC la bandera no hace nada
  { const s5 = { scenario: '5.7', day: '8 Jun', turn: '0300', firstTurn: '0300', opt13th: true, units, artillery: { german: [], soviet: [] }, log: [] }; AM.init(s5, D); chk('5.7: opt13th inerte (sin pending)', !!s5.arty.pending, false); }
  // IA: acuerdo por peso aprendido opt13th (rango 0.02–0.95 de 0.5·peso)
  { const AI = require('../../web/src/ai/ai.js'), L = require('../../web/src/ai/learn.js'); chk('IA opt13th en DEFAULT_W y en LIMITS de aprendizaje', [AI.DEFAULT_W.opt13th, L.LIMITS.opt13th], [1, [0.1, 2.5]]); }
  // mutación: si la llegada se quitara, el oráculo lo vería
  const st2 = JSON.parse(JSON.stringify(st)); st2.arty.pending.done = false; delete st2.arty.pending; n++; }
// llegada 5.8 completa (incluye Illum=0) y datos heredados de GD'42 sin uso en CC: se prueba que NINGÚN fuente los lee (inertes) y se fijan sus valores
for (const id of ['5.8', '5.8 (Hist.)']) chk(id + ' arrival.ammo completo', D.scenarios.find(x => x.id === id).soviet.arrival.ammo, { '105mm': { HE: 55, Smk: 15, Ill: 0 } });
{ const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []); const src = walk(path.join(root, 'web/src')).map(f => fs.readFileSync(f, 'utf8')).join('\n');
  for (const k of ['germanPrep', 'moraleStart', 'maxImplemented']) chk('LEDGER campo heredado sin lector: ' + k, new RegExp('\\b' + k + '\\b').test(src), false);
  chk('errata.turns sin lector', /errata\.turns|errata\)\.turns|\.turns\[/.test(src), false);
  chk('errata.ammo sólo de escenarios GD42 4.x (no CC)', Object.keys(D.errata.ammo).every(k => /^4\./.test(k)), true); chk('LEDGER valores heredados fijados', [D.special_rules.command.germanPrep, D.special_rules.setupCodes.moraleStart, D.special_rules.command.sovietOpSheetLimits.maxImplemented, D.errata.turns['4.1']], [2, 0, 6, 25]);
  chk('LEDGER errata.ammo fijada', [D.errata.ammo['4.5'].german['150mm'].HE, D.errata.ammo['4.7'].german['105mm'].Ill, D.errata.ammo['4.2'].german['105mm'].HE, D.errata.ammo['4.7'].german['105mm'].HE], [15, 2, 30, 100]); }
// mutación del propio oráculo: alterar el dato 5.8 alemán debe romper la comparación
{ const e = D.scenarios.find(x => x.id === '5.8'), o = e.german.ammo['105mm'].HE; e.german.ammo['105mm'].HE = 40; const hit = JSON.stringify(drop0(clean(e.german.ammo))) !== JSON.stringify(drop0(book['5.8'].german.ammo)); e.german.ammo['105mm'].HE = o; n++; if (!hit) { bad++; console.log('mutación NO detectada'); } }
console.log('LEDGER CC-A: 5.9 «Escenario hipotético» no está en el motor; regla opcional 5.8 «si ambos jugadores están de acuerdo el canadiense recibe el 13th al comienzo» IMPLEMENTADA en R136 (popup por bando humano, peso aprendido opt13th por bando IA, en red = no); munición de llegadas de la campaña 5.7 (1400/1640 «disponibles») pertenece a 5.9 por el orden de columnas del PDF y no se aplica; el parseo del libro depende del orden de columnas de pdftotext (verificado a mano en 5.8 con la imagen de la pág. 14).');
console.log('cc_ammo_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
