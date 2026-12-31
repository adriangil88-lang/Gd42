# Omaha (TCS) — estado de la digitalización (3z68)

Catálogo: `ready:false`. Nada de `web/` ha cambiado para Omaha. Todo lo siguiente son datos en `data_games/omaha/` y oráculos en `tests/oracle/omaha_*_oracle.js`.

## Hecho y verificado (con oráculo)
| Bloque | Archivo | Oráculo |
|---|---|---|
| Rejilla de hexes A–D (6353) | grid.json | omaha_grid 77 |
| Terreno (setos, pendientes, caminos, bosques) | terrain.json | omaha_terrain 32 |
| Tablas Area/Point Fire, Moral, Mando, Ajuste, Spotting, Desembarco, Moral de Bn | tables.json | omaha_tables 103 |
| Omaha Lives (16 cambios) y desembarco/líderes/US | lives_rules.json, landing_rules.json | omaha_lives 96 |
| Reglas alemanas 3.1–3.12 | german_rules.json | omaha_german 33 |
| Reglas generales 4.1–7.0d | general_rules.json | omaha_general 46 |
| Escenarios de enseñanza 1–6 | scenarios_teaching.json | omaha_teaching 30 |
| Escenarios M1–M9 + plan histórico de desembarco | scenarios_main.json | omaha_main 126 |
| Partida VASSAL decodificada, nombres de contadores | vsav_campaign.json, unit_names.json | omaha_vsav 20 |
| Tablas del módulo (Formation DR / Pz Lehr DR) | module_tables.json | omaha_module 19 |
| Sectores, dispersión d6, tabla de mareas, 93 columnas × 7 líneas | beach_map.json, tide_columns.json | omaha_beach 71 |
| Línea de obstáculos (101 hexes) | beach_obstacles.json | omaha_obstacles 15 |
| Shingle (194 lados, 7 brechas) | shingle.json | omaha_shingle 10 |

## Bloqueos para `ready:true` (todos fijados en omaha_status_oracle.js)
1. **Valores impresos de los contadores** (FP, alcance, defensa, moral, pasos, movimiento): OCR fallido; hace falta la tabla del usuario por nombre (unit_names.json). Sin esto no hay combate.
2. **Reglas de serie TCS 3.1** (el módulo y Omaha Lives las citan; el libro de serie 3.1 no está adjunto): decidir si se reutiliza el motor 4.x (GD'42) con parches.
3. **Elevaciones** (tintes sin leyenda) y límites de pueblos (líneas rojas punteadas) sin leer.
4. **Brechas**: 3 de 7 sitios sin símbolo; «Breach Security Hexes» (círculos amarillos) sin localizar.
5. **Pill boxes históricos** (posiciones marcadas en el mapa) sin extraer; zonas fortificadas (bandas grises) sin lista de hexes.
6. **Lanchas**: el plan necesita 65 LCA y el módulo trae 64 (regla de reutilización sin leer).
7. **Anomalías del libro**: tabla de tiempo (un dado vs 2–14), tabla variable M2 (2-9/9-10), victoria US de la enseñanza 4 incompleta, M6 48 vs 49 turns, huecos de obstáculo A15.24 / A49.30, bicicletas «1/4 en primarias y secundarias», AT roll 10+ vs 6+, US ≤3 «17..32».
8. **Moral inicial de los batallones** y despliegue por hex de los escenarios con «w/i X» (reparto libre dentro del radio).
9. **Motor**: sin código. Primeros pasos que no dependen de (1): reloj/turns (20 min de día, horarias 2200–0500), mareas, desembarco (supervivencia + dispersión + hex), brechas, liberación alemana.
