# Despliegue inicial de Canadian Crucible desde el TEXTO del reglamento (CC_Rules_SP 5.1–5.8, «Despliegue inicial»).
# Las posiciones del .vsav son filas de «staging», no del escenario. Lee/escribe web/assets/games/cc/roster.json.
# Localizaciones: cc:cdb=X · cc:cdb1=X · cc:r=N@H|H · cc:hex=H · cc:hexes=… (combinables con &) ; llegadas: «enter at ZONA on HHMM turn[ day D]».
import json,re,sys
O='web/assets/games/cc/'
R=json.load(open(O+'roster.json')); V=json.load(open(O+'victory.json'))
LEDGER=[]
def pool(sid,side):
    return [u for u in R['units'] if u['uid'].split(':')[0]==sid and u['side']==side and not u.get('is_marker')]
REG={'RR':'7','RWR':'7','CS':'7','QOR':'8'}
def resolve(txt,side):
    t=re.sub(r'\s*\(-?\d+(?: Inf)? steps?\)','',txt).strip(); n=None; ty=None
    m=re.search(r'\[\s*(\d+)\s*x\s*([^\]]*)\]',t)
    if m: n=int(m.group(1)); ty=m.group(2).strip(); t=(t[:m.start()]+t[m.end():]).strip()
    t=re.sub(r'\s*\(.*?\)','',t).strip().rstrip(',')
    G={'german':[ (r'^(\d+)/(I|II|III)/(\d+) SS PzGren Regt$',lambda m:f'^{m[1]}-{m[2]}-{m[3]}PG '),
       (r'^(\d+)/(\d+) SS PzGren Regt$',lambda m:f'^{m[1]}-{m[2]}PG '),(r'^(\d+)/(\d+) SS PzGren$',lambda m:f'^{m[1]}-{m[2]}PG '),
       (r'^(\d+)/(I|II|III)/12 SS Pz Regt\.?$',lambda m:f'^{m[1]}-{m[2]}-12Pz'),
       (r'^(\d+)/12 SS Pz Pionier Bn$',lambda m:f'^{m[1]}-12Pio'),(r'^12 SS Pz Pionier$',lambda m:'^[123]-12Pio'),
       (r'^(I|II|III)/26 SS PzGren Regt$',lambda m:{'I':'^[1-4]-I-26PG ','II':'^[5-8]-II-26PG ','III':'^(9|1[0-2])-III-26PG '}[m[1]]),
       (r'^(\d+)/III/25 SS PzGren Regt$',lambda m:f'^{m[1]}-III-25PG '),(r'^(\d+)/25 SS PzGren Regt$',lambda m:f'^{m[1]}-25PG '),
       (r'^Pz Lehr$',lambda m:'^902 PG Lehr'),(r'^716(th)? ID$',lambda m:'^716 MG'),
       (r'^2/I/12 SS Pz Arty Regt$',lambda m:'^2-I-12Art Wespe')]}
    C=[(r'^([A-D]) Coy (RR|RWR|CS|QOR)$',lambda m:f'^{m[1]}-{m[2]}-{REG[m[2]]} Inf'),
       (r'^([A-D])\+([A-D]) Coy (CS)$',lambda m:f'^[{m[1]}{m[2]}]-CS-7 Inf'),(r'^([A-D]), ([A-D]) Coys (QOR)$',lambda m:f'^[{m[1]}{m[2]}]-QOR-8 Inf'),
       (r'^Royal Winnipeg Rifles$',lambda m:'^[A-D]-RWR-7 Inf'),(r'^Pio (RR|RWR)$',lambda m:f'^SPT-{m[1]}-7 Eng'),(r'^AT (RR|RWR)$',lambda m:f'^SPT-{m[1]}-7 6pdr'),(r'^(Mtr|Mortar) (RR|RWR|CS)$',lambda m:f'^SPT-{m[2]}-7 3inch'),
       (r'^Bren (RR|RWR|CS)$',lambda m:f'^SPT-{m[1]}-7 Bren'),(r'^A Coy CHLO$',lambda m:'^A-CHLO MG'),(r'^B/CHLO$',lambda m:'^B-CHLO MG'),(r'^D Coy CHLO$',lambda m:'^D-CHLO Mtr'),
       (r'^([GHJ]) Troop,? ?3 ?AT$',lambda m:f'^{m[1]}-94AT-3AT'),(r'^E Troop 62 AT$',lambda m:'^E-246AT-62'),(r'^D Troop 62 AT$',lambda m:'^D-246AT-62'),(r'^K Troop 62 AT$',lambda m:'^K-248AT-62'),
       (r'^FGH$',lambda m:'^FGH'),(r'^([ABC]) Sq(?:n|uadron) 1 ?Hus$',lambda m:f'^{m[1]}-1 Hus')]
    for pat,f in (G['german']+C):
        m=re.match(pat,t)
        if m: return f(m),n,ty
    return None,n,ty
