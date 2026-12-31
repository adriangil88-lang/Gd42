# Extrae del buildFile del módulo VASSAL (fuente independiente) cada PieceSlot: nombre, ruta de formación (Tab/Panel/Box), gpid e imágenes png en orden.
import re, json
t=open('/tmp/vm/buildFile',encoding='utf8',errors='replace').read()
stack=[];out=[]
for m in re.finditer(r'<(/?)VASSAL\.build\.widget\.(\w+)([^>]*)>|<VASSAL\.build\.widget\.PieceSlot[^>]*>[^<]*',t):
    pass
tok=re.compile(r'<(/?)VASSAL\.build\.widget\.(\w+)((?:\s+\w+=(?:"[^"]*"|\'[^\']*\'))*)\s*(/?)>')
pos=0
for m in tok.finditer(t):
    close,kind,attrs,selfc=m.groups()
    name=(re.search(r'entryName=(?:"([^"]*)"|\'([^\']*)\')',attrs) or [None,None,None]); name=(name[1] or name[2]) if name else None
    if kind=='PieceSlot' and not close:
        e=t.find('</VASSAL.build.widget.PieceSlot>',m.end()); body=t[m.end():e]
        gp=re.search(r'gpid="(\d+)"',attrs)
        out.append({'name':name,'path':[n for k,n in stack if n],'gpid':int(gp.group(1)) if gp else None,'png':re.findall(r'([^;\\\t/|]+\.(?:png|gif|jpg))',body)})
    elif kind in('TabWidget','PanelWidget','BoxWidget','ListWidget','ScrollWidget'):
        if close: stack.pop()
        elif not selfc: stack.append((kind,name))
json.dump(out,open('tests/oracle/data/vmod_slots.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(out)); print(out[0]); print(out[-1])
