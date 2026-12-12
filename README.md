# Editor de esqueleto 2D

Editor web (un solo archivo, sin instalar nada) para animar personajes 2D por partes:
partes PNG + huesos con pivotes + animaciones como keyframes en JSON. El atlas se genera solo al exportar.

## Uso
Abre `editor.html` en Chrome/Safari. Arranca con un personaje de ejemplo y el catálogo
idle, walk, run, jump, fall, attack, hit, death.

- **Montaje**: ajusta huesos (pivotes de articulaciones) y la posición de cada imagen. Añade huesos propios (hijo, hermano, cadena para colas y pelo, duplicar, espejar), cambia su padre, color y límite de giro.
- **Animar**: arrastra huesos para rotar (crea key). Shift+arrastrar = IK de 2 huesos. Alt = mover.
- **Importar PNGs**: si el archivo se llama como una capa (`armUpperL.png`), la reemplaza. Dibuja cada parte tal como se ve en la pose base.
- **Importar SVG**: un solo SVG con todo el personaje (Inkscape, Illustrator, Figma, Affinity). Cada grupo o capa cuyo id o nombre coincide con una capa o hueso (`armUpperL`, `head`…) se convierte en esa parte, rasterizada a la resolución que elijas (1×–4×) y en la posición que tiene en el SVG. Los grupos con otros nombres crean capas nuevas en el hueso más cercano. Marcadores opcionales `pivot-<hueso>` y `punta-<hueso>` colocan las articulaciones solos. Ejemplo: [`ejemplo/personaje.svg`](ejemplo/personaje.svg).
- **Articulaciones limpias**: extremos redondeados centrados en el pivote, orden Z por pose (key de orden Z) y "Unir … (malla)" para que codo/rodilla se doblen con skinning.
- **Exportar**: SpriteKit (`.atlas` en zip + `_anims.json`), atlas PNG+JSON genérico (Phaser), Spine 4.1.
- Guardar/Abrir proyecto `.skel.json` (incluye las imágenes). Autoguardado en el navegador.

## Sin ratón: CLI y comandos de Claude

`tools/skel.mjs` controla el editor completo desde la terminal: crea el proyecto, arma huesos y cadenas, importa PNG, anima con keys, genera vistas previas en PNG y exporta. Abre el propio `editor.html` en Chrome o Edge sin ventana, así que usa la misma lógica que la interfaz. Solo necesita Node 18+ y un navegador Chromium; no hay que instalar paquetes.

```bash
node tools/skel.mjs heroe.skel.json new
node tools/skel.mjs heroe.skel.json import ejemplo/partes/*.png
node tools/skel.mjs heroe.skel.json import ejemplo/personaje.svg --res 2   # o un SVG por partes
node tools/skel.mjs heroe.skel.json sheet walk hoja.png
node tools/skel.mjs heroe.skel.json export spritekit build --name heroe
node tools/skel.mjs help        # todos los comandos
```

En Claude Code: `/skel <proyecto> <comando o petición en palabras>` y `/skel-personaje <carpeta de PNG>`. El skill `editor-esqueleto` explica todo a cualquier sesión.

## Documentación
- [Guía para preparar las partes PNG o SVG](docs/guia-partes.md)
- [Skill para Claude: usar el editor](skills/editor-esqueleto/SKILL.md)
