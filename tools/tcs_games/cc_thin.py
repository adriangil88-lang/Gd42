import json,math,numpy as np,cv2
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
a=np.array(Image.open('../cc/images/CC-map.jpg').convert('RGB')); H,W=a.shape[:2]
hsv=cv2.cvtColor(a,cv2.COLOR_RGB2HSV); h_,s_,v_=hsv[...,0],hsv[...,1],hsv[...,2]
A=cv2.cvtColor(a,cv2.COLOR_RGB2LAB)[...,1].astype(np.float32)
dog=cv2.GaussianBlur(A,(0,0),1.5)-cv2.GaussianBlur(A,(0,0),7)
m=(dog>3.0)
orange=((h_<=20)|(h_>=170))&(s_>150)&(v_>170)
hedge=(h_>=25)&(h_<=75)&(v_<110)&(s_>60)
bad=cv2.dilate((orange|hedge|((s_<60)&(v_>235))).astype(np.uint8),np.ones((5,5),np.uint8)).astype(bool)
m&=~bad
m=cv2.morphologyEx(m.astype(np.uint8),cv2.MORPH_OPEN,np.ones((2,2),np.uint8))
n,lab,st,_=cv2.connectedComponentsWithStats(m,8)
keep=np.zeros(n,bool); keep[1:]=(np.maximum(st[1:,2],st[1:,3])>=90)
road=keep[lab]
np.save('thin_road.npy',road)
print(n,keep.sum(),road.mean())
