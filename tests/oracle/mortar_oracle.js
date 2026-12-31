// ORÁCULO de observadores de Mortar (TCS 24.3a/24.3e): mismo escalón superior; Suppressed/Paralyzed no observan; el Mode no importa. Geometría trivial (todo adyacente al objetivo, de día).
require('../../web/src/engine/tables.js').load(require('../../web/assets/tables.json'));
const H = require('../../web/src/engine/hexmap.js'), A = require('../../web/src/engine/actions.js');
const hx = require('../../web/assets/hexes.json'), el = require('../../web/assets/elev.json'), map = H.build(hx, el), ids = Object.keys(hx);
let n = 0, bad = 0; const viol = (r, m) => { bad++; if (bad < 20) console.log('VIOL', r, m); };
let seed = 8; const rnd = k => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 5) % k; };
const forms = ['GD/I/1 Co', 'GD/I/2 Co', 'GD/II/1 Co', 'GD/I/Mtr', 'GD/I/1 Co/Mtr'];
let done = 0;
for (let it = 0; it < 4000 && done < 600; it++) {
  const tgt = ids[rnd(ids.length)], nb = map.neighbors(tgt).filter(x => !['woods', 'buildings', 'village'].includes(map.terrain(x.id))); if (nb.length < 1) continue;
  const base = nb[rnd(nb.length)].id; if (['woods', 'buildings', 'village'].includes(map.terrain(tgt))) { /* el objetivo puede ser cualquiera adyacente */ }
  const st = { turn: '1000', snow: false, units: {}, smoke: {} }, fm = forms[rnd(forms.length)];
  const m = { uid: 'm', side: 'german', hex: base, steps: 2, category: 'weapon', group: 'Mtr', mode: 'fire', status: {}, formation: fm, ty: {} }; st.units.m = m;
  const k = 1 + rnd(6); for (let i = 0; i < k; i++) st.units['o' + i] = { uid: 'o' + i, side: rnd(5) ? 'german' : 'soviet', hex: base, steps: 1 + rnd(2), category: rnd(2) ? 'infantry' : 'weapon', group: rnd(3) ? 'Inf' : 'Mtr', mode: rnd(2) ? 'fire' : 'move', status: rnd(3) ? {} : (rnd(2) ? { suppressed: true } : { paralyzed: true }), formation: forms[rnd(forms.length)], ty: {} };
  const got = A.mortarObservers(st, map, m, tgt).map(u => u.uid).sort(), pre = fm.split('/').slice(0, /Mtr$/.test(fm.split('/').pop()) && fm.split('/').length > 1 ? -1 : undefined).join('/');   // escalón superior: se quita el último nivel «Mtr»
  const exp = Object.values(st.units).filter(o => o.side === 'german' && !o.status.suppressed && !o.status.paralyzed && String(o.formation).startsWith(pre)).map(o => o.uid).sort();
  // sólo comparamos si el objetivo es visible y con LOS desde la base (adyacente): si ninguno lo es, el motor devuelve vacío
  const seen = A.canSee(st, map, base, tgt) && A.los(base, tgt, map, {}).clear; n++; done++;
  if (JSON.stringify(got) !== JSON.stringify(seen ? exp : [])) viol('24.3a', `formación ${fm} objetivo ${tgt} base ${base} motor [${got}] esperado [${seen ? exp : []}]`); }
console.log('mortar_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
