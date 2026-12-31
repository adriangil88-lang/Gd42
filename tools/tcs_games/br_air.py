# Bloody Ridge 1.5: aviones de EE.UU. P-400 (Area 15 / Point 9) y F4F (Area 18 / Point 10), valores leídos de los contadores del módulo. Ejecutar tras br_navy.py.
import json
from PIL import Image
O='web/assets/games/br/'; IM='/home/claude/games_src/br/images/'
T=json.load(open(O+'unit_types.json')); PC=json.load(open(O+'pieces.json'))
AIR=[('us_p400','P-400','P-400',9,15),('us_f4f','F4F','F4-F',10,18)]
PC['pieces']=[p for p in PC['pieces'] if not p['id'].startswith('br-air-')]
for key,lab,img,pk,af in AIR:
    T['types'][key]={'category':'aircraft','weapon_label':lab,'point_kill_number':pk,'area_fire':af,'note':'contador del módulo: Area %d, Point %d'%(af,pk),'key':key,'members':['br-air-'+lab],'n_members':1}
    tid='br-air-'+lab
    for sd,fn in (('front','front'),('back','back')): Image.open(IM+f'{img} {fn}.gif').convert('RGBA').save(O+f'counters/{tid}_{sd}.png')
    PC['pieces'].append({'id':tid,'index':980+len(PC['pieces']),'name':lab,'side':'soviet','formation':{'path':['Game Pieces','Air']},'type_key':key,'category':'aircraft','images':{'front':tid+'_front.png','back':tid+'_back.png'}})
T['n_types']=len(T['types'])
json.dump(T,open(O+'unit_types.json','w'),ensure_ascii=False);json.dump(PC,open(O+'pieces.json','w'),ensure_ascii=False)
print('aviones',len(AIR))
