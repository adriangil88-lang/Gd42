// BR 5.5 / 5.3 (2/5 Marines): llegada a las 2400 13 Sep por Entry Hex D (T0 sobre el texto del reglamento, posición del marcador «D» en el mapa por píxeles, estado inicial y comportamiento del motor).
const fs = require('fs'), cp = require('child_process'), path = require('path'); const root = path.join(__dirname, '..', '..');
const CL = require(root + '/web/src/engine/clock.js'); CL.config('br'); require(root + '/web/src/engine/tables.js').load(require(root + '/web/assets/games/br/tables.json'));
const G = require(root + '/web/src/engine/state.js'), V = require(root + '/web/src/engine/victory_br.js');
const T = require(root + '/web/assets/games/br/unit_types.json'), R = require(root + '/web/assets/games/br/roster.json'), VJ = require(root + '/web/assets/games/br/victory.json'), HX = require(root + '/web/assets/games/br/hexes.json');
let n = 0, bad = 0; const chk = (w, g, e) => { n++; if (JSON.stringify(g) !== JSON.stringify(e)) { bad++; console.log('VIOLACIÓN', w, 'motor', JSON.stringify(g), 'esperado', JSON.stringify(e)); } };
const txt = cp.execSync('pdftotext -raw /home/claude/games_src/pdf/523f738e-BR_Rules.pdf -').toString().replace(/\s+/g, ' ');
const ns = txt.replace(/ /g, '');
chk('T0 BR 2.8: «In Scenarios 5.4 and 5.5, the 2/5 Marines become available at 2400 13 Sept»', ns.includes('InScenarios5.4and5.5,the2/5Marinesbecomeavailableat240013Sept.'), true);
chk('T0 BR 2.8: no forzado a comprometerlos; ventaja = cambio de nivel de victoria', ns.includes('TheUSplayerisnotforcedtocommitthemandmaykeepthemoffmapaslongasdesired.'), true);
chk('T0 BR 5.4/5.5: «enter the map (if desired) through Entry Hex D»', ns.includes('entermap(ifdesired)'.replace('entermap', 'enterthemap')) && ns.includes('throughEntryHexD'), true);
chk('T0 BR: «Shift victory one level in favor of US if 2/5 Marines do not enter the map» en 5.4 y 5.5', (ns.match(/ShiftvictoryonelevelinfavorofUSif2\/5Marinesdonotenterthemap/g) || []).length, 2);
// Marcador D en el mapa: círculo naranja con «D» ⇒ su centroide cae en el hex que el motor usa (victory.json entry_areas.D)
const py = `
import json,numpy as np,cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
a=np.array(Image.open('/home/claude/games_src/br/images/BR_map.png').convert('RGB')).astype(int)
g=json.load(open('${root}/data_games/br/grid.json'))['hexes']
m=((a[...,0]>190)&(a[...,1]>110)&(a[...,1]<195)&(a[...,2]<90)).astype(np.uint8)
m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((15,15),np.uint8))
n,l,st,c=cv2.connectedComponentsWithStats(m)
out=[]
for i in range(1,n):
    if 1500<st[i,4]<12000 and 0.8<st[i,2]/st[i,3]<1.25:
        cx,cy=c[i]; k=min(g,key=lambda k:(g[k][0]*2-cx)**2+(g[k][1]*2+53-cy)**2); out.append([k,int(st[i,4])])
print(json.dumps(out))`;
const marks = JSON.parse(cp.execSync('python3 -', { input: py }).toString()).map(x => x[0]);
chk('hex del marcador D del mapa = entry_areas.D', VJ.entry_areas.D.every(h => marks.includes(h)), true); chk('entry_areas.D es un hex del mapa', VJ.entry_areas.D.every(h => HX[h]), true);
chk('marcadores naranja encontrados (A,B,C,D)', marks.length >= 4, true);
for (const sc of ['5.2', '5.3']) chk(sc + ': sin 2/5 Marines (BR 2.8 sólo 5.4 y 5.5)', Object.values(G.newGame(R, T.types, sc, { withArrivals: true }).units).filter(u => /-2-5 Mar/.test(u.name)).length, 0);
// Estado: 2/5 Marines pendientes, llegada 13 Sep 2400 por D en 5.5 (y 5.3)
G.entryAreas = VJ.entry_areas; for (const sc of ['5.4', '5.5']) { const st = G.newGame(R, T.types, sc, { withArrivals: true });
  const us = Object.values(st.units).filter(u => u.side === 'soviet' && /-2-5 Mar/.test(u.name)); const arr = st.arrivals.filter(a => a.uids.some(id => /-2-5 Mar/.test(st.units[id].name)));
  chk(sc + ': 21 fichas 2/5 Marines', us.length, 21); chk(sc + ': ninguna en mapa al inicio', us.filter(u => u.hex).length, 0);
  chk(sc + ': una llegada 13 Sep 2400 por D (todas las fichas)', [arr.length, arr[0] && arr[0].day, arr[0] && arr[0].time, arr[0] && arr[0].area, arr[0] && arr[0].uids.length], [1, '13 Sep', '2400', 'D', 21]);
  chk(sc + ': entryHexes(D) = [1.31]', G.entryHexes(HX, 'D'), ['1.31']);
  chk(sc + ': antes de entrar no cuenta como entrada (victoria)', V.brMarines25Entered(st), false);
  const rel = G.releaseArrivals(st, 'soviet'); chk(sc + ': en el turno inicial no se libera ninguna 2/5', rel.filter(id => /-2-5 Mar/.test(st.units[id].name)).length, 0);
  st.day = '13 Sep'; st.turn = '2400'; G.releaseArrivals(st, 'soviet'); chk(sc + ': a las 2400 quedan pendientes en D (21)', Object.values(st.units).filter(u => u.pending === 'D').length, 21);
  const u0 = Object.values(st.units).find(u => u.pending === 'D'); G.place(st, u0.uid, '1.31'); chk(sc + ': colocada una ficha ⇒ cuenta como entrada', V.brMarines25Entered(st), true); }
// Mutación: si la llegada fuese a las 2300 se detectaría
{ const st = G.newGame(R, T.types, '5.5', { withArrivals: true }); const a = st.arrivals.find(a => a.area === 'D'); a.time = '2300'; st.day = '13 Sep'; st.turn = '2400'; G.releaseArrivals(st, 'soviet'); chk('mutación detectada (2300 no libera a las 2400)', Object.values(st.units).filter(u => u.pending === 'D').length, 0); }
console.log('LEDGER E25b: BR 5.4/5.5 pide que «successfully execute their reserve Op Sheet or implement a new Op Sheet» antes de entrar; el motor trata la entrada como la ejecución de esa hoja de reserva ya implementada (u.reinf, 27.2b/d) y no tira dado para ello: TCS 3.1 no está en las fuentes para confirmar si hay tirada.');
console.log('LEDGER E25: el probe IA vs IA (tests/oracle/br_entry25_probe.js, semilla 3, 5.5) vio la primera ficha 2/5 en mapa en 14 Sep 0200 con 13 en mapa y 8 pendientes: entran de forma escalonada por límite de apilamiento/MA (BR no fija un turno de entrada concreto, «may enter»); no se fuerza.');
console.log('br_entry25_oracle: ' + n + ' comprobaciones, ' + bad + ' violaciones'); process.exit(bad ? 1 : 0);
