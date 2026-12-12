---
name: editor-esqueleto
description: Usar el editor web de animación 2D por esqueleto (repo sprite-generator) y su CLI `tools/skel.mjs` para preparar partes PNG, armar el esqueleto, crear o corregir animaciones en .skel.json, previsualizarlas en PNG y exportar atlas para SpriteKit, Phaser o Spine sin usar el ratón.
---

# Editor de esqueleto 2D

El editor es un único archivo, `editor.html`, en la raíz del repo `RobertCalbul/sprite-generator`. Tiene un personaje separado en partes PNG, huesos con pivotes y animaciones guardadas como keyframes. El atlas no se dibuja nunca: se exporta desde el editor.

Guía para el artista: `docs/guia-partes.md`. Ejemplo de entrada: `ejemplo/partes/`.

**Para hacer el trabajo tú mismo, usa la CLI** (sección 4): controla el editor completo sin ratón y mira el resultado con `render` o `sheet`. La interfaz es para que el usuario la use a mano.

Responde en español y de forma concisa.

## 0. Si las partes vienen de ComfyUI

Si el usuario tiene una ilustración entera (por ejemplo, generada con ComfyUI, con el arma en las manos y partes tapadas), primero hay que sacar las partes: sigue el skill `comfyui-partes-personaje` (pose base, una generación por parte con la ilustración como referencia, recorte, lado lejano oscurecido). Lo hace `tools/comfy/partes.py`, con el checkpoint y los LoRA de la sesión. Resumen para humanos: `docs/comfyui.md`.

## 1. Revisar las partes PNG que entrega el usuario

Antes de importar, comprueba esto en la carpeta:
- **Nombres exactos**: `head`, `torso`, `armUpperL/R`, `armLowerL/R`, `legUpperL/R`, `legLowerL/R`, `footL/R`, más las armas (`espada.png`, etc.). L es el lado cercano y R el lejano.
- **Formato**: PNG con canal alfa (modo RGBA) y recorte ajustado, sin márgenes grandes transparentes.
- **Escala**: todas las partes a la misma. Una referencia es que la altura del torso sea aproximadamente igual a la del muslo más la pierna.
- **Orientación**: brazos y piernas en vertical, más altos que anchos; el pie en horizontal.

```python
from PIL import Image; import os, sys
need = ['head','torso'] + [p+s for p in ['armUpper','armLower','legUpper','legLower','foot'] for s in 'LR']
d = sys.argv[1]; files = {os.path.splitext(f)[0]: f for f in os.listdir(d) if f.lower().endswith('.png')}
print('faltan:', [n for n in need if n not in files])
for n, f in files.items():
    im = Image.open(os.path.join(d, f)); bb = im.getbbox() if im.mode == 'RGBA' else None
    print(n, im.size, im.mode, 'sin alfa' if im.mode != 'RGBA' else ('margen' if bb and bb != (0, 0, *im.size) else 'ok'))
```

Si hay que recortar márgenes: `im.crop(im.getbbox())`.

## 2. Flujo en el editor (para guiar al usuario)

1. Abrir `editor.html` en Chrome o Safari. **Ejemplo** carga el personaje de muestra; **Vacío** borra todo (huesos, capas, imágenes y animaciones) y deja solo `root`, para armar un esqueleto propio. Arrastrar los PNG a la ventana. Cada archivo va a la capa con su mismo nombre; si no existe esa capa, crea una nueva en el hueso que tenga ese nombre o en el hueso seleccionado.
   - **SVG por partes**: *Importar SVG* (o arrastrar un `.svg`) separa un SVG con todo el personaje. Cada grupo o capa cuyo id o etiqueta de Inkscape coincide con una capa o hueso pasa a ser esa parte, rasterizada (1×–4×) y en su posición del SVG; los demás grupos con nombre crean capas en el hueso más cercano. Círculos con id `pivot-<hueso>` y `punta-<hueso>` colocan las articulaciones. El orden del SVG pasa a ser el orden Z. Detalles en `docs/guia-partes.md`, sección 4b.
