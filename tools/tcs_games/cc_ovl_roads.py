import json,math,sys
from PIL import Image,ImageDraw
Image.MAX_IMAGE_PIXELS=None
g=json.load(open('/home/claude/gd42/data_games/cc/grid.json'))['hexes']; D=json.load(open('cc_roads.json'))
x0,y0=int(sys.argv[1]),int(sys.argv[2])
im=Image.open('../cc/images/CC-map.jpg').convert('RGB'); d=ImageDraw.Draw(im)
for k,e in D['edges'].items():
    A,B=[g[p] for p in k.split('|')]; mx,my=(A[0]+B[0])/2,(A[1]+B[1])/2
    if x0<mx<x0+900 and y0<my<y0+600:
        for c,f in (((255,0,0),e['prim']),((0,0,255),e['brown'])):
            if f: d.line([A[0],A[1],B[0],B[1]],fill=c,width=4)
for k,c in D['center'].items():
    X,Y=g[k]
    if x0<X<x0+900 and y0<Y<y0+600 and c['rail']>0.3: d.ellipse([X-9,Y-9,X+9,Y+9],outline=(0,255,0),width=3)
im.crop((x0,y0,x0+900,y0+600)).save(sys.argv[3])
