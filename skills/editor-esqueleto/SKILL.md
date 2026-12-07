---
name: editor-esqueleto
description: Usar el editor web de animación 2D por esqueleto (repo sprite-generator) para preparar partes PNG, montar el personaje, crear o corregir animaciones en .skel.json y exportar atlas para SpriteKit, Phaser o Spine.
---

# Editor de esqueleto 2D

El editor es un único archivo, `editor.html`, en la raíz del repo `RobertCalbul/sprite-generator`. Tiene un personaje separado en partes PNG, huesos con pivotes y animaciones guardadas como keyframes. El atlas no se dibuja nunca: se exporta desde el editor.

Guía para el artista: `docs/guia-partes.md`. Ejemplo de entrada: `ejemplo/partes/`.

Responde en español y de forma concisa.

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
- Para crear un cambio de `parents` sin saltos, usa el selector *enganche* del editor (o `__skel` en headless). A mano tendrías que recalcular `x/y/rot` relativos al nuevo padre.
- Convenciones del personaje, que mira a la derecha:
  - Muslo o brazo con `rot` negativo: se mueven hacia delante.
  - Rodilla con `rot` positivo: se dobla hacia atrás, que es lo natural.
  - Codo con `rot` negativo: se dobla hacia delante.
  - Torso con `rot` positivo: se inclina hacia delante.
  - Raíz con `y` negativo: el cuerpo sube.
- Para crear una animación nueva, partir de una del catálogo (idle, walk, run, jump, fall, attack, hit, death) y ajustar sus valores. Si es simétrica, desfasar media animación entre los huesos L y R.

Edita el JSON con un script de Python que lo lea, lo modifique y lo vuelva a escribir. Nunca reescribas a mano el campo `images`.

## 4. Exportar sin interfaz (headless)

El editor expone `window.__skel`, con `P`, `cur`, `setProject`, `renderFrames` y `exportSpine`. Con Playwright y Chrome:

```js
const {chromium} = require('playwright'); const fs = require('fs');
const b = await chromium.launch(); const p = await b.newPage({acceptDownloads: true});
await p.goto('file://' + process.cwd() + '/editor.html');
await p.evaluate(j => __skel.setProject(JSON.parse(j)), fs.readFileSync('personaje.skel.json', 'utf8'));
await p.click('#bExport'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#exSK')]);
await dl.saveAs('personaje_spritekit.zip');
```

Para revisar poses, pon `__skel.cur.anim` y `__skel.cur.frame`/`cur.t`, haz una captura de pantalla y mírala.

## 5. Problemas frecuentes

- **No puedo mover los huesos**: está en modo Animar. Hay que pasar a Montaje.
- **La imagen se mueve con el hueso**: activar *Imágenes fijas*.
- **Una parte sale girada o desplazada**: el PNG no se dibujó en la pose base. Corregir `rot`, `ox`, `oy` y el pivote en el panel *Parte*, o redibujar la parte.
- **Hueco en el codo o la rodilla**: los extremos de las partes no son redondeados o no se solapan. Usar *Unir (malla)* o redibujar con más solape.
- **Arma sin y con ella**: es una capa más en un hueso hijo de la mano. No hace falta dibujar el personaje dos veces.
- **La animación se ve robótica**: hay keys con `smooth` que frenan en cada key. Pásalos a `spline`, añade overlap y activa *Movimiento secundario* en los elementos sueltos.
- **Spine**: la exportación hornea un key por frame, así que la inercia, las curvas y los enganches se ven igual que en el editor.
