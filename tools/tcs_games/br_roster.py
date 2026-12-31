# Bloody Ridge: roster de unidades (OOB p.13-14 de las reglas) → web/assets/games/br/roster.json (unidades por escenario; el despliegue lo escribe br_setup.py)
GRP=lambda k:('Mtr' if ('_m60_' in k or '_m81_' in k) else 'IG' if '_ig70_' in k else 'AT' if '_at37_' in k else 'AA' if '_aa20_' in k else 'Art' if '_art105_' in k else 'MG' if '_mg_' in k else 'Inf')
import json,re,collections
O='web/assets/games/br/'
P={p['id']:p for p in json.load(open(O+'pieces.json'))['pieces']}
T=json.load(open(O+'unit_types.json'))['types']
def slug(s): return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
# (side, batallón, compañía/grupo, [(pieza, copias)])
USMC='soviet';JP='german'
R1='1st Raider Bn';R2='1st Para Bn';R3='1st Pioneer Bn';R4='1st Engineer Bn';M='2/5 Marines';A511='5/11 Marines';SW='11th Special Wpns'
OOB=[
 (USMC,R1,'A',[('A-1 Raider inf plt',3),('A-1 Raider MG Sec',1)]),(USMC,R1,'B',[('B-1 Raider Inf Plt',3),('B-1 Raider MG Sec',1)]),
 (USMC,R1,'C',[('C-1 Raider Inf Plt',3),('C-1 Raider MG Sec',1)]),(USMC,R1,'D',[('D-1 Raider Inf Plt',1)]),
 (USMC,R1,'E',[('E-1 Raider MG Sec',3),('E-1 Raider 60mm',1)]),
 (USMC,R2,'A',[('A-1 Para Inf Plt',2),('A-1 Para MG Sec',1)]),(USMC,R2,'B',[('B-1 Para Inf Plt',3),('B-1 Para MG Sec',1),('B-1 Para 60mm',1)]),
 (USMC,R2,'C',[('C-1 Para Inf Plt',2),('C-1 Para MG Sec',1)]),
 (USMC,R3,'A',[('A-1 Pio Inf Plt',3),('A-1 Pio MG Sec',1)]),(USMC,R3,'B',[('B-1 Pio Inf Plt',3),('B-1 Pio MG Sec',1)]),(USMC,R3,'C',[('C-1 Pio Inf Plt',3),('C-1 Pio MG Sec',1)]),
 (USMC,R4,'C',[('C-1 Eng Inf Plt',3),('C-1 Eng MG Sec',1)]),(USMC,R4,'D',[('D-1 Eng Inf Plt',3),('D-1 Eng MG Sec',1)]),
 (USMC,M,'E',[('E-2-5 Mar Inf Plt',3),('E-2-5 Mar MG Sec',1),('E-2-5 Mar 60mm',1)]),(USMC,M,'F',[('F-2-5 Mar Inf Plt',3),('F-2-5 Mar MG Sec',1),('F-2-5 Mar 60mm',1)]),
 (USMC,M,'G',[('G-2-5 Mar Inf Plt',3),('G-2-5 Mar MG Sec',1),('G-2-5 Mar 60mm',1)]),(USMC,M,'H',[('H-2-5 Mar MG Sec',4),('H-2-5 Mar 81mm',2)]),
 (USMC,A511,'N',[('N-5-11 Mar 105mm',1)]),(USMC,A511,'O',[('O-5-11 Mar 105mm',1)]),(USMC,A511,'P',[('P-5-11 Mar 105mm',1)]),
 (USMC,SW,'SW',[('SPC-11 Mar 20mmAA',4),('SPC-11 Mar MG Sec',3)]),
 (JP,'1/124 (18 Div)','1',[('1-1-124 Inf Plt',3),('1-1-124 MG Sec',1)]),(JP,'1/124 (18 Div)','2',[('2-1-124 Inf Plt',3),('2-1-124 MG Sec',1)]),
 (JP,'1/124 (18 Div)','3',[('3-1-124 Inf Plt',3),('3-1-124 MG Sec',1)]),(JP,'1/124 (18 Div)','4',[('4-1-124 Inf Plt',3),('4-1-124 MG Sec',1)]),
 (JP,'1/124 (18 Div)','MG',[('MG-1-124 MG Sec',4)]),(JP,'1/124 (18 Div)','Gun',[('Gun-1-124 70mm',2)]),(JP,'1/124 (18 Div)','Mort',[('Mort-1-124 81mm',1)]),
 (JP,'3/124 (18 Div)','9',[('9-3-124 Inf Plt',3),('9-3-124 MG Sec',1)]),(JP,'3/124 (18 Div)','10',[('10-3-124 Inf Plt',3),('10-3-124 MG Sec',1)]),
 (JP,'3/124 (18 Div)','11',[('11-3-124 Inf Plt',3),('11-3-124 MG Sec',1)]),(JP,'3/124 (18 Div)','12',[('12-3-124 Inf Plt',3),('12-3-124 MG Sec',1)]),
 (JP,'3/124 (18 Div)','MG',[('MG-3-124 MG Sec',4)]),(JP,'3/124 (18 Div)','Gun',[('Gun-3-124 70mm',2)]),(JP,'3/124 (18 Div)','Mort',[('Mort-3-124 81mm',1)]),
 (JP,'124 Rgt (18 Div)','Wpns',[('124 Rgt 70mm',1),('124 Rgt 37mm',2)]),
 (JP,'2/4 (2 Div)','5',[('5-2-4 Inf Plt',3),('5-2-4 MG Sec',1)]),(JP,'2/4 (2 Div)','6',[('6-2-4 Inf Plt',3),('6-2-4 MG Sec',1)]),(JP,'2/4 (2 Div)','7',[('7-2-4 Inf Plt',3),('7-2-4 MG Sec',1)]),
 (JP,'2/4 (2 Div)','MG',[('MG-2-4 MG Sec',4)]),(JP,'2/4 (2 Div)','Gun',[('Gun-2-4 70mm',2)]),
 (JP,'35 Bde','Guard',[('Bde Gd-35 Inf Plt',3),('Bde Gd-35 MG Sec',1)]),(JP,'35 Bde','Radio',[('6 Radio Plt Inf Plt',1)]),(JP,'35 Bde','15 Eng',[('15 Eng Rgt Inf Plt',1)]),(JP,'35 Bde','7 Eng',[('7 Eng Rgt Inf Plt',1)]),
]
name2id={p['name']:p['id'] for p in P.values()}
miss=[]
def unitsfor(sid):
    out=[];n=0
    for side,bn,co,items in OOB:
        for pn,cnt in items:
            pid=name2id.get(pn) or name2id.get(pn.strip())
            if not pid: miss.append(pn);continue
            p=P[pid];t=T[p['type_key']]
            for c in range(cnt):
                n+=1
                out.append({'uid':f"{sid}:{'U' if side==USMC else 'J'}{n:03d}",'template_id':pid,'name':p['name'],'side':side,'formation_key':bn,'company':co,'battalion':bn,'category':t['category'],'group':GRP(p['type_key']),'type_key':p['type_key'],'weapon_label':t['weapon_label'],'steps_max':t['steps'],'is_marker':False,'battery':None,'morale_kind':'battalion','morale_group':bn,'uncertain':[]})
    return out
SC={'5.2':'The Planned Assault','5.3':'The Planned Assault (extended)','5.4':'Bloody Ridge','5.5':'Bloody Ridge (Campaign)'}
units=[];scen={}
for sid,nm in SC.items():
    u=unitsfor(sid);units+=u;scen[sid]={'name':nm,'units':[x['uid'] for x in u]}
json.dump({'_meta':{'version':1,'note':'OOB completo en cada escenario; el despliegue/refuerzos (PLAN 3z6) los asigna br_setup.py','source':'BR Rules p.13-14'},'units':units,'scenarios':scen,'index':{}},open(O+'roster.json','w'),ensure_ascii=False,indent=0)
print(len(units),collections.Counter(u['side'] for u in units),'faltan',miss)
