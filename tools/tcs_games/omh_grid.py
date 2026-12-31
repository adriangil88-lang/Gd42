# Omaha O1: retículo del mapa principal (4 secciones A–D de VASSAL). Genera data_games/omaha/grid.json con centros e ids <sección><col>.<fila>.
import json,math
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
im=Image.open('/home/claude/games_src/omaha/images/Map-Omaha.png').convert('RGB'); W,H=im.size
DX=81.20734985006054; R=DX/1.5
Z={'A':dict(path=[(50,40),(797,41),(1400,295),(2272,460),(3149,703),(4128,805),(4127,3245),(50,3246)],x0=-54,y0=-5,dy=93.7,hOff=-1),
   'B':dict(path=[(8284,3427),(8282,772),(7199,997),(6660,987),(5882,901),(4970,904),(4132,879),(4129,3432)],x0=27,y0=40,dy=93.8,hOff=-50),
   'C':dict(path=[(49,3252),(47,6512),(4120,6509),(4130,3248)],x0=26,y0=40,dy=93.8,hOff=0),
   'D':dict(path=[(4129,3434),(4120,6699),(8282,6698),(8280,3438)],x0=28,y0=40,dy=93.8,hOff=-50)}
def inside(p,poly):
    x,y=p;c=False
    for i in range(len(poly)):
        x1,y1=poly[i];x2,y2=poly[(i+1)%len(poly)]
        if (y1>y)!=(y2>y) and x<(x2-x1)*(y-y1)/(y2-y1)+x1: c=not c
    return c
def linescore(cx,cy,dy):
    # 6 puntos medios de aristas: deben caer sobre la línea gris del retículo
    s=0;ap=dy/2
    for ox,oy in ((0,-ap),(0,ap),(0.75*R,-ap/2),(0.75*R,ap/2),(-0.75*R,-ap/2),(-0.75*R,ap/2)):
        x=int(round(cx+ox));y=int(round(cy+oy))
        if not(0<=x<W-2 and 0<=y<H-2): continue
        best=0
        for ddx in (-2,-1,0,1,2):
            for ddy in (-2,-1,0,1,2):
                r,g,b=im.getpixel((x+ddx,y+ddy))
                if abs(r-g)<14 and abs(g-b)<14 and 90<r<175: best=1
        s+=best
    return s
out={};rep={}
for k,z in Z.items():
    best=None
    for par in (0,1):
        tot=0;n=0
        for c in range(0,110,7):
            for r in range(0,70,5):
                cx=z['x0']+DX*c; cy=z['y0']+z['dy']*(r+(0.5 if (c%2)==par else 0))
                if inside((cx,cy),z['path']): tot+=linescore(cx,cy,z['dy']);n+=1
        rep[(k,par)]=(tot/max(n,1),n)
    par=max((0,1),key=lambda p:rep[(k,p)][0]); z['par']=par
    # ids
    cols=[];hs={}
    for c in range(0,110):
        for r in range(0,72):
            cx=z['x0']+DX*c; cy=z['y0']+z['dy']*(r+(0.5 if (c%2)==par else 0))
            if inside((cx,cy),z['path']): hs[(c,r)]=(round(cx,1),round(cy,1))
    c0=min(c for c,r in hs); rmin=min(r for c,r in hs); rmax=max(r for c,r in hs)
    for (c,r),(x,y) in hs.items():
        out[f'{k}{c+z["hOff"]:02d}.{35-(r-0)+0:02d}' if False else f'{k}|{c}|{r}']=(x,y)
    z['hs']=hs
print({str(k):v for k,v in rep.items()})
json.dump({'zones':{k:{kk:vv for kk,vv in z.items() if kk not in('hs',)} for k,z in Z.items()},'counts':{k:len(z['hs']) for k,z in Z.items()}},open('data_games/omaha/grid_zones.json','w'))
print({k:len(z['hs']) for k,z in Z.items()},{k:(min(c for c,r in z['hs']),max(c for c,r in z['hs']),min(r for c,r in z['hs']),max(r for c,r in z['hs'])) for k,z in Z.items()})

# ---- ids y descarte de hexes fuera del mapa (fondo gris) ----
LAB={'A':lambda r:36-r,'B':lambda r:37-r,'C':lambda r:69-r,'D':lambda r:71-r}
grid={};
for k,z in Z.items():
    for (c,r),(x,y) in z['hs'].items():
        lab=LAB[k](r+(1 if (k=='A' and (c%2)==z['par']) else 0))   # A: las columnas pares impresas (desplazadas) cuelgan un hex más arriba (stagger VASSAL = true); B/C/D: etiqueta = L−r (stagger = false)
        if not (1<=lab<=35): continue
        px=im.getpixel((int(x),int(y))); 
        if abs(px[0]-128)<6 and abs(px[1]-128)<6 and abs(px[2]-128)<6: continue   # fondo gris fuera del mapa
        grid[f'{k}{c+z["hOff"]:02d}.{lab:02d}']=[x,y]
json.dump({'dx':DX,'dy':93.75,'hexes':grid,'note':'ids <sección><col>.<fila>; fila impresa: A 36−r (36−(r+1) en columnas desplazadas), B 37−r, C 69−r, D 71−r; col = c+hOff'},open('data_games/omaha/grid.json','w'))
print('hexes',len(grid))