used={}
# Piezas que existen en el módulo pero que el .vsav no coloca en ningún escenario: se crean desde pieces.json (p. ej. los SdKfz 251/9 del 10/III/26: «[2 x SdKfz 251]»)
PCS={p['id']:p for p in json.load(open(O+'pieces.json'))['pieces']}
TY=json.load(open(O+'unit_types.json'))['types']
R['units']=[u for u in R['units'] if ':X' not in u['uid']]
def addunits(sid,name,side,n):
    p=next(p for p in PCS.values() if p['name']==name); ty=TY[p['type_key']]
    for i in range(n):
        uid=f"{sid}:X{sum(1 for u in R['units'] if u['uid'].startswith(sid+':X'))+1:03d}"
        base=next(u for u in R['units'] if u['name']==name or True)
        R['units'].append({'uid':uid,'template_id':p['id'],'name':p['name'],'side':side,'formation_key':'/'.join(p['formation']['path'][2:]) or p['side'],'company':'','battalion':'','category':ty['category'],'group':ty['weapon_label'],'type_key':p['type_key'],'weapon_label':ty['weapon_label'],'steps_max':ty['steps'],'is_marker':False,'battery':None,'morale_kind':'battalion','morale_group':'/'.join(p['formation']['path'][2:]),'uncertain':ty.get('uncertain') or None})
for _s in ('5.1','5.2','5.7'): addunits(_s,'10-III-26PG Sdkfz 251/9','german',2)
def take(sid,side,txt,count_hint=None):
    rx,n,ty=resolve(txt,side)
    if rx is None: LEDGER.append(f'{sid} sin resolver: {txt}'); return []
    pl=[u for u in pool(sid,side) if re.search(rx,u['name']) and u['uid'] not in used.setdefault(sid,set())]
    if ty and re.search(r'sdkfz',ty,re.I): pl=[u for u in pl if 'sdkfz' in u['name'].lower()]
    if n is not None: pl=pl[:n]
    if not pl: LEDGER.append(f'{sid} sin unidades para: {txt} ({rx})')
    for u in pl: used[sid].add(u['uid'])
    return [u['uid'] for u in pl]
def loss_of(txt):
    m=re.search(r'\(-?(\d+)(?: Inf)? steps?\)',txt); return int(m.group(1)) if m else 0
def line(sid,side,loc,names):
    out=[]
    for nm in names:
        u=take(sid,side,nm)
        if u: out.append({'line':nm,'location':loc,'kind':'setup','brackets':[],'losses':([[loss_of(nm),'*']] if loss_of(nm) else []),'uids':u,'n_units':len(u),'steps':0})
    return out
