---
name: comfyui-partes-personaje
description: Generar con ComfyUI un personaje, sprite o enemigo de juego 2D separado en partes PNG (cabeza, torso, brazos, piernas, pies, armas, alas…) para animarlo por huesos en el editor sprite-generator (editor-esqueleto) y exportarlo a SpriteKit. Úsalo siempre que una sesión genere con ComfyUI personajes o sprites para un juego, aunque use su propio checkpoint, LoRA o estilo, y cuando una imagen de personaje entera haya que convertirla en partes animables.
---

# Personajes por partes con ComfyUI

El editor de esqueleto (repo `sprite-generator`, skill `editor-esqueleto`) anima un personaje moviendo **partes PNG sueltas** colgadas de huesos. Una ilustración entera, donde los brazos, las alas o el arma tapan el cuerpo, no sirve tal cual: hay que entregar cada parte en su propio PNG, en la **pose base**, de perfil mirando a la derecha y con fondo transparente.

Responde en español y de forma concisa.

## 1. Qué hay que entregar

| Archivo | Qué es | Cómo se dibuja |
| --- | --- | --- |
| `head.png` | cabeza con un trozo de cuello | de perfil, mirando a la derecha |
| `torso.png` | del cuello a la cadera, sin brazos ni piernas | vertical |
| `armUpperL.png`, `armLowerL.png` | brazo (hombro → codo) y antebrazo con la mano (codo → dedos) | verticales, colgando, extremos redondeados |
| `legUpperL.png`, `legLowerL.png` | muslo (cadera → rodilla) y pierna (rodilla → tobillo) | verticales, extremos redondeados |
| `footL.png` | pie o pata | horizontal, dedos a la derecha |
| `armUpperR.png` … `footR.png` | lado lejano | la misma parte que L, un 15–20 % más oscura (copia) |
| `wingL.png`, `wingR.png` | ala cercana y ala lejana (más oscura) | cada una sola, plegada y de perfil, con **la base de unión arriba**; si se flexiona, en segmentos `wingL1.png`, `wingL2.png`… |
| extras: `rifle.png`, `comb.png`, `tail.png`… | armas, crestas, colas, capas | cada una sola; el arma horizontal apuntando a la derecha, **sin manos** |

Reglas que importan para que la animación no muestre huecos:
- **Una parte por PNG**, recortada al contenido, con alfa (RGBA) y sin sombra en el suelo.
- **Solape**: cada parte pasa unos píxeles más allá de la articulación y termina **redondeada** (como una cápsula), así el codo o la rodilla no se abren al doblar.
- **Misma escala** en todas las partes. Mejor generar grande (unos 3× el tamaño en pantalla).
- **Sin arma en las manos**: el arma va en su propio PNG y en el editor se cuelga del hueso de la mano (`import rifle.png --bone armLowerL`).
- L = lado cercano a la cámara; R = lado lejano, más oscuro.

Guía completa para el artista: `docs/guia-partes.md` del repo. Ejemplo de entrada: `ejemplo/partes/`.

## 2. El flujo

Los pasos son los mismos siempre; lo que cambia es **cómo se saca cada parte**, según los nodos que tenga el ComfyUI. Antes de empezar, mira qué hay: `curl -s $COMFY/api/object_info | python3 -c "import json,sys; d=json.load(sys.stdin); print([k for k in d if any(t in k for t in ('OpenPose','DWPose','SAM','GroundingDino','IPAdapter','Rembg','BiRefNet'))])"`.

