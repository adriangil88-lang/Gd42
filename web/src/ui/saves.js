// Partidas guardadas: IndexedDB con respaldo en localStorage. El estado se serializa sin las fichas de tipo (ty), que se recomponen al cargar.
(function (root) {
  const S = {}; const DB = 'gd42_saves', ST = 'saves', LS = 'gd42_saves_v1';
  S.serialize = st => JSON.stringify(st, (k, v) => (k === 'ty' || k === 'tyBase') ? undefined : v);
  S.deserialize = (txt, types) => { const st = JSON.parse(txt); for (const u of Object.values(st.units || {})) if (u.type && types[u.type]) u.ty = types[u.type]; return st; };
  const idb = () => new Promise((res, rej) => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
  const tx = (db, mode, fn) => new Promise((res, rej) => { const t = db.transaction(ST, mode), s = t.objectStore(ST), q = fn(s); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); });
  const lsGet = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch (e) { return {}; } };
  const lsSet = o => { try { localStorage.setItem(LS, JSON.stringify(o)); return true; } catch (e) { return false; } };
  let useLS = false;
  async function backend(fnIdb, fnLs) { if (!useLS) { try { const db = await idb(); const r = await fnIdb(db); db.close(); return r; } catch (e) { useLS = true; } } return fnLs(); }
  S.put = rec => backend(db => tx(db, 'readwrite', s => s.put(rec)), () => { const o = lsGet(); o[rec.id] = rec; return lsSet(o); });
  S.get = id => backend(db => tx(db, 'readonly', s => s.get(id)), () => lsGet()[id]);
  S.remove = id => backend(db => tx(db, 'readwrite', s => s.delete(id)), () => { const o = lsGet(); delete o[id]; return lsSet(o); });
  S.all = () => backend(db => tx(db, 'readonly', s => s.getAll()), () => Object.values(lsGet()));
  // metadatos (sin el estado) ordenados de más reciente a más antigua
  S.list = async () => (await S.all() || []).map(r => { const m = Object.assign({}, r); delete m.data; return m; }).sort((a, b) => b.ts - a.ts);
  // Guarda una partida: kind 'auto' (un registro por partida, se sobrescribe) o 'manual' (uno nuevo cada vez)
  S.save = async (st, meta, kind) => { const id = kind === 'auto' ? 'auto-' + meta.gameId : 'm-' + meta.gameId + '-' + Date.now(); const rec = Object.assign({ id, kind, ts: Date.now(), data: S.serialize(st) }, meta);
    await S.put(rec); if (kind === 'auto') { const l = (await S.list()).filter(x => x.kind === 'auto'); for (const x of l.slice(6)) await S.remove(x.id); } return id; };
  if (typeof module !== 'undefined') module.exports = S; else root.GDSaves = S;
})(typeof self !== 'undefined' ? self : this);
