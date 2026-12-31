/* Registro de partida, captura de errores, informe copiable y tiras de dados visibles. */
(function () {
  const LOG = [], MAX = 600, $ = id => document.getElementById(id);
  const stamp = () => new Date().toISOString().slice(11, 19);
  function add(kind, msg) { LOG.push(stamp() + ' [' + kind + '] ' + msg); if (LOG.length > MAX) LOG.shift(); }
  window.GDLog = { add, LOG };
  addEventListener('error', e => add('ERROR', (e.message || '') + ' @' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  addEventListener('unhandledrejection', e => add('ERROR', 'promesa: ' + (e.reason && e.reason.message || e.reason)));
  // mensajes de estado/info
  function watch(id, kind) { const el = $(id); if (!el) return; let last = ''; new MutationObserver(() => { const t = el.textContent.trim(); if (t && t !== last) { last = t; add(kind, t.slice(0, 300)); } }).observe(el, { childList: true, characterData: true, subtree: true }); }
  // dados visibles
  let strip, hide, rolls = [];
  function showDice() {
    if (!strip) { strip = document.createElement('div'); strip.style.cssText = 'position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:80;display:flex;gap:6px;padding:6px 10px;border-radius:10px;background:#000c;color:#fff;font:22px system-ui;pointer-events:none;transition:opacity .4s'; document.body.appendChild(strip); }
    strip.style.opacity = 1; strip.innerHTML = '🎲 ' + rolls.slice(-8).map(v => '<span style="display:inline-block;min-width:26px;text-align:center;background:#f4f1e6;color:#111;border-radius:5px;font-weight:700">' + v + '</span>').join('');
    clearTimeout(hide); hide = setTimeout(() => { strip.style.opacity = 0; rolls = []; }, 2600);
  }
  // sonido (apagado por defecto; se activa con el botón)
  let snd = false, ac = null; try { snd = localStorage.getItem('gd42_snd') === '1'; } catch (e) { /* */ }
  function beep(f, d) { if (!snd) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.value = 0.05; o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch (e) { /* */ } }
  window.GDSound = { beep, toggle() { snd = !snd; try { localStorage.setItem('gd42_snd', snd ? '1' : '0'); } catch (e) { /* */ } beep(660, 0.1); return snd; } };
  function hookDice() { const T = window.TCS; if (!T || !T.d6 || T.d6.__log) return !!(T && T.d6 && T.d6.__log); const o = T.d6; T.d6 = function () { const v = o(); rolls.push(v); add('DADO', 'd6=' + v); beep(300 + 80 * v, 0.04); showDice(); return v; }; T.d6.__log = true; return true; }
  function report() {
    const st = window.__getSt && window.__getSt(), meta = window.__getMeta ? window.__getMeta() : {};
    let ser = ''; try { ser = window.GDSaves && st ? GDSaves.serialize(st) : ''; } catch (e) { ser = 'sin estado: ' + e.message; }
    return 'GD42 informe ' + new Date().toISOString() + '\n' + navigator.userAgent + '\n' + JSON.stringify(meta) + '\n--- REGISTRO ---\n' + LOG.join('\n') + '\n--- ESTADO ---\n' + ser;
  }
  function panel() {
    let o = $('logOv'); if (o) { o.remove(); return; }
    o = document.createElement('div'); o.id = 'logOv'; o.style.cssText = 'position:fixed;inset:0;z-index:9998;background:#111e;color:#ddd;display:flex;flex-direction:column;font:12px monospace;padding:8px;gap:6px';
    o.innerHTML = '<div style="display:flex;gap:8px"><button id="lgCp">Copiar informe de error</button><button id="lgX">Cerrar</button><span id="lgM"></span></div><pre style="flex:1;overflow:auto;margin:0;white-space:pre-wrap"></pre>';
    document.body.appendChild(o); o.querySelector('pre').textContent = LOG.slice(-200).join('\n');
    $('lgX').onclick = () => o.remove();
    $('lgCp').onclick = async () => { const t = report(); try { await navigator.clipboard.writeText(t); $('lgM').textContent = 'copiado ✓'; } catch (e) { const ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:absolute;inset:40px 8px 8px 8px;width:calc(100% - 16px)'; o.appendChild(ta); ta.select(); $('lgM').textContent = 'selecciona y copia'; } };
  }
  addEventListener('load', () => { let n = 0; const iv = setInterval(() => { hookDice(); if (++n > 40) clearInterval(iv); }, 250); watch('info', 'INFO'); watch('stat', 'ESTADO'); const b = $('bLog'); if (b) b.onclick = panel; const sb = $('bSnd'); if (sb) { const lab = () => { sb.textContent = snd ? '🔊' : '🔇'; }; lab(); sb.onclick = () => { GDSound.toggle(); lab(); }; } });
})();
;(function () {
  // Ayuda de primer uso (se muestra una vez; reabrible con el botón «?»)
  const STEPS = ['Toca una ficha propia para seleccionarla; si hay varias en la casilla, elige en la lista. Doble toque = zoom.',
    'Mover: toca una casilla resaltada. Fuego y asalto: usa los botones de la barra con la unidad elegida.',
    'Deshacer te avisa si ya hubo tiradas. Repetición ▶ muestra el turno del rival; «Rastro» marca sus acciones.',
    '«Registro» muestra los dados y permite copiar un informe de error. «PDF» abre los reglamentos con buscador.',
    'Inicio guarda y recupera partidas. Se autoguarda al terminar cada fase.'];
  function show() {
    const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:9997;background:#000b;display:flex;align-items:center;justify-content:center;padding:16px';
    o.innerHTML = '<div style="max-width:440px;background:#161b20;color:#e6e8ea;border:1px solid #2c3640;border-radius:10px;padding:16px;font:15px system-ui"><h3 style="margin:0 0 8px;color:#d6a84a">Cómo se juega</h3><ol style="padding-left:20px;line-height:1.4">' + STEPS.map(s => '<li>' + s + '</li>').join('') + '</ol><button id="tuOk" style="padding:8px 16px">Entendido</button></div>';
    document.body.appendChild(o); o.querySelector('#tuOk').onclick = () => { o.remove(); try { localStorage.setItem('gd42_tut', '1'); } catch (e) { /* */ } };
  }
  addEventListener('load', () => { const b = document.getElementById('bHelp'); if (b) b.onclick = show; let seen = false; try { seen = localStorage.getItem('gd42_tut') === '1'; } catch (e) { /* */ } if (!seen) setTimeout(show, 1200); });
})();
;(function () {
  // Menú «Más ▾»: agrupa los botones secundarios para limpiar la barra
  addEventListener('load', () => {
    const ids = ['bHelp', 'bSnd', 'bLog', 'bPdf', 'bFaq', 'bRules', 'bGrid', 'bLearn', 'bAuto'], first = document.getElementById(ids[0]);
    if (!first || document.getElementById('bMore')) return;
    const more = document.createElement('button'); more.id = 'bMore'; more.textContent = 'Más ▾'; more.title = 'Ayuda, reglas, registro, PDF, sonido, rejilla…';
    const pn = document.createElement('div'); pn.id = 'morePn'; pn.hidden = true;
    pn.style.cssText = 'position:fixed;z-index:9000;display:flex;flex-direction:column;gap:4px;padding:8px;background:#161b20;border:1px solid #2c3640;border-radius:8px;box-shadow:0 6px 20px #000a;max-height:70vh;overflow:auto';
    first.parentNode.insertBefore(more, first);
    for (const id of ids) { const b = document.getElementById(id); if (b) pn.appendChild(b); }
    document.body.appendChild(pn);
    const place = () => { const r = more.getBoundingClientRect(); pn.style.top = (r.bottom + 4) + 'px'; pn.style.left = Math.max(4, Math.min(r.left, innerWidth - 190)) + 'px'; };
    more.onclick = e => { e.stopPropagation(); pn.hidden = !pn.hidden; if (!pn.hidden) place(); };
    document.addEventListener('click', e => { if (!pn.hidden && !pn.contains(e.target) && e.target !== more) pn.hidden = true; });
    pn.addEventListener('click', e => { if (e.target.tagName === 'BUTTON' && e.target.id !== 'bSnd') pn.hidden = true; });
  });
})();

;(function () {
  // Perfil de la IA y botón «Consejo» (modo instructor) dentro del menú Más
  addEventListener('load', () => setTimeout(() => {
    const pn = document.getElementById('morePn'); if (!pn || document.getElementById('aiProf')) return;
    const sel = document.createElement('select'); sel.id = 'aiProf'; sel.title = 'Personalidad de la IA (multiplica sus pesos aprendidos)';
    sel.innerHTML = '<option value="">IA: aprendida</option><option value="agresivo">IA: agresiva</option><option value="defensivo">IA: defensiva</option><option value="cauto">IA: cauta</option>';
    try { sel.value = localStorage.getItem('gd42_prof') || ''; } catch (e) { /* */ } const apply = () => { if (window.GDAI) GDAI.profile = sel.value || null; try { localStorage.setItem('gd42_prof', sel.value); } catch (e) { /* */ } };
    sel.onchange = apply; apply();
    const adv = document.createElement('button'); adv.id = 'bAdvise'; adv.textContent = 'Consejo (instructor)'; adv.title = 'La IA te sugiere una jugada sin ejecutarla';
    adv.onclick = () => { const t = window.__advise ? window.__advise() : 'No disponible'; const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:9996;background:#000b;display:flex;align-items:center;justify-content:center;padding:16px'; const bx = document.createElement('div'); bx.style.cssText = 'max-width:460px;background:#161b20;color:#e6e8ea;border:1px solid #2c3640;border-radius:10px;padding:16px;font:14px system-ui;white-space:pre-wrap'; bx.textContent = t; const ok = document.createElement('button'); ok.textContent = 'OK'; ok.style.cssText = 'display:block;margin-top:10px'; ok.onclick = () => o.remove(); bx.appendChild(ok); o.appendChild(bx); document.body.appendChild(o); };
    pn.insertBefore(sel, pn.firstChild); pn.insertBefore(adv, pn.firstChild);
    const h = document.getElementById('bHelp'); if (h) h.textContent = '? Ayuda';
  }, 50));
})();
