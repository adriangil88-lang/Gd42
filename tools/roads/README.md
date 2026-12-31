# Carreteras y zonas de entrada (extraídas de allmaps.png del vmod GD42_v1_5)
El vmod no contiene datos vectoriales: solo la imagen `allmaps.png`. Método:
1. `mask.py`/`roads.py`: máscara de las líneas oliva de carretera (rejilla borrada), componentes grandes = red de carreteras.
2. `pipe2.py`, `skel.py`, `bridge.py`, `cross2.py`: cruces de cada hexside (tiras a ±12 px + esqueleto); unión de ambos.
3. `prof.py`: tipo por perfil perpendicular: **secundaria = dos líneas finas con hueco (≥3 px); senda = una línea sólida**; el tipo se asigna por cadena (hexes de grado 2). Primaria: única carretera gris NE (30 cruces).
4. Puentes/vados aceptados tras revisión visual: ver `manual_adds.json` (+ lista en RULESAUDIT Ronda 16). Rectángulos excluidos (logos/cajas/diagramas): `(x<=780,y>=6150)`, `(3300<=x<=4000,y<=520)`, `(x>=7600,y>=5780)`.
5. `apply_roads.py` escribe `roads_final.json` en `web/assets/hexes.json` (feature `primary_road`/`secondary_road`/`trail` en ambos lados del hexside; `[4]` = dirs con cualquier camino).
Zonas de entrada: hexes bajo las flechas rojas del mapa → `victory.json.entry_areas`.
