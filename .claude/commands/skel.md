---
description: Controla el editor de esqueleto 2D sin ratón (huesos, PNG, animaciones, vista previa y exportación)
argument-hint: <proyecto.skel.json> <comando o petición en palabras>
---

Usa el skill `editor-esqueleto` y su CLI para hacer esto: $ARGUMENTS

- La CLI es `tools/skel.mjs` del repo sprite-generator (en el Mac de Robert: `~/Documents/GitHub/sprite-generator/tools/skel.mjs`). Ejecútala con `node`; `node <ruta> help` lista los comandos.
- Si los argumentos ya son un comando de la CLI, córrelo tal cual. Si son una petición en palabras («haz que salude con el brazo izquierdo»), conviértela en comandos y pásalos juntos con `batch -`.
- Si no se nombra un proyecto, busca un `.skel.json` en la carpeta actual; si hay varios o ninguno, pregunta cuál usar o propón crear uno con `new`.
- Nunca abras el `.skel.json` con `cat`: lleva las imágenes en base64. Lee el proyecto con `info` o `get`.
- Cuando cambies poses o animaciones, genera `sheet` o `render` en la carpeta temporal y mira la imagen antes de decir que está listo.
- Responde en español y en pocas líneas: qué cambió y dónde quedaron los archivos.
