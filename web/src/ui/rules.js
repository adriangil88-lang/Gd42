// Visor de reglas consultable: GD'42 y TCS v4.02 (texto extraído de los PDF de reglas; sin tablas gráficas). Búsqueda, índice y enlaces entre reglas.
(function () {
  let DATA = null, ov = null, cur = 'gd', chap = '', q = '';
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const doc = id => DATA.docs.find(d => d.id === id);
  const ids = {}; // id -> {docId: idx}
  async function load() { if (DATA) return; const r = await fetch('assets/rules.json'); DATA = await r.json(); const gid = new URLSearchParams(location.search).get('game'); if (gid && gid !== 'gd42') { try { const g = await fetch('assets/games/' + gid + '/rules.json'); if (g.ok) { const gj = await g.json(); DATA.docs = gj.docs.concat(DATA.docs.filter(d => d.id !== 'gd')); cur = gj.docs[0].id; } } catch (e) { /* sin reglas propias del juego: sólo TCS */ } } for (const d of DATA.docs) { ids[d.id] = {}; d.blocks.forEach((b, i) => { if (!(b.id in ids[d.id])) ids[d.id][b.id] = i; }); } }
  // enlaces a otras reglas: "TCS 6.14a" -> TCS; "6.14a"/"rule 6.14" -> mismo documento si existe
  function linkify(t, docId, hi) {
    let h = esc(t);
    h = h.replace(/(TCS\s+(?:rules?\s+)?)?(\b\d{1,2}\.\d{1,2}[a-z]?\d?\b)/g, (m, tcs, id) => { const target = tcs ? 'tcs' : docId; return ids[target] && id in ids[target] ? (tcs || '') + '<a href="#" class="rl" data-d="' + target + '" data-i="' + id + '">' + id + '</a>' : m; });
    if (hi) { const re = new RegExp('(' + hi.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![^<]*>)', 'ig'); h = h.replace(re, '<mark>$1</mark>'); }
    return h.replace(/\n/g, '<br>'); }
  function render(auto) {
    const d = doc(cur), body = ov.querySelector('#rlBody'); let blocks, note = '';
    if (q) { const ql = q.toLowerCase(), idm = /^\d{1,2}\.\d{1,2}[a-z]?\d?$/.test(q.trim());
      blocks = d.blocks.map((b, i) => [b, i]).filter(([b]) => (idm ? b.id === q.trim() || b.id.startsWith(q.trim()) : b.t.toLowerCase().includes(ql)));
      note = blocks.length + ' resultado(s) en ' + d.title + (blocks.length > 120 ? ' (mostrando 120)' : ''); blocks = blocks.slice(0, 120);
      if (!blocks.length && DATA.docs.length > 1) { const o = DATA.docs.find(x => x.id !== cur); const n = o.blocks.filter(b => idm ? b.id === q.trim() || b.id.startsWith(q.trim()) : b.t.toLowerCase().includes(ql)).length; if (n && auto) { cur = o.id; chap = ''; syncTabs(); chapters(); return render(); } if (n) note += ' · ' + n + ' en ' + o.title; } }
    else { blocks = d.blocks.map((b, i) => [b, i]).filter(([b]) => !chap || b.c === chap || (chap === '__0' && b.c === '')); note = chap ? '' : 'Elige un capítulo o busca un término (p. ej. "overwatch", "6.14").'; if (!chap) blocks = []; }
    body.innerHTML = (note ? '<div style="opacity:.75;margin:6px 0">' + esc(note) + '</div>' : '') + blocks.map(([b, i]) => '<div class="rb" id="rb' + cur + i + '" style="margin:8px 0;padding:6px 8px;border-left:3px solid ' + (b.id.endsWith('.0') ? '#c9a227' : '#3d5a80') + ';background:#ffffff08"><b style="color:#9fc3ff">' + esc(b.id) + '</b> ' + linkify(b.t, cur, q && !/^\d{1,2}\.\d/.test(q) ? q : '') + (q && b.c ? '<div style="opacity:.5;font-size:11px;margin-top:3px">' + esc(b.c) + '</div>' : '') + '</div>').join('');
    for (const a of body.querySelectorAll('a.rl')) a.onclick = e => { e.preventDefault(); go(a.dataset.d, a.dataset.i); };
  }
  function chapters() { const d = doc(cur), s = new Set(); const o = []; for (const b of d.blocks) if (b.c && !s.has(b.c)) { s.add(b.c); o.push(b.c); } const sel = ov.querySelector('#rlCh'); sel.innerHTML = '<option value="">Capítulo…</option>' + (d.blocks.some(b => !b.c) ? '<option value="__0">Introducción</option>' : '') + o.map(c => '<option value="' + esc(c) + '">' + esc(c) + '</option>').join(''); sel.value = chap; }
  function go(docId, id) { cur = docId; q = ''; ov.querySelector('#rlQ').value = ''; const i = ids[cur][id]; chap = i != null ? doc(cur).blocks[i].c || '__0' : ''; syncTabs(); chapters(); render(); if (i != null) { const el = ov.querySelector('#rb' + cur + i); if (el) { el.scrollIntoView({ block: 'center' }); el.style.outline = '2px solid #c9a227'; setTimeout(() => el.style.outline = '', 2500); } } }
  function syncTabs() { for (const b of ov.querySelectorAll('.rlTab')) b.style.background = b.dataset.d === cur ? '#2f5d9b' : '#2a3342'; }
  async function open(arg) {
    await load(); if (ov) ov.remove();
    ov = document.createElement('div'); ov.id = 'rlOv'; ov.style.cssText = 'position:fixed;inset:0;background:#000a;z-index:98;display:flex;align-items:stretch;justify-content:center';
    ov.innerHTML = '<div style="background:#1d2430;color:#e8e8e8;width:100%;max-width:900px;display:flex;flex-direction:column;font:14px/1.45 sans-serif"><div style="display:flex;gap:6px;align-items:center;padding:8px;border-bottom:1px solid #3a4558;flex-wrap:wrap"><b>Reglas</b>' + DATA.docs.map(d => '<button class="rlTab" data-d="' + d.id + '" style="padding:5px 10px;color:#fff;border:0;border-radius:5px">' + (d.id === 'gd' ? "GD'42" : 'TCS 4.02') + '</button>').join('') + '<input id="rlQ" type="search" placeholder="Buscar texto o regla (6.14)…" style="flex:1;min-width:150px;padding:6px"><select id="rlCh" style="padding:6px;max-width:200px"></select><button id="rlX" style="padding:5px 12px">Cerrar</button></div><div id="rlBody" style="overflow:auto;padding:8px 12px;flex:1"></div><div style="padding:4px 10px;font-size:11px;opacity:.6">Texto de los reglamentos aportados (sin tablas ni gráficos). Los enlaces azules saltan a la regla citada.</div></div>';
    document.body.appendChild(ov);
    ov.querySelector('#rlX').onclick = close; ov.onclick = e => { if (e.target === ov) close(); };
    for (const b of ov.querySelectorAll('.rlTab')) b.onclick = () => { cur = b.dataset.d; chap = ''; syncTabs(); chapters(); render(); };
    ov.querySelector('#rlQ').oninput = e => { q = e.target.value.trim(); render(true); };
    ov.querySelector('#rlCh').onchange = e => { chap = e.target.value; q = ov.querySelector('#rlQ').value = ''; render(); ov.querySelector('#rlBody').scrollTop = 0; };
    document.addEventListener('keydown', esc_, true); syncTabs(); chapters(); render();
    if (arg && arg.id) go(arg.doc || cur, arg.id); }
  const esc_ = e => { if (e.key === 'Escape' && ov) { e.stopPropagation(); close(); } };
  function close() { if (ov) { ov.remove(); ov = null; } document.removeEventListener('keydown', esc_, true); }

  // FAQ contextual: ventana emergente con las reglas aplicables a la acción actual. items = [{doc,id,label}] (id por prefijo: "20.1" incluye 20.1a, 20.1b…)
  async function faq(title, items, sub) {
    await load(); let pf = document.getElementById('faqOv'); if (pf) pf.remove();
    const pick = (docId, id) => id.endsWith('.0') ? doc(docId).blocks.filter(b => (b.c || '').startsWith(id + ' ')) : doc(docId).blocks.filter(b => b.id === id || new RegExp('^' + id.replace('.', '\\.') + '[a-z]\\d?$').test(b.id));
    const groups = items.map(it => ({ it, bs: pick(it.doc, it.id) })).filter(g => g.bs.length);
    const el = document.createElement('div'); el.id = 'faqOv'; el.style.cssText = 'position:fixed;inset:0;background:#000b;z-index:100;display:flex;align-items:center;justify-content:center;padding:12px';
    el.innerHTML = '<div role="dialog" aria-modal="true" style="background:#1d2430;color:#e8e8e8;max-width:760px;width:100%;max-height:90vh;display:flex;flex-direction:column;border:1px solid #5a6b85;border-radius:10px;font:14px/1.45 sans-serif"><div style="padding:10px 12px;border-bottom:1px solid #3a4558"><b>FAQ · reglas aplicables</b><div style="opacity:.8;margin-top:2px">' + esc(title) + '</div>' + (sub ? '<div style="opacity:.6;font-size:12px">' + esc(sub) + '</div>' : '') + '</div><div id="faqBody" style="overflow:auto;padding:8px 12px;flex:1"></div><div style="padding:8px 12px;border-top:1px solid #3a4558;display:flex;gap:8px;justify-content:flex-end"><button id="faqRules" style="padding:6px 12px">Abrir visor de reglas</button><button id="faqX" style="padding:6px 16px">Cerrar</button></div></div>';
    document.body.appendChild(el); const body = el.querySelector('#faqBody');
    body.innerHTML = groups.length ? groups.map((g, k) => '<details ' + (k < 2 ? 'open' : '') + ' style="margin:6px 0;border-left:3px solid #3d5a80;background:#ffffff08;padding:4px 8px"><summary style="cursor:pointer"><b style="color:#9fc3ff">' + (g.it.doc === 'gd' ? "GD'42 " : 'TCS ') + esc(g.it.id) + '</b> ' + esc(g.it.label || '') + '</summary>' + g.bs.map(b => '<div style="margin:6px 0"><b style="color:#9fc3ff">' + esc(b.id) + '</b> ' + linkify(b.t, g.it.doc) + '</div>').join('') + '<a href="#" class="fo" data-d="' + g.it.doc + '" data-i="' + esc(g.it.id) + '">Ver en el visor ›</a></details>').join('') : '<div style="opacity:.7">No hay reglas específicas para esta acción; abre el visor para buscar.</div>';
    const close = () => { el.remove(); document.removeEventListener('keydown', key, true); }, key = e => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); } };
    document.addEventListener('keydown', key, true); el.querySelector('#faqX').onclick = close; el.onclick = e => { if (e.target === el) close(); };
    el.querySelector('#faqRules').onclick = () => { close(); open(); };
    for (const a of el.querySelectorAll('a.fo, a.rl')) a.onclick = e => { e.preventDefault(); const d = a.dataset.d, i = a.dataset.i; close(); open({ doc: d, id: i }); };
    el.querySelector('#faqX').focus(); }
  window.GDRules = { open, close, faq };
  const hook = () => { const b = document.getElementById('bRules'); if (b) b.onclick = () => open(); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook); else hook();
})();
