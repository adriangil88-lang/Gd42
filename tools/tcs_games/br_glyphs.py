# Segmenta las cifras de los contadores BR (franja inferior) y guarda los glifos para clasificarlos (PLAN 3z9)
import os,numpy as np,cv2,json,pickle
from PIL import Image
D='/home/claude/games_src/br/images/'
def glyphs(path):
    a=np.array(Image.open(path).convert('RGB')); H,W=a.shape[:2]
    S=6
    up=cv2.resize(a,(W*S,H*S),interpolation=cv2.INTER_CUBIC)
    r,g,b=[up[:,:,i].astype(int) for i in range(3)]
    white=(up.min(2)>215); black=(up.max(2)<75)
    red=(r>120)&(g<70)&(b<70); yellow=(r>200)&(g>190)&(b<120)
    out=[]
    y0=int(40*S)
    def comps(mask,x0,x1,zone,minh):
        m=np.zeros_like(mask,dtype='uint8'); m[y0:, x0*S:x1*S]=mask[y0:, x0*S:x1*S]
        n,lb,st,_=cv2.connectedComponentsWithStats(m,8)
        for i in range(1,n):
            x,y,w,h,ar=st[i]
            if h>=minh*S and ar>12*S and w<16*S: out.append((zone,x,np.array((lb[y:y+h,x:x+w]==i)*255,dtype='uint8')))
    comps(white,0,17,'fp',14)
    comps(black,17,36,'box',9)
    # zona derecha: dígitos blancos sobre rojo / negros sobre amarillo
    rz=red[y0:,35*S:52*S].sum(); yz=yellow[y0:,35*S:52*S].sum()
    if rz>yz: comps(white,36,52,'mor',9); kind='red'
    else: comps(black,36,52,'mor',9); kind='yellow'
    return out,kind