CDB=lambda x:f'cc:cdb={x}'
RAD=lambda n,hs,cdb=None:f'cc:r={n}@'+'|'.join(hs)+(f'&cdb={cdb}' if cdb else '')
HEXL=lambda h:f'cc:hex={h}'
ENT=lambda z,t,day=None:f'enter at {z} on {t} turn'+(f' day {day}' if day else '')
ROAD=lambda c0,c1,r0,r1:'cc:hexes='+','.join(h for h in V['_primary'] if c0<=int(h.split('.')[0])<=c1 and r0<=int(h.split('.')[1])<=r1)
roads=json.load(open('data_games/cc/terrain_roads.json')); V['_primary']=roads.get('primary_hexes',[])
SPEC={}
def S(sid,first,can,ger): SPEC[sid]=(first,can,ger)
# 5.1
c=[(CDB('Norrey'),['C Coy RR','AT RR [4 x AT]','A Coy CHLO [2 x MG]']),(CDB('Bretteville'),['D Coy RR (-7 steps)','Bren RR']),(RAD(3,['32.25']),['Mortar RR']),(RAD(3,['28.28'],'Bretteville'),['D Coy CHLO [1 x Mtr]'])]
g=[(ENT('Z3','0300'),['2/I/26 SS PzGren Regt','10/III/26 SS PzGren Regt [2 x SdKfz 251]']),(ENT('Z4','0300'),['3/I/26 SS PzGren Regt']),(ENT('Z5','0300'),['1/I/26 SS PzGren Regt','4/I/26 SS PzGren Regt'])]
S('5.1','0300',c,g)
# 5.2
c=[(CDB('Putot'),['A Coy RWR (-3 steps)','B Coy RWR (-9 steps)','C Coy RWR (-2 steps)','D Coy RWR','Pio RWR','AT RWR','Mtr RWR','Bren RWR','H Troop 3 AT','A Coy CHLO [2 x MG]']),(RAD(1,['16.34']),['E Troop 62 AT','J Troop 3 AT']),(CDB('Bretteville'),['D Coy CHLO [1 x Mtr]'])]
g=[(RAD(3,['19.01']),['5/II/26 SS PzGren Regt']),(RAD(2,['2.05']),['6/II/26 SS PzGren Regt']),(RAD(1,['12.06']),['7/II/26 SS PzGren Regt'])]
for h in ['12.15','17.14','19.13','23.12']: g.append((HEXL(h),['716th ID [1 x MG]']))
g+= [(HEXL('3.11'),['Pz Lehr']),(ENT('Z2','0800'),['8/II/26 SS PzGren Regt']),(ENT('23.09','1240'),['10/III/26 SS PzGren Regt [2 x SdKfz 251]']),(ENT('Z1','1200'),['III/26 SS PzGren Regt'])]   # el III/26 entra «menos 10/III SdKfz»: los SdKfz se asignan antes
S('5.2','0620',c,g)
# 5.3
g=[(RAD(5,['2.07']),['8/II/26 SS PzGren Regt']),(RAD(4,['17.20']),['5/II/26 SS PzGren Regt (-2 steps)']),(CDB('Putot'),['6/II/26 SS PzGren Regt (-4 steps)','7/II/26 SS PzGren Regt (-2 steps)','Pz Lehr (-1 step)','716 ID [4 x MG]'])]
c=[(CDB('Bretteville'),['D Coy CHLO [1 x Mtr]']),(RAD(2,['14.34','17.33']),['A Coy CHLO [2 x MG]']),(HEXL('20.31'),['Bren CS','Mtr CS']),
   (ENT('A','1940'),['K Troop 62 AT','C+D Coy CS','A Coy CHLO [2 x MG]','C Squadron 1 Hus']),(ENT('A','2000'),['A+B Coy CS'])]
S('5.3','1940',c,g)
# 5.4
B='Bretteville'
c=[(RAD(3,['32.25'],B),['A Coy RR (-2 steps)','Pio RR','A Coy CHLO [2 x MG]']),(RAD(3,['41.23'],B),['B Coy RR']),(RAD(3,['30.18'],B),['D Coy RR (-3 steps)']),(RAD(4,['41.23'],B),['AT RR [2 x AT]']),
   (RAD(3,['31.20'],B),['G Troop 3AT [2 x AT]']),(RAD(5,['32.25'],B),['G Troop 3 AT [2 x AT]']),(RAD(2,['28.27'],B),['Mtr RR']),(RAD(3,['28.28'],B),['D Coy CHLO']),(CDB(B),['D Troop 62 AT'])]
