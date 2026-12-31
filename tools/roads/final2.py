import pickle,json,collections
from ov2 import h,P
def K(a,b): return (a,b) if a<b else (b,a)
rank={'trail':0,'secondary':1}
T={}
for k,v in P.items():
    k=K(*k)
    if v['dt'] is None or v['nsk']<4: T[k]='unk'
    else: T[k]='secondary' if v['dt']>=5.0 else 'trail'
path=pickle.load(open('prim_path.pkl','rb')); path=[K(*p) for p in path if K(*p)!=('N61.12','N62.12')]
seed=set(K(*s) for s in pickle.load(open('prim_seed.pkl','rb')))
prim=set(path)|seed
for k in prim: T[k]='primary'
acc=[K(*x) for x in json.load(open('acc_cross.json'))]
for k in acc: T.setdefault(k,'unk')
# eliminar logos/cajas
def inbox(x,y): 
    return (3300<=x<=4000 and y<=520) or (400<=x<=760 and y>=6150) or (7600<=x and y>=5780) or (1850<=x<=2200 and y>=6200 and False)
bad=[k for k in T if inbox(*h[k[0]][:2]) or inbox(*h[k[1]][:2])]
print('en logos/cajas',len(bad),bad[:10])
for k in bad: del T[k]
def hc():
    m=collections.defaultdict(list)
    for k in T: m[k[0]].append(k); m[k[1]].append(k)
    return m
for it in range(20):
    m=hc(); ch=0
    for hx,ks in m.items():
        if len(ks)!=2: continue
        ts=[T[k] for k in ks]
        if 'primary' in ts: continue
        known=[t for t in ts if t!='unk']
        if not known: continue
        best=max(known,key=lambda t:rank[t])
        for k in ks:
            if T[k]!=best: T[k]=best; ch+=1
    if not ch: break
print(collections.Counter(T.values()))
pickle.dump(T,open('final2.pkl','wb'))
