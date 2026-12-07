# Guía: preparar las partes PNG para el editor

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

Opcionales: armas o accesorios (`espada.png`, `escudo.png`…), ver la sección 5.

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

## 5. Armas y accesorios

No hace falta dibujar el personaje dos veces (con y sin arma). El arma es **una capa más**:

1. Dibuja `espada.png` en vertical con la **empuñadura arriba** (es el punto que va en la mano).
2. En el editor: **Montaje** → selecciona `armLowerL` → **+ Hijo** → nombre `espada`. Coloca el hueso en la mano.
3. Importa `espada.png`: como se llama igual que el hueso, se engancha solo.
4. Otras armas = otros PNG en ese mismo hueso. Las animaciones no cambian.

Si un PNG no coincide con ninguna capa ni hueso, se añade como capa nueva en el hueso seleccionado.

## 6. Montar el personaje en el editor

1. Abre `editor.html` (Chrome o Safari).
2. Arrastra todos los PNG a la ventana (o **Importar PNGs**). Cada archivo reemplaza la capa del mismo nombre.
3. **Montaje** → *Mover huesos* con *Imágenes fijas* activo: arrastra cada hueso para que su círculo quede sobre la articulación; arrastra la punta para girarlo y ajustar el largo.
4. *Mover imagen* para corregir la posición de una parte respecto a su hueso.
5. Codos/rodillas que se vean mal → selecciona la capa del brazo o muslo → **Unir … (malla)** para que se doble con deformación suave.
6. **Animar**: el catálogo (idle, walk, run, jump, fall, attack, hit, death) ya viene hecho; retoca poses.
7. **Guardar proyecto** (`.skel.json`, incluye las imágenes) y **Exportar…**.

## 7. Exportar para el juego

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

## Checklist rápida

- [ ] 13 PNG con los nombres de la tabla (+ armas)
- [ ] Pose base, de perfil mirando a la derecha
- [ ] Fondo transparente, recorte ajustado
- [ ] Extremos redondeados que pasan la articulación
- [ ] Todas las partes a la misma escala (recomendado 3× el tamaño en pantalla)
- [ ] Lado lejano (R) más oscuro
