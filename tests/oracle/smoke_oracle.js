// Oráculo independiente del Humo (TCS 19.0). Modelo de referencia con una LISTA de marcadores por hex (19.1a: "any number of Smoke markers
// can be in one hex"), operaciones aleatorias, y comparación con GDSmoke del motor (hasSmoke, entryCost, cleanup, startActionPhase, place).
const X = require('../../web/src/engine/smoke.js');
let viol = 0, checks = 0; const v = (id, m) => { viol++; if (viol < 30) console.log('VIOLACIÓN', id, m); };
// mapa de rejilla: hex "c.r" con vecinos axiales (la forma exacta da igual, sólo importa la adyacencia simétrica)
const N = 6, id = (c, r) => `${c}.${r}`, nb = (c, r) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]].map(([a, b]) => [c + a, r + b]).filter(([x, y]) => x >= 0 && y >= 0 && x < N && y < N);
const map = { neighbors: h => { const [c, r] = h.split('.').map(Number); return nb(c, r).map(([x, y]) => ({ id: id(x, y) })); } };
let seed = 12345; const rnd = n => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
for (let game = 0; game < 400; game++) {
  const st = { turn: 'x' }, M = {};   // M[hex] = [{kind, level, owner}]
  const all = []; for (let c = 0; c < N; c++) for (let r = 0; r < N; r++) all.push(id(c, r));
  for (let step = 0; step < 60; step++) {
    const op = rnd(6), h = all[rnd(all.length)], side = rnd(2) ? 'german' : 'soviet';
    if (op <= 1) { // marcador de Mortar/IG (19.3c) o de Barrage nivel 2 (19.3a)
      const kind = op ? 'barrage' : 'normal'; X.place(st, h, kind, side, 'clear', kind === 'barrage' ? 2 : 1); (M[h] = M[h] || []).push({ kind, level: kind === 'barrage' ? 2 : 1, owner: side });
    } else if (op === 2) { // Clean Up: quita barrage nivel 1, baja nivel 2 a 1
      X.cleanup(st); for (const k of Object.keys(M)) M[k] = M[k].filter(m => !(m.kind === 'barrage' && m.level === 1)).map(m => m.kind === 'barrage' ? { ...m, level: 1 } : m);
    } else if (op === 3) { // inicio de la Action Phase: cada jugador quita SU humo de Mortar/IG
      X.startActionPhase(st, side); for (const k of Object.keys(M)) M[k] = M[k].filter(m => !(m.kind === 'normal' && m.owner === side));
    } else if (op === 4) { // agua: no se pone (19.1b)
      const before = JSON.stringify(st.smoke || {}); const ok = X.place(st, h, 'normal', side, 'water', 1); if (ok !== false || JSON.stringify(st.smoke || {}) !== before) v('SMOKE-19.1b', 'se colocó humo en agua'); checks++;
    }
    // comparación completa
    for (const x of all) {
      const mk = M[x] || [], adjBar = nb(...x.split('.').map(Number)).some(([a, b]) => (M[id(a, b)] || []).some(m => m.kind === 'barrage'));
      const exp = mk.length > 0 || adjBar; checks += 2;
      if (X.hasSmoke(st, x, map) !== exp) v('SMOKE-19.1a/19.3b', `${x}: motor=${X.hasSmoke(st, x, map)} esperado=${exp} marcadores=${JSON.stringify(mk)} adjBarrage=${adjBar}`);
      if (X.entryCost(st, x, map) !== (exp ? 1 : 0)) v('SMOKE-19.1c', `${x}: coste +${X.entryCost(st, x, map)} esperado +${exp ? 1 : 0}`);
    }
  }
}
console.log(`smoke_oracle: ${checks} comprobaciones, ${viol} violaciones`); process.exit(viol ? 1 : 0);
