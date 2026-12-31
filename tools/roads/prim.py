import pickle,json,math,collections,numpy as np,cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
img=np.array(Image.open('/tmp/vmfull/images/allmaps.png').convert('RGB')).astype(np.int16)
sk=np.load('sk.npy'); dt=np.load('dt.npy'); cl=(dt>0)
R,G,B=img[...,0],img[...,1],img[...,2]
grayish=(R<=185)&(R-B<=62)&(((R+G)//2-B)<65)&(G>=R-20)&(R>=110)
t2=pickle.load(open('typ2.pkl','rb')); t4=pickle.load(open('typ4.pkl','rb'))
h=json.load(open('/home/claude/gd42/web/assets/hexes.json'))
DIR={'N':90,'NE':30,'SE':-30,'S':-90,'SW':-150,'NW':150}
def vec(a): r=math.radians(a); return (math.cos(r),-math.sin(r))
dirof={}
for k,v in h.items():
    for dd,nn in v[5].items(): dirof[(k,nn)]=dd
Hh,Ww=sk.shape
frac={}
for (a,b),v in t4.items():
    w,c,nr,cosf=max(t2[(a,b)])
    dd=dirof[(a,b)]; dx,dy=vec(DIR[dd]); px,py=-dy,dx
    mx,my=h[a][0]+dx*47.0,h[a][1]+dy*47.0; x0,y0=mx+px*c,my+py*c
    tot=g=0
    for y in range(int(y0)-20,int(y0)+21):
        for x in range(int(x0)-20,int(x0)+21):
            if 0<=x<Ww and 0<=y<Hh and cl[y,x] and sk[y,x]==0:
                ds=abs((x-mx)*dx+(y-my)*dy)
                if 4<=ds<=16 and math.hypot(x-x0,y-y0)<=20:
                    # interior: píxel de carretera no casing
                    tot+=1; g+=grayish[y,x]
    frac[(a,b)]=(g/tot if tot else 0,tot)
pickle.dump(frac,open('frac.pkl','wb'))
c=collections.Counter(int(v[0]*10) for v in frac.values() if v[1]>10); print(sorted(c.items()))
