/* Visor de PDF integrado: desplegable de documentos + búsqueda de palabras (pdf.js). */
(function () {
  const DOCS = [
    { id: 'gd', name: 'Großdeutschland \'42 – Reglas', url: 'assets/pdf/GD42_Reglas.pdf' },
    { id: 'tcs', name: 'TCS 4.02 – Reglas', url: 'assets/pdf/TCS_4.02_Reglas.pdf' }
  ];
  let lib = null, doc = null, cur = null, page = 1, scale = 1.3, ov = null, hits = [], hi = -1, texts = {};
  const $ = id => document.getElementById(id);
  async function load() { if (!lib) { lib = await import('../../lib/pdf.min.mjs'); lib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.mjs'; } return lib; }
  function build() {
    if (ov) return;
    ov = document.createElement('div'); ov.id = 'pvOv';
    ov.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#1b1b1b;display:none;flex-direction:column;color:#eee;font:14px sans-serif';
    ov.innerHTML = '<div style="display:flex;flex-wrap:wrap;gap:6px;padding:6px;background:#333;align-items:center">' +
      '<select id="pvDoc"></select><button id="pvP">◀</button><input id="pvN" type="number" min="1" style="width:56px"><span id="pvT"></span><button id="pvNx">▶</button>' +
      '<button id="pvZm">−</button><button id="pvZp">+</button>' +
      '<input id="pvQ" placeholder="Buscar palabra…" style="flex:1;min-width:120px"><button id="pvGo">Buscar</button><button id="pvPrev">↑</button><button id="pvNext">↓</button><span id="pvH"></span>' +
      '<button id="pvX">Cerrar</button></div><div id="pvBox" style="flex:1;overflow:auto;text-align:center"><canvas id="pvC" style="max-width:100%"></canvas></div>';
    document.body.appendChild(ov);
    const s = $('pvDoc'); DOCS.forEach(d => s.add(new Option(d.name, d.id)));
    s.onchange = () => open(s.value, 1);
    $('pvP').onclick = () => show(page - 1); $('pvNx').onclick = () => show(page + 1);
    $('pvN').onchange = () => show(+$('pvN').value);
    $('pvZp').onclick = () => { scale *= 1.2; show(page); }; $('pvZm').onclick = () => { scale /= 1.2; show(page); };
    $('pvGo').onclick = search; $('pvQ').onkeydown = e => { if (e.key === 'Enter') search(); };
    $('pvNext').onclick = () => jump(1); $('pvPrev').onclick = () => jump(-1);
    $('pvX').onclick = close;
  }
  async function show(n) {
    if (!doc) return; n = Math.max(1, Math.min(doc.numPages, n | 0 || 1)); page = n;
    const p = await doc.getPage(n), vp = p.getViewport({ scale: scale * (window.devicePixelRatio > 1 ? 1.5 : 1) }), c = $('pvC');
    c.width = vp.width; c.height = vp.height; c.style.width = (vp.width / (window.devicePixelRatio > 1 ? 1.5 : 1)) + 'px'; c.style.maxWidth = 'none';
    await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    const q = $('pvQ').value.trim().toLowerCase();
    if (q) { const tc = await p.getTextContent(); const k = 1; const g = c.getContext('2d'); g.fillStyle = 'rgba(255,220,0,.4)';
      for (const it of tc.items) if (it.str.toLowerCase().includes(q)) { const t = lib.Util.transform(vp.transform, it.transform); const w = it.width * vp.scale; g.fillRect(t[4], t[5] - it.height * vp.scale, w, it.height * vp.scale * 1.2); } }
    $('pvN').value = n; $('pvT').textContent = '/ ' + doc.numPages;
  }
  async function open(id, n) {
    build(); await load(); ov.style.display = 'flex';
    id = id || cur || 'gd'; const d = DOCS.find(x => x.id === id) || DOCS[0];
    if (cur !== d.id) { doc = await lib.getDocument({ url: d.url }).promise; cur = d.id; hits = []; hi = -1; $('pvH').textContent = ''; }
    $('pvDoc').value = d.id; await show(n || page);
  }
  async function pageText(n) { const k = cur + ':' + n; if (texts[k] == null) { const p = await doc.getPage(n); texts[k] = (await p.getTextContent()).items.map(i => i.str).join(' ').toLowerCase(); } return texts[k]; }
  async function search() {
    const q = $('pvQ').value.trim().toLowerCase(); hits = []; hi = -1; if (!q || !doc) { $('pvH').textContent = ''; return; }
    $('pvH').textContent = 'buscando…';
    for (let n = 1; n <= doc.numPages; n++) { if ((await pageText(n)).includes(q)) hits.push(n); }
    $('pvH').textContent = hits.length ? hits.length + ' páginas' : 'sin resultados';
    if (hits.length) { hi = hits.findIndex(n => n >= page); if (hi < 0) hi = 0; await show(hits[hi]); }
  }
  function jump(d) { if (!hits.length) return; hi = (hi + d + hits.length) % hits.length; show(hits[hi]); $('pvH').textContent = (hi + 1) + '/' + hits.length + ' págs'; }
  function close() { if (ov) ov.style.display = 'none'; }
  window.GDPdf = { open, close, DOCS };
})();
