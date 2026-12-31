import cv2,numpy as np,json
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
H=json.load(open('/home/claude/gd42/web/assets/hexes.json'));E=json.load(open('/home/claude/gd42/web/assets/elev.json'))
P={'N':dict(box=(3248,2,8330,3277),s=(0.995,0.99),d=(-0.806,-0.838)),'S':dict(box=(3262,3273,8327,6470),s=(0.995,0.97),d=(-1.90,-16.34))}
ops={n:np.array(Image.open(f'op{n}-000.jpg').convert('L'))[112:2429,112:3693].astype(np.float32) for n in P}
def xy(n,X,Y,sign):
    x0,y0,x1,y1=P[n]['box'];h,w=ops[n].shape
    u=(X-x0)/(x1-x0)*w;v=(Y-y0)/(y1-y0)*h
    # modelo: A' = warp(A,M) ; B ~ A' shifted by d  => B(p) = A(M^-1 (p - sign*4*d))
    sx,sy=P[n]['s'];dx,dy=P[n]['d']
    return (u*sx+sign*4*dx, v*sy+sign*4*dy)
def hexes_in(n):
    x0,y0,x1,y1=P[n]['box'];return [k for k,v in H.items() if x0+60<v[0]<x1-60 and y0+60<v[1]<y1-60]
if __name__=='__main__':
    for n in P:
        ids=hexes_in(n);print(n,len(ids))
        for sign in (1,-1):
            tex=[];wd=[]
            for k in ids[::3]:
                p=xy(n,H[k][0],H[k][1],sign);x,y=int(p[0]),int(p[1])
                if 30<x<ops[n].shape[1]-30 and 30<y<ops[n].shape[0]-30:
                    r=ops[n][y-20:y+20,x-20:x+20];tex.append(r.std());wd.append(H[k][2]=='woods')
            tex=np.array(tex);wd=np.array(wd);print(' sign',sign,'std woods',tex[wd].mean(),'std clear',tex[~wd].mean())
