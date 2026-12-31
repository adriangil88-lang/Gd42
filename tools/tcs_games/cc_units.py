# Convierte data_games/cc/cc_units_raw.json → web/assets/games/cc/{unit_types,pieces,roster}.json + counters (ver PLAN.md 3b)
import json,re,os,shutil,collections
D='data_games/cc/'; O='web/assets/games/cc/'
raw=json.load(open(D+'cc_units_raw.json'))
IMG='/home/claude/games_src/cc/images/'
def slug(s): return re.sub(r'[^a-z0-9]+','-',s.lower()).strip('-')
def num(s): return int(s)
types={}; pieces=[]; unc_all=collections.Counter()
for i,x in enumerate(raw):
    side={'German':'german','Canadian':'canadian'}.get(x['path'][1] if len(x['path'])>1 else '', 'marker')
    mv=x['move_raw']; fr=x['fire_raw']; unc=[]
    box=x['box']
    mv_main=[g for g in mv if g[2]>=56]; fr_main=[g for g in fr if g[2]>=56 or g[2]==fr[1][2]]
    # cara de movimiento: MA [,MA vehículo], [caja], DEF
    ma=mv_main[0]; defg=mv_main[-1]; ma2=mv_main[1] if len(mv_main)==3 else None
    fs=fr[0]; rg=fr[1]; dfr=fr[-1]
    t={}
    cls={'W':'foot','K':'wheeled','Y':'tracked'}
    t['move']={'ma':num(ma[1]),'ma_color':ma[0].lower(),'move_class':cls[ma[0]]}
    if ma2: t['move'].update({'ma_vehicle':num(ma2[1]),'ma_vehicle_color':ma2[0].lower(),'vehicle_move_class':cls[ma2[0]],'ma_foot':num(ma[1]),'dual_ma':'portatropas integrado (TCS 24.2b): MA a pie blanco + MA de vehículo'})
    dc=defg[0]; dv=num(defg[1])
    t['defense']={'value':dv,'color':dc.lower(),'target_class':{'W':'Area','Y':'Point','K':'B'}[dc],'label':{'W':f'Area (morale {dv})','Y':f'P-{dv}','K':f'B-{dv}'}[dc]}
    if dfr[0]!=defg[0] or dfr[1]!=defg[1]: unc.append('defensa distinta en ambas caras')
    t['fire']={'strength':num(fs[1]),'strength_color':fs[0].lower(),'range':num(rg[1]),'range_color':rg[0].lower(),'firer_class':'A' if fs[0]=='W' else 'P','trajectory':'low' if rg[0]=='K' else 'high'}
    pr=x['protos']; kind=pr[1] if len(pr)>1 else pr[0]
    if box: steps=int(box); src='caja de pasos impresa'
    else:
        steps={'5steps':5,'2-stepper':2,'threesome':3}.get(pr[0],1); src='por prototipo de VASSAL ('+pr[0]+')' if pr[0] in('5steps','2-stepper','threesome') else 'sin caja impresa; 1 por defecto'
        unc.append('pasos (sin caja)')
    cat={'armor':'vehicle','AT':'weapon','mortar':'weapon','unit':'infantry' if pr[0]=='5steps' else 'weapon'}.get(kind,'weapon')
    t.update({'category':cat,'weapon_label':x['name'],'steps':steps,'steps_source':src,'extra':{},'tow_only':False,'uncertain':unc})
    sig=json.dumps({k:t[k] for k in('move','defense','fire','steps','category')},sort_keys=True)
    key=None
    for k,v in types.items():
        if v['_sig']==sig: key=k;break
    if key is None:
        key=f"{side}_{cat}_{t['move']['ma']}{t['move']['ma_color']}_{t['fire']['strength']}{t['fire']['strength_color']}r{t['fire']['range']}_d{t['defense']['label'].replace(' ','')}_s{steps}"; key=slug(key); n=2; base=key
        while key in types: key=f'{base}-{n}';n+=1
        t['_sig']=sig; t['key']=key; t['members']=[]; types[key]=t
    types[key]['members'].append(slug(x['name'])+f'-{i}')
    pieces.append({'id':slug(x['name'])+f'-{i}','index':i,'name':x['name'],'side':side,'formation':{'path':x['path']},'type_key':key,'category':types[key]['category'],'images':x['img'],'gpid':x['gpid']})
    for k in unc: unc_all[k]+=1
for t in types.values(): t['n_members']=len(t['members']); del t['_sig']
os.makedirs(O+'counters',exist_ok=True)
n=0;miss=[]
for p in pieces:
    for im in p['images'].values():
        s=IMG+im
        if os.path.exists(s): shutil.copy(s,O+'counters/'+im);n+=1
        else: miss.append(im)
json.dump({'_meta':{'sides':'images.move = cara de movimiento (MA, MA vehículo opcional, caja, DEF); images.fire = cara de fuego (FS, alcance, caja, DEF). Leído por OCR de glifos (tools/tcs_games/glyphs.py) y verificado con muestras.','colors':'W=blanco/A, Y=amarillo/P(tracked), K=negro (wheeled / rango bajo / B-target)','source':'cc_units_raw.json','uncertain_counts':dict(unc_all)},'n_types':len(types),'types':types},open(O+'unit_types.json','w'),ensure_ascii=False,indent=0)
json.dump({'_meta':{'count':len(pieces),'note':'Fichas de Canadian Crucible (módulo VASSAL 1.1.34)'},'pieces':pieces},open(O+'pieces.json','w'),ensure_ascii=False,indent=0)
if not os.path.exists(O+'roster.json'): json.dump({'_meta':{'version':1,'generated':'2026-12-24','sources':['data_games/cc/scenarios_raw.json'],'note':'roster por escenario PENDIENTE'},'units':[],'index':{'by_formation':{},'by_formation_group':{},'by_formation_company':{},'by_template':{}},'aliases_german':{}},open(O+'roster.json','w'))
print(len(types),len(pieces),n,len(miss),miss[:3],dict(unc_all),collections.Counter(p['side'] for p in pieces))
