# Omaha — sistema de desembarco (OMH_Rules 2.1, libro original) + Omaha Lives 2.1

Estado: **leído 2.1 → 2.1j**; falta 2.1k en adelante (sector y hex de playa, colocación en la línea de marea), 2.3 (confusión de mando US), 2.4–2.5 (playa, brechas en guijarros), 2.7 (29.ª) y 2.11 (overdraft).

1. Antes de jugar el jugador US asigna sus unidades a barcos de las oleadas de asalto 1–3 (el resto = oleadas de transporte). Cada barco va a una «Beach Box» del esquema de desembarco.
2. El turno de la oleada, mueve cada grupo de Beach Box del esquema al mapa; tira 2 dados por barco (supervivencia: depende del tipo de barco y de los pill boxes que quedan); los supervivientes tiran por grupo el sector de playa y luego, individualmente, el hex; se colocan en el hex de la línea de marea en modo de movimiento.
3. **2.1a** Oleadas de asalto solo en 0640, 0740 y 0940 (6 junio); composición, barcos, playa y oleada no se cambian una vez empezado el juego. Transporte: desde 1000 del 6 junio, cualquier hora, a cualquier Beach Box; los barcos de transporte no se acumulan (capacidad no usada se pierde).
4. **2.1b** Puntos de carga por paso: infantería/mortero/MG 1; cañón AT 2; FA remolcada/camión/semioruga 5; carro/FA autopropulsada 6.
5. **2.1c** Clases: I infantería, MG, mortero, AT; II cañones de campaña remolcados; III semiorugas y camiones; IV carros y SPA. Un barco de clase N transporta clases ≤ N.
6. **2.1d** LCA (LCA y LCVP, cada «barco» = 2–3 embarcaciones) hasta 9 puntos y clase 1; Rhino 30/clase 3; LCT 25/clase 4; LCI 25/clase 1; Dukw 5/clase 2. Los LCA forman grupos de 1 a 3 (siguen juntos y aterrizan en el mismo sector); el resto aterriza individualmente.
7. **2.1e** DD Tanks: no cuentan para carga/clase/límite de barco; solo en las oleadas de asalto y nunca como DD en transporte; supervivencia 2-4 (resalte amarillo en el nombre).
8. **2.1f** Dukw: deben cargarse con al menos 4 puntos de carga (clase I o II) antes de usar ningún LCT ni Rhino.
9. **2.1g** Barcos por oleada (ver `tables.json` → landing.boats_available).
10. **2.1h** Esquema: dividir las oleadas en pilas que iguales la carga de un barco; cualquier playa para cualquier unidad en cualquier oleada (si la op sheet lo permite); el aterrizaje de oleadas previas no condiciona las siguientes.
11. **2.1i** Supervivencia: 2 dados, **el modificador de pill boxes se suma a la tirada** (0-5: −1; 6-13: 0; 14-20: +1; 21+: +2) y el barco sobrevive si la tirada modificada está en el rango de éxito (LCA 2-12; Rhino/LCI/LCT 2-11; Dukw 2-5 con clase II / 2-8 con clase I; DD 2-4). Los fallidos y su carga desaparecen; sin otros fuegos contra las lanchas (incluye fuego alemán, mar, obstáculos y minas). Cada LCA de un grupo comprueba por separado; no hay reorganización posterior.
12. **2.1j** Pérdidas: las unidades pueden dividirse solo entre LCA; otros barcos llevan unidades completas (salvo unidades enormes, p. ej. batallones de artillería, con registro por escrito). Se tira primero el barco más cargado; si un LCA se hunde se eligen al azar pasos de la compañía hasta perder los puntos del barco.
13. **Lives 2.1:** como máximo 1/3 (redondeado arriba) de las lanchas disponibles por playa (Dog Red, Easy Green, Easy Red, Fox Green, Fox Red).

## 2.1k → 2.1n (leído)
14. **2.1k** El número de pill boxes solo afecta a la supervivencia de los barcos (representa el volumen de fuego alemán sobre la aproximación).
15. **2.1l Dispersión:** tras sobrevivir, cada barco/grupo tira **1 dado** para el camino («pathway») desde su Beach Box → sector de playa (los grupos siempre aterrizan en el mismo sector). Después 1 dado **por barco** (los de un grupo tiran por separado): contando desde un borde del sector, el número es el hex de la línea de marea actual donde aterriza (borde: cualquiera, siempre el mismo). Todas las unidades aterrizan en Modo de Movimiento. Dog Red 1 y Fox Red 8 tienen divisiones especiales impresas en el mapa («minor sectors»; en Dog Red 1 el jugador US elige hex si el subsector tiene varios). Si la dispersión desde Dog Red manda unidades fuera del mapa, se eliminan.
16. **2.1m Transporte:** se asigna la hora anterior (para aterrizar a las 1000 hay que asignar en el turno 0900); no se guarda capacidad; una vez asignado a la Transport Landing Box de una playa debe aterrizar en la hora siguiente. Disponibles cada hora: **1 LCI y 5 LCT**. No dispersan: aterrizan en la playa designada y el jugador elige el sector en el instante del aterrizaje. **Ninguna unidad aterrizada por transporte puede tener op sheet implementada.**
17. **2.1n** El aterrizaje es la primera actividad de la Action Phase US; las unidades pueden mover después con todo su movimiento sin deducción.

**Datos de mapa que faltan (O5b):** caminos Beach Box → sector (tablas del tablero «Landing»), números de die por sector y subsectores especiales de Dog Red 1 / Fox Red 8, líneas de marea por turno (hora → hex de marea).
