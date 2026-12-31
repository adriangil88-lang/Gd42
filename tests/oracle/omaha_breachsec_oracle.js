// Omaha: hallazgo negativo de los círculos amarillos (Breach Security Hexes): recalcula desde la imagen y exige idéntico resultado.
const cp = require('child_process'), fs = require('fs'), D = __dirname + '/../../data_games/omaha/';
let n = 0, bad = 0; const chk = (w, c) => { n++; if (!c) { bad++; console.log('VIOLACIÓN', w); } };
const saved = JSON.parse(fs.readFileSync(D + 'breach_security.json', 'utf8'));
const tmp = fs.readFileSync(D + 'breach_security.json', 'utf8');
cp.execSync('python3 ' + __dirname + '/../../tools/tcs_games/omh_breachsec.py', { stdio: 'pipe' });
const again = fs.readFileSync(D + 'breach_security.json', 'utf8'); chk('recalculado idéntico', again === tmp);
chk('0 círculos amarillos con el umbral vivo y con el suave', saved.amarillo_vivo.candidatos_circulo.length === 0 && saved.amarillo_suave.candidatos_circulo.length === 0);
chk('las barras de sector se detectan (~94 trozos; control positivo del detector amarillo)', saved.amarillo_vivo.barras_de_sector >= 80 && saved.amarillo_vivo.barras_de_sector <= 110);
// Conteo independiente (otro umbral HSV de OpenCV, componentes >=300 px): las barras de sector son 85–110 (el número exacto depende del umbral; LEDGER BS2)
{ const o = cp.execSync(`python3 -c "import cv2,numpy as np;im=cv2.imread('/home/claude/games_src/omaha/images/Map-Omaha.png');h=cv2.cvtColor(im,cv2.COLOR_BGR2HSV);m=cv2.inRange(h,(22,150,150),(34,255,255));n,l,s,c=cv2.connectedComponentsWithStats(m,connectivity=8);print(int((s[1:,4]>=300).sum()))"`, { maxBuffer: 1 << 20 }).toString().trim(); chk('conteo independiente de barras amarillas en [85,110]: ' + o, +o >= 85 && +o <= 110); }
const Br = require('../../web/src/engine/omh_breach.js');
chk('motor: sin círculos localizados la condición 2 queda sin resolver y la brecha NO se abre', !Br.canOpenBreach({ pbInRangeLOS: 0, securityHexesOccupied: [], usTankDist: 1, germanMinDist: 9 }).ok);
const txt = cp.execSync('pdftotext /home/claude/games_src/pdf/0ec161c9-OMH_Rules.pdf -', { maxBuffer: 1 << 26 }).toString().replace(/\s+/g, ' ');
chk('texto OMH 2.5a: «marked on the map (with yellow circles)»', txt.includes('marked on the map (with yellow circles)'));
console.log('LEDGER BS: el mapa del módulo no trae los círculos amarillos que cita OMH 2.5a; mientras falten, ninguna brecha puede abrirse en el motor. Opciones a decidir con el usuario/libro impreso: (a) que él indique los hexes de seguridad de cada brecha, (b) inferirlos (hexes adyacentes a cada hueco), lo cual sería interpretación.');
console.log('omaha_breachsec_oracle:', n, 'comprobaciones,', bad, 'violaciones'); process.exit(bad ? 1 : 0);
