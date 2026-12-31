# Ronda 56c: ¿el relieve (borde blanco + sombra) de los contornos de allmaps.png lleva el SIGNO de la pendiente?
# Resultado: el histograma de dirección del gradiente en los píxeles de contorno se concentra (luz fija, emboss de línea),
# y los pares de vecinos con |dh|>=10 que cruzan un contorno son <60 en todo el mapa: no hay muestra para validar un signo.
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
Image.MAX_IMAGE_PIXELS=None
im=np.asarray(Image.open('/tmp/vmfull/images/allmaps.png').convert('L')).astype(float)
c=np.load('/tmp/cmask_long.npy');ys,xs=np.nonzero(c)
g=ndi.gaussian_filter(im,6);gy,gx=np.gradient(g)
m=np.hypot(gx[ys,xs],gy[ys,xs])>0.3
print(np.histogram(np.degrees(np.arctan2(gy[ys,xs],gx[ys,xs]))[m],bins=12,range=(-180,180))[0])
