# Omaha — matriz TCS v1.0 (Omaha Beach) frente al motor 4.0 (GD'42/CC/BR)

Fuentes: `TCS_v10_Rules` (+ `TCS_v10_Errata_March90`, `TCS_v10_Modern_Expansion` no aplicable), `OMH_Rules` (reglas específicas de Omaha: 1.0 Terreno y mapa, 2.0 Americanas, 3.0 Alemanas, 4.0 Generales, 5.0 Mando, 6.0 Generales, 7.0 Notas de despliegue, 8.0 Escenarios), `OMH_BnMorale`, `OMH_Lives`.
Estado de cada fila: **IGUAL** (el motor 4.0 sirve tal cual, por confirmar con oráculo), **DISTINTO** (misma mecánica con tablas/valores v1.0), **NUEVO** (no existe en el motor), **POR LEER** (no comparado aún frase a frase).

| v1.0 sección | Tema | Módulo del motor | Estado | Nota |
|---|---|---|---|---|
| 1.0 | Secuencia de juego (fases Mode Determination, Suppressive Fire, Command Planning, Call for Fire, Action, Clean Up, Turn End) | state.js | POR LEER | 4.0 reordena fases; Omaha usa turnos de 10 min (129 en campaña) |
| 2.0 | Niebla de guerra | — | IGUAL (en principio) | |
| 3.0 | Unidades (infantería, vehículos, carriers, morteros, cañones AT, artillería en mapa, mortero propio) | tables.js, carriers.js | DISTINTO | contador = FP [centro] último; valores de contador pendientes (OCR) |
| 4.0 | Modos | actions.js | POR LEER | |
| 5.0 | Apilamiento: 30 pasos y 5 vehículos (TEC G) | state.js (stacking) | DISTINTO | límites distintos a 4.0 |
| 6.0 | Mando y control (op sheets, prep, implementación, éxito/fallo) | opsheet.js, command.js | DISTINTO | tabla de Command (Chart - Command.png) propia; 6.x de OMH añade «US Command Confusion» |
| 7.0 | Atrincheramiento | status.js | POR LEER | |
| 8.0 | Fuego (área/punto, bajas por pasos, visibilidad, overwatch) | fire.js, atroll.js, overwatch.js | DISTINTO | tablas Chart - AreaFire/PointFire propias; infantería 5 pasos, vehículos 1 |
| 9.0 | Moral (moral de compañía/batallón, OMH_BnMorale) | morale.js | DISTINTO | tabla Chart - Morale; moral de batallón NUEVA |
| 10.0 | Artillería (Adjustment, Spotting) | artillery.js, artmission.js | DISTINTO | Chart - Adjustment / Spotting propias; naval y LCT(R) NUEVOS |
| 11.0 / 19.0 | Humo / humo avanzado | smoke.js | POR LEER | |
| 12.0 | Movimiento (carreteras por lado, bocage +2 MP, ruta 1/2) | movement.js | DISTINTO | costes de TEC G (Beach 1/1/2, Forest 2/4/8, Shingle +2…) |
| 13.0 / 14.0 | Asalto / arrollamiento | assault.js | POR LEER | |
| 15.0 | Campos de minas (+ obstáculos de playa D6: 1-4 minas y alambre, 5 alambre, 6 libre) | mines.js | DISTINTO | obstáculos de playa NUEVOS |
| 16.0 | Noche | clock.js | POR LEER | |
| 17.0 | Salidas aéreas (Jabos) | aircraft.js | POR LEER | |
| 18.0 | Mulligan's Chit | — | NUEVO | |
| 20.0 | Emboscadas | — | NUEVO | |
| OMH 1.x | Terreno: bocage, edificios negros/rojos, límites de pueblo, zona de defensa, pillbox histórico, acantilado, pendiente extrema, hexes de mar, líneas de marea, guijarros, pista de turnos, playa | hexmap.js, los.js | NUEVO/DISTINTO | datos de terreno O2 hechos (primera pasada) |
| OMH 2.1 | Sistema de desembarco (Chart - Landing, lanchas LCA/LCI/LCT/DUKW/Rhino, olas, DD) | — | NUEVO | gran bloque (O5) |
| OMH 2.3–2.5 | Confusión de mando US, playa, brechas en guijarros | — | NUEVO | |
| OMH 2.6–2.11 | Fuego naval, 29ª Infantería, refuerzos, overdraft | artmission.js (naval BR) | NUEVO | reutilizar la idea del naval de BR |
| OMH 3.x | Alemanes: operaciones generales, pillboxes, '88', Panzer Lehr, cañones de infantería, baterías, llegada histórica | — | NUEVO | |
| OMH 4.x | Compañía/batallón, armas de batallón, clima, trafficabilidad, overwatch, AA, restricciones | — | POR LEER | |
| OMH 5–6 | Mando, victoria, líneas, control de pueblos, brechas «abiertas» | victory*.js | NUEVO | victoria por escenario (O6) |


> **CORRECCIÓN (3z47).** Los gráficos del módulo VASSAL (Buttoned Up, Attack Zone, SFA, Sortie, Fast Fire, Adjustment por nacionalidad) y el artículo `OMH_Lives_v31` («Omaha Lives: Playing Omaha under TCS 3.1 Rules», D. Powell, Operations 21) indican que el módulo implementa **TCS 3.1**, no la v1.0 del libro original. 3.1 está en la misma línea que el motor 4.x (GD'42 = TCS 4.02), por lo que **la decisión «módulo propio» del apartado siguiente queda en revisión**: probablemente basta el motor 4.x con tablas propias de Omaha (las 7 ya transcritas en `data_games/omaha/tables.json`), más los bloques NUEVOS (desembarco, mareas, obstáculos de playa, pillboxes, TRP alemanes, mando US, fuego naval). La comparación 3.1↔4.0 necesita el libro de reglas de serie 3.1 (no adjunto): se pedirá al usuario o se diferenciará contra la tabla de erratas 4.0.
> `OMH_Lives_v31` modifica además: terreno (TEC: bocage/bosque Partly Protective, edificios rojos Protective, negros Partly Protective, zona de defensa Protective+dug in, guijarros), coste de elevación (+1 MP por cada 2 niveles), minas, desembarco (1/3 de lanchas por playa), LCT(R), naval (destructor desde 0940, fast fire 155mm, última tabla de ajuste + US), munición /4, aire A-20, pillboxes (defensa 6, dug in, AT roll desde hex adyacente), TRP alemanes (4 en A, 5 en B), overwatch en playa (64-66 → Fired), protección de guijarros, Command Prep US 8 hasta 1200 7 junio (luego 4 en 1ª DIV y 5 en 29ª), victoria: controlar St. Laurent a las 1800 del 6 junio (escenarios 1, 2, 5, 8, 9).

## Decisión (O4) — ver corrección arriba
Omaha necesita **módulo de reglas propio** (`CLOCK.config('omaha')` + tablas propias), no basta un `isCC()`: las seis tablas del módulo (Adjustment, AreaFire, Command, Landing, Morale, PointFire, Spotting) son imágenes distintas a las del motor 4.0, y el desembarco, las mareas, los obstáculos y el mando US no existen. Bloqueos para empezar el código: (1) valores impresos de los contadores (OCR abierto; ideal la tabla del usuario), (2) transcribir las 7 tablas (lectura de imagen) — O4b.
