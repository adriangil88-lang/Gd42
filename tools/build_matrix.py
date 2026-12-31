#!/usr/bin/env python3
"""Extrae las reglas numeradas de los PDFs (TCS 4.02 y GD'42) y las cruza con las citas del código -> tools/rules_matrix.json"""
import re, subprocess, json, glob, os
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
def text(pdf): return subprocess.run(['pdftotext', os.path.join(root, 'web/assets/pdf', pdf), '-'], capture_output=True, text=True).stdout
src = ''
for f in glob.glob(os.path.join(root, 'web/src/**/*.js'), recursive=True): src += open(f, encoding='utf8').read() + '\n'
def extract(t, pref):
    out = {}; cur = None
    for line in t.split('\n'):
        m = re.match(r'^(\d{1,2}\.\d{1,2}[a-z]?)\s+(.*)$', line.strip()) if pref == 'tcs' else re.match(r'^(\d{1,2}\.\d{1,2}[a-z]?)\s+(.*)$', line.strip())
        if m and re.match(r'^[A-Z‘’\'"(\[]', m.group(2) or 'X') or (m and m.group(2) == ''):
            cur = m.group(1); out.setdefault(cur, ''); out[cur] += (m.group(2) or '') + ' '
        elif cur and line.strip(): out[cur] += line.strip() + ' '
    return out
res = {}
for pref, pdf in (('TCS', 'TCS_4.02_Reglas.pdf'), ('GD42', 'GD42_Reglas.pdf')):
    d = extract(text(pdf), pref.lower())
    for k, v in d.items():
        v = re.sub(r'\s+', ' ', v).strip()
        if len(v) < 25 or 'Multi-Man Publishing' in v[:60]: continue
        pat = re.escape(k)
        cited = len(re.findall(r'(?<![\d.])' + pat + r'(?![\d])', src))
        parent = re.match(r'^(\d+\.\d+)', k).group(1); pc = len(re.findall(r'(?<![\d.])' + re.escape(parent) + r'(?![\d])', src))
        res[pref + ' ' + k] = {'text': v[:600], 'cited': cited, 'parent_cited': pc}
json.dump(res, open(os.path.join(root, 'tools/rules_matrix.json'), 'w'), ensure_ascii=False, indent=0)
n = len(res); c = sum(1 for v in res.values() if v['cited']); p = sum(1 for v in res.values() if not v['cited'] and v['parent_cited'])
print('reglas', n, 'citadas', c, 'sólo sección padre', p, 'sin cita', n - c - p)