1. **Pose base neutra.** El personaje entero de perfil hacia la derecha, de pie, brazos colgando y separados del cuerpo, piernas algo abiertas, manos vacías y sin armas, fondo blanco liso. Con el checkpoint y los LoRA de la sesión, y la ilustración del usuario como **referencia del personaje** (IP-Adapter en SDXL, ReferenceLatent en Flux 2 Klein) para que no cambie. Si hay ControlNet OpenPose, úsalo con una figura en esa pose.
2. **Armas y accesorios aparte**, cada uno solo y sin manos (`rifle.png`).
3. **Sacar cada parte**, por una de dos rutas:
   - **Ruta A, una generación por parte** (la que funciona en el ComfyUI de Robert, que no tiene SAM ni OpenPose): con la pose base como referencia y un prompt de «solo esta parte, aislada, fondo blanco» (tabla abajo). Cada parte sale completa, incluido lo que estaba tapado, así que no hay que rellenar nada. Lo hace `tools/comfy/partes.py`.
   - **Ruta B, segmentar la pose base** (si la sesión tiene SAM o GroundingDINO): una máscara por parte (`head`, `torso`, `upper arm`, `forearm`, `thigh`, `shin`, `foot`, `wing`), cada una exportada con fondo transparente.
4. **Solape en las articulaciones.** En la ruta B, con **inpainting** alarga cada parte unos píxeles más allá de la articulación y redondea el extremo, para que no se abra un hueco al doblar. En la ruta A ya lo pide el prompt («both ends rounded like a capsule»); revisa que se cumpla.
5. **Lado lejano.** Las extremidades R son una copia de las L, un 15–20 % más oscuras. Igual con las alas: `wingR` es una copia oscurecida de `wingL`.
6. **Recorte, nombres y revisión.** Quita el fondo (en macOS, Vision con `tools/comfy/recortar.swift`, o un nodo de quitar fondo), ajusta al contenido, guarda con los nombres de la tabla, arma una lámina con todas las partes y enséñasela al usuario antes de montarlas.

### Alas

- Dos alas: `wingL.png` (la cercana) y `wingR.png` (la lejana, más oscura), cada una sola, de perfil y con **la base de unión arriba**, que es donde irá el pivote.
- En el editor, `wingL` es hijo del torso y `wingR` se crea con *Espejar* (`bone copy wingL --mirror`) y se dibuja **detrás del torso** (`order`).
- Si el ala tiene que flexionarse, sepárala en segmentos `wingL1.png`, `wingL2.png`… (del hombro a la punta) y créalos como cadena: `chain wingL --parent torso --count 2`.

### Qué esperar de cada ruta (probado el 7 dic 2026 con Flux 2 Klein 4B)

Con el gallo soldado de Robert, la ruta A dio:
- **Bien a la primera:** la pose base (mismo personaje, de perfil, manos vacías y sin arma), el rifle, el pie, el antebrazo con la mano y el torso (este con el prompt de «busto de maniquí»).
- **Mal:** la cabeza (sale el personaje entero), el brazo y las piernas. Klein 4B tiende a dibujar el personaje completo o el par de piernas en vez de una sola parte, aunque el prompt lo prohíba. Cambiar la semilla ayuda poco.
- **Peor:** pedirle a Klein que «borre todo menos la parte» de la pose base (modo edición). Pierde el estilo y los colores.

Así que la ruta A sirve para el torso, las manos, los pies y los accesorios. Para la cabeza y las extremidades, la ruta B es la fiable: segmentar la pose base, que ya está bien dibujada. Si el ComfyUI no tiene SAM ni GroundingDINO, hay que instalarlos (por ejemplo, `ComfyUI-segment-anything-2` o `comfyui_segment_anything`), y conviene un nodo de quitar fondo como BiRefNet o RMBG. Pide permiso al usuario antes de instalar nodos en su servidor. Sin esos nodos, recorta esas partes a mano de `_base.png` (con el editor de imágenes del usuario) e inpinta el solape con Klein.

## 3. El script: `tools/comfy/partes.py`

Hace los pasos 1–6 contra el ComfyUI (variable `COMFY`; por defecto `http://192.168.0.241:8188`). Necesita Python 3 con Pillow; el recorte usa Swift (macOS). No rehace lo que ya existe: borra un archivo para regenerarlo.