2. **Montaje**:
   - Con *Mover huesos* y *Imágenes fijas* activo, colocar cada articulación sobre el dibujo. Arrastrar la punta del hueso lo gira y cambia el largo.
   - *Escalar esqueleto…* adapta el tamaño de todo el esqueleto de una vez.
   - *Mover imagen* desplaza una parte respecto a su hueso.
3. **Codos y rodillas**: con la capa del brazo o del muslo seleccionada, usar *Unir … (malla)*. Las dos partes se convierten en una malla con skinning de 2 huesos.
4. **Orden Z por pose**: en Animar, las flechas ▲▼ de *Orden de capas* crean un key de orden en el frame actual.
5. **Animar**:
   - Arrastrar un hueso lo rota.
   - Shift + arrastrar la punta usa IK de 2 huesos.
   - Alt + arrastrar mueve el hueso.
   - Atajos: K crea un key, Supr lo borra, Ctrl+C/V copia y pega la pose, M pega la pose espejada (L↔R).
6. **Accesorios** (armas, granadas, sombreros, mochilas, capas):
   - Cada accesorio es un PNG en un hueso hijo: arma o granada en `armLowerL`, sombrero en `head`, mochila detrás del torso. No hace falta dibujar el personaje dos veces.
   - El PNG con el mismo nombre que el hueso se engancha solo. *Parte › hueso* cambia el hueso de una capa sin moverla.
   - 👁 en Montaje oculta la capa por defecto. 👁 en Animar crea un key de visibilidad en ese frame.
   - *enganche* (panel del hueso, en Animar) cambia el padre desde ese frame, sin saltos. Así se suelta una granada: pasa de la mano a `root` y se anima su arco. Ejemplo: la animación `lanzar`.
   - Variantes: en Exportar se eligen las capas incluidas.
7. **Fluidez**:
   - La curva *fluida* (spline) es la de por defecto.
   - *Movimiento secundario* (en Montaje, por hueso) da inercia tipo muelle a capas, bufandas, pelo y correas. Usa cadenas de 2–3 huesos.
   - **Huesos personalizados** (Montaje, panel Huesos): *+ Hijo*, *+ Hermano*, *+ Cadena…* (cola, pelo, orejas; crea `nombre1..N` con inercia), *Duplicar*, *Espejar* (refleja la rama y cambia L ↔ R), *Renombrar* y *Borrar* (la rama o solo el hueso; los hijos suben al padre). En el panel del hueso: *padre* (reparenta sin mover), *color* y *Limitar giro al animar* (mín/máx en grados sobre la pose base; lo respetan el arrastre y el IK).
   - Overlap: desfasar 1–2 frames los keys de las partes que siguen a otras.
8. **Exportar…**: SpriteKit (zip con `nombre.atlas/` y `nombre_anims.json`), atlas PNG + JSON, o Spine 4.1.

## 3. Formato del proyecto `.skel.json`

Este es el formato que se edita cuando hay que crear o corregir animaciones sin abrir la interfaz.

```jsonc
{
  "version": 1,
  "bones": [ {"name":"root","parent":null,"x":0,"y":-84,"rot":0,"len":0}, ...,
             {"name":"scarf1","parent":"torso",...,"dyn":{"stiff":0.35,"damp":0.3}},     // "dyn" = movimiento secundario
             {"name":"armLowerL",...,"color":"#ff8a3d","lim":{"min":-5,"max":140}} ],     // opcionales: color y límite de giro del key rot
    // pose base local respecto al padre. Ejes: y hacia abajo, rot en grados, positivo = sentido horario.
    // El orden del array es siempre padre antes que hijo.
  "slots": [ {"name":"torso","bone":"torso","part":"torso"}, {"name":"grenade",...,"hidden":true}, ... ],  // orden de dibujo: de atrás hacia delante
  "parts": { "torso": {"w":30,"h":78,"px":15,"py":63,"ox":0,"oy":0,"rot":90,"scale":1,
              "mesh": {"bone2":"armLowerL","blend":7,"cols":16,"rows":2} } },  // "mesh" es opcional
  "images": { "torso": "data:image/png;base64,..." },
  "anims": { "walk": { "fps":12, "frames":16, "loop":true,
      "bones": { "legUpperL": [ {"t":0,"rot":-26,"x":0,"y":0,"sx":1,"sy":1,"ease":"smooth"} ] },
      "draw":  [ {"t":5,"order":["armUpperR", "..."]} ],
      "vis":   [ {"t":0,"slot":"grenade","on":true}, {"t":17,"slot":"grenade","on":false} ],   // visibilidad por frame
      "parents": [ {"t":6,"bone":"grenade","parent":"root"} ] } }                              // cambio de enganche
}
```