g=[(ENT('Z6','2200'),['15/25 SS PzGren Regt','1/I/12 SS Pz Regt (-3 steps)','4/I/12 SS Pz Regt (-3 steps)','2/I/12 SS Pz Arty Regt [6 x Wespe]'])]
S('5.4','2200',c,g)
# 5.5
c=[(RAD(5,['39.12'],'Norrey'),['C Coy RR (-3 steps)']),(CDB('Norrey'),['AT RR [3 x AT]']),(RAD(4,['37.11','43.10'],'Norrey'),['A Coy CHLO [2 x MG]']),(CDB(B),['D Coy CHLO [1 x Mtr]']),(HEXL('31.25'),['Mtr RR']),(ENT('L17','1240'),['FGH'])]
g=[(RAD(3,['36.01']),['2/I/26 SS PzGren Regt (-3 steps)']),(RAD(3,['49.05']),['3/I/26 SS PzGren Regt (-2 steps)']),(ENT('62.17','1240'),['3/I/12 SS Pz Regt (-3 steps)'])]
S('5.5','1240',c,g)
# 5.6
c=[(RAD(5,['39.12'],'Norrey'),['C Coy RR (-4 steps)']),(RAD(6,['39.12'],'Norrey'),['AT RR [2 x AT]']),(RAD(7,['39.12'],'Norrey'),['A Coy CHLO [4 x MG]']),(CDB('Norrey'),['FGH'])]
g=[(ENT('Z3','0300'),['12 SS Pz Pionier','13/26 SS PzGren']),(RAD(2,['32.05']),['2/I/26 SS PzGren Regt (-3 steps)']),(RAD(2,['46.05']),['3/I/26 SS PzGren Regt (-3 steps)'])]
S('5.6','0300',c,g)
# 5.8
c=[(ROAD(36,37,24,29),['B Squadron 1Hus' if False else 'B Sqn 1Hus','D Coy QOR']),(ROAD(37,38,30,34),['A Coy QOR','C Sqn 1Hus','FGH']),(RAD(4,['31.25']),['A Sqn 1Hus','B, C Coys QOR','B/CHLO'])]
ANY=['21.09','22.14','24.10','22.05','22.01']
g=[(RAD(1,['21.09']),['7/II/26 SS PzGren Regt (-4 steps)']),(RAD(2,['22.14']),['5/II/26 SS PzGren Regt (-4 steps)']),(RAD(2,['24.10']),['6/II/26 SS PzGren Regt (-3 steps)']),(RAD(2,['22.05']),['2/12 SS Pz Pionier Bn (-3 steps)']),(RAD(2,['22.01']),['3/12 SS Pz Pionier Bn (-3 steps)']),
   (RAD(2,ANY),['8/II/26 SS PzGren Regt']),(RAD(2,['1.01']),['8/II/12 SS Pz Regt']),(RAD(4,['1.15']),['5/II/12 SS Pz Regt','7/II/12 SS Pz Regt']),(ENT('Z1','1340'),['1/12 SS Pz Pionier Bn (-3 steps)'])]
S('5.8','1340',c,g)
# 5.7 campaña (despliegue por defecto; el despliegue histórico opcional de los canadienses queda en LEDGER). Los refuerzos y la reserva operacional canadiense quedan fuera del despliegue inicial.
c=[(CDB('Norrey'),['C Coy RR','AT RR [4 x AT]','A Coy CHLO [2 x MG]']),
   (CDB(B),['A Coy RR (-3 steps)','B Coy RR','D Coy RR (-7 steps)','Bren RR','Mortar RR','AT RR [2 x AT]','Pio RR','A Coy CHLO [2 x MG]','D Coy CHLO','G Troop 3 AT','D Troop 62 AT']),
   (CDB('Putot'),['Royal Winnipeg Rifles (-14 Inf steps)','H Troop 3 AT','A Coy CHLO [2 x MG]']),
   (RAD(2,['16.34']),['E Troop 62 AT','J Troop 3 AT'])]
