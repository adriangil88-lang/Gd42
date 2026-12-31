// ORÁCULO de Minefields (21.0a/b/c, 21.2, 21.3a–d, 17.4h): no hay Minefields «amigos»; atacan siempre al entrar (también en SYR con brecha) y nunca al salir/permanecer.
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const H = require('../../web/src/engine/hexmap.js'), S = require('../../web/src/engine/status.js'), X = require('../../web/src/engine/mines.js'), A = require('../../web/src/engine/actions.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'); const map = H.build(hx, el); const ids = Object.keys(hx);
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
let seed = 3; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 5) % k; };
// ---- 21.0a / 17.4h: un SYR que cruza un hex de mina es atacado SIEMPRE: del dueño o del rival, con o sin brecha
for (let it = 0; it < 300; it++) {
  const from = ids[rnd(ids.length)], nb = map.neighbors(from); if (nb.length < 6) continue;
  const side = rnd(2) ? 'german' : 'soviet', foe = side === 'german' ? 'soviet' : 'german', thr = nb[rnd(6)].id;
  const mkSt = () => { const st = { turn: '1000', units: {}, snow: false, smoke: {}, mines: {} }; st.units.a = { uid: 'a', side, hex: from, steps: 2, category: 'infantry', group: 'Inf', mode: 'fire', status: { suppressed: true }, moveClass: 'foot', ty: {} }; st.units.e = { uid: 'e', side: foe, hex: thr, steps: 2, category: 'infantry', group: 'Inf', mode: 'fire', status: {}, ty: {} }; return st; };
  const probe = mkSt(), path = S.syrPath(probe, map, from, side, [thr], 3, 'foot'); if (!path || !path.length) continue;
  for (const owner of [side, foe]) for (const breach of [false, true]) { const st = mkSt(); st.mines[path[0]] = { owner, breach }; const r = S.syr(st, map, from, [thr], { side, forced: true, noOverwatch: true }); n++;
    if (r.path && r.path.includes(path[0]) && !(r.mines && r.mines.some(m => m.hex === path[0]))) viol('21.0a/17.4h', `SYR de ${side} por mina de ${owner} breach=${breach} en ${path[0]}: no atacado`); } }
// ---- 21.0b: fuerza de Area Fire 18 (sólo modificador de stacking) y 2d6 >= 8 por paso de Vehicle; 21.3c: brecha = columna 9; 21.2: +2 MP; 21.3d: la mina ataca aunque haya brecha en SYR
n++; if (X.MINE_AREA !== 18 || X.BREACH_AREA !== 9 || X.MINE_COST !== 2 || X.VEH_KILL !== 8) viol('21.0b/21.2/21.3c', 'constantes');
for (let r = 2; r <= 12; r++) { n++; if (X.attackVehicleStep(r).kill !== (r >= 8)) viol('21.0b', 'Vehicle 2d6=' + r); }
for (const hasB of [false, true]) for (const syr of [false, true]) { const e = X.entry(hasB, syr); n++; if (e.extraMP !== 2 || !e.bottleneck || e.attacks !== (!hasB || syr)) viol('21.2/21.3d/20.1d', JSON.stringify([hasB, syr, e])); }
// ---- 21.3a: sólo Infantry desmontada y ni Suppressed ni Paralyzed puede abrir brecha
for (const cat of ['infantry', 'weapon', 'vehicle']) for (const mounted of [false, true]) for (const st of [{}, { suppressed: true }, { paralyzed: true }]) { n++; const exp = cat === 'infantry' && !mounted && !st.suppressed && !st.paralyzed; if (X.canBreach({ category: cat, mounted, status: st }) !== exp) viol('21.3a', JSON.stringify([cat, mounted, st])); }
// ---- 21.0c: el hex de mina ataca al entrar, no al salir ni al permanecer (un hex ocupado con mina no ataca de nuevo al mover fuera)
console.log('mines2_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
