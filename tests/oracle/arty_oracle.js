// Oráculo independiente: artillería (18.x) y AT Rolls (16.0). Valores transcritos A MANO de la imagen impresa
// (TCS4Tables p.2 y p.4), NO de tables.json ni del motor. Comprobación exhaustiva del espacio de entradas.
const T = require('../../web/src/engine/tables.js'); T.load(require('../../web/assets/tables.json'));
const ART = require('../../web/src/engine/artillery.js'), AT = require('../../web/src/engine/atroll.js');
let viol = 0, checks = 0; const v = (id, m) => { viol++; if (viol < 40) console.log('VIOLACIÓN', id, m); };
const eq = (id, a, b, m) => { checks++; if (a !== b) v(id, `${m}: motor=${a} impreso=${b}`); };
const D66 = []; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) D66.push(a * 10 + b);
const rng = s => { const [a, b] = s.split('-').map(Number); return D66.filter(x => x >= a && x <= (b || a)); };

// Artillery Adjustment Table (columnas 1..13): No Shoot, Scatter, Bad Shoot, Good Shoot
const { ADJ, NAMES } = require('./printed_tables.js');
for (let c = 1; c <= 13; c++) {
  const seen = new Set();
  ADJ[c - 1].forEach((s, i) => rng(s).forEach(r => { if (seen.has(r)) v('ART-ADJ', `col ${c}: ${r} repetido`); seen.add(r); eq('ART-ADJ', ART.adjust(c, r).result, NAMES[i], `col ${c} tirada ${r}`); }));
  if (seen.size !== 36) v('ART-ADJ', `transcripción col ${c} no cubre las 36 tiradas (${seen.size})`);
}
// Columna: inicio por nacionalidad y modificadores acumulativos (p.2)
const START = { US: 11, CW: 10, German: 10, Other: 9, Soviet: 8, Japanese: 8 };
for (const [n, s] of Object.entries(START)) if (n !== 'Other') eq('ART-START', ART.startColumn(n), s, n); eq('ART-START', ART.startColumn('Italian'), 9, 'Other');
for (let start = 1; start <= 13; start++) for (let m = 0; m < 1024; m++) {
  const f = { prep: m & 1, un: (m >> 1) & 1, hi: (m >> 2) & 1, night: (m >> 3) & 1, ill: (m >> 4) & 1, tw: (m >> 5) & 1, snow: (m >> 6) & 1 };
  for (const range of [1, 3, 4, 6, 7, 20]) {
    let c = start + f.prep - 2 * f.un + f.hi; if (f.night) c -= f.ill ? 2 : 4; if (f.tw) c -= 2; if (f.snow) c -= 2; c -= range >= 7 ? 2 : range >= 4 ? 1 : 0; c = Math.max(1, Math.min(13, c));
    eq('ART-COL', ART.column({ start, spotterPrepDefense: !!f.prep, spotterUnassignedOrMove: !!f.un, spotterHigher40: !!f.hi, night: !!f.night, illuminated: !!f.ill, twilight: !!f.tw, snow: !!f.snow, range }), c, JSON.stringify({ start, f, range }));
  }
}
// Barrage Fire Values (p.4)
const SZ = [75, 100, 105, 120, 122, 130, 150, 155, 200, 203, 300, 305, 406];
const IDX = mm => mm <= 100 ? 0 : mm <= 120 ? 1 : mm <= 130 ? 2 : mm <= 200 ? 3 : mm <= 300 ? 4 : 5;
const BV = { bat: { g: [8, 12, 15, 18, 30, 120], b: [4, 5, 6, 8, 14, 54] }, bn: { g: [11, 16, 20, 25, 43, 167], b: [5, 7, 9, 11, 19, 75] } };
for (const mm of SZ) for (const bn of [0, 1]) for (const good of [0, 1]) {
  const fp = BV[bn ? 'bn' : 'bat'][good ? 'g' : 'b'][IDX(mm)];
  eq('ART-BV', ART.printed({ mm, battalion: !!bn, good: !!good }), fp, `${mm}mm bn${bn} good${good}`);
  for (const cont of [0, 1]) for (const fast of [0, 1]) { // Barrage Strength: HE 2xFP / FP ; Continuous FP / FP/2 ; Fast Fire x2
    const z = (cont ? fp : 2 * fp) * (fast ? 2 : 1), s = ART.strength({ mm, battalion: !!bn, good: !!good, fast: !!fast, continuous: !!cont });
    eq('ART-STR', s.zone, z, `zona ${mm} c${cont} f${fast}`); eq('ART-STR', s.adjacent, z / 2, `adj ${mm} c${cont} f${fast}`);
  }
}
// Fast Fire: 122 mm o menor; coste x3 (batería 1, batallón 3)
for (const mm of SZ) eq('ART-FAST', ART.canFast(mm), mm <= 122, `fast ${mm}`);
for (const bn of [0, 1]) for (const fast of [0, 1]) eq('ART-AMMO', ART.ammoCost({ battalion: !!bn, fast: !!fast }), (bn ? 3 : 1) * (fast ? 3 : 1), 'ammo');
// Scatter distancia
for (let d = 1; d <= 6; d++) { const r = ART.scatterDistance(d); if (d <= 3) eq('ART-SCAT', r.hexes, 1, d); else if (d <= 5) eq('ART-SCAT', r.hexes, 2, d); else eq('ART-SCAT', r.opponentChooses, 3, d); }
// Point Fire: 2d6 + mods >= 10 destruye; Fast +1, Bad -1, Move -1, Continuous -1, <=90mm -1
for (let m = 0; m < 16; m++) for (let sum = 2; sum <= 12; sum++) for (const mm of [75, 90, 91, 105]) {
  const f = { fast: m & 1, bad: (m >> 1) & 1, tm: (m >> 2) & 1, cont: (m >> 3) & 1 };
  const mod = f.fast - f.bad - f.tm - f.cont - (mm <= 90 ? 1 : 0);
  eq('ART-PF', ART.pointKill({ fast: !!f.fast, bad: !!f.bad, targetMove: !!f.tm, continuous: !!f.cont, mm }, sum).kill, sum + mod >= 10, `${JSON.stringify(f)} ${mm} ${sum}`);
}
// AT Roll (p.2): bases y modificadores
const ATB = { Open: [9, 10], 'Billiard Table': [9, 10], 'Partly Protective': [8, 9], Protective: [7, 8] };
for (const [t, [a, b]] of Object.entries(ATB)) { let ok = true; try { eq('AT-BASE', AT.base(t, false), a, t); eq('AT-BASE', AT.base(t, true), b, t); } catch (e) { v('AT-BASE', t + ' ' + e.message); } }
for (let m = 0; m < 128; m++) for (let raw = 2; raw <= 12; raw++) {
  const f = { smoke: m & 1, st: (m >> 1) & 1, sup: (m >> 2) & 1, az: (m >> 3) & 1, vis: (m >> 4) & 1, ill: (m >> 5) & 1, road: (m >> 6) & 1 };
  for (const b of [0, 1]) {
    const mod = f.smoke - 3 * f.st - 2 * f.sup - 2 * f.az + (f.vis && !f.ill ? 1 : 0) + f.road + b;
    const r = AT.roll('Open', false, { smoke: !!f.smoke, stackedWithInfantry: !!f.st, firerSuppressed: !!f.sup, artyZone: !!f.az, lowVisibility: !!f.vis, illuminated: !!f.ill, roadMoving: !!f.road, targetBOrP1P2: !!b }, raw);
    eq('AT-ROLL', r.kill, raw + mod >= 9, `${JSON.stringify(f)} b${b} raw${raw}`); eq('AT-ROLL', r.attackerStepLost, raw <= 3, 'raw<=3');
  }
}
console.log(`arty_oracle: ${checks} comprobaciones, ${viol} violaciones`); process.exit(viol ? 1 : 0);
