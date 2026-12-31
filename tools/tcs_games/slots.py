import re,json,sys
src,out=sys.argv[1],sys.argv[2]
t=open(src,encoding='utf8',errors='replace').read()
stack=[];res=[]
tok=re.compile(r'<(/?)VASSAL\.build\.widget\.(\w+)((?:\s+[\w.]+=(?:"[^"]*"|\'[^\']*\'))*)\s*(/?)>')
for m in tok.finditer(t):
    close,kind,attrs,selfc=m.groups()
    nm=re.search(r'(?:entryName|name)=(?:"([^"]*)"|\'([^\']*)\')',attrs); name=(nm.group(1) or nm.group(2)) if nm else None
    if kind=='PieceSlot' and not close:
        e=t.find('</VASSAL.build.widget.PieceSlot>',m.end()); body=t[m.end():e]
        gp=re.search(r'gpid="(\d+)"',attrs)
        protos=re.findall(r'prototype;([^\\\t]*)',body)
        res.append({'name':name,'path':[n for k,n in stack if n],'gpid':int(gp.group(1)) if gp else None,'protos':protos,'png':list(dict.fromkeys(re.findall(r'([^;\\\t/|,]+\.(?:png|gif|jpg))',body)))})
    elif kind in('TabWidget','PanelWidget','BoxWidget','ListWidget','ScrollWidget'):
        if close:
            if stack: stack.pop()
        elif not selfc: stack.append((kind,name))
json.dump(res,open(out,'w'),ensure_ascii=False,indent=0)
print(len(res))
