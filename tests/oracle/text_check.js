// Verifica que cada frase citada por los oráculos aparece literalmente en el reglamento (normalizando saltos de línea y columnas).
const { execSync } = require('child_process'), path = require('path'), assert = require('assert');
const pdf = path.join(__dirname, '../../web/assets/pdf/TCS_4.02_Reglas.pdf');
const txt = execSync('pdftotext "' + pdf + '" -', { maxBuffer: 1 << 28 }).toString().replace(/\s+/g, ' ');
let n = 0; for (const mod of ['./area_oracle.js', './morale_oracle.js']) { const R = require(mod).RULES; for (const [id, s] of Object.entries(R)) { assert(txt.includes(s.replace(/\s+/g, ' ')), 'frase no encontrada en el PDF para ' + id + ': ' + s); n++; } }
console.log('text_check OK', n, 'frases verificadas contra el PDF');
