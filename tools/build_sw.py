#!/usr/bin/env python3
"""Genera web/sw.js: caché offline con la lista de todos los archivos de web/ y versión por hash."""
import os, hashlib, json
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web')
files = []
h = hashlib.sha1()
for d, _, fs in os.walk(root):
    for f in sorted(fs):
        p = os.path.join(d, f); rel = os.path.relpath(p, root).replace(os.sep, '/')
        if rel == 'sw.js': continue
        files.append(rel); h.update(rel.encode()); h.update(open(p, 'rb').read())
files.sort()
ver = h.hexdigest()[:10]
js = """/* generado por tools/build_sw.py */
const VER = 'gd42-%s', FILES = %s;
self.addEventListener('install', e => e.waitUntil(caches.open(VER).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VER).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET') return; e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
""" % (ver, json.dumps(files))
open(os.path.join(root, 'sw.js'), 'w').write(js)
print('sw.js', len(files), 'archivos', ver)
