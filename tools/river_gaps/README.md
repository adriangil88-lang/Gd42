# Huecos del río Luchessa en hexes.json (Ronda 52)
Evidencia independiente de dos fuentes:
1. `GD42_OpSheet_W_modified.jpeg` (aportado por el usuario): el Op Sheet W con el río dibujado como cadena gruesa de hexsides. `dark_edges.py` registra la imagen con allmaps (correlación de fase + escala) y puntúa la fracción de píxeles oscuros sobre cada arista (`darkscore_W.json`).
2. Color azul del río en `allmaps.png` sobre la arista + continuidad de la cadena (ambos extremos de la arista tocan aristas de río ya conocidas).
Regla aceptada: (oscuro ≥ 0,47 y 2 extremos conectados) o (azul ≥ 0,45 y ≥1 extremo conectado). 17 aristas (10 estaban mal clasificadas como `stream`, 7 faltaban). N: ninguna; S: 5 (sólo por azul+continuidad).
