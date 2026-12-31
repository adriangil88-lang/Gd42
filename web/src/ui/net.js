// Juego en red sin servidor propio: conexión directa entre navegadores (WebRTC DataChannel). El "servidor de señalización" son los propios jugadores:
// intercambian UNA vez un código (oferta/respuesta SDP comprimida) por el medio que quieran (mensaje, correo…) y después todo va directo, en tiempo real.
// Sólo se usa un servidor STUN público (para atravesar el NAT; no ve la partida). En la misma red local funciona sin él.
(function (root) {
  const N = { cfg: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }, CHUNK: 12000 };
  let pc = null, dc = null; const buf = {};
  N.on = { open: () => {}, close: () => {}, msg: () => {}, status: () => {} };
  N.supported = () => typeof RTCPeerConnection !== 'undefined';
  N.connected = () => !!dc && dc.readyState === 'open';
  // ── compresión + base64url (CompressionStream si existe; si no, sin comprimir con prefijo distinto) ──
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = t => { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
  const pipe = async (u8, S) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new S('deflate'))).arrayBuffer());
  N.enc = async str => { const u8 = new TextEncoder().encode(str); if (typeof CompressionStream !== 'undefined') return 'z' + b64(await pipe(u8, CompressionStream)); return 'p' + b64(u8); };
  N.dec = async code => { code = code.trim().replace(/\s+/g, ''); const k = code[0], u8 = unb64(code.slice(1)); if (k === 'z') return new TextDecoder().decode(await pipe(u8, DecompressionStream)); if (k === 'p') return new TextDecoder().decode(u8); throw new Error('código no válido'); };
  // ── mensajes: JSON (comprimido si es grande), troceados para el DataChannel ──
  N.pack = async obj => { const s = JSON.stringify(obj); return s.length > 3000 ? 'Z' + await N.enc(s) : 'J' + s; };
  N.unpack = async p => p[0] === 'J' ? JSON.parse(p.slice(1)) : JSON.parse(await N.dec(p.slice(1)));
  N.chunks = (p, id) => { const n = Math.ceil(p.length / N.CHUNK) || 1, out = []; for (let i = 0; i < n; i++) out.push(JSON.stringify({ c: id, i, n, d: p.slice(i * N.CHUNK, (i + 1) * N.CHUNK) })); return out; };
  N.assemble = (m) => { const o = JSON.parse(m); const b = buf[o.c] = buf[o.c] || { parts: [], got: 0 }; if (!b.parts[o.i]) { b.parts[o.i] = o.d; b.got++; } if (b.got === o.n) { delete buf[o.c]; return b.parts.join(''); } return null; };
  let seq = 0;
  N.send = async obj => { if (!N.connected()) return false; const p = await N.pack(obj), id = (Date.now() % 1e9) * 1000 + (seq++ % 1000); for (const c of N.chunks(p, id)) dc.send(c); return true; };
  const wire = ch => { dc = ch; ch.onopen = () => { N.on.status('conectado'); N.on.open(); }; ch.onclose = () => { N.on.status('desconectado'); N.on.close(); };
    ch.onmessage = async e => { try { const p = N.assemble(e.data); if (p) N.on.msg(await N.unpack(p)); } catch (err) { console.error('net', err); } }; };
  const gathered = p => new Promise(res => { if (p.iceGatheringState === 'complete') return res(); const t = setTimeout(res, 4500); p.addEventListener('icegatheringstatechange', () => { if (p.iceGatheringState === 'complete') { clearTimeout(t); res(); } }); });
  const mk = () => { N.close(); pc = new RTCPeerConnection(N.cfg); pc.onconnectionstatechange = () => { N.on.status(pc.connectionState); if (['failed', 'closed', 'disconnected'].includes(pc.connectionState)) N.on.close(); }; return pc; };
  // Anfitrión: genera el código de invitación
  N.host = async () => { mk(); wire(pc.createDataChannel('gd42', { ordered: true })); await pc.setLocalDescription(await pc.createOffer()); await gathered(pc); return N.enc(JSON.stringify(pc.localDescription)); };
  // Invitado: recibe el código del anfitrión y devuelve el código de respuesta
  N.join = async code => { const offer = JSON.parse(await N.dec(code)); mk(); pc.ondatachannel = e => wire(e.channel); await pc.setRemoteDescription(offer); await pc.setLocalDescription(await pc.createAnswer()); await gathered(pc); return N.enc(JSON.stringify(pc.localDescription)); };
  // Anfitrión: introduce la respuesta del invitado
  N.accept = async code => { await pc.setRemoteDescription(JSON.parse(await N.dec(code))); };
  N.close = () => { try { if (dc) dc.close(); if (pc) pc.close(); } catch (e) { /* ya cerrado */ } dc = null; pc = null; };
  if (typeof module !== 'undefined') module.exports = N; else root.GDNet = N;
})(typeof self !== 'undefined' ? self : this);
