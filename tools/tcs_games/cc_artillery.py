# Artillería de Canadian Crucible (CC_Rules_SP 1.2, 2.4, 3.2, 5.x «Artillería/Munición»): marcadores de fuego de barrera sintéticos (el módulo VASSAL no los trae) + munición por escenario.
import json
from PIL import Image, ImageDraw, ImageFont
O='web/assets/games/cc/'
R=json.load(open(O+'roster.json')); T=json.load(open(O+'unit_types.json')); PC=json.load(open(O+'pieces.json')); D=json.load(open(O+'gd42_data.json'))
CAN,GER='soviet','german'   # en CC el canadiense es internamente «soviet»
# nombre, lado, tipo, calibre, texto corto, disponible desde (HHMM) o None, notas
B={'12R':('12th Field Regt RCA',CAN,'bn',105),'13R':('13th Field Regt RCA',CAN,'bn',105),'14R':('14th Field Regt RCA',CAN,'bn',105),'19R':('19th Army Field Regt RCA',CAN,'bn',105),
   '4/II':('4/II/12 SS Pz Arty',GER,'bty',105),'5/II':('5/II/12 SS Pz Arty',GER,'bty',105),'6/II':('6/II/12 SS Pz Arty',GER,'bty',105),'II':('II/12 SS Pz Arty Regt',GER,'bn',105),
   '3/I':('3/I/12 SS Pz Arty',GER,'bty',105),'2/I':('2/I/12 SS Pz Arty (Wespe)',GER,'bty',105),'7/III':('7/III/12 SS Pz Arty',GER,'bty',150),
   '2F':('2/12 SS Flak (88mm)',GER,'bty',88),'3F':('3/12 SS Flak (88mm)',GER,'bty',88),'12F':('12 SS Flak Bn',GER,'bn',88)}
CAL={105:'105mm',88:'88mm',150:'150mm'}
AMMO={'105mm':lambda h,s,i:{'HE':h,'Smk':s,'Ill':i}}
def am(**k): return {c:{'HE':v[0],'Smk':v[1] if len(v)>1 else 0,'Ill':v[2] if len(v)>2 else 0} for c,v in k.items()}
SC={'5.1':{CAN:(['12R','13R'],{'105mm':(35,15,0)}),GER:(['4/II','5/II','6/II','2F'],{'88mm':(10,),'105mm':(20,10)})},
 '5.2':{CAN:(['12R'],{'105mm':(55,20,0)}),GER:(['3/I','II','2F'],{'88mm':(10,),'105mm':(30,5),'150mm':(10,)})},
 '5.3':{CAN:(['12R','13R','14R','19R'],{'105mm':(30,10,5)}),GER:(['II','7/III','3F'],{'88mm':(15,0,1),'105mm':(25,5,3),'150mm':(5,)})},
 '5.4':{CAN:(['12R','13R'],{'105mm':(40,20,15)}),GER:(['2/I','2F'],{'88mm':(10,0,5),'105mm':(10,8,5)})},
 '5.5':{CAN:(['12R'],{'105mm':(35,12,0)}),GER:(['12F','7/III'],{'88mm':(15,10),'150mm':(20,5)})},
 '5.6':{CAN:(['12R','13R'],{'105mm':(50,10,0)}),GER:(['II','12F'],{'88mm':(25,10),'105mm':(30,10)})},
 '5.7':{CAN:(['12R','13R','14R','19R'],{'105mm':(70,30,5)}),GER:(['II','2F'],{'88mm':(20,),'105mm':(40,5)})},
 '5.8':{CAN:(['12R','13R','14R','19R'],{'105mm':(70,30,5)}),GER:(['II','2F'],{'88mm':(20,),'105mm':(40,5)})}}
FROM={('5.2','3/I'):'1000'}
# tipos
for mm in (88,105,150):
    for k,cat in (('bty','offmap_artillery_marker'),('bn','offmap_artillery_battalion_marker')):
        T['types'][f'cc_{k}_{mm}']={'category':cat,'weapon_label':('Battery ' if k=='bty' else 'Battalion ')+f'{mm}mm','caliber':f'{mm}mm','key':f'cc_{k}_{mm}','members':[]}
