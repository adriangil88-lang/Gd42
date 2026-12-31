# Bloody Ridge: despliegue DSL de los escenarios 5.2–5.5 (PLAN 3z6) sobre roster.json. Tokens como CC (`cc:r=N@HEX`, `cc:rb=N@HEX` = sin cruzar río, `cc:hex=H`), llegadas `enter at ZONA on HHMM turn day D`.
import json,re,collections
O='web/assets/games/br/'
R=json.load(open(O+'roster.json'));U={u['uid']:u for u in R['units']}
R1='1st Raider Bn';R2='1st Para Bn';R3='1st Pioneer Bn';R4='1st Engineer Bn';M='2/5 Marines';A5='5/11 Marines';SW='11th Special Wpns'
J1='1/124 (18 Div)';J3='3/124 (18 Div)';JR='124 Rgt (18 Div)';J4='2/4 (2 Div)';JB='35 Bde'
def pool(sid,side): return [u for u in R['units'] if u['uid'].startswith(sid+':') and u['side']==side]
def sel(sid,side,used,bn,co=None,pat=None,n=None):
    out=[]
    for u in pool(sid,side):
        if u['uid'] in used: continue
        if bn and u['battalion']!=bn: continue
        if co and u['company'] not in co: continue
        if pat and not re.search(pat,u['name']): continue
        out.append(u['uid'])
        if n and len(out)>=n: break
    used.update(out); return out
def B(bn,co=None,pat=None,n=None): return (bn,co,pat,n)
def line(sid,side,used,label,loc,specs):
    uids=[]
    for bn,co,pat,n in specs: uids+=sel(sid,side,used,bn,co,pat,n)
    return {'line':label,'location':loc,'kind':'setup','brackets':[],'losses':[],'uids':uids,'n_units':len(uids),'steps':0}
def us52(sid,used):
    L=[]
    L.append(line(sid,'soviet',used,'A-1st Raider Bn + 1 E MG','cc:r=1@19.15',[B(R1,['A']),B(R1,['E'],'MG',1)]))
    L.append(line(sid,'soviet',used,'B-1st Raider Bn + 1 E MG','cc:r=2@19.11',[B(R1,['B']),B(R1,['E'],'MG',1)]))
    L.append(line(sid,'soviet',used,'C-1st Raider Bn + 1 E MG','cc:r=2@14.08',[B(R1,['C']),B(R1,['E'],'MG',1)]))
    L.append(line(sid,'soviet',used,'D-1st Raider Bn','cc:hex=14.17',[B(R1,['D'])]))
    L.append(line(sid,'soviet',used,'E-1st Raider Bn 60mm','cc:hex=16.16',[B(R1,['E'],'60mm')]))
    L.append(line(sid,'soviet',used,'B-1st Para Bn','cc:r=2@25.18',[B(R2,['B'])]))
    L.append(line(sid,'soviet',used,'C-1st Para Bn','cc:r=2@21.16',[B(R2,['C'])]))
    L.append(line(sid,'soviet',used,'A-1st Para Bn','cc:r=2@22.13',[B(R2,['A'])]))
    L.append(line(sid,'soviet',used,'1st Pioneer Bn','cc:r=3@8.12',[B(R3)]))
    L.append(line(sid,'soviet',used,'11th Special Wpns Battery','cc:r=2@13.20',[B(SW)]))
    return L
def jp52(sid,used):
    L=[]
    L.append(line(sid,'german',used,'1-124-18 y 124-18','cc:rb=3@17.01',[B(J1),B(JR)]))
    L.append(line(sid,'german',used,'3-124-18','cc:r=5@31.01',[B(J3)]))
    return L
