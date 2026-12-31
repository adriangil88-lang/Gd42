// Reloj de turnos, visibilidad, nieve e iniciativa (TCS 2.0, 7.0, GD'42 1.1/1.4f y Turn Record Track).
(function (root) {
  const T = (typeof require !== 'undefined') ? require('./tables.js') : root.TCS;
  const K = {};
  const pad = n => String(n).padStart(2, '0');
  const mm = t => +String(t).slice(0, 2) * 60 + +String(t).slice(2);
  const hhmm = m => pad(Math.floor(m / 60)) + pad(m % 60);
  // Configuración por juego (TCS: cada mapa trae su Turn Record Track). Por defecto GD'42.
  const CFGS = {
    gd42: { DAYS: ['29 Nov', '30 Nov', '1 Dec', '2 Dec', '3 Dec', '4 Dec'], from20: 420, to20: 900, startMin: 420, endMin: 1440, nightPre: true, night: h => h >= 17 || h <= 5, twilight: (h, m) => h === 6 || (h === 16 && m === 0), dawn: t => t === '0700', dusk: t => t === '1500', nightAttackRules: true },
    // Canadian Crucible: 20 min de 0420 a 2200, horarios 2300..0400 (conteos de turnos de los escenarios de CC). Visibilidad: LEDGER (Turn Record Track en el mapa)
    // Bloody Ridge (Tables.gif, Turn Record Track): 20 min de 0600 a 1740, horarios 1800..0500 (los totales de turnos de los cuatro escenarios solo cuadran con UN turno de amanecer, 0500; 0520/0540 impresos no cuentan: LEDGER). Crepúsculo con límite de visibilidad: 0500→4, 1700→16, 1720→8, 1740→4 hexes; noche 2.
    br: { DAYS: ['12 Sep', '13 Sep', '14 Sep'], from20: 6 * 60, to20: 17 * 60 + 40, startMin: 60, endMin: 1440, preHours: 5, postFrom: 18, nightPre: false, night: h => h >= 18 || h <= 4, twilight: (h, m) => h === 5 || (h === 17 && m >= 0), dawn: t => false, dusk: t => false, vis: { '0500': 4, '1700': 16, '1720': 8, '1740': 4 }, nightAttackRules: false },
    cc: { DAYS: ['7 Jun', '8 Jun', '9 Jun', '10 Jun', '11 Jun'], from20: 4 * 60 + 20, to20: 22 * 60, startMin: 60, endMin: 1440, nightPre: false, night: h => h >= 23 || h <= 3, twilight: (h, m) => (h === 4 && m >= 20) || (h === 5) || (h === 22 && m === 0 && false), dawn: t => t === '0420' || t === '0440', dusk: t => t === '2100' || t === '2120' || t === '2140' || t === '2200', nightAttackRules: false },
    // Omaha (OMH Scenarios; duración de turn DEDUCIDA y verificada con M1/M5/M7/M8: 20 min de 0600 a 2140, horarias 2200..0500). Visibilidad nocturna/amanecer: LEDGER (Map-Track.png sin leer; OMH 4.3b da la visibilidad por tiempo)
    omaha: { DAYS: ['6 Jun', '7 Jun', '8 Jun'], from20: 6 * 60, to20: 21 * 60 + 40, startMin: 0, endMin: 1440, preHours: 5, postFrom: 22, nightPre: false, night: h => h >= 22 || h <= 5, twilight: (h, m) => false, dawn: t => false, dusk: t => false }
  };
  let C = CFGS.gd42;
  K.config = id => { C = CFGS[id] || CFGS.gd42; K.DAYS = C.DAYS; return C; };
  K.configId = () => Object.keys(CFGS).find(k => CFGS[k] === C);
  K.DAYS = C.DAYS;
  K.dayTurns = () => {
    const out = [];
    if (C === CFGS.gd42) {
      for (let m = 7 * 60; m <= 15 * 60; m += 20) out.push({ t: hhmm(m), min: 20 });
      out.push({ t: '1600', min: 60 });
      for (let h = 17; h <= 24; h++) out.push({ t: pad(h) + '00', min: 60 });
      return out;
    }
    for (let h = 1; h <= (C.preHours || 4); h++) out.push({ t: pad(h) + '00', min: 60 });
    for (let m = C.from20; m <= C.to20; m += 20) out.push({ t: hhmm(m), min: 20 });
    for (let h = (C.postFrom || 23); h <= 24; h++) out.push({ t: pad(h) + '00', min: 60 });
    return out;
  };
  K.nightPre = () => C.nightPre ? [1, 2, 3, 4, 5, 6].map(h => ({ t: pad(h) + '00', min: 60 })) : [];
  K.kind = t => {
    const h = +t.slice(0, 2), m = +t.slice(2);
    if (C === CFGS.gd42) {
      if (h >= 17 || h <= 5) return 'Night';
      if (h === 6 || (h === 16 && m === 0)) return 'Twilight';
      if (h === 7 && m === 0) return 'Dawn'; if (h === 15 && m === 0) return 'Dusk';
      return 'Day';
    }
    if (C.night(h, m)) return 'Night';
    if (C.dawn(t)) return 'Dawn';
    if (C.dusk(t)) return 'Dusk';
    if (C.twilight(h, m)) return 'Twilight';
    return 'Day';
  };
  // 2.0: "full hour turn" = turnos que terminan en -00
  // Scale (regla general): cada turno diurno dura 20 minutos (0700..1500) y el resto, una hora
  K.turnMinutes = t => { const m = mm(t); if (C !== CFGS.gd42) return m >= C.from20 && m <= C.to20 ? 20 : 60; return m >= 420 && m <= 900 ? 20 : 60; };
  K.isFullHour = t => t.endsWith('00');
  // Visibilidad (Turn Record Track): Night 2, Twilight 5, Dawn/Dusk 10, Day ilimitada, nieve 3 (GD'42 1.1: máx. 3 hexes)
  K.visibility = (t, snow) => { const k = K.kind(t); let v = { Night: 2, Twilight: 5, Dawn: 10, Dusk: 10, Day: Infinity }[k]; if (C.vis && C.vis[t] != null) v = C.vis[t]; if (snow) v = Math.min(v, 3); return v; };
  // GD'42 1.1: Command Phase de cada hora completa: 2 dados (suma) >= número de nieve del día => turno de nieve
  K.snowNumber = day => parseInt(T.data.turn_track.snow_days[day], 10);
  K.rollSnow = (day, sum = T.twoD6()) => ({ sum, snow: sum >= K.snowNumber(day) });
  // GD'42 1.4f: número de parada nocturno (G/R) a partir de 1700; 1 dado <= halt => las Attack Op Sheets del bando fallan
  K.haltNumber = (t, side) => { if (C !== CFGS.gd42) return null; const m = T.data.turn_track.evening_GR_markers[t.slice(0, 2) + ':' + t.slice(2)]; return m ? m[side === 'german' ? 'G' : 'R'] : null; };
  // GD'42 1.4f: desde el turno 1700 no se puede tirar para implementar ninguna Attack Op Sheet antes del turno 0300 (los turnos ponderados se acumulan igual)
  K.noAttackImpl = t => { if (C !== CFGS.gd42) return false; const h = +String(t).slice(0, 2); return h >= 17 || h <= 2; };
  K.nightAttackHalt = (t, side, d = T.d6()) => { const h = K.haltNumber(t, side); return h == null ? { applies: false } : { applies: true, d, halt: h, fail: d <= h }; };
  // 2.0: iniciativa: cada jugador tira 1 dado, el mayor elige; empates se repiten
  K.initiative = (rng = T.d6) => { for (;;) { const a = rng(), b = rng(); if (a !== b) return { a, b, winner: a > b ? 'a' : 'b' }; } };
  // Secuencia de fases (2.0)
  K.PHASES = ['command', 'air_artillery', 'action_first', 'action_second', 'cleanup'];
  K.nextTurn = (day, t) => {
    const D = C.DAYS, list = K.dayTurns().map(x => x.t); const i = list.indexOf(t);
    if (C !== CFGS.gd42) { if (i < 0) return null; if (i < list.length - 1) return { day, t: list[i + 1] }; return { day: D[D.indexOf(day) + 1] || day, t: list[0] }; }
    if (i >= 0 && i < list.length - 1) return { day, t: list[i + 1] }; const pre = K.nightPre().map(x => x.t); if (t === '2400') return { day: D[D.indexOf(day) + 1] || day, t: '0100' }; const j = pre.indexOf(t); if (j >= 0 && j < pre.length - 1) return { day, t: pre[j + 1] }; if (t === '0600') return { day, t: '0700' }; return null;
  };
  if (typeof module !== 'undefined') module.exports = K; else root.CLOCK = K;
})(typeof self !== 'undefined' ? self : this);
