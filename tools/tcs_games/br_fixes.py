# Bloody Ridge: fichas con imagen de reverso ausente o con otra capitalización en el módulo. Ejecutar al final del pipeline.
import shutil,os
C='web/assets/games/br/counters/'; M='/home/claude/games_src/br/images/'
shutil.copy(M+'D-1 Eng MG Sec Back.gif', C+'D-1 Eng MG Sec back.gif')   # el módulo la nombra «Back»
if not os.path.exists(C+'6 Radio Plt Inf Plt back.gif'): shutil.copy(C+'6 Radio Plt Inf Plt front.gif', C+'6 Radio Plt Inf Plt back.gif')   # el módulo no trae reverso: se usa el anverso (LÍMITE)
print('ok')
