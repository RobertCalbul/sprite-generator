# Guía: preparar las partes (PNG o SVG) para el editor

El editor no usa un atlas dibujado a mano. Tú entregas **las partes del personaje por separado** y el editor arma el atlas final al exportar. Si cambias una pose o una parte, solo vuelves a exportar.

Ejemplo completo: [`ejemplo/partes/`](../ejemplo/partes) y [`ejemplo/guia_partes.png`](../ejemplo/guia_partes.png).

## 1. Qué archivos hacen falta

Un PNG por parte, con **este nombre exacto** (distingue mayúsculas). `L` = lado cercano a la cámara, `R` = lado lejano.

| Archivo | Parte | Cómo se dibuja (pose base) |
|---|---|---|
| `head.png` | Cabeza | Derecha, mirando a la derecha |
| `torso.png` | Torso (de cadera a hombros) | Vertical |
| `armUpperL.png` / `armUpperR.png` | Brazo (hombro → codo) | Vertical, colgando, hombro arriba |
| `armLowerL.png` / `armLowerR.png` | Antebrazo + mano | Vertical, codo arriba, mano abajo |
| `legUpperL.png` / `legUpperR.png` | Muslo (cadera → rodilla) | Vertical, cadera arriba |
| `legLowerL.png` / `legLowerR.png` | Pierna (rodilla → tobillo) | Vertical, rodilla arriba |
| `footL.png` / `footR.png` | Pie | Horizontal, tobillo a la izquierda, punta a la derecha |

Opcionales: armas o accesorios (`espada.png`, `escudo.png`…), ver la sección 6. Para colas, orejas o pelo con huesos propios, la sección 5.

## 2. Reglas de dibujo

1. **Pose base**: personaje de perfil mirando a la derecha, brazos y piernas rectos colgando. Cada parte se dibuja **tal como se ve en esa pose** (no rotada).
2. **Fondo transparente** y **recorte ajustado** al dibujo (sin márgenes grandes).
3. **Articulaciones con solape**: cada parte continúa un poco más allá de la articulación y **termina redondeada** (como una cápsula). Así, al doblar codos y rodillas no aparecen huecos ni cortes.
   - El círculo del extremo debe quedar centrado sobre la articulación.
   - Evita detalles importantes justo en la zona de solape: queda tapada por la otra parte.
4. **Lado lejano (R)** un poco más oscuro o desaturado para dar profundidad.
5. **Misma escala** para todas las partes. Dibújalas juntas en un documento con una capa por parte y exporta cada capa.

## 3. Tamaño

- No hay tamaño obligatorio; lo importante es que todas las partes compartan escala.
- Recomendado para iPhone: **3× el tamaño en pantalla**. Personaje de 64 pt en el juego → unos 190 px de alto.
- El esqueleto de ejemplo mide unos 160 px. Si tu personaje mide distinto, en el editor usa **Montaje → Escalar esqueleto…** (por ejemplo, factor 1.2 o 3) y luego afina los huesos.

## 4. Exportar desde tu programa de dibujo

- **Photoshop**: una capa por parte, nombrada como el archivo → *Archivo › Exportar › Capas a archivos* (PNG-24, transparencia, recorte).
- **Procreate**: *Compartir › PNG* por capa, o exporta un PSD y usa Photoshop/Photopea.
- **Aseprite**: *File › Export Sprite Sheet* con *Split Layers* + *Trim*, o un script de exportar capas.
- **Krita**: *Herramientas › Scripts › Exportar capas*.

## 4b. Un solo SVG con todo el personaje

Si dibujas en vectores no hace falta exportar un PNG por parte: el editor importa **un SVG con el personaje completo** y lo separa solo (**Importar SVG** o arrastrar el `.svg` a la ventana). Ejemplo: [`ejemplo/personaje.svg`](../ejemplo/personaje.svg).