T['n_types']=len(T['types'])
f=ImageFont.load_default()
def img(path,l1,l2,l3,col):
    im=Image.new('RGB',(75,75),col);d=ImageDraw.Draw(im);d.rectangle([0,0,74,74],outline=(20,20,20));d.text((4,6),l1,fill=(255,255,255),font=f);d.text((4,28),l2,fill=(255,255,255),font=f);d.text((4,48),l3,fill=(255,255,255),font=f);im.save(path)
R['units']=[u for u in R['units'] if not str(u.get('uid','')).count(':A')]
PC['pieces']=[p for p in PC['pieces'] if not p['id'].startswith('cc-art-')]
n=0
for sid,sd in SC.items():
    for k in [k for k in R['scenarios'] if k.split(' ')[0]==sid]:
        sc=R['scenarios'][k]
        for side,(bats,ammo) in sd.items():
            lines=[]
            for b in bats:
                nm,sd_,kind,mm=B[b]; n+=1; uid=f'{sid}:A{n:03d}'
                tid=f'cc-art-{sid}-{b.replace("/","_")}-{side}'
                col=(80,90,70) if side==GER else (120,90,50)
                short=nm.split(' ')[0]+(' '+nm.split(' ')[1] if len(nm.split(' '))>1 and len(nm.split(' ')[0])<4 else '')
                for s_,t_ in (('bad','Bad'),('good','Good')): img(O+f'counters/{tid}_{s_}.png',nm[:13],f'{kind.upper()} {mm}mm',t_,col)
                if not any(p['id']==tid for p in PC['pieces']): PC['pieces'].append({'id':tid,'index':900+n,'name':nm,'side':side,'formation':{'path':['Game Pieces','Artillery']},'type_key':f'cc_{kind}_{mm}','category':'offmap_artillery_marker' if kind=='bty' else 'offmap_artillery_battalion_marker','images':{'bad_or_radius_side':f'{tid}_bad.png','good_or_rocket_side':f'{tid}_good.png'}})
                R['units'].append({'uid':uid,'template_id':tid,'template_name':nm,'name':nm,'side':side,'formation_path':['Artillery'],'formation_key':'Artillery/'+nm,'battalion':None,'company':None,'category':'offmap_artillery_marker' if kind=='bty' else 'offmap_artillery_battalion_marker','group':'Bty','type_key':f'cc_{kind}_{mm}','weapon_label':('Battery ' if kind=='bty' else 'Battalion ')+f'{mm}mm','steps_max':None,'is_marker':True,'battery':nm,'ob_line':nm,'uncertain':None,'morale_kind':'battalion','morale_group':None,'unattached':False,'from':FROM.get((sid,b))})
                extra=[]
                if sid=='5.4' and b=='2/I':   # «2/I/12 SS Pz Arty Regt (en el mapa)»: las piezas Wespe del escenario son la batería de tablero (CC 3.2.c)
                    extra=[x['uid'] for x in R['units'] if x['uid'].startswith(sid+':') and x['side']==GER and 'Wespe' in x['name']]
                    for x in R['units']:
                        if x['uid'] in extra: x['battery']=nm
                lines.append({'line':nm,'kind':'artillery','battery':nm,'uids':[uid]+extra,'preplot':'barrage pre-plot' if sid=='5.3' and side==CAN else None,'location':None,'problems':[]})
            sc[side]['artillery']=lines
    ds=D.get('scenarios')
    if not isinstance(ds,list): ds=[]; D['scenarios']=ds
    for k in (sid,sid+' (Hist.)'):
        e=next((x for x in ds if x.get('id')==k),None)
        if e is None: e={'id':k}; ds.append(e)
        for side,(bats,ammo) in sd.items(): e.setdefault(side,{})['ammo']={c:{'HE':v[0],'Smk':v[1] if len(v)>1 else 0,'Ill':v[2] if len(v)>2 else 0} for c,v in ammo.items()}
D['_source']=D.get('_source','')
json.dump(R,open(O+'roster.json','w'),ensure_ascii=False);json.dump(T,open(O+'unit_types.json','w'),ensure_ascii=False);json.dump(PC,open(O+'pieces.json','w'),ensure_ascii=False);json.dump(D,open(O+'gd42_data.json','w'),ensure_ascii=False)
print('marcadores',n)