- Los keys son **desplazamientos sobre la pose base**: `rot` se suma, `x` e `y` se suman, `sx` y `sy` multiplican. Un hueso sin key queda en su pose base.
- `t` es el número de frame. Si `loop` es true, el último key interpola de vuelta hacia el primero; no repitas el frame 0 al final.
- `ease` puede ser `spline` (fluida, la de por defecto), `smooth` (frena en cada key), `linear` o `step`.
- `vis` sobrescribe `hidden`: una capa oculta por defecto se muestra solo desde los frames que tengan un key con `on: true`.
- Para crear un cambio de `parents` sin saltos, usa el selector *enganche* del editor o `attach` en la CLI. A mano tendrías que recalcular `x/y/rot` relativos al nuevo padre.
- Convenciones del personaje, que mira a la derecha:
  - Muslo o brazo con `rot` negativo: se mueven hacia delante.
  - Rodilla con `rot` positivo: se dobla hacia atrás, que es lo natural.
  - Codo con `rot` negativo: se dobla hacia delante.
  - Torso con `rot` positivo: se inclina hacia delante.
  - Raíz con `y` negativo: el cuerpo sube.
- Para crear una animación nueva, partir de una del catálogo (idle, walk, run, jump, fall, attack, hit, death) y ajustar sus valores. Si es simétrica, desfasar media animación entre los huesos L y R.

Para editar, usa la CLI (sección 4) en vez de tocar el JSON: mantiene el orden de los huesos, recalcula enganches sin saltos y guarda de forma atómica. Nunca abras el `.skel.json` con `cat` ni lo reescribas a mano: el campo `images` trae los PNG en base64 y llena el contexto. Para leerlo usa `info` o `get`.

## 4. CLI: controlar el editor sin ratón

`tools/skel.mjs` abre `editor.html` en Chrome, Edge, Chromium o Brave sin ventana, con un perfil temporal (no toca el autoguardado del usuario), ejecuta los comandos con la API `window.skel` del propio editor y guarda el proyecto. Es la misma lógica que la interfaz. No necesita `npm install`; solo Node 18+ y un navegador Chromium (`SKEL_BROWSER=/ruta` si no lo encuentra). Cada llamada tarda unos 2–3 s: para muchos pasos usa `batch`.

Ruta: `tools/skel.mjs` en la raíz del repo; en el Mac de Robert, `~/Documents/GitHub/sprite-generator/tools/skel.mjs`. Ayuda completa: `node tools/skel.mjs help`.

```bash
S=~/Documents/GitHub/sprite-generator/tools/skel.mjs
node $S heroe.skel.json new                      # solo el hueso root (--example: el personaje de muestra)
node $S heroe.skel.json bone add torso --parent root --rot -90 --len 46
node $S heroe.skel.json bone copy armUpperL --mirror   # crea armUpperR y sus hijos, reflejados
node $S heroe.skel.json chain cola --parent torso --count 4 --len 12
node $S heroe.skel.json import partes/*.png      # cada PNG a la capa (o al hueso) con su nombre
node $S heroe.skel.json import personaje.svg --res 2   # SVG completo: grupos → partes en su posición; pivot-<hueso> coloca huesos
node $S heroe.skel.json anim add saludo --frames 12 --fps 12 --loop
node $S heroe.skel.json pose saludo 6 '{"armUpperL":{"rot":-100},"armLowerL":{"rot":40}}'
node $S heroe.skel.json info                     # árbol de huesos, capas, animaciones y keys
node $S heroe.skel.json sheet saludo hoja.png    # todos los frames en una imagen: mírala con Read
node $S heroe.skel.json export spritekit build --anims saludo --name heroe
```

