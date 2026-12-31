// Visor del mapa: pan/zoom con ratón y táctil, rejilla y capa de terreno.
(async () => {
  const cv = document.getElementById('map'), cx = cv.getContext('2d');
  const stat = document.getElementById('stat'), info = document.getElementById('info');
  const S = 0.5; // imagen map_half = 50 %
  const img = new Image(); img.src = 'assets/map_half.jpg';
  await Promise.all([HEX.load('assets/hexes.json'), new Promise(r => img.onload = r)]);
  stat.textContent = Object.keys(HEX.data).length + ' hexes';
  const COL = { woods: '#1b5e2088', village: '#c9302c88', buildings: '#c9a22c88', clear: '#0000', obscured: '#80808066' };
  let sc = 0.25, ox = 0, oy = 0, showGrid = true, showTer = false;
  const resize = () => { cv.width = cv.clientWidth * devicePixelRatio; cv.height = cv.clientHeight * devicePixelRatio; draw(); };
  const toMap = (px, py) => [(px - ox) / sc, (py - oy) / sc]; // coords imagen completa
  function draw() {
    const d = devicePixelRatio; cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#000'; cx.fillRect(0, 0, cv.width, cv.height);
    cx.setTransform(d * sc, 0, 0, d * sc, d * ox, d * oy);
    cx.drawImage(img, 0, 0, img.width / S, img.height / S);
    if (sc > 0.12 && (showGrid || showTer)) {
      const [x0, y0] = toMap(0, 0), [x1, y1] = toMap(cv.clientWidth, cv.clientHeight);
      for (const id in HEX.data) {
        const h = HEX.data[id]; if (h[0] < x0 - 60 || h[0] > x1 + 60 || h[1] < y0 - 60 || h[1] > y1 + 60) continue;
        const c = HEX.corners(h[0], h[1]); cx.beginPath(); c.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.closePath();
        if (showTer && COL[h[2]]) { cx.fillStyle = COL[h[2]]; cx.fill(); }
        if (showGrid) { cx.strokeStyle = '#0006'; cx.lineWidth = 2 / sc * 0.5; cx.stroke(); }
        if (sc > 0.45) { cx.fillStyle = '#000b'; cx.font = (18) + 'px sans-serif'; cx.textAlign = 'center'; cx.fillText(id, h[0], h[1] + 36); }
      }
    }
  }
  // gestos
  const ptrs = new Map(); let last = null;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); });
  cv.addEventListener('pointerup', e => ptrs.delete(e.pointerId)); cv.addEventListener('pointercancel', e => ptrs.delete(e.pointerId));
  cv.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId);
    if (ptrs.size === 1 && p) { ox += e.clientX - p[0]; oy += e.clientY - p[1]; ptrs.set(e.pointerId, [e.clientX, e.clientY]); draw(); }
    else if (ptrs.size === 2 && p) {
      const o = [...ptrs.entries()].find(([k]) => k !== e.pointerId)[1];
      const d0 = Math.hypot(p[0] - o[0], p[1] - o[1]); ptrs.set(e.pointerId, [e.clientX, e.clientY]); const d1 = Math.hypot(e.clientX - o[0], e.clientY - o[1]);
      zoom(d1 / d0, (e.clientX + o[0]) / 2, (e.clientY + o[1]) / 2 - 44);
    } else hover(e);
  });
  function zoom(k, cx_, cy_) { const ns = Math.min(1.2, Math.max(0.05, sc * k)); k = ns / sc; ox = cx_ - (cx_ - ox) * k; oy = cy_ - (cy_ - oy) * k; sc = ns; draw(); }
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY - 44); }, { passive: false });
  function hover(e) {
    const [mx, my] = toMap(e.clientX, e.clientY - 44); let best = null, bd = 60 * 60;
    for (const id in HEX.data) { const h = HEX.data[id]; const dd = (h[0] - mx) ** 2 + (h[1] - my) ** 2; if (dd < bd) { bd = dd; best = id; } }
    info.textContent = best ? best + ' · ' + HEX.data[best][2] : '—';
  }
  document.getElementById('bGrid').onclick = e => { showGrid = !showGrid; e.target.classList.toggle('on', showGrid); draw(); };
  document.getElementById('bTer').onclick = e => { showTer = !showTer; e.target.classList.toggle('on', showTer); draw(); };
  addEventListener('resize', resize); sc = Math.min(cv.clientWidth / 8349, cv.clientHeight / 6476) * 0.95; resize();
})();
