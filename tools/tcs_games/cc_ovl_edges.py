import json,math,sys
from PIL import Image,ImageDraw
Image.MAX_IMAGE_PIXELS=None
g=json.load(open('/home/claude/gd42/data_games/cc/grid.json'))['hexes']; E=json.load(open('cc_edges.json'))
x0,y0=int(sys.argv[1]),int(sys.argv[2])
im=Image.open('../cc/images/CC-map.jpg').convert('RGB'); d=ImageDraw.Draw(im)
for k,e in E.items():
    p=k.split('|')
    if p[1].startswith('out'): continue
    A,B=g[p[0]],g[p[1]]; mx,my=(A[0]+B[0])/2,(A[1]+B[1])/2
    if not(x0<mx<x0+900 and y0<my<y0+600): continue
    dx,dy=B[0]-A[0],B[1]-A[1]; L=math.hypot(dx,dy); ux,uy=-dy/L,dx/L; h=27
    for col,c,off in (((255,0,255),e['hcov']>=0.3,0),((0,255,255),e['oruns']>=4,3),((0,0,255),e['river']>0.1,-3),((255,0,0),e['white']>0.12,6)):
        if c: d.line([mx-ux*h+off*dx/L,my-uy*h+off*dy/L,mx+ux*h+off*dx/L,my+uy*h+off*dy/L],fill=col,width=3)
im.crop((x0,y0,x0+900,y0+600)).save(sys.argv[3])