def us54(sid,used):
    L=[]
    L.append(line(sid,'soviet',used,'A-1st Raider Bn + 1 E MG','cc:r=2@12.11',[B(R1,['A']),B(R1,['E'],'MG',1)]))
    L.append(line(sid,'soviet',used,'B-1st Raider Bn + 1 E MG','cc:r=2@18.14',[B(R1,['B']),B(R1,['E'],'MG',1)]))
    L.append(line(sid,'soviet',used,'C-1st Raider Bn + 1 E MG + 60mm','cc:r=2@16.16',[B(R1,['C']),B(R1,['E'],'MG',1),B(R1,['E'],'60mm')]))
    L.append(line(sid,'soviet',used,'D-1st Raider Bn','cc:hex=17.18',[B(R1,['D'])]))
    L.append(line(sid,'soviet',used,'A-1st Para Bn','cc:r=2@23.19',[B(R2,['A'])]))
    L.append(line(sid,'soviet',used,'B-1st Para Bn','cc:r=2@22.15',[B(R2,['B'])]))
    L.append(line(sid,'soviet',used,'C-1st Para Bn','cc:r=2@25.18',[B(R2,['C'])]))
    L.append(line(sid,'soviet',used,'1st Pioneer Bn','cc:r=3@8.12',[B(R3)]))
    L.append(line(sid,'soviet',used,'11th Special Wpns Co','cc:r=2@13.20',[B(SW)]))
    L.append(line(sid,'soviet',used,'C-1-Eng','cc:r=2@12.20',[B(R4,['C'])]))
    L.append(line(sid,'soviet',used,'D-1-Eng','cc:r=2@14.12',[B(R4,['D'])]))
    for c,h in (('N','16.31'),('O','17.31'),('P','18.31')): L.append(line(sid,'soviet',used,f'{c}-5-11 105mm','cc:r=1@'+h,[B(A5,[c])]))
    L.append(line(sid,'soviet',used,'2/5 Marines (reserva)','enter at D on 2400 turn day 13 Sep',[B(M)]))
    return L
def jp54(sid,used):
    return [line(sid,'german',used,'1-124-18 y 124-18','cc:r=3@16.10',[B(J1),B(JR)]),line(sid,'german',used,'2-4-2','cc:r=3@21.10',[B(J4)]),
            line(sid,'german',used,'3-124-18','cc:r=3@27.10',[B(J3)]),line(sid,'german',used,'35th Bde (Guard Co, 15 Eng, 7 Eng, 6 Radio)','cc:r=2@19.05',[B(JB)])]
def reinf_jp(sid,used):
    return [line(sid,'german',used,'35th Bde (refuerzo 0600 13 Sep)','enter at A on 0600 turn day 13 Sep',[B(JB)]),
            line(sid,'german',used,'2-4-2 (refuerzo 0600 13 Sep, borde sur entre A y B)','enter at AB on 0600 turn day 13 Sep',[B(J4)])]
def reinf_us53(sid,used):
    L=[]
    for c,h in (('N','16.31'),('O','17.31'),('P','18.31')): L.append(line(sid,'soviet',used,f'{c}-5-11 105mm (0900 13 Sep)',f'enter at {h} on 0900 turn day 13 Sep',[B(A5,[c])]))
    return L
SC={'5.2':('2000 12 Sep','0600 13 Sep'),'5.3':('2000 12 Sep','1400 13 Sep'),'5.4':('1800 13 Sep','1400 14 Sep'),'5.5':('2000 12 Sep','1400 14 Sep')}
for sid,(f,l) in SC.items():
    uu=set();uj=set()
    if sid=='5.4': us=us54(sid,uu);jp=jp54(sid,uj)
    else:
        us=us52(sid,uu);jp=jp52(sid,uj)
        if sid in('5.3','5.5'):
            us+=reinf_us53(sid,uu);jp+=reinf_jp(sid,uj)
        if sid=='5.5':
            us.append(line(sid,'soviet',uu,'2/5 Marines (reserva)','enter at D on 2400 turn day 13 Sep',[B(M)]))
            us.append(line(sid,'soviet',uu,'C-1-Eng, D-1-Eng (Op Sheet de reserva, Entry C)','enter at C on 2000 turn day 12 Sep',[B(R4)]))
    sc=R['scenarios'][sid];sc.update({'first':f,'last':l,'soviet':{'units':us},'german':{'units':jp},'setup_source':'texto BR_Rules 5.2–5.5 (PLAN 3z6)'})
    print(sid,'USMC',sum(x['n_units'] for x in us),'de',len(pool(sid,'soviet')),'| JP',sum(x['n_units'] for x in jp),'de',len(pool(sid,'german')))
json.dump(R,open(O+'roster.json','w'),ensure_ascii=False,indent=0)