g=[(ENT('Z3','0300'),['2/I/26 SS PzGren Regt','10/III/26 SS PzGren Regt [2 x SdKfz 251]']),(ENT('Z4','0300'),['3/I/26 SS PzGren Regt']),(ENT('Z5','0300'),['1/I/26 SS PzGren Regt','4/I/26 SS PzGren Regt']),
   ('cc:rowlt=13&nocdb&far5cdb',['716 ID [4 x MG]'])]
# Reserva operacional canadiense (CC 5.7): llegadas «9999» (nunca por horario); A.ccReserve las libera por tirada. Zona de entrada A–D a elección (por defecto A).
S('5.7','0300',c,g)
RES57=[('1Hus','1º Húsares (Night Laager)',[r'^[AB]-1 Hus ',r'^REC-1 Hus '],[['8 Jun','1200'],['10 Jun','1200']]),
       ('1CS','1 Bn Canadian Scottish (−C Coy)',[r'^[ABD]-CS-7 Inf$',r'^SPT-CS-7 '],[['8 Jun','0300']]),
       ('QOR','Queen\'s Own Rifles',[r'-QOR-8 '],[['9 Jun','1700']]),
       ('3AT','3rd Anti Tank (105 Bty M10)',[r'^[IL]-105AT'],[['8 Jun','1400']]),
       ('62AT','62 Anti Tank (248 Bty M10)',[r'^[JK]-248AT'],[['8 Jun','1500']])]
for sid,(first,can,ger) in SPEC.items():
    for k in [k for k in R['scenarios'] if k.split(' ')[0]==sid]:
        sc=R['scenarios'][k]; used.pop(sid,None)
        sc['soviet']={'units':[l for loc,ns in can for l in line(sid,'soviet',loc,ns)]}
        sc['german']={'units':[l for loc,ns in ger for l in line(sid,'german',loc,ns)]}
        sc.pop('placed',None); sc['setup_source']='texto CC_Rules_SP (despliegue inicial); posiciones del .vsav descartadas (staging)'
        n=sum(len(l['uids']) for sd in('soviet','german') for l in sc[sd]['units']); print(k,'unidades asignadas',n,'de',len(pool(sid,'soviet'))+len(pool(sid,'german')))
RESV=[]
for k in [k for k in R['scenarios'] if k.split(' ')[0]=='5.7']:
    sc=R['scenarios'][k]
    for fid,nm,rxs,win in RES57:
        us=[u['uid'] for u in pool('5.7','soviet') if any(re.search(r,u['name']) for r in rxs) and u['uid'] not in used.get('5.7',set())]
        for u in us: used['5.7'].add(u)
        sc['soviet']['units'].append({'line':'Reserva operacional: '+nm,'location':'enter at A on 9999 turn day 8 Jun','kind':'setup','brackets':[],'losses':[],'uids':us,'n_units':len(us),'steps':0})
        RESV.append({'id':fid,'name':nm,'uids':us,'windows':win})
V['reserve']={'5.7':RESV,'note':'CC 5.7 Canadian Operational Reserve Chart (Canadian_Reinforcements.pdf): 1º Húsares (laager) 1200 8 y 10 Jun; 1 CS (−C Coy) 0300 8 Jun; QOR 1700 9 Jun; 3 AT 1400 8 Jun; 62 AT 1500 8 Jun. Refuerzos «C/1 Hus + C Coy CS, FGH, B/CHLO, 79 Med» llegan por la Canadian Morale Chart (tabla no entregada: LEDGER, no entran). RR/RWR ya están en juego y sólo vuelven a la reserva.'}
V.pop('_primary',None)
V['entry_areas']['L17']=[f'{c}.17' for c in range(36,41)]
V['entry_areas']['62.17']=['62.17']
json.dump(V,open(O+'victory.json','w'),ensure_ascii=False); json.dump(R,open(O+'roster.json','w'),ensure_ascii=False)
open('data_games/cc/setup_ledger.txt','w').write('\n'.join(sorted(set(LEDGER))))
print('\n'.join(sorted(set(LEDGER))))