Comandos:

| Grupo | Comandos |
| --- | --- |
| Proyecto | `new [--example]`, `info [--json]`, `get [ruta]` |
| Huesos | `bone add <n> [--parent --x --y --rot --len --color --dyn r,a --lim min,max]`, `bone set <n> [mismo + --keep-images; off quita color, dyn o lim]`, `bone del <n> [--keep-children]`, `bone rename <n> <nuevo>`, `bone copy <n> [--mirror]`, `chain <base> [--parent --count --len --no-dyn]`, `scale <factor>` |
| Capas | `import <png>... [--bone --slot]`, `import <archivo.svg> [--height --res --no-pivots --no-order --only-matched --bone]`, `part <capa> [--ox --oy --rot --scale --px --py --bone --blend]`, `slot <capa> [--bone --hide --show --rename]`, `slot del <capa>`, `order c1,c2,…` (de atrás hacia delante), `fuse <a> <b>`, `unfuse <capa>` |
| Animación | `anim list/add/set/del/rename`, `key <anim> <frame> <hueso> [--rot --x --y --sx --sy --ease --limit]`, `pose <anim> <frame> '<json>'`, `key del <anim> <frame> [hueso]`, `copypose <anim> <f> <anim2> <f2> [--mirror]`, `attach <anim> <f> <hueso> <padre\|none>`, `vis <anim> <f> <capa> on\|off`, `zorder <anim> <f> c1,c2,…` |
| Ver y exportar | `render <png> [--anim --frame --scale --labels --no-bones --no-bg]`, `sheet <anim> <png> [--scale --step --cols]`, `export spritekit\|atlas\|spine <carpeta> [--anims --scale --pixel --name --exclude]` |
| Avanzado | `eval '<js>'` (tiene `skel`, `P`, `bone()`, `setKeyVals()`… y devuelve JSON), `batch <archivo\|->`, `--dry-run` |

Notas:
- `batch`: un comando por línea, sin el nombre del proyecto; `#` comenta. Usa comillas en los argumentos con espacios o JSON: `eval "bone('head')"`.
- `key` crea o cambia un key; los valores son desplazamientos sobre la pose base. `--limit` aplica el límite de giro del hueso; sin él, el valor se guarda tal cual.
- `attach` calcula la pose para que el hueso no salte al cambiar de padre (granada que sale de la mano).
- `export spritekit` escribe `<nombre>.atlas/` con un PNG por frame, `<nombre>_anims.json` (fps, loop, frames y `anchorPoint`) y `LEEME.txt`. `atlas` da un PNG con JSON tipo TexturePacker, y `spine` da JSON, `.atlas` y PNG de Spine 4.1.
- Revisa siempre el resultado con `sheet` o `render` y mira la imagen antes de dar algo por hecho.
- En el navegador, la misma API está en `window.skel` (por ejemplo, desde las herramientas del navegador integrado). Con `?api` en la URL, el editor no lee ni escribe el autoguardado.

## 5. Problemas frecuentes

- **No puedo mover los huesos**: está en modo Animar. Hay que pasar a Montaje.
- **La imagen se mueve con el hueso**: activar *Imágenes fijas*.
- **Una parte sale girada o desplazada**: el PNG no se dibujó en la pose base. Corregir `rot`, `ox`, `oy` y el pivote en el panel *Parte*, o redibujar la parte.
- **Hueco en el codo o la rodilla**: los extremos de las partes no son redondeados o no se solapan. Usar *Unir (malla)* o redibujar con más solape.
- **Arma sin y con ella**: es una capa más en un hueso hijo de la mano. No hace falta dibujar el personaje dos veces.
- **La animación se ve robótica**: hay keys con `smooth` que frenan en cada key. Pásalos a `spline`, añade overlap y activa *Movimiento secundario* en los elementos sueltos.
- **Spine**: la exportación hornea un key por frame, así que la inercia, las curvas y los enganches se ven igual que en el editor.
