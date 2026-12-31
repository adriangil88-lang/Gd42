import pickle,json
from PIL import Image,ImageDraw
Image.MAX_IMAGE_PIXELS=None
P=pickle.load(open('pipe2.pkl','rb'))
h=json.load(open('/home/claude/gd42/web/assets/hexes.json'))
def cls(k):
    v=P[k]
    if v['dt'] is None or v['nsk']<4: return 'unk'
    if v['gf']>=0.25 and v['tot']>10: return 'primary'
    return 'secondary' if v['dt']>=5.0 else 'trail'
col={'primary':(0,200,0),'secondary':(255,0,0),'trail':(0,80,255),'unk':(255,0,255)}
im=None
def render(x0,y0,x1,y1,fn,sc=1,clsf=cls):
    global im
    if im is None: im=Image.open('/tmp/vmfull/images/allmaps.png').convert('RGB')
    cr=im.crop((x0,y0,x1,y1))
    if sc!=1: cr=cr.resize((int((x1-x0)*sc),int((y1-y0)*sc)))
    d=ImageDraw.Draw(cr)
    for k in P:
        a,b=k
        if not(x0-100<h[a][0]<x1+100 and y0-100<h[a][1]<y1+100): continue
        mx=(h[a][0]+h[b][0])/2;my=(h[a][1]+h[b][1])/2; c=col[clsf(k)]
        # marcar el punto de cruce con un círculo y un trazo corto
        d.ellipse([(mx-x0)*sc-5,(my-y0)*sc-5,(mx-x0)*sc+5,(my-y0)*sc+5],outline=c,width=3)
    cr.save(fn)
