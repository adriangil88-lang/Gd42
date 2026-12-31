# Bloody Ridge: baterías del 5/11 Marines (N, O, P; 105mm) como marcadores «Battery» para misiones indirectas (BR 1.3 + v4.0 24.6) y munición por escenario. Ejecutar después de br_setup.py.
import json
from PIL import Image, ImageDraw, ImageFont
O='web/assets/games/br/'
R=json.load(open(O+'roster.json')); T=json.load(open(O+'unit_types.json')); PC=json.load(open(O+'pieces.json')); D=json.load(open(O+'gd42_data.json'))
US='soviet'
BATS=['N-5-11','O-5-11','P-5-11']
# escenarios con artillería (BR 5.2 no la tiene). Munición: 5.3 = 5 HE (sólo O dispara indirecto); 5.4 = 100 HE/2 Smoke/5 Illum; 5.5 = ninguna al inicio (1400 del 13 Sep llegan 100/2/5: AM.brAmmo)
AMMO={'5.2':{}, '5.3':{'105mm':{'HE':5,'Smk':0,'Ill':0}}, '5.4':{'105mm':{'HE':100,'Smk':2,'Ill':5}}, '5.5':{}}
T['types']['br_bty_105']={'category':'offmap_artillery_marker','weapon_label':'Battery 105mm','caliber':'105mm','key':'br_bty_105','members':[]}
T['n_types']=len(T['types'])
f=ImageFont.load_default()
def img(path,l1,l2,l3):
    im=Image.new('RGB',(65,65),(70,95,60));d=ImageDraw.Draw(im);d.rectangle([0,0,64,64],outline=(20,20,20));d.text((4,6),l1,fill=(255,255,255),font=f);d.text((4,28),l2,fill=(255,255,255),font=f);d.text((4,46),l3,fill=(255,255,255),font=f);im.save(path)
R['units']=[u for u in R['units'] if ':A' not in str(u.get('uid',''))]
PC['pieces']=[p for p in PC['pieces'] if not p['id'].startswith('br-bty-')]
n=0
for sid in ('5.3','5.4','5.5'):
    sc=R['scenarios'][sid]; lines=[]
    for b in (['O-5-11'] if sid=='5.3' else BATS):   # 5.3: sólo O dispara indirecto; N y P sólo directo con autoobservación
        n+=1; uid=f'{sid}:A{n:03d}'; tid='br-bty-'+b
        for s_ in ('bad','good'): Image.open('/home/claude/games_src/br/images/Btry '+('Good' if s_=='good' else 'Bad')+' 105mm '+b+' Mar '+('front' if s_=='good' else 'back')+'.gif').convert('RGBA').save(O+f'counters/{tid}_{s_}.png')   # imágenes REALES del módulo
        if not any(p['id']==tid for p in PC['pieces']): PC['pieces'].append({'id':tid,'index':900+n,'name':b+' Battery','side':US,'formation':{'path':['Game Pieces','Artillery']},'type_key':'br_bty_105','category':'offmap_artillery_marker','images':{'bad_or_radius_side':tid+'_bad.png','good_or_rocket_side':tid+'_good.png'}})
        R['units'].append({'uid':uid,'template_id':tid,'template_name':b+' Battery','name':b+' Battery','side':US,'formation_path':['Artillery'],'formation_key':'Artillery/'+b,'battalion':None,'company':None,'category':'offmap_artillery_marker','group':'Bty','type_key':'br_bty_105','weapon_label':'Battery 105mm','steps_max':None,'is_marker':True,'battery':b+' Battery','ob_line':b,'uncertain':None,'morale_kind':'battalion','morale_group':None,'unattached':False,'from':None})
        guns=[x['uid'] for x in R['units'] if x['uid'].startswith(sid+':') and x['name']==b+' Mar 105mm']
        for x in R['units']:
            if x['uid'] in guns: x['battery']=b+' Battery'
        lines.append({'line':b+' Battery','kind':'artillery','battery':b+' Battery','uids':[uid]+guns,'preplot':None,'location':None,'problems':[]})
    sc['soviet']['artillery']=lines
ds=D.get('scenarios')
for e in ds:
    if e['id'] in AMMO: e['soviet']['ammo']=AMMO[e['id']]
D['batteryFrom']={'5.4':{'N-5-11 Battery':'13 Sep 2100','P-5-11 Battery':'13 Sep 2100'},'5.5':{'N-5-11 Battery':'13 Sep 2100','P-5-11 Battery':'13 Sep 2100'}}
json.dump(R,open(O+'roster.json','w'),ensure_ascii=False);json.dump(T,open(O+'unit_types.json','w'),ensure_ascii=False);json.dump(PC,open(O+'pieces.json','w'),ensure_ascii=False);json.dump(D,open(O+'gd42_data.json','w'),ensure_ascii=False,indent=0)
print('marcadores',n)
