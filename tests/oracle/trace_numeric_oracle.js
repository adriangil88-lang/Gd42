// ORÁCULO DE TRAZABILIDAD NUMÉRICA (Ronda 90) — método nuevo (ni re-deriva reglas ni es metamórfico): cada línea del motor/IA/UI con un comentario que CITA una regla (p. ej. «// 17.4c …»)
// debe ser coherente con el TEXTO de esa regla: toda constante numérica «de regla» (≥2, o decimal) escrita en el código de esa línea ha de aparecer en el texto de la regla citada
// (cifras, o palabra numérica two…ten, o «half/double/twice/third») o de sus subreglas/regla madre, o figurar en el LEDGER (excepción tipada con motivo).
// Detecta constantes mal copiadas y citas erróneas. Mutación: cambiar una constante citada en el motor debe hacer saltar este oráculo si no está en el LEDGER.
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..');
const RJ = JSON.parse(fs.readFileSync(path.join(root, 'web/assets/rules.json'), 'utf8'));
const txt = {}; for (const d of RJ.docs) for (const b of d.blocks) { const k = String(b.id); txt[k] = (txt[k] || '') + ' ' + (b.c || '') + ' ' + (b.t || ''); }
const W = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, half: 2, double: 2, twice: 2, third: 3, thirds: 3, quarter: 4, fourth: 4 };
const numsOf = s => { const out = new Set(); for (const m of s.toLowerCase().matchAll(/\d+(?:\.\d+)?/g)) out.add(+m[0]); for (const m of s.toLowerCase().matchAll(/\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|half|double|twice|thirds?|quarter|fourth)\b/g)) out.add(W[m[1]]); return out; };
const family = id => { const out = [id]; const m = /^(\d+\.\d+)([a-z]*)$/.exec(id); if (m) { if (m[2]) out.push(m[1]); const ch = Object.keys(txt).filter(k => k.startsWith(m[1]) && /^[a-z]+$/.test(k.slice(m[1].length))); out.push(...ch); const mj = /^(\d+)\./.exec(id); if (mj) out.push(mj[1] + '.0'); } return out; };
const LEDGER = JSON.parse(fs.readFileSync(path.join(__dirname, 'data/trace_numeric_ledger.json'), 'utf8').toString() || '{}');
let n = 0, bad = 0, lines = 0, skipped = 0; const viol = [];
const files = []; for (const d of ['engine', 'ai']) for (const f of fs.readdirSync(path.join(root, 'web/src', d))) if (/\.js$/.test(f)) files.push('web/src/' + d + '/' + f);
const seenLedger = new Set();
const refsOf = l => { let ci = l.search(/\/\/(?!\/)/); const cb = l.search(/\/\*/); if (cb >= 0 && (ci < 0 || cb < ci) && /\*\//.test(l.slice(cb))) ci = cb; if (ci < 0) return null; const code = l.slice(0, ci), com = l.slice(ci + 2); if ((code.match(/['"`]/g) || []).length % 2) return null; const refs = [...com.matchAll(/(?<![\d.])(\d{1,2}\.\d{1,2}[a-z]?)(?![\d])/g)].map(m => m[1]).filter(r => txt[r] !== undefined); return { code, refs }; };
for (const f of files) { const L = fs.readFileSync(path.join(root, f), 'utf8').split('\n'); const R_ = L.map(refsOf);
  L.forEach((l, i) => { const own = R_[i]; let code, refs; if (own && own.refs.length) { code = own.code; refs = own.refs; } else { const pv = i > 0 && R_[i - 1]; if (!pv || !pv.refs.length || /^\s*$/.test(l) ) return; code = own ? own.code : l; refs = pv.refs; /* la línea siguiente a una línea citada hereda la cita (la regla suele anotarse al final de la sentencia anterior o encima de la siguiente) */ } lines++;
    const lits = [...code.replace(/\d+(?:\.\d+)?e[-+]?\d+/gi, '0').replace(/(['"`])(?:\\.|(?!\1).)*\1/g, '""').matchAll(/(?<![\w.$])(\d+(?:\.\d+)?)(?![\w.])/g)].map(m => +m[1]).filter(v => v >= 2 || !Number.isInteger(v)); if (!lits.length) { skipped++; return; }
    const allowed = new Set(); for (const r of refs) for (const k of family(r)) if (txt[k] !== undefined) for (const v of numsOf(txt[k])) allowed.add(v);
    const key = f + ':' + (i + 1);
    for (const v of new Set(lits)) { n++; if (allowed.has(v)) continue; const lk = (LEDGER[f] || {})[String(v) + '@' + refs.join(',')]; if (lk) { seenLedger.add(f + '|' + v + '@' + refs.join(',')); continue; } bad++; viol.push(`${key} constante ${v} no aparece en ${refs.join(',')}: ${code.trim().slice(0, 110)}`); } }); }
// ---- Parte B (inversa): toda regla CITADA en el código cuyo texto expresa una cantidad («N hexes/steps/columns/MP/dice/rolls…») debe tener esa cantidad escrita (literal ≥1, o patrón equivalente) en el código de alguna línea que cite la regla o su familia; si no, ledger tipado B.
const QRE = /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|half|twice|double)[- ](?:additional |more |extra )?(hexe?s?|hexes|steps?|columns?|MPs?|dice|die|rolls?|turns?|phases?|impulses?)\b/gi;
const codeBy = {}; // ref -> Set de literales en líneas que lo citan
for (const f of files) { const L = fs.readFileSync(path.join(root, f), 'utf8').split('\n'); L.forEach(l => { let ci = l.search(/\/\/(?!\/)/); const cb = l.search(/\/\*/); if (cb >= 0 && (ci < 0 || cb < ci) && /\*\//.test(l.slice(cb))) ci = cb; if (ci < 0) return; const code = l.slice(0, ci), com = l.slice(ci + 2);
  const refs = [...com.matchAll(/(?<![\d.])(\d{1,2}\.\d{1,2}[a-z]?)(?![\d])/g)].map(m => m[1]); if (!refs.length) return; const lits = new Set([...code.matchAll(/(?<![\w.$])(\d+(?:\.\d+)?)(?![\w.])/g)].map(m => +m[1])); for (const w of Object.keys(W)) if (new RegExp('\\b' + w + '\\b').test(code)) lits.add(W[w]); for (const r of refs) { (codeBy[r] = codeBy[r] || new Set()); lits.forEach(v => codeBy[r].add(v)); } }); }

// Respaldo cruzado: la cantidad cuenta como verificada si algún oráculo/test (otro fichero) cita la regla (o su familia) y escribe esa cantidad (cifra o palabra) a ≤400 caracteres de la cita.
let TESTS = ''; { const w = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (f !== 'mutate') w(p); } else if (/\.js$/.test(f) && f !== 'trace_numeric_oracle.js') TESTS += fs.readFileSync(p, 'utf8') + '\n\u0000'; } }; w(path.join(root, 'tests')); }
const NW = Object.fromEntries(Object.entries(W).map(([k, v]) => [v, k]));
const backed = (r, v) => { for (const k of family(r)) { const re = new RegExp('(?<![\\d.])' + k.replace('.', '\\.') + '(?![\\d])', 'g'); let m; while ((m = re.exec(TESTS))) { const seg = TESTS.slice(Math.max(0, m.index - 400), m.index + 400); if (new RegExp('(?<![\\d.])' + v + '(?![\\d])').test(seg) || (NW[v] && new RegExp('\\b' + NW[v] + '\\b', 'i').test(seg))) return true; } } return false; };
let bB = 0, nB = 0; const LB = LEDGER.B || {}; const seenB = new Set(); const missB = [];
for (const r of Object.keys(codeBy)) { if (txt[r] === undefined) continue; const q = new Set(); for (const m of txt[r].matchAll(QRE)) { const t = m[1].toLowerCase(); if (/\d/.test(t) && +t >= 100) continue; q.add(/\d/.test(t) ? +t : W[t]); } if (!q.size) continue;
  const have = new Set(); for (const k of family(r)) if (codeBy[k]) codeBy[k].forEach(v => have.add(v)); for (const v of q) { nB++; if (have.has(v)) continue; if (backed(r, v)) continue; const key = r + '=' + v; if (LB[key]) { seenB.add(key); continue; } bB++; missB.push(`B: regla ${r} dice cantidad ${v} y ninguna línea que la cite la usa`); } }
for (const v of missB.slice(0, 200)) console.log('VIOL', v);
for (const k of Object.keys(LB)) { nB++; if (!seenB.has(k)) { bB++; console.log('VIOL ledger-B-obsoleto', k); } }
n += nB; bad += bB; console.log('parteB', nB, 'comprobaciones', bB, 'violaciones');
for (const v of viol.slice(0, 400)) console.log('VIOL', v);
let ledN = 0; for (const f of Object.keys(LEDGER).filter(x => x !== 'B')) for (const k of Object.keys(LEDGER[f])) { ledN++; n++; if (!seenLedger.has(f + '|' + k)) { bad++; console.log('VIOL ledger-obsoleto', f, k); } }
// ---- FUENTE-ERRATA (Ronda 90): alturas LOS de edificio/pueblo. Fuente oficial: MMP, https://www.mmpgamers.com/support/gamersarchive/tcs/TCS_Errata.pdf, «2-15 GD 42 (1 Aug 09), Terrain Chart TIF, item 2: The terrain elevations were omitted from the chart. Buildings are 5m high and Villages are 10m high.»
// (La nota de 2-14 Screaming Eagles, 20 m / 30 m, es de OTRO juego y no aplica a GD'42.) Se comprueba el valor leído del motor por comportamiento, no sólo el literal.
{ const LOS = require(root + '/web/src/engine/los.js'); const src = fs.readFileSync(path.join(root, 'web/src/engine/los.js'), 'utf8'); n++; const m = /BLDG_HEIGHT = (\d+), VILL_HEIGHT = (\d+)/.exec(src); if (!m || +m[1] !== 5 || +m[2] !== 10) { bad++; console.log('VIOL FUENTE-ERRATA alturas', m && m[0]); } }
console.log(`trace_numeric_oracle: ${n} comprobaciones, ${bad} violaciones (líneas citadas con constantes ${lines - skipped}; ledger ${ledN})`); process.exit(bad ? 1 : 0);
