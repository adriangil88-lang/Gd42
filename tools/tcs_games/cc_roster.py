# Genera roster.json de CC (unidades por escenario con posiciones exactas) desde scenarios.json + pieces.json (PLAN.md 3g)
import json,re,collections
O='web/assets/games/cc/'
P={p['id']:p for p in json.load(open(O+'pieces.json'))['pieces']}
T=json.load(open(O+'unit_types.json'))['types']
S=json.load(open(O+'scenarios.json'))['scenarios']
units=[];scs={};cnt=collections.Counter()
CAL={'5.1':('0300 8 Jun','0800 8 Jun'),'5.2':('0620 8 Jun','1520 8 Jun'),'5.3':('1940 8 Jun','2300 8 Jun'),'5.4':('2200 8 Jun','0820 9 Jun'),'5.5':('1240 9 Jun','1600 9 Jun'),'5.6':('0300 10 Jun','1600 10 Jun'),'5.7':('0300 8 Jun','1600 10 Jun'),'5.8':('1340 11 Jun','1940 11 Jun')}   # CC_Rules_SP «Primer/Último Turno» (5.6 y 5.8 asignados por fecha histórica: LÍMITE a verificar)
def sid_of(k):
    m=re.match(r'(\d\.\d)\s+(.*)',k); return m.group(1)+(' (Hist.)' if 'Historical' in k else ''),re.sub(r'\(Historical Set Up\)','',m.group(2)).strip()
for k,pcs in S.items():
    sid,name=sid_of(k); placed={}; sides={'german':[],'soviet':[]}; skipped=0
    for q in pcs:
        if not q['piece_id']: skipped+=1; continue
        p=P[q['piece_id']]
        if p['side'] not in('german','canadian'): skipped+=1; continue
        side='german' if p['side']=='german' else 'soviet'
        cnt[(sid,side)]+=1; uid=f"{sid}:{'G' if side=='german' else 'S'}{cnt[(sid,side)]:03d}"
        ty=T[p['type_key']]; form='/'.join(p['formation']['path'][2:]) or p['side']
        units.append({'uid':uid,'template_id':p['id'],'name':p['name'],'side':side,'formation_key':form,'company':'','battalion':'','category':ty['category'],'group':'Inf' if ty['category']=='infantry' else ty['weapon_label'],'type_key':p['type_key'],'weapon_label':ty['weapon_label'],'steps_max':ty['steps'],'is_marker':False,'battery':None,'morale_kind':'battalion','morale_group':form,'uncertain':ty.get('uncertain') or None})
        sides[side].append(uid); placed[uid]=(str(int(q['hex'].split('.')[0]))+'.'+q['hex'].split('.')[1]) if q['hex'] else None
    d={'name':name,'first':CAL[sid[:3]][0],'last':CAL[sid[:3]][1],'placed':placed,'skipped_unmapped':skipped,'vsav':k}
    for sd,l in sides.items(): d[sd]={'units':[{'line':'posición del guardado','location':'placed','kind':'setup','brackets':[],'losses':[],'uids':l,'n_units':len(l),'steps':0}]}
    scs[sid]=d
r={'_meta':{'version':1,'generated':'2026-12-25','sources':['scenarios.json'],'note':'LÍMITE: first/last/horas de los escenarios son marcadores de posición; faltan artillería/marcadores y refuerzos'},'units':units,'index':{'by_formation':{},'by_formation_group':{},'by_formation_company':{},'by_template':{}},'aliases_german':{},'scenarios':scs,'arrivals':[],'validation':{'note':'CC sin validar'}}
json.dump(r,open(O+'roster.json','w'),ensure_ascii=False)
print(len(units),{k:(len(v['placed']),v['skipped_unmapped']) for k,v in scs.items()})
