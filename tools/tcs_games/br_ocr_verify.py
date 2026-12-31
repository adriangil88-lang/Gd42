# Ronda 126 — verificación INDEPENDIENTE (tesseract, no la lectura a ojo ni br_glyphs) de FP / alcance / moral-defensa de los tipos de unidad de BR desde los GIF frontales del módulo.
# Uso: python3 tools/tcs_games/br_ocr_verify.py  → escribe data_games/br/ocr_verify.json {tipo:{miembro:{fp,rng,mor}}}
import json,subprocess,os,sys
from PIL import Image,ImageOps
IM='/home/claude/games_src/br/images/'
U=json.load(open('web/assets/games/br/unit_types.json'))['types']; R={u['template_id']:u for u in json.load(open('web/assets/games/br/roster.json'))['units']}
def ocr(img,wl='0123456789'):
    img=ImageOps.autocontrast(img.convert('L')).resize((img.width*8,img.height*8),Image.LANCZOS); img.save('/tmp/_o.png')
    out=[]
    for inv in (False,True):
        im=ImageOps.invert(img) if inv else img; im=im.point(lambda p:255 if p>128 else 0); im=ImageOps.expand(im,30,fill=255); im.save('/tmp/_o2.png')
        r=subprocess.run(['tesseract','/tmp/_o2.png','-','--psm','10','-c','tessedit_char_whitelist='+wl],capture_output=True,text=True).stdout.strip(); out.append(r)
    return out
def ocrw(img):   # dígito BLANCO sobre fondo de color: máscara de blancos
    import numpy as np
    a=np.array(img.convert('RGB')).astype(int); m=((a.min(2)>215)*255).astype('uint8'); im=Image.fromarray(255-m).resize((img.width*8,img.height*8),Image.NEAREST); im=ImageOps.expand(im,30,fill=255); im.save('/tmp/_o3.png')
    return [subprocess.run(['tesseract','/tmp/_o3.png','-','--psm',p,'-c','tessedit_char_whitelist=0123456789'],capture_output=True,text=True).stdout.strip() for p in ('10','7')]
def ocrma(img):   # cara posterior: «AA6» blanco con sombra negra; se lee el dígito final
    import numpy as np
    a=np.array(img.convert('RGB')).astype(int); m=((a.min(2)>215)*255).astype('uint8'); im=Image.fromarray(255-m).resize((img.width*8,img.height*8),Image.NEAREST); im=ImageOps.expand(im,30,fill=255); im.save('/tmp/_o4.png'); out=[]
    for ps in ('7','8'):
        t=subprocess.run(['tesseract','/tmp/_o4.png','-','--psm',ps,'-c','tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'],capture_output=True,text=True).stdout.strip(); out.append(''.join(ch for ch in t if ch.isdigit()))
    d=img.crop((img.width*5//8,0,img.width,img.height)); a2=np.array(d.convert('RGB')).astype(int)
    for thr in (200,225):
        m2=((a2.min(2)>thr)*255).astype('uint8'); im2=ImageOps.expand(Image.fromarray(255-m2).resize((d.width*10,d.height*10),Image.NEAREST),40,fill=255); im2.save('/tmp/_o5.png')
        out.append(subprocess.run(['tesseract','/tmp/_o5.png','-','--psm','10','-c','tessedit_char_whitelist=0123456789'],capture_output=True,text=True).stdout.strip())
    return out
res={}
for k,t in U.items():
    for m in t['members'][:3]:
        f=IM+R[m]['name'].replace('  ',' ')+' front.gif' if False else None
        # nombre del GIF: «<nombre> front.gif» tal como lo guarda el roster (name ya es el del contador)
        if m not in R: continue
        nm=R[m]['name']+' front.gif'
        if not os.path.exists(IM+nm): continue
        im=Image.open(IM+nm).convert('RGB')
        res.setdefault(k,{})[m]={'fp':ocr(im.crop((0,40,17,65)))+ocrw(im.crop((0,38,17,65))),'rng':ocr(im.crop((17,43,35,63))),'mor':ocr(im.crop((34,40,50,64))),'ma':ocrma(Image.open(IM+R[m]['name']+' back.gif').crop((0,40,65,65)) if os.path.exists(IM+R[m]['name']+' back.gif') else Image.new('RGB',(65,25),'white'))}
json.dump(res,open('data_games/br/ocr_verify.json','w'),ensure_ascii=False)
print(len(res),'tipos'); 
for k in list(res)[:6]: print(k,U[k]['fire']['strength'],U[k]['fire']['range'],U[k]['defense']['value'],json.dumps(list(res[k].values())[0]))
