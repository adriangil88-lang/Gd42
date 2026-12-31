# Oráculo BR: los contadores de baterías y buques son píxel a píxel los GIF del módulo (no sintéticos).
import sys
from PIL import Image, ImageChops
IM='/home/claude/games_src/br/images/'; C='web/assets/games/br/counters/'; n=v=0
def cmp(png,gif):
    global n,v; n+=1
    a=Image.open(C+png).convert('RGB'); r=Image.open(IM+gif).convert('RGB')
    if a.size!=r.size or ImageChops.difference(a,r).getbbox(): v+=1; print('VIOLACIÓN',png,'≠',gif)
for b in 'NOP':
    cmp(f'br-bty-{b}-5-11_good.png',f'Btry Good 105mm {b}-5-11 Mar front.gif'); cmp(f'br-bty-{b}-5-11_bad.png',f'Btry Bad 105mm {b}-5-11 Mar back.gif')
for nm,mm,fn in (('Sendai','140mm CL','Sendai'),('Fubuki','127mm DD','Fubuki'),('Shikinami','127mm DD','Shikinami'),('Suzukaze','127mm DD','Suzukaze')):
    pre='CL' if nm=='Sendai' else 'DD'
    cmp(f'br-ship-{pre}-{nm}_good.png',f'Bn Good {mm} {fn} front.gif'); cmp(f'br-ship-{pre}-{nm}_bad.png',f'Bn Bad {mm} {fn} back.gif')
# mutación: un contador sintético (relleno 70,95,60) debe detectarse
syn=Image.new('RGB',(65,65),(70,95,60)); n+=1
if not ImageChops.difference(syn,Image.open(IM+'Btry Good 105mm N-5-11 Mar front.gif').convert('RGB')).getbbox(): v+=1; print('mutación NO detectada')
print('LEDGER CT: el reglamento (BR 1.3) da 4 obuses 105mm por batería; el contador del módulo es un único marcador por batería, que es lo que usa el motor; la munición por escenario viene de la ficha de escenario (br_arty AMMO).')
print(f'br_counters_oracle: {n} comprobaciones, {v} violaciones'); sys.exit(1 if v else 0)
