# Generar un personaje por partes con ComfyUI

El editor anima **partes PNG sueltas** colgadas de huesos. Una ilustración entera (con el arma en las manos y las alas tapando el cuerpo) no se puede animar tal cual: hay que sacar cada parte en su propio PNG, en la pose base, de perfil mirando a la derecha y con fondo transparente. Qué partes y cómo dibujarlas: [guía de partes](guia-partes.md).

## El flujo

1. **Pose base**: a partir de tu ilustración (como referencia del personaje), el personaje entero de perfil, de pie, brazos colgando y separados del cuerpo, piernas algo abiertas, manos vacías y fondo blanco.
2. **Una generación por parte**, con la pose base como referencia: «solo el muslo, vertical, extremos redondeados, fondo blanco». Cada parte sale completa, incluso lo que en la ilustración estaba tapado.
3. **Arma y extras aparte** (rifle, cresta, cola), cada uno solo y sin manos. Las alas van en dos PNG: `wingL` (cercana) y `wingR` (lejana, más oscura), con la base de unión arriba; si se flexionan, en segmentos `wingL1`, `wingL2`…
4. **Recorte del fondo** (Vision, en el Mac) y ajuste al contenido.
5. **Lado lejano**: copia de las partes L como R, un poco más oscuras.
6. **Lámina** con todas las partes para revisarlas antes de montar.

Hay dos formas de sacar las partes, y el skill explica las dos: **generar cada parte** (ruta A, la que funciona en tu ComfyUI, que no tiene OpenPose, SAM ni GroundingDINO) o **segmentar la pose base con SAM o GroundingDINO e inpintar el solape** de cada articulación (ruta B, para una sesión que sí tenga esos nodos). OpenPose, si está, sirve para fijar la pose base.

## Con un comando

```bash
python3 tools/comfy/partes.py gallo.png build/gallo \
  --desc "a muscular anthropomorphic rooster soldier, brown feathers, red comb, red bandana, ammo belt" \
  --extra "rifle=only the rusty assault rifle alone, horizontal, pointing right, no hands, no character"
```

Deja en `build/gallo/` un PNG por parte con los nombres del editor y `lamina.png`. Con tu propio estilo:

- Flux 2 Klein (por defecto) con un LoRA de Klein: `--lora pixel-art-lora-klein4b.safetensors:0.8 --estilo "pixel art"`.
- SDXL o Illustrious con su LoRA: `--motor sdxl --checkpoint Illustrious-XL-v1.0.safetensors --lora "Castlevania(Netflix)_ILXL_Style_v1.safetensors:0.7"`. El personaje se fija con IP-Adapter y la pose base puede guiarse con `--pose pose.png` (OpenPose).

Plantillas del workflow en formato API: [`docs/comfyui/`](comfyui/). Cómo armar el workflow a mano, los prompts de cada parte y los pesos recomendados: skill [`comfyui-partes-personaje`](../skills/comfyui-partes-personaje/SKILL.md).

## Montarlo en el editor

```bash
node tools/skel.mjs gallo.skel.json new --example
node tools/skel.mjs gallo.skel.json import build/gallo/*.png
node tools/skel.mjs gallo.skel.json import build/gallo/rifle.png --bone armLowerL
node tools/skel.mjs gallo.skel.json sheet walk walk.png
```