```bash
G=~/Documents/GitHub/sprite-generator   # o la raíz del repo sprite-generator
python3 $G/tools/comfy/partes.py gallo.png build/gallo \
  --desc "a muscular anthropomorphic rooster soldier, brown feathers, red comb, red bandana, ammo belt" \
  --extra "rifle=only the rusty assault rifle alone, horizontal, pointing right, no hands, no character" \
  --extra "wing=only the folded brown wing, seen from the side"
```

Salida en `build/gallo/`: `_base.png` (pose base), `_crudo/` (generaciones sin recortar), una `<parte>.png` por parte y `lamina.png` para revisar. Opciones: `--solo head,torso` (rehacer algunas), `--semilla N`, `--sin-base` (la referencia ya está en pose base).

### Con el estilo de la sesión (checkpoint y LoRA)

Cada sesión puede usar su propio modelo y LoRA. El script los acepta; el LoRA debe ser **del mismo motor** que el modelo:

| Motor | Modelo | Dónde entra el LoRA | Cómo se fija el personaje | Pose base |
| --- | --- | --- | --- | --- |
| `--motor klein` (por defecto) | `--unet flux-2-klein-4b-fp8.safetensors` | `LoraLoaderModelOnly` tras el UNET (`--lora archivo:0.8`) | `ReferenceLatent` con la imagen de referencia | por prompt |
| `--motor sdxl` | `--checkpoint Illustrious-XL-v1.0.safetensors` (o el de la sesión) | `LoraLoader` tras el checkpoint, modelo y CLIP (`--lora archivo:0.7`) | IP-Adapter PLUS (`--ipadapter 0.8`) | prompt, o `--pose pose.png` (OpenPose, ControlNet union) |

- `--estilo "pixel art, ..."` va delante de cada prompt: pon aquí las **palabras clave del LoRA** y del estilo de la sesión. `--negativo` solo cuenta en SDXL.
- Pesos de partida: LoRA de estilo 0.6–0.8 (si deforma la anatomía, bájalo); IP-Adapter 0.7–0.9 (si copia la pose de la referencia o mete el arma, bájalo a 0.6); ControlNet de pose 0.8 hasta el 80 % de los pasos.
- Si el LoRA es de animación o de hoja de sprites (`pixel_4walk…`), no sirve para partes sueltas: úsalo solo para la pose base o no lo uses.
- Lista lo que hay en el servidor antes de elegir: `curl -s $COMFY/api/object_info/LoraLoader` (LoRA), `.../CheckpointLoaderSimple`, `.../UNETLoader`.

### Construir o adaptar el workflow a mano

Plantillas en formato API (`docs/comfyui/`): `pose-base-klein-api.json`, `parte-klein-api.json` y `parte-sdxl-api.json`. Cárgalas, cambia el texto del `CLIPTextEncode`, la imagen del `LoadImage` y el tamaño del latente, y envíalas a `/prompt`. Para meter el estilo de la sesión en un workflow propio, el orden de nodos es:

```text
Klein:  UNETLoader → [LoraLoaderModelOnly × N] → ModelSamplingAuraFlow(shift 3) → KSampler(8 pasos, cfg 1, res_multistep, simple)
        CLIPLoader(qwen_3_4b, flux2) → CLIPTextEncode → ReferenceLatent(+ VAEEncode de la referencia) → positivo; ConditioningZeroOut → negativo
SDXL:   CheckpointLoaderSimple → [LoraLoader × N] → IPAdapterUnifiedLoader(PLUS) → IPAdapterAdvanced(referencia) → KSampler(28 pasos, cfg 6, dpmpp_2m karras)
        CLIPTextEncode(+/-) → [ControlNetApplyAdvanced(union promax, tipo openpose) solo en la pose base] → KSampler
Partes: cualquier motor + prompt de «solo esta parte» + latente vertical (512×1024) para brazos y piernas, horizontal (1024×512) para pies y armas
```

Si la sesión ya tiene su propio workflow de estilo (por ejemplo, un flujo guardado con su LoRA), lo más simple es **conservarlo** y solo cambiar: el prompt por el de la tabla, el tamaño del latente según la parte, y añadir la referencia (ReferenceLatent en Klein, IP-Adapter en SDXL).

