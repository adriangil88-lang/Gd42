import json,math,pickle,numpy as np,cv2
from PIL import Image
from skimage.morphology import skeletonize
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS=None
mk2=np.load('mk2.npy'); mk=np.load('mk.npy'); ol=np.load('ol.npy')
Hh,Ww=mk2.shape
# relleno de huecos de rejilla con la máscara débil + cierre
cl=cv2.morphologyEx(mk2.astype(np.uint8),cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11)))
# quitar componentes pequeños
lab,n=ndi.label(cl,structure=np.ones((3,3)))
sizes=ndi.sum(cl,lab,index=np.arange(1,n+1))
keep=np.zeros(n+1,bool)
for i,(sl,s) in enumerate(zip(ndi.find_objects(lab),sizes),1):
    hh=sl[0].stop-sl[0].start; ww=sl[1].stop-sl[1].start
    if s>=500 and max(hh,ww)>=80: keep[i]=True
cl=(keep[lab]).astype(np.uint8)
sk=skeletonize(cl>0)
# podar espolones cortos (<12 px)
def neighbors(sk):
    k=np.ones((3,3),np.uint8); k[1,1]=0
    return cv2.filter2D(sk.astype(np.uint8),-1,k,borderType=cv2.BORDER_CONSTANT)
for it in range(10):
    nb=neighbors(sk); ends=(sk)&(nb==1)
    # eliminar extremos ramas <12: iterativo simple (acorta 1 px por iteración, solo 10)
    sk=sk&~ends
sk=skeletonize(cl>0)
np.save('cl2.npy',cl); np.save('sk2.npy',sk)
print(sk.sum())
