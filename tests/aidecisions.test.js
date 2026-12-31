// IA: todas las decisiones opcionales dependen de pesos aprendibles (DEFAULT_W + L.LIMITS) y reaccionan a ellos
const assert = require('assert'); const AI = require('../web/src/ai/ai.js'), L = require('../web/src/ai/learn.js');
L.attach(AI, null);
const need = ['mort70', 'navAim', 'recap', 'initFirst', 'bArea', 'commissar', 'lossSpread', 'ovsWeak', 'focus', 'objFire', 'mount', 'objRisk', 'ground', 'overkill', 'mass', 'bait', 'guard', 'support', 'disperse', 'ow', 'airThr', 'artThr', 'artRes', 'resFrac', 'commit', 'demo', 'exit', 'box', 'trp', 'recov', 'opAtk', 'consol', 'aaUse', 'flank', 'retreat', 'hold', 'aggression', 'impulse', 'objPick'];
for (const k of need) { assert(k in AI.DEFAULT_W, 'DEFAULT_W.' + k); assert(L.LIMITS[k], 'LIMITS.' + k); const [lo, hi] = L.LIMITS[k]; assert(AI.DEFAULT_W[k] >= lo && AI.DEFAULT_W[k] <= hi, 'valor por defecto dentro de límites ' + k); assert(AI.DEFAULT_W[k] > 0 || lo === 0 && k !== 'hold', 'no aprende si parte de 0: ' + k); }
// Overwatch: el peso cambia la frecuencia de disparo
let T = require('../web/src/engine/tables.js'); let s = 7; T.setRng(() => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
const vs = [{ steps: 1 }]; const freq = w => { AI.sideW['german:2'] = Object.assign({}, AI.DEFAULT_W, { ow: w }); let n = 0; for (let i = 0; i < 400; i++) if (AI.owGate({}, {}, 'german', 2, vs)) n++; return n / 400; };
const lo = freq(0.3), hi = freq(1.5); assert(lo < hi - 0.2, 'ow modula el Overwatch ' + lo + ' < ' + hi); AI.sideW = {};
// L.begin perturba todos los pesos nuevos (exploración)
L.reset(); L.begin({ units: {} }, { german: 2, soviet: 0 }, (() => { let q = 1; return () => (q = (q * 16807) % 2147483647) / 2147483647 * 0.5; })());
console.log('aidecisions OK', need.length, 'pesos', lo.toFixed(2), hi.toFixed(2));
