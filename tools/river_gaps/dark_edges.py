import cv2,numpy as np,json,math
from PIL import Image
H=json.load(open('/home/claude/gd42/web/assets/hexes.json'));E=json.load(open('/home/claude/gd42/web/assets/elev.json'))
R=json.load(open('regW.json'));im=np.array(Image.open('/mnt/user-data/uploads/3e066837-image.jpg').convert('L'))[0:1566,47:1060].astype(np.float32)
x0,y0,x1,y1=R['box']
def toimg(X,Y,sign):
    u=(X-x0)/(x1-x0)*R['w'];v=(Y-y0)/(y1-y0)*R['h']
    return u*R['sx']+sign*R['dx'],v*R['sy']+sign*R['dy']
ANG={'N':-90,'NE':-30,'SE':30,'S':90,'SW':150,'NW':210}
Rr=54.27;ap=Rr*math.sqrt(3)/2
def edges(zone='W'):
    seen=set()
    for k,v in H.items():
        if not k.startswith(zone):continue
        for d,q in v[5].items():
            if q not in H or not q.startswith(zone):continue
            key=tuple(sorted((k,q)))
            if key in seen:continue
            seen.add(key);yield k,d,q
def score(k,d,sign):
    cx,cy=H[k][0],H[k][1];a=math.radians(ANG[d])
    mx,my=cx+ap*math.cos(a),cy+ap*math.sin(a);tx,ty=-math.sin(a),math.cos(a)
    vals=[]
    for t in np.linspace(-0.35*Rr,0.35*Rr,9):
        X,Y=mx+t*tx,my+t*ty
        for off in np.linspace(-3.5,3.5,15)/0.309:   # ±3.5 px imagen
            u,v=toimg(X+off*math.cos(a),Y+off*math.sin(a),sign)
            ui,vi=int(round(u)),int(round(v))
            if 0<=ui<im.shape[1] and 0<=vi<im.shape[0]:vals.append(im[vi,ui])
    vals=np.array(vals);return float((vals<105).mean()) if len(vals) else 0.0
if __name__=='__main__':
    for sign in (1,-1):
        S=[];F=[]
        for k,d,q in edges():
            s=score(k,d,sign);fl=(d in E[k][2]) or any(dd in E[q][2] for dd,qq in H[q][5].items() if qq==k)
            S.append(s);F.append(fl)
        S=np.array(S);F=np.array(F);print('sign',sign,'edges',len(S),'steep engine',F.sum(),'score steep mean %.3f others %.3f'%(S[F].mean(),S[~F].mean()))
