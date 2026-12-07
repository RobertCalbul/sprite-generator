#!/usr/bin/env python3
"""Genera las partes PNG de un personaje para el editor de esqueleto con Flux 2 Klein (ComfyUI) y una imagen de referencia.

    python3 tools/comfy/partes.py <referencia.png> <carpeta> [--desc "un gallo musculoso..."] [--solo head,torso]
        [--extra 'rifle=the assault rifle alone, horizontal, pointing right'] [--sin-base] [--semilla 100]

Pasos (ver docs/comfyui.md):
  1. base: el personaje entero en pose base (de perfil a la derecha, brazos separados, sin arma) → <carpeta>/_base.png
  2. una generación por parte, con la base como referencia (ReferenceLatent) → <carpeta>/_crudo/<parte>.png
  3. recorte del fondo con Vision (tools/comfy/recortar.swift, solo macOS) y ajuste al contenido → <carpeta>/<parte>.png
  4. lado lejano (R): copia de la parte L, un 18 % más oscura
  5. lámina de revisión → <carpeta>/lamina.png
No rehace lo que ya existe: borra un archivo para regenerarlo (o cambia --semilla).
Variables: COMFY (por defecto http://192.168.0.241:8188).
"""
import argparse, json, os, pathlib, subprocess, sys, time, urllib.parse, urllib.request

COMFY = os.environ.get("COMFY", "http://192.168.0.241:8188")
HERE = pathlib.Path(__file__).resolve().parent

ISOLATED = ("isolated 2D game asset cutout, one single piece, centered with a wide empty margin, plain flat pure white "
            "background, nothing else in the image, no shadow on the ground, flat even lighting, same art style, same line "
            "work and same colors as the reference character, ")
BASE = ("the same character as in the reference image, full body, seen exactly from the side facing right, standing straight "
        "in a neutral pose, arms hanging down and held slightly away from the body so they do not cover the torso, legs "
        "slightly apart so both are visible, empty hands, holding nothing, no weapon, no props, plain flat white background")
# parte → (indicación, ancho, alto). Las piernas y brazos van verticales: así los coloca el editor en la pose base.
PARTS = {
    "head": ("a single severed head of the character with only a short neck stub, cut cleanly below the jaw, seen from the side "
             "facing right; no shoulders, no body, no scarf, no wings, nothing below the neck", 768, 768),
    "torso": ("a single torso piece of the character like a mannequin bust: chest, belly and hips with the clothing it wears, seen "
              "from the side, upright; the head, the neck, both arms, both wings and both legs are cut off and missing, "
              "rounded at the shoulder and at the hip", 768, 1024),
    "armUpperL": ("a single upper arm of the character, shoulder to elbow only, drawn with the same inked muscles and texture, "
                  "hanging straight down, vertical, rounded at both ends; no forearm, no hand, no body", 512, 1024),
    "armLowerL": ("a single forearm and open hand of the character, from the elbow to the fingertips, hanging straight down, "
                  "vertical, the elbow end rounded; no upper arm, no body", 512, 1024),
    "legUpperL": ("one single thigh of the character, hip to knee only, drawn alone, vertical, rounded at both ends; only one, "
                  "not a pair; no lower leg, no foot, no body", 512, 1024),
    "legLowerL": ("one single lower leg of the character, knee to ankle only, drawn alone, vertical, rounded at both ends; only "
                  "one, not a pair; no thigh, no foot, no body", 512, 1024),
    "footL": ("only the foot of the character, from the ankle down, seen from the side, toes pointing right, resting flat", 1024, 512),
}
MIRROR = {"armUpperR": "armUpperL", "armLowerR": "armLowerL", "legUpperR": "legUpperL", "legLowerR": "legLowerL", "footR": "footL",
          "wingR": "wingL", "wingR1": "wingL1", "wingR2": "wingL2", "wingR3": "wingL3"}  # las R son copias oscurecidas de las L


CFG = {"motor": "klein", "unet": "flux-2-klein-4b-fp8.safetensors", "checkpoint": "Illustrious-XL-v1.0.safetensors",
       "loras": [], "estilo": "", "negativo": "", "ipadapter": 0.8, "pose": None}


def lora_chain(g, model, clip=None):
    """Encadena los LoRA de CFG["loras"] ([(archivo, peso)]) tras el modelo. Con clip (SDXL) usa LoraLoader; sin él
    (Klein), LoraLoaderModelOnly. Devuelve (modelo, clip) de salida."""
    for i, (name, w) in enumerate(CFG["loras"]):
        k = f"lora{i}"
        if clip:
            g[k] = {"class_type": "LoraLoader", "inputs": {"model": model, "clip": clip, "lora_name": name,
                                                          "strength_model": w, "strength_clip": w}}
            model, clip = [k, 0], [k, 1]
        else:
            g[k] = {"class_type": "LoraLoaderModelOnly", "inputs": {"model": model, "lora_name": name, "strength_model": w}}
            model = [k, 0]
    return model, clip


