// Oráculo BR (IA entrenada): pesos de BR entrenados por bando, dentro de los límites del aprendizaje, distintos de los de GD'42 y de DEFAULT_W; el aprendizaje usa un almacén POR JUEGO.
const fs = require('fs'), vm = require('vm'), path = require('path'); const root = path.join(__dirname, '..', '..');
let n = 0, bad = 0; const chk = (w, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; console.log('VIOLACIÓN', w, 'motor', JSON.stringify(g), 'esperado', JSON.stringify(e)); } };
const AI = require(root + '/web/src/ai/ai.js'), L = require(root + '/web/src/ai/learn.js');
const W = JSON.parse(fs.readFileSync(root + '/web/assets/games/br/ai_weights.json', 'utf8'));
chk('pesos con bandos german y soviet', Object.keys(W.sides || {}).sort(), ['german', 'soviet']);
chk('≥ 100 partidas de entrenamiento BR', W.games >= 100, true);
for (const sd of ['german', 'soviet']) { const w = W.sides[sd]; chk(sd + ': claves = las del aprendizaje', Object.keys(w).sort(), Object.keys(AI.DEFAULT_W).sort());
  chk(sd + ': todos dentro de LIMITS', Object.keys(w).filter(k => L.LIMITS[k] && (w[k] < L.LIMITS[k][0] - 1e-9 || w[k] > L.LIMITS[k][1] + 1e-9)), []);
  chk(sd + ': mort70/navAim/recap entrenados (≠ DEFAULT_W)', ['mort70', 'navAim', 'recap'].map(k => w[k] !== AI.DEFAULT_W[k]), [true, true, true]);
  chk(sd + ': partidas del bando ≥ 100', W.meta[sd].partidas >= 100, true); }
const gd = JSON.parse(fs.readFileSync(root + '/web/assets/ai_weights.json', 'utf8')); chk('BR ya no usa los pesos de GD\'42 (escenarios 4.x)', JSON.stringify(W.weights) !== JSON.stringify(gd.weights), true);
// carga: AI.W nivel 3 devuelve los pesos por bando; nivel 2 sigue DEFAULT_W
AI.loadWeights(W); chk('AI.W(3,german) = sides.german', AI.W(3, 'german').mort70, Object.assign({}, AI.DEFAULT_W, W.sides.german).mort70); chk('AI.W(3,soviet) = sides.soviet', AI.W(3, 'soviet').navAim, Object.assign({}, AI.DEFAULT_W, W.sides.soviet).navAim); chk('AI.W(2,german) = DEFAULT_W', AI.W(2, 'german').mort70, AI.DEFAULT_W.mort70);
AI.loadWeights(gd); chk('GD\'42 sin «sides»: ambos bandos usan weights', AI.W(3, 'german').advance === AI.W(3, 'soviet').advance, true);
// almacén de aprendizaje por juego (vm con __gameId)
const key = id => { const ctx = { self: {}, __gameId: id, module: undefined }; ctx.self = ctx; vm.createContext(ctx); vm.runInContext(fs.readFileSync(root + '/web/src/ai/learn.js', 'utf8'), ctx); ctx.GDLearn.attach({ DEFAULT_W: {}, weights: {} }, null); return ctx.GDLearn.KEY; };
chk('clave de aprendizaje gd42 (compatibilidad)', key('gd42'), 'gd42_ai_learn_v1'); chk('clave br', key('br'), 'gd42_ai_learn_v1_br'); chk('clave cc', key('cc'), 'gd42_ai_learn_v1_cc');
console.log('LEDGER AI: «entrenada» = autoaprendizaje (1+1)-ES sobre 5.2, 5.3 y 5.4 (5.5 dura ≈ 9 min por partida y no se entrenó); el japonés pierde todas las partidas (resultado histórico), así que sus pesos optimizan daño/progreso; no hay un rival externo con el que medir la fuerza absoluta.');
console.log('br_ai_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
