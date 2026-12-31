# Bloody Ridge 3.2a: buques japoneses (CL Sendai 140mm, DD Shikinami/Fubuki/Suzukaze 127mm) como marcadores «Battery» del bando japonés (german), escenarios 5.2 y 5.5, con las imágenes del propio módulo.
# Ejecutar después de br_arty.py. Cada buque dispara como una batería (valor del calibre, tabla de barrage) una vez, a las 2100, sobre un hex anotado ANTES del despliegue de EE.UU.
import json, shutil
from PIL import Image
O='web/assets/games/br/'; IM='/home/claude/games_src/br/images/'
R=json.load(open(O+'roster.json')); T=json.load(open(O+'unit_types.json')); PC=json.load(open(O+'pieces.json')); D=json.load(open(O+'gd42_data.json'))
SHIPS=[('CL Sendai','140mm'),('DD Shikinami','127mm'),('DD Fubuki','127mm'),('DD Suzukaze','127mm')]
for mm in ('140','127'):
    T['types']['br_ship_'+mm]={'category':'offmap_artillery_marker','weapon_label':'Battery '+mm+'mm','caliber':mm+'mm','key':'br_ship_'+mm,'members':[]}
T['n_types']=len(T['types'])
R['units']=[u for u in R['units'] if ':S' not in str(u.get('uid',''))]
PC['pieces']=[p for p in PC['pieces'] if not p['id'].startswith('br-ship-')]
AM={'140mm':{'HE':1,'Smk':0,'Ill':0},'127mm':{'HE':3,'Smk':0,'Ill':0}}
n=0
for sid in ('5.2','5.5'):
    sc=R['scenarios'][sid]; lines=[]
    for nm,mm in SHIPS:
        n+=1; uid=f'{sid}:S{n:03d}'; tid='br-ship-'+nm.replace(' ','-')
        for side_,fn in (('good','front'),('bad','back')):
            Image.open(IM+f'Bn {"Good" if side_=="good" else "Bad"} {mm} {nm} {fn}.gif').convert('RGBA').save(O+f'counters/{tid}_{side_}.png')
        if not any(p['id']==tid for p in PC['pieces']): PC['pieces'].append({'id':tid,'index':950+n,'name':nm,'side':'german','formation':{'path':['Game Pieces','Naval']},'type_key':'br_ship_'+mm[:3],'category':'offmap_artillery_marker','images':{'bad_or_radius_side':tid+'_bad.png','good_or_rocket_side':tid+'_good.png'}})
        R['units'].append({'uid':uid,'template_id':tid,'template_name':nm,'name':nm+' Battery','side':'german','formation_path':['Naval'],'formation_key':'Naval/'+nm,'battalion':None,'company':None,'category':'offmap_artillery_marker','group':'Bty','type_key':'br_ship_'+mm[:3],'weapon_label':'Battery '+mm,'steps_max':None,'is_marker':True,'battery':nm+' Battery','ob_line':nm,'uncertain':None,'morale_kind':'battalion','morale_group':None,'unattached':False,'from':None})
        lines.append({'line':nm,'kind':'artillery','battery':nm+' Battery','uids':[uid],'preplot':None,'location':None,'problems':[]})
    sc['german']['artillery']=lines
for e in D['scenarios']:
    if e['id'] in ('5.2','5.5'): e['german']['ammo']=AM
D['brNavalTurn']='2100'
json.dump(R,open(O+'roster.json','w'),ensure_ascii=False);json.dump(T,open(O+'unit_types.json','w'),ensure_ascii=False);json.dump(PC,open(O+'pieces.json','w'),ensure_ascii=False);json.dump(D,open(O+'gd42_data.json','w'),ensure_ascii=False,indent=0)
print('buques',n)
