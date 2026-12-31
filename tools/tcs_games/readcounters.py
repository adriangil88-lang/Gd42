import pickle,numpy as np,cv2,os,sys,json
from PIL import Image
rows=pickle.load(open('glyphs.pkl','rb')); lab=pickle.load(open('lab.pkl','rb'))
M={0:6,1:1,2:7,3:5,4:4,5:2,6:3,7:8,8:0,9:6,10:1,11:0,12:4,13:3,14:1,15:2,16:0,17:1,18:5,19:1,20:1,22:6,23:3,24:8,25:8}
TX=[];TY=[]
for r,l in zip(rows,lab):
    if int(l) in M: TX.append(cv2.resize(r[6],(20,30),interpolation=cv2.INTER_AREA).flatten()/255.); TY.append(M[int(l)])
TX=np.array(TX,dtype='float32');TY=np.array(TY)
def classify(g):
    v=cv2.resize(g,(20,30),interpolation=cv2.INTER_AREA).flatten().astype('float32')/255.
    d=((TX-v)**2).sum(1); i=d.argmin(); return int(TY[i]),float(d[i])
def masks(a):
    r,g,b=a[:,:,0].astype(int),a[:,:,1].astype(int),a[:,:,2].astype(int)
    return {'W':(a.min(2)>225),'Y':(r>215)&(g>190)&(b<110),'R':(r>190)&(g<60)&(b<60),'K':(a.max(2)<55)}
def read(path):
    im=Image.open(path).convert('RGB')
    if im.size!=(75,75): return None
    a=np.array(im.resize((300,300),Image.LANCZOS)); out=[]
    gl=[]
    for col,m in masks(a).items():
        if col=='R': continue
        n,lb,st,cen=cv2.connectedComponentsWithStats(m.astype('uint8'),8)
        for i in range(1,n):
            x,y,w,h,ar=st[i]
            if 36<=h<=130 and y>=130 and w<=115 and ar>(400 if col=='Y' else 150) and h/w<5:
                g=(lb[y:y+h,x:x+w]==i).astype('uint8')*255; d,dist=classify(g)
                gl.append(dict(c=col,x=int(x),y=int(y),w=int(w),h=int(h),d=d,dist=round(dist,1)))
    # quita contornos negros que rodean a glifos W/Y
    keep=[]
    for g in gl:
        if g['c']=='K' and any(o['c'] in 'WY' and g['x']-6<=o['x'] and o['x']+o['w']<=g['x']+g['w']+6 and g['y']-6<=o['y'] and o['y']+o['h']<=g['y']+g['h']+6 for o in gl): continue
        keep.append(g)
    keep=[g for g in keep if g['dist']<60]
    keep.sort(key=lambda g:g['x'])
    # agrupar en números
    nums=[];cur=None
    for g in keep:
        if cur and g['c']==cur['c'] and g['x']-(cur['x1'])<=14 and abs(g['h']-cur['h'])<=14: cur['s']+=str(g['d']);cur['x1']=g['x']+g['w'];cur['dist']=max(cur['dist'],g['dist'])
        else:
            cur=dict(c=g['c'],s=str(g['d']),x0=g['x'],x1=g['x']+g['w'],h=g['h'],y=g['y'],dist=g['dist']); nums.append(cur)
    # caja roja (pasos): glifo blanco dentro de un rectángulo rojo
    rm=masks(a)['R'].astype('uint8'); n,lb,st,cen=cv2.connectedComponentsWithStats(rm,8); box=None
    for i in range(1,n):
        x,y,w,h,ar=st[i]
        if ar>600 and 30<=w<=140 and y>=130:
            sub=a[y:y+h,x:x+w]; wm=(sub.min(2)>225).astype('uint8'); nn,l2,s2,_=cv2.connectedComponentsWithStats(wm,8)
            ds=[]
            for j in range(1,nn):
                xx,yy,ww,hh,aa=s2[j]
                if hh>=25 and aa>80:
                    g=(l2[yy:yy+hh,xx:xx+ww]==j).astype('uint8')*255; d,dist=classify(g)
                    if dist<60: ds.append((xx,d))
            if ds: box=int(''.join(str(d) for _,d in sorted(ds)))
    for nmm in nums: pass
    return nums,box
if __name__=='__main__':
    d=sys.argv[1]; res={}
    for f in sorted(os.listdir(d)):
        if f.lower().endswith(('.png','.gif')):
            rr=read(os.path.join(d,f))
            if rr is not None:
                r,box=rr
                if r or box: res[f]={'n':[(n['c'],n['s'],n['h']) for n in r],'box':box}
    json.dump(res,open(sys.argv[2],'w')); print(len(res))
