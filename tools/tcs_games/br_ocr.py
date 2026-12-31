# Lee cifras de los contadores de Bloody Ridge (GIF 65x65, anatomía antigua TCS: PLAN 3z9). Salida data_games/br/br_units_raw.json
import os,sys,json,re,subprocess,tempfile
from PIL import Image
D='/home/claude/games_src/br/images/'
def ocr(im,psm=8):
    with tempfile.NamedTemporaryFile(suffix='.png',delete=False) as f: p=f.name
    im.save(p)
    out=subprocess.run(['tesseract',p,'-','--psm',str(psm),'-c','tessedit_char_whitelist=0123456789'],capture_output=True,text=True).stdout.strip()
    os.unlink(p); return out
def fields(path):
    im=Image.open(path).convert('RGB'); W,H=im.size
    # tres campos en la franja inferior (y 40..65): FP grande izq, caja de alcance centro, moral/defensa dcha
    y0=int(H*0.62)
    segs={'fp':(0,y0,int(W*.33),H),'rng':(int(W*.28),y0,int(W*.72),H),'mor':(int(W*.66),y0,W,H)}
    out={}
    for k,b in segs.items():
        c=im.crop(b).resize(((b[2]-b[0])*8,(b[3]-b[1])*8),Image.LANCZOS)
        out[k]=ocr(c)
    return out
if __name__=='__main__':
    res={}
    for f in sorted(os.listdir(D)):
        if f.endswith(' front.gif') or f.endswith(' back.gif') :
            res[f]=fields(D+f)
    json.dump(res,open('data_games/br/br_units_raw.json','w'),ensure_ascii=False,indent=0)
    for k in list(res)[:0]: print(k,res[k])
