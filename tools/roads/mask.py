import json,math,numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
im=np.array(Image.open('/tmp/vmfull/images/allmaps.png').convert('RGB')).astype(np.int16)
R,G,B=im[...,0],im[...,1],im[...,2]
ol=(((R+G)//2-B)>=85)&(R>=150)
print(ol.sum())
# rejilla: distancia a líneas del hexgrid -> marcar píxeles a <=2.6 px de cualquier lado de hex
h=json.load(open('/home/claude/gd42/web/assets/hexes.json'))
s=54.27
Hh,Ww=ol.shape
grid=np.zeros((Hh,Ww),bool)
from PIL import ImageDraw
gi=Image.new('L',(Ww,Hh),0); d=ImageDraw.Draw(gi)
for k,v in h.items():
    cx,cy=v[0],v[1]
    pts=[(cx+s*math.cos(math.radians(a)),cy-s*math.sin(math.radians(a))) for a in range(0,360,60)]
    d.line(pts+[pts[0]],fill=255,width=6)
grid=np.array(gi)>0
np.save('/tmp/rx/ol.npy',ol); np.save('/tmp/rx/grid.npy',grid)
m=ol&~grid
Image.fromarray((m*255).astype(np.uint8)).save('/tmp/rx/mask.png')
cx,cy=1193,3979
Image.fromarray((m*255).astype(np.uint8)).crop((cx-500,cy-400,cx+500,cy+400)).save('/tmp/rx/mask_crop.png')