### Prompts por parte

Prefijo común (ya incluido en el script): `isolated 2D game asset cutout, one single piece, centered with a wide empty margin, plain flat pure white background, nothing else in the image, no shadow, flat even lighting, same art style and colors as the reference character,` + descripción del personaje.

| Parte | Prompt | Lienzo |
| --- | --- | --- |
| pose base | `the same character as in the reference image, full body, seen exactly from the side facing right, standing straight in a neutral pose, arms hanging down and held slightly away from the body, legs slightly apart, empty hands, no weapon, plain flat white background` | 832×1216 |
| head | `only the head of the character with a short neck stub, seen from the side facing right` | 768×768 |
| torso | `only the torso, from the base of the neck to the hips, upright, without head, arms or legs, rounded at the shoulder and the hip` | 768×1024 |
| armUpperL | `only the upper arm, from the shoulder to the elbow, hanging straight down, vertical, both ends rounded like a capsule` | 512×1024 |
| armLowerL | `only the forearm and the open hand, from the elbow to the fingertips, hanging straight down, vertical` | 512×1024 |
| legUpperL | `only the thigh, from the hip to the knee, vertical, both ends rounded like a capsule` | 512×1024 |
| legLowerL | `only the lower leg, from the knee to the ankle, vertical, both ends rounded` | 512×1024 |
| footL | `only the foot, from the ankle down, seen from the side, toes pointing right, resting flat` | 1024×512 |
| arma | `only the <arma> alone, horizontal, pointing right, no hands, no character` | 1024×1024 |
| wingL | `only the near folded wing, seen from the side, the joint where it attaches to the body at the top, nothing else` | 768×1024 |
| wingL1, wingL2 | `only the inner (o outer) half of the wing, from the shoulder joint to the wrist (o to the tip), the joint at the top` | 768×1024 |

## 4. Revisar y montar

1. Mira `lamina.png` (con Read) y repite con otra `--semilla` o `--solo` lo que salga mal: parte incompleta, dos partes en una imagen, perspectiva de frente, sombras o fondo que no se fue.
2. Enséñale la lámina al usuario antes de seguir.
3. Monta el personaje con la CLI del editor (skill `editor-esqueleto`):

```bash
S=~/Documents/GitHub/sprite-generator/tools/skel.mjs
node $S gallo.skel.json new --example                 # esqueleto humanoide con animaciones de muestra
node $S gallo.skel.json import build/gallo/*.png      # cada PNG va a la capa o al hueso con su nombre
node $S gallo.skel.json import build/gallo/rifle.png --bone armLowerL
node $S gallo.skel.json chain comb --parent head --count 2 --len 10   # crestas, alas o colas con inercia
node $S gallo.skel.json render base.png --labels      # mira la imagen
node $S gallo.skel.json sheet walk walk.png
```

Las partes extra con huesos propios se importan después de crear su hueso:

```bash
node $S gallo.skel.json bone add wingL --parent torso --x 40 --rot 160 --len 40 --dyn 0.4,0.35
node $S gallo.skel.json bone copy wingL --mirror      # crea wingR
node $S gallo.skel.json import build/gallo/wingL.png build/gallo/wingR.png
node $S gallo.skel.json order wingR,armUpperR,armLowerR,legUpperR,legLowerR,footR,torso   # wingR detrás del torso
```

## 5. Problemas frecuentes

- **Sale el personaje entero en vez de la parte**: sube la claridad del prompt («only the …, nothing else»), baja el peso del IP-Adapter o del LoRA y cambia la semilla.
- **La parte sale de frente o en perspectiva**: añade `flat side view, orthographic` al prompt.
- **El arma aparece en la mano**: la pose base debe tener las manos vacías; regenera `_base.png` con otra semilla antes de las partes.
- **Bordes con halo blanco tras recortar**: genera más grande o usa un nodo de quitar fondo; en el editor no se nota a escala de juego.
- **Partes a escalas distintas**: en el editor usa `part <capa> --scale` o `scale` para el esqueleto entero.
