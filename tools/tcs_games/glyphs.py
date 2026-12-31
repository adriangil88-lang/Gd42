import json,sys,glob,os
import numpy as np, cv2
from PIL import Image
imgdir=sys.argv[1]
def masks(a):
    r,g,b=a[:,:,0].astype(int),a[:,:,1].astype(int),a[:,:,2].astype(int)
    return {'W':(a.min(2)>225),'Y':(r>215)&(g>190)&(b<110),'K':(a.max(2)<55)}
rows=[]
for f in sorted(os.listdir(imgdir)):
    if not f.lower().endswith(('.png','.gif')): continue
    try: im=Image.open(os.path.join(imgdir,f)).convert('RGB')
    except: continue
    if im.size!=(75,75): continue
    a=np.array(im.resize((300,300),Image.LANCZOS))
    for col,m in masks(a).items():
        m=m.astype('uint8')
        n,lab,st,cen=cv2.connectedComponentsWithStats(m,8)
        for i in range(1,n):
            x,y,w,h,ar=st[i]
            if h>=60 and y>=150 and w<=110 and ar>400:  # digit-height glyph in lower half
                g=(lab[y:y+h,x:x+w]==i).astype('uint8')*255
                rows.append((f,col,int(x),int(y),int(w),int(h),g))
print(len(rows))
import pickle; pickle.dump(rows,open('glyphs.pkl','wb'))
