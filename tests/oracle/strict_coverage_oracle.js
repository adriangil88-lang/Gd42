// ORÁCULO DE COBERTURA ESTRICTA (Ronda 66, ampliado en la Ronda 67): una regla cuenta como cubierta sólo si su ID aparece en un fichero de tests/ (no en el motor, la UI ni RULESAUDIT.md).
// Se expanden las citas compactas («18.5a/b/c/d», «18.10a-c», «6.5a, b»). Lista blanca VACÍA tras la Ronda 67: toda regla de la matriz tiene al menos un test que la cita
// (los encabezados y las reglas de papel/opcionales están citadas en sentence8_oracle.js con una comprobación tipada de lo que el motor hace o no hace).
// Límite conocido: un ID idéntico en TCS y GD'42 se considera citado si aparece una vez (la matriz no distingue el prefijo en el texto de los tests).
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '../..');
const M = JSON.parse(fs.readFileSync(path.join(root, 'tools/rules_matrix.json'), 'utf8'));
let T = ''; const w = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) w(p); else if (/\.js$/.test(f) && f !== 'strict_coverage_oracle.js') T += fs.readFileSync(p, 'utf8') + '\n'; } }; w(path.join(root, 'tests'));
const ids = new Set();
for (const m of T.matchAll(/(?<![\d.])(\d+\.\d+)([a-z])?((?:\s*[\/,\-–]\s*[a-z](?![a-z]))*)/g)) { ids.add(m[1]); if (m[2]) { ids.add(m[1] + m[2]); let prev = m[2]; for (const x of (m[3] || '').matchAll(/([\/,\-–])\s*([a-z])/g)) { if (x[1] === '-' || x[1] === '–') { for (let c = prev.charCodeAt(0) + 1; c <= x[2].charCodeAt(0); c++) ids.add(m[1] + String.fromCharCode(c)); } else ids.add(m[1] + x[2]); prev = x[2]; } } }
let n = 0, bad = 0; const viol = m => { bad++; console.log('VIOL', m); };
for (const k of Object.keys(M)) { n++; const [sys, id] = k.split(' '); if (!ids.has(id)) viol('regla sin cita en tests/: ' + k);
  /* por sistema: una regla GD'42 exige una cita con prefijo GD'42 (a ≤40 caracteres); una TCS no puede depender sólo de un prefijo GD'42 */
  if (sys === 'GD42' && !new RegExp("GD['’]?42[^\\n]{0,40}?(?<![\\d.])" + id.replace('.', '\\.') + '(?![\\d])').test(T)) viol("regla GD'42 sin cita con prefijo GD'42: " + k); }
/* encabezados X.0: deben tener subreglas en la matriz y todas citadas (la cobertura del encabezado = la de sus hijas) */
for (const k of Object.keys(M).filter(k => /^TCS \d+\.0$/.test(k))) { n++; const major = k.split(' ')[1].split('.')[0]; const kids = Object.keys(M).filter(q => q.startsWith('TCS ' + major + '.') && q !== k); if (!kids.every(q => ids.has(q.split(' ')[1]))) viol('encabezado sin subreglas citadas: ' + k); }
/* límites NO demostrables con las fuentes: registro tipado y explícito (si cambia, hay que revisarlo a propósito) */
const UNPROVABLE = { '8.2b hex a hex': 'cinco intentos independientes (contornos, tinte, regiones, cotas impresas, sensibilidad) no discriminan mejor que el azar: los mapas del vmod/PDF son rásteres sin alturas por hex; el dato por hex es el único disponible', 'norte/sur del río: convención': 'el Luchessa son 23 tramos con huecos; se prueba con los marcadores del autor (river_marker_oracle) y con sentence7 3.7, no con una curva cerrada', 'modo red: decisiones del rival': 'el transporte WebRTC entre DOS clientes reales SÍ se prueba (net_oracle); lo no demostrable es que el motor síncrono no puede esperar una decisión remota: 10 ganchos usan valor por defecto en red (lista fijada en net_oracle)', 'ergonomía': 'comodidad de popups con una persona real (los popups sí se prueban en ui_popups_oracle/ui_human_oracle)', '8.1h dibujo vectorial del bosque': 'trees.json es una máscara por celdas de 6 px contrastada con un re-extracción independiente a resolución completa (forest_oracle); el vector original del autor no está en el vmod' };
n++; if (Object.keys(UNPROVABLE).length !== 5) viol('registro UNPROVABLE modificado: revisar a propósito');
console.log('strict_coverage_oracle: ' + n + ' reglas; comprobaciones ' + n + ', ' + bad + ' violaciones');
process.exit(bad ? 1 : 0);
