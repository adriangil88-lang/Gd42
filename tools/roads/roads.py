import json,math,pickle,numpy as np
from PIL import Image
import cv2
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS=None
img=np.array(Image.open('/tmp/vmfull/images/allmaps.png').convert('RGB')).astype(np.int16)
ol=np.load('ol.npy'); grid=np.load('grid.npy')
m=(ol&~grid).astype(np.uint8)
d=cv2.dilate(m,np.ones((9,9),np.uint8))
lab,n=ndi.label(d,structure=np.ones((3,3)))
cnt=ndi.sum(m,lab,index=np.arange(1,n+1))
objs=ndi.find_objects(lab)
keep=np.zeros(n+1,bool)
for i,(sl,c) in enumerate(zip(objs,cnt),1):
    hh=sl[0].stop-sl[0].start; ww=sl[1].stop-sl[1].start
    if c>=350 and max(hh,ww)>=90: keep[i]=True
print(n,keep.sum())
mk=(m>0)&keep[lab]
np.save('mk.npy',mk)
Image.fromarray((mk*255).astype(np.uint8)).save('mk.png')
