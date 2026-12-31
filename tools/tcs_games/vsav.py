import re,glob,zipfile,json,os,sys
import numpy as np
def load(f):
    d=zipfile.ZipFile(f).read('savedGame'); key=int(d[5:7],16); return bytes(b^key for b in bytes.fromhex(d[7:].decode())).decode('latin1')
COLS=range(1,64); 
def hexid(x,y,x0=202.94,dx=81.283):
    c=int(round((x-x0)/dx))
    if c<1: c=1
    base,sl=(3494.12,94.112) if c%2==0 else (3536.04,93.808)
    r=int(round((base-y)/sl))
    return '%02d.%02d'%(c,r)
def parse(f):
    body=load(f); out=[]
    for r in body.split('\x1b'):
        if not r.startswith('+/') or 'piece;;;' not in r: continue
        m=re.search(r'piece;;;([^;]*);([^/]*)/',r); 
        g=re.search(r'null;0;0;(\d+);\d+;ppScale',r)
        loc=re.search(r'(Main Map);(\d+);(-?\d+);(-?\d+);',r[-400:])
        out.append({'img':m.group(1) if m else None,'name':m.group(2) if m else None,'gpid':int(g.group(1)) if g else None,
                    'map':loc.group(1) if loc else None,'x':int(loc.group(3)) if loc else None,'y':int(loc.group(4)) if loc else None})
    return out
if __name__=='__main__':
    for f in sorted(glob.glob(sys.argv[1]+'/*.vsav')):
        ps=parse(f); onmap=[p for p in ps if p['map']]
        print(os.path.basename(f),len(ps),'en mapa',len(onmap))
