# Editor de esqueleto 2D

Editor web (un solo archivo, sin instalar nada) para animar personajes 2D por partes:
partes PNG + huesos con pivotes + animaciones como keyframes en JSON. El atlas se genera solo al exportar.

## Uso
Abre `editor.html` en Chrome/Safari. Arranca con un personaje de ejemplo y el catálogo
idle, walk, run, jump, fall, attack, hit, death.

- **Montaje**: ajusta huesos (pivotes de articulaciones) y la posición de cada imagen. Añade huesos propios (hijo, hermano, cadena para colas y pelo, duplicar, espejar), cambia su padre, color y límite de giro.
- **Animar**: arrastra huesos para rotar (crea key). Shift+arrastrar = IK de 2 huesos. Alt = mover.
- **Importar PNGs**: si el archivo se llama como una capa (`armUpperL.png`), la reemplaza. Dibuja cada parte tal como se ve en la pose base.
- **Articulaciones limpias**: extremos redondeados centrados en el pivote, orden Z por pose (key de orden Z) y "Unir … (malla)" para que codo/rodilla se doblen con skinning.
- **Exportar**: SpriteKit (`.atlas` en zip + `_anims.json`), atlas PNG+JSON genérico (Phaser), Spine 4.1.
- Guardar/Abrir proyecto `.skel.json` (incluye las imágenes). Autoguardado en el navegador.

## Documentación
- [Guía para preparar las partes PNG](docs/guia-partes.md)
- [Skill para Claude: usar el editor](skills/editor-esqueleto/SKILL.md)
