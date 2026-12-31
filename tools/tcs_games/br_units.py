# Bloody Ridge: tipos, piezas y contadores (web/assets/games/br). Valores leídos A OJO de las 90 caras frontales (PLAN 3z9/3z10);
# cara posterior (letras + MA) leída en muestras representativas por tipo. Ejecutar desde la raíz del proyecto.
import os,re,json,shutil,collections
IMG='/home/claude/games_src/br/images/'; O='web/assets/games/br/'
os.makedirs(O+'counters',exist_ok=True)
# (fp, rango, circulo?, defensa/moral, color_def 'r'(moral roja)|'y'(defensa punto), firer, target, MA, pasos, categoria)
T={
 'plt':  dict(fp=None,rng=6, hi=False,mor=None,col='r',firer='A',tgt='A',ma=6,steps=5,cat='infantry'),
 'mg':   dict(fp=None,rng=8, hi=False,mor=None,col='r',firer='A',tgt='A',ma=5,steps=2,cat='weapon'),
 'm60':  dict(fp=3,rng=10,hi=True, mor=None,col='r',firer='A',tgt='A',ma=5,steps=2,cat='weapon'),
 'm81':  dict(fp=4,rng=20,hi=True, mor=None,col='r',firer='A',tgt='A',ma=4,steps=2,cat='weapon'),
 'ig70': dict(fp=4,rng=14,hi=False,mor=0,col='y',firer='A',tgt='B',ma=3,steps=1,cat='weapon'),
 'at37': dict(fp=2,rng=4, hi=False,mor=0,col='y',firer='P',tgt='B',ma=3,steps=1,cat='weapon'),
 'aa20': dict(fp=4,rng=10,hi=False,mor=0,col='y',firer='A',tgt='B',ma=2,steps=1,cat='weapon'),
 'art105':dict(fp=6,rng=40,hi=True, mor=0,col='y',firer='A',tgt='B',ma=18,steps=4,cat='artillery_onmap'),
}
def classify(n):
    b=n.replace(' front.gif','').replace(' front .gif','')
    if b in('Dug In','Fired','F4-F','Illum','P-400','Smoke level 2','Suppressed','Turn Marker (day)','Turn marker') or b.startswith('Step Loss'): return None
    if b.startswith(('Bn Good','Bn Bad','Btry Good','Btry Bad')): return None
    if b.endswith('105mm'): return b,'art105','us',None,None
    if b.endswith('20mmAA'): return b,'aa20','us',None,None
    if b.endswith('37mm'): return b,'at37','jp',None,None
    if b.endswith('70mm'): return b,'ig70','jp',None,None
    if b.endswith('81mm'): return b,'m81','jp' if re.match(r'Mort-',b) else 'us',None,None
    if b.endswith('60mm'): return b,'m60','us',None,None
    us=bool(re.match(r'(A|B|C|D|E|F|G|H|SPC)-',b) and not re.match(r'(Gun|Mort|MG)-',b))
    side='us' if us else 'jp'
    k='mg' if 'MG' in b else 'plt'
    return b,k,side,None,None
# valores por pieza (FP, moral) leídos de las caras frontales
def vals(b,k):
    if k=='mg':
        fp=3 if (re.search(r'-2-5 Mar|^MG-|-124 MG|-4 MG|-2-4 MG|^H-2-5',b) or b.startswith(('1-1-124','2-1-124','3-1-124','4-1-124','9-3-124','10-3-124','11-3-124','12-3-124','5-2-4','6-2-4','7-2-4'))) else 2
        if re.search(r'Raider|Para',b): mor=1
        elif re.search(r'Pio|Eng',b): mor=3
        elif re.search(r'Mar|SPC',b): mor=2
        elif b.startswith('Bde Gd'): mor=4
        else: mor=2
        return fp,mor
    if k=='plt':
        if re.search(r'Raider',b): return (5 if b.startswith('D-1') else 4),1
        if 'Para' in b: return 4,1
        if re.search(r'Pio|Eng Inf|C-1 Eng|D-1 Eng',b) and 'Rgt' not in b: return 3,3
        if b.startswith(('E-2-5','F-2-5','G-2-5')): return 5,2
        if b.startswith('Bde Gd'): return 4,4
        if b.startswith(('15 Eng','7 Eng')): return 5,4
        if b.startswith('6 Radio'): return 2,5
        return 5,2
    if k=='m60': return 3,(1 if re.match(r'(E-1|B-1)',b) else 2)
    if k=='m81': return 4,(3 if b.startswith('Mort-') else 2)
    return T[k]['fp'],T[k]['mor']
def slug(s): return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
types={};pieces=[]
for f in sorted(os.listdir(IMG)):
    if not (f.endswith(' front.gif') or f.endswith(' front .gif')): continue
    c=classify(f)
    if not c: continue
    b,k,side,_,_=c; t=T[k]; fp,mor=vals(b,k)
    key=f"{side}_{k}_fp{fp}_m{mor}"
    if key not in types:
        types[key]={'key':key,'category':t['cat'],'weapon_label':{'plt':'Inf','mg':'MG','m60':'60mm','m81':'81mm','ig70':'70mm IG','at37':'37mm AT','aa20':'20mm AA','art105':'105mm'}[k],
          'move':{'ma':t['ma'],'ma_color':'w','move_class':'foot'},
          'defense':({'value':mor,'color':'w','target_class':'Area','label':f'Area (morale {mor})'} if t['col']=='r' else {'value':mor,'color':'y','target_class':{'A':'Area','P':'Point','B':'B'}[t['tgt']],'label':f'B-{mor}' if t['tgt']=='B' else f'P-{mor}'}),
          'fire':{'strength':fp,'strength_color':'w' if t['firer']=='A' else 'y','range':t['rng'],'range_color':'w' if t['hi'] else 'k','firer_class':t['firer'],'trajectory':'high' if t['hi'] else 'low'},
          'steps':t['steps'],'steps_source':'TCS 8.2a (pelotón 5; secciones y morteros 2; armas 1; artillería en mapa 4 por BR 1.3)','extra':{},'tow_only':False,'uncertain':[],'members':[]}
    types[key]['members'].append(slug(b))
    back=f.replace(' front.gif',' back.gif').replace(' front .gif',' back.gif')
    pieces.append({'id':slug(b),'name':b,'side':'soviet' if side=='us' else 'german','type_key':key,'category':t['cat'],'images':{'fire':f.replace(' front .gif',' front.gif'),'move':back},'printed':f'FP {fp} R {t["rng"]} {"morale" if t["col"]=="r" else "DEF"} {mor} | {t["firer"]}{t["tgt"]}{t["ma"]}'})
    for im,src in ((f.replace(' front .gif',' front.gif'),f),(back,back)):
        if os.path.exists(IMG+src): shutil.copy(IMG+src,O+'counters/'+im)
for t in types.values(): t['n_members']=len(t['members'])
json.dump({'_meta':{'note':'Bloody Ridge: anatomía TCS antigua (PLAN 3z9); front=cara de fuego (FP grande, alcance en caja, moral roja/defensa amarilla), back=cara de movimiento con tipo tirador/blanco + MA. Valores leídos a ojo de las 90 caras.'},'n_types':len(types),'types':types},open(O+'unit_types.json','w'),ensure_ascii=False,indent=0)
json.dump({'_meta':{'count':len(pieces),'note':'Fichas de Bloody Ridge (módulo VASSAL)'},'pieces':pieces},open(O+'pieces.json','w'),ensure_ascii=False,indent=0)
print(len(types),len(pieces),collections.Counter(p['side'] for p in pieces))