- **Una capa o grupo por parte**, con el nombre de la tabla de la sección 1 (`head`, `armUpperL`…). Se lee la etiqueta de capa de Inkscape, el `id` o el nombre de capa de Illustrator y Figma. No importan mayúsculas, espacios ni guiones (`arm-upper-L` vale).
- Dibuja el personaje **montado en la pose base**, cada parte en su sitio. El editor **respeta esa posición**: no hay que recortar ni alinear nada.
- Los grupos con otro nombre (`sombrero`, `espada`) crean **capas nuevas** en el hueso más cercano. Los elementos sueltos sin nombre se ignoran; si el SVG no tiene ningún nombre reconocible, cada grupo de primer nivel pasa a ser una parte.
- Las capas ocultas no se importan. El **orden del SVG** (lo de abajo en la lista, detrás) pasa a ser el orden de capas.
- **Articulaciones automáticas** (opcional): pon un círculo pequeño con id `pivot-<hueso>` sobre cada articulación (`pivot-armLowerL` en el codo) y, para los huesos finales, `punta-<hueso>` donde termina. Al importar, los huesos se colocan ahí y apuntan al siguiente pivote. Puedes juntarlos en una capa `pivotes`; no se dibujan.
- En la ventana de importación eliges el **alto en el editor** (por defecto, el del personaje actual, para que las animaciones encajen) y la **resolución** (1×–4× píxeles de imagen por píxel del editor; 2× queda nítido al exportar a escala 2).
- Gradientes, trazos, máscaras y filtros se conservan. Las imágenes enlazadas a archivos externos y las fuentes que no estén instaladas no: incrusta las imágenes y convierte el texto a trazos.
- Volver a importar el SVG después de retocarlo reemplaza las partes y conserva las animaciones. *Deshacer* revierte la importación entera.

## 5. Huesos personalizados

El esqueleto de ejemplo es un punto de partida: puedes añadir, quitar y reorganizar huesos para colas, orejas, pelo, alas, capas o cualquier pieza extra. Todo se hace en **Montaje**, panel *Huesos*:

| Botón u opción | Qué hace |
| --- | --- |
| **+ Hijo** | Crea un hueso en la punta del seleccionado |
| **+ Hermano** | Crea un hueso con el mismo padre que el seleccionado |
| **+ Cadena…** | Crea varios huesos en fila (`cola1`, `cola2`…) con nombre, cantidad y largo; trae la inercia activada. Para colas, pelo, orejas largas, capas y cuerdas |
| **Duplicar** | Copia el hueso y sus hijos (sin imágenes) |
| **Espejar** | Copia la rama reflejada al otro lado y cambia `L` ↔ `R` en los nombres (`armUpperL` → `armUpperR`) |
| **Renombrar** | Cambia el nombre en capas, mallas, keys y enganches |
| **Borrar** | Borra la rama entera o solo ese hueso; en ese caso sus hijos y capas pasan al padre sin moverse |
| **padre** | Cambia el padre del hueso en todo el personaje, sin moverlo de sitio |
| **color** | Color del hueso en el lienzo y en la lista, para distinguir grupos; se exporta a Spine |
| **Limitar giro al animar** | Grados mínimo y máximo respecto a la pose base; los respetan el arrastre y el IK, y se ven como un arco en Animar. Útil para codos, rodillas y cuello |

En la lista, `∠` marca los huesos con giro limitado y `≈` los que tienen inercia.

## 6. Armas, accesorios y elementos móviles

No hace falta dibujar el personaje dos veces (con y sin arma, con y sin sombrero). **Cada accesorio es un PNG más**, colgado de un hueso.

### Dónde colgar cada cosa

| Accesorio | Hueso padre | Notas |
|---|---|---|
| Espada, pistola, escudo | `armLowerL` (mano) | Empuñadura en el extremo que va en la mano |
| Granada u otro objeto lanzable | `armLowerL` | Usa *enganche* para soltarlo (ver abajo) |
| Sombrero, casco, gafas | `head` | |
| Mochila, carcaj | `torso` | Ponla **detrás** del torso en el orden de capas |
| Cinturón, collar, joyas | `torso` | |
| Capa, bufanda, pelo largo, correas | `torso` o `head`, como **cadena de 2–3 huesos** (*+ Cadena…*) | Activa *Movimiento secundario* (abajo) |

Pasos:
1. **Montaje** → selecciona el hueso padre → **+ Hijo** → nombre del accesorio (`espada`, `casco`, `mochila`…). Colócalo.
2. Importa el PNG con **el mismo nombre que el hueso** y se engancha solo. Si el nombre no coincide, se cuelga del hueso seleccionado; puedes cambiarlo después en el panel *Parte › hueso* (la imagen no se mueve).
3. Ajusta el orden Z en *Orden de capas* (la mochila detrás, la espada delante).

### Mostrar u ocultar por animación (o por frame)

- En **Montaje**, el 👁 de una capa la oculta **por defecto** (útil para la granada o un arma que solo aparece en algunas animaciones).
- En **Animar**, el 👁 crea un **key de visibilidad en el frame actual**: la capa aparece o desaparece desde ese frame. Ejemplo: la granada visible del frame 0 al 16 de `lanzar` y oculta en el 17.
- Los keys de visibilidad se ven en la fila *visibilidad* de la línea de tiempo.

### Objetos que se sueltan (granada, arma que se lanza)

- Selecciona el hueso del objeto en **Animar**, ve al frame en que se suelta y cambia **enganche** de `armLowerL` a `root`. El editor calcula la posición para que no salte.
- Desde ahí anímalo con keys propios (arco, giro). El editor trae la animación de ejemplo `lanzar`.
- Para volver a agarrarlo, cambia el enganche de nuevo a la mano en otro frame.

