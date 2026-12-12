---
description: Arma un personaje en el editor de esqueleto 2D a partir de una carpeta de PNG y muestra cómo queda
argument-hint: <carpeta de PNG> [proyecto.skel.json]
---

Arma un personaje con el skill `editor-esqueleto` y su CLI (`tools/skel.mjs` del repo sprite-generator; en el Mac de Robert, `~/Documents/GitHub/sprite-generator/tools/skel.mjs`). Argumentos: $ARGUMENTS

1. Revisa las partes con la comprobación de la sección 1 del skill: nombres, alfa, márgenes y escala. Avisa de lo que falte, pero sigue con lo que haya.
2. Si no se indica un proyecto, créalo junto a la carpeta con el nombre de la carpeta: `new --example` si los PNG usan los nombres estándar (`torso`, `head`, `armUpperL`…); si no, `new` y arma los huesos que pidan los nombres (con `bone add`, `bone copy --mirror` y `chain`).
3. Importa todos los PNG con `import`. Si en vez de PNG hay un SVG con todo el personaje, impórtalo con `import personaje.svg` (cada grupo con nombre de capa o hueso pasa a ser una parte en su posición; `pivot-<hueso>` coloca las articulaciones). Los que no tengan hueso propio (armas, accesorios) cuélgalos del hueso que corresponda con `--bone`.
4. Genera `render pose-base.png --labels` y una `sheet` de una animación; mira las imágenes y corrige con `part` o `bone set` lo que salga girado o desplazado.
5. Termina con el resumen de `info` en pocas líneas y las rutas del proyecto y las vistas previas. Responde en español.