def graph(jobs):
    return graph_sdxl(jobs) if CFG["motor"] == "sdxl" else graph_klein(jobs)


def graph_sdxl(jobs):
    """SDXL o Illustrious: checkpoint → LoRA → IP-Adapter con la referencia (fija el personaje) → [ControlNet de pose] → KSampler.
    jobs: [(prompt, ancho, alto, semilla, ref subida, prefijo)]."""
    g = {"ck": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": CFG["checkpoint"]}}}
    model, clip = lora_chain(g, ["ck", 0], ["ck", 1])
    neg_text = CFG["negativo"] or "photo, 3d render, blurry, text, watermark, multiple characters, background scenery, shadow"
    g["neg"] = {"class_type": "CLIPTextEncode", "inputs": {"clip": clip, "text": neg_text}}
    for j, (prompt, w, h, seed, ref, prefix) in enumerate(jobs):
        n = lambda k: f"{j}_{k}"
        m = model
        if ref:
            g[n("load")] = {"class_type": "LoadImage", "inputs": {"image": ref}}
            g[n("ipl")] = {"class_type": "IPAdapterUnifiedLoader", "inputs": {"model": m, "preset": "PLUS (high strength)"}}
            g[n("ipa")] = {"class_type": "IPAdapterAdvanced", "inputs": {"model": [n("ipl"), 0], "ipadapter": [n("ipl"), 1],
                "image": [n("load"), 0], "weight": CFG["ipadapter"], "weight_type": "linear", "combine_embeds": "concat",
                "start_at": 0.0, "end_at": 1.0, "embeds_scaling": "V only"}}
            m = [n("ipa"), 0]
        g[n("pos")] = {"class_type": "CLIPTextEncode", "inputs": {"clip": clip, "text": CFG["estilo"] + prompt}}
        pos, neg = [n("pos"), 0], ["neg", 0]
        if CFG["pose"] and prefix.endswith("base"):
            g[n("pimg")] = {"class_type": "LoadImage", "inputs": {"image": CFG["pose"]}}
            g[n("cnl")] = {"class_type": "ControlNetLoader", "inputs": {"control_net_name": "controlnet-union-sdxl-promax.safetensors"}}
            g[n("cnt")] = {"class_type": "SetUnionControlNetType", "inputs": {"control_net": [n("cnl"), 0], "type": "openpose"}}
            g[n("cna")] = {"class_type": "ControlNetApplyAdvanced", "inputs": {"positive": pos, "negative": neg, "control_net": [n("cnt"), 0],
                "image": [n("pimg"), 0], "strength": 0.8, "start_percent": 0.0, "end_percent": 0.8}}
            pos, neg = [n("cna"), 0], [n("cna"), 1]
        g[n("lat")] = {"class_type": "EmptyLatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}}
        g[n("ks")] = {"class_type": "KSampler", "inputs": {"model": m, "positive": pos, "negative": neg, "latent_image": [n("lat"), 0],
            "seed": seed, "steps": 28, "cfg": 6, "sampler_name": "dpmpp_2m", "scheduler": "karras", "denoise": 1}}
        g[n("dec")] = {"class_type": "VAEDecode", "inputs": {"samples": [n("ks"), 0], "vae": ["ck", 2]}}
        g[n("save")] = {"class_type": "SaveImage", "inputs": {"images": [n("dec"), 0], "filename_prefix": prefix}}
    return g


def graph_klein(jobs):
    """Flux 2 Klein: UNET → LoRA → ReferenceLatent con la referencia → KSampler. Varias imágenes en un flujo (los modelos
    se cargan una vez). jobs: [(prompt, ancho, alto, semilla, ref subida, prefijo)]. Con cfg 1 el negativo no cuenta."""
    g = {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": CFG["unet"], "weight_dtype": "default"}},
        "2": {"class_type": "ModelSamplingAuraFlow", "inputs": {"model": ["1", 0], "shift": 3}},
        "3": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_4b_fp8_mixed.safetensors", "type": "flux2", "device": "default"}},
        "8": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
    }
    model, _ = lora_chain(g, ["2", 0])
    for j, (prompt, w, h, seed, ref, prefix) in enumerate(jobs):
        n = lambda k: f"{j}_{k}"
        g[n("pos")] = {"class_type": "CLIPTextEncode", "inputs": {"clip": ["3", 0], "text": CFG["estilo"] + prompt}}
        pos = [n("pos"), 0]
        if ref:
            g[n("load")] = {"class_type": "LoadImage", "inputs": {"image": ref}}
            g[n("scale")] = {"class_type": "ImageScaleToTotalPixels", "inputs": {"image": [n("load"), 0], "upscale_method": "lanczos",
                                                                                "megapixels": 1.0, "resolution_steps": 16}}
            g[n("enc")] = {"class_type": "VAEEncode", "inputs": {"pixels": [n("scale"), 0], "vae": ["8", 0]}}
            g[n("ref")] = {"class_type": "ReferenceLatent", "inputs": {"conditioning": pos, "latent": [n("enc"), 0]}}
            pos = [n("ref"), 0]
        g[n("neg")] = {"class_type": "ConditioningZeroOut", "inputs": {"conditioning": pos}}
        g[n("lat")] = {"class_type": "EmptyFlux2LatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}}
        g[n("ks")] = {"class_type": "KSampler", "inputs": {"model": model, "positive": pos, "negative": [n("neg"), 0],
                                                           "latent_image": [n("lat"), 0], "seed": seed, "steps": 8, "cfg": 1,
                                                           "sampler_name": "res_multistep", "scheduler": "simple", "denoise": 1}}
        g[n("dec")] = {"class_type": "VAEDecode", "inputs": {"samples": [n("ks"), 0], "vae": ["8", 0]}}
        g[n("save")] = {"class_type": "SaveImage", "inputs": {"images": [n("dec"), 0], "filename_prefix": prefix}}
    return g


def fetch(url, data=None, tries=40):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, data, {"Content-Type": "application/json"} if data else {})
            return urllib.request.urlopen(req, timeout=60).read()
        except (OSError, urllib.error.URLError) as err:
            if i == tries - 1:
                raise SystemExit(f"Sin respuesta de ComfyUI en {COMFY}: {err}")
            time.sleep(15)


def upload(path):
    out = subprocess.run(["curl", "-s", "-F", f"image=@{path}", "-F", "overwrite=true", f"{COMFY}/upload/image"],
                         capture_output=True, text=True, check=True).stdout
    return json.loads(out)["name"]


def run(jobs, dests):
    """Envía los trabajos, espera y descarga cada imagen según su prefijo (dests: prefijo → ruta)."""
    pid = json.loads(fetch(COMFY + "/prompt", json.dumps({"prompt": graph(jobs)}).encode()))["prompt_id"]
    while True:
        time.sleep(5)
        hist = json.loads(fetch(f"{COMFY}/history/{pid}"))
        if pid in hist:
            break
    entry = hist[pid]
    if entry.get("status", {}).get("status_str") == "error":
        raise SystemExit("Error de ComfyUI: " + json.dumps(entry["status"])[:800])
    for out in entry["outputs"].values():
        for img in out.get("images", []):
            prefix = img["filename"].rsplit("_", 2)[0]
            if prefix in dests:
                q = urllib.parse.urlencode({"filename": img["filename"], "subfolder": img["subfolder"], "type": img["type"]})
                dests[prefix].write_bytes(fetch(f"{COMFY}/view?{q}"))
                print("✓", dests[prefix].name, flush=True)


def cutout(raw, out):
    """Quita el fondo con Vision y ajusta al contenido con 2 px de margen."""
    from PIL import Image
    subprocess.run(["swift", str(HERE / "recortar.swift"), str(raw), str(out)], check=True, capture_output=True)
    im = Image.open(out).convert("RGBA")
    bb = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    if bb:
        im = im.crop((max(0, bb[0] - 2), max(0, bb[1] - 2), min(im.width, bb[2] + 2), min(im.height, bb[3] + 2)))
    im.save(out)


def darker(src, dst, k=0.82):
    from PIL import Image
    im = Image.open(src).convert("RGBA")
    r, g, b, a = im.split()
    im = Image.merge("RGBA", [c.point(lambda v: int(v * k)) for c in (r, g, b)] + [a])
    im.save(dst)


def sheet(folder, names, out):
    from PIL import Image, ImageDraw
    ims = [(n, Image.open(folder / f"{n}.png")) for n in names if (folder / f"{n}.png").exists()]
    if not ims:
        return
    cell = 260
    cols = min(6, len(ims))
    rows = (len(ims) + cols - 1) // cols
    canvas = Image.new("RGBA", (cols * cell, rows * (cell + 18)), (42, 46, 56, 255))
    d = ImageDraw.Draw(canvas)
    for i, (n, im) in enumerate(ims):
        x, y = (i % cols) * cell, (i // cols) * (cell + 18)
        t = im.copy()
        t.thumbnail((cell - 12, cell - 12))
        canvas.alpha_composite(t, (x + (cell - t.width) // 2, y + 18 + (cell - t.height) // 2))
        d.text((x + 6, y + 3), f"{n} {im.width}×{im.height}", fill=(255, 181, 71, 255))
    canvas.save(out)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("referencia")
    ap.add_argument("carpeta")
    ap.add_argument("--desc", default="", help="descripción corta del personaje, en inglés (ayuda a Klein)")
    ap.add_argument("--solo", default="", help="solo estas partes, separadas por comas")
    ap.add_argument("--extra", action="append", default=[], help="parte extra: nombre=indicación en inglés (arma, ala, cresta…)")
    ap.add_argument("--sin-base", action="store_true", help="usar la referencia tal cual, sin generar la pose base")
    ap.add_argument("--semilla", type=int, default=100)
    ap.add_argument("--motor", choices=["klein", "sdxl"], default="klein", help="klein (Flux 2 Klein, por defecto) o sdxl (SDXL/Illustrious + IP-Adapter)")
    ap.add_argument("--unet", default=CFG["unet"], help="modelo Klein (UNETLoader)")
    ap.add_argument("--checkpoint", default=CFG["checkpoint"], help="checkpoint SDXL/Illustrious (motor sdxl)")
    ap.add_argument("--lora", action="append", default=[], help="archivo.safetensors:peso (se puede repetir); debe ser del mismo motor")
    ap.add_argument("--estilo", default="", help="texto que va antes de cada prompt: palabras clave del LoRA y del estilo")
    ap.add_argument("--negativo", default="", help="prompt negativo (solo sdxl)")
    ap.add_argument("--ipadapter", type=float, default=0.8, help="peso del IP-Adapter (solo sdxl)")
    ap.add_argument("--pose", help="imagen de pose OpenPose para la pose base (solo sdxl, ControlNet union)")
    a = ap.parse_args()
    CFG.update(motor=a.motor, unet=a.unet, checkpoint=a.checkpoint, estilo=(a.estilo.strip() + ", ") if a.estilo.strip() else "",
               negativo=a.negativo, ipadapter=a.ipadapter,
               loras=[(l.rsplit(":", 1)[0], float(l.rsplit(":", 1)[1]) if ":" in l else 1.0) for l in a.lora])
    if a.pose:
        CFG["pose"] = upload(a.pose)

    out = pathlib.Path(a.carpeta)
    raw = out / "_crudo"
    raw.mkdir(parents=True, exist_ok=True)
    desc = (a.desc.strip() + ", ") if a.desc.strip() else ""
    parts = dict(PARTS)
    for e in a.extra:
        name, _, prompt = e.partition("=")
        parts[name.strip()] = (prompt.strip() or f"only the {name} of the character", 1024, 1024)
    solo = [s for s in a.solo.split(",") if s]
    if solo:
        parts = {k: v for k, v in parts.items() if k in solo or k in [MIRROR.get(s) for s in solo]}

    base = out / "_base.png"
    if a.sin_base:
        base = pathlib.Path(a.referencia)
    elif not base.exists():
        print("1/3 pose base…", flush=True)
        run([(desc + BASE, 832, 1216, a.semilla, upload(a.referencia), "skel_base")], {"skel_base": base})
    ref = upload(base)

    todo = [(k, v) for k, v in parts.items() if not (raw / f"{k}.png").exists()]
    if todo:
        print(f"2/3 {len(todo)} parte(s)…", flush=True)
        for i in range(0, len(todo), 4):  # de 4 en 4: la GPU de 8 GB no aguanta más en un flujo
            chunk = todo[i:i + 4]
            jobs = [(ISOLATED + desc + p, w, h, a.semilla + 1 + list(parts).index(k), ref, f"skel_{k}") for k, (p, w, h) in chunk]
            run(jobs, {f"skel_{k}": raw / f"{k}.png" for k, _ in chunk})

    print("3/3 recorte y lámina…", flush=True)
    for k in parts:
        if (raw / f"{k}.png").exists() and not (out / f"{k}.png").exists():
            cutout(raw / f"{k}.png", out / f"{k}.png")
    for r, l in MIRROR.items():
        if (out / f"{l}.png").exists() and not (out / f"{r}.png").exists() and (not solo or l in parts):
            darker(out / f"{l}.png", out / f"{r}.png")
    names = [n for n in list(parts) + list(MIRROR) if (out / f"{n}.png").exists()]
    sheet(out, names, out / "lamina.png")
    print(f"Listo: {len(names)} partes en {out} (revisa {out / 'lamina.png'})")


if __name__ == "__main__":
    main()