### Variantes al exportar

En **Exportar…** eliges qué capas incluir. Para tener `personaje_espada` y `personaje_sinarma`, exporta dos veces cambiando el nombre y desmarcando la capa.

## 7. Animaciones fluidas

- **Curva "fluida"** (por defecto): interpola con spline y no frena en cada key. Usa *suave* solo donde quieras una pausa marcada y *escalón* para cortes.
- **Movimiento secundario (inercia)**: en Montaje, selecciona un hueso de capa, bufanda, pelo o correa y activa *Movimiento secundario*. Reacciona con retraso al movimiento del cuerpo, sin keys. *Rigidez* baja = más suelto; *amortiguación* baja = más rebote. Funciona mejor en cadenas de 2–3 huesos. El personaje de ejemplo trae una bufanda.
- **Overlap**: desfasa 1–2 frames los keys de las partes que siguen a otras (antebrazo después del brazo, cabeza después del torso).
- **Anticipación y squash & stretch**: antes de un salto o golpe, un frame de preparación en sentido contrario; usa *escX/escY* del root (ver `jump`).
- Más frames por segundo o más frames por animación dan más suavidad al atlas exportado (a costa de tamaño).

## 8. Montar el personaje en el editor

1. Abre `editor.html` (Chrome o Safari). Al abrirse carga el personaje de ejemplo (botón **Ejemplo**). Para partir de cero, **Vacío** borra todo y deja solo el hueso `root`; luego crea tus huesos con *+ Hijo* o *+ Cadena…*.
2. Arrastra todos los PNG a la ventana (o **Importar PNGs**). Cada archivo reemplaza la capa del mismo nombre. Si tienes un SVG con todo el personaje, arrástralo (o **Importar SVG**, sección 4b).
3. **Montaje** → *Mover huesos* con *Imágenes fijas* activo: arrastra cada hueso para que su círculo quede sobre la articulación; arrastra la punta para girarlo y ajustar el largo.
4. *Mover imagen* para corregir la posición de una parte respecto a su hueso.
5. Codos/rodillas que se vean mal → selecciona la capa del brazo o muslo → **Unir … (malla)** para que se doble con deformación suave.
6. **Animar**: el catálogo (idle, walk, run, jump, fall, attack, hit, death, y `lanzar` como ejemplo de granada) ya viene hecho; retoca poses.
7. **Guardar proyecto** (`.skel.json`, incluye las imágenes) y **Exportar…**.

## 9. Exportar para el juego

- **SpriteKit**: zip con la carpeta `personaje.atlas/` (un PNG por frame: `walk_000.png`…) y `personaje_anims.json` (fps, loop, frames y `anchorPoint` en los pies). Arrastra la carpeta `.atlas` a Xcode.
- **Atlas PNG + JSON**: una sola imagen y un JSON tipo TexturePacker (Phaser, Godot, etc.).
- **Spine 4.1**: `json + atlas + png` de las partes y el esqueleto.

```swift
// SpriteKit: reproducir una animación exportada
let atlas = SKTextureAtlas(named: "personaje")
let frames = anims["walk"]!.frames.map { atlas.textureNamed($0) }
sprite.anchorPoint = CGPoint(x: anchor.x, y: anchor.y)
sprite.run(.repeatForever(.animate(with: frames, timePerFrame: 1.0 / Double(anims["walk"]!.fps))))
```

## 10. Sin ratón (CLI)

Todo lo anterior también se puede hacer desde la terminal con `node tools/skel.mjs <proyecto.skel.json> <comando>`, o pidiéndoselo a Claude con `/skel`. Por ejemplo, para montar un personaje con tus PNG y ver cómo queda:

```bash
node tools/skel.mjs heroe.skel.json new --example     # esqueleto de ejemplo con sus animaciones
node tools/skel.mjs heroe.skel.json import mis-partes/*.png
node tools/skel.mjs heroe.skel.json render pose-base.png --labels
node tools/skel.mjs heroe.skel.json sheet walk walk.png
```

La lista completa de comandos está en `node tools/skel.mjs help` y en el skill `editor-esqueleto`.

## Checklist rápida

- [ ] 13 PNG con los nombres de la tabla (+ armas y accesorios, cada uno en su PNG), o un SVG con una capa por parte con esos nombres
- [ ] Pose base, de perfil mirando a la derecha
- [ ] Fondo transparente, recorte ajustado
- [ ] Extremos redondeados que pasan la articulación
- [ ] Todas las partes a la misma escala (recomendado 3× el tamaño en pantalla)
- [ ] Lado lejano (R) más oscuro
