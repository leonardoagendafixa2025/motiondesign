"""
Extrator genérico de PSD para o painel Admin do MotionFlyer Studio.
Uso: python scripts/extract_psd_api.py <caminho_psd> <pasta_saida> [largura_alvo]
"""
import json
import re
import sys
from pathlib import Path
from PIL import Image
from psd_tools import PSDImage

def slugify(text: str, idx: int) -> str:
    clean = re.sub(r"[^a-zA-Z0-9]+", "_", text.strip().lower()).strip("_")
    return f"{idx:02d}_{clean[:36] or 'camada'}"

def guess_role(name: str, kind: str, bbox, W: int, H: int) -> str:
    n = name.lower()
    bw = max(0, bbox[2] - bbox[0])
    bh = max(0, bbox[3] - bbox[1])
    area_ratio = (bw * bh) / max(1, W * H)

    if any(k in n for k in ("background", "fundo", "bg", "backdrop", "wall", "sky", "ceu", "céu")):
        return "background"
    if any(k in n for k in ("title", "titulo", "título", "headline", "your text", "main text", "fight")):
        return "title"
    if any(k in n for k in ("smoke", "fumaca", "fumaça", "light", "luz", "spotlight", "spotligh", "glow", "flare", "spark", "particle", "enfeite", "frame", "moldura", "arena", "ring", "shadow", "sombra", "texture", "noise", "paper", "ellipse", "stroke")):
        return "ornament"
    if any(k in n for k in ("icon", "logo", "date", "data", "time", "hora", "price", "preco", "preço", "info", "address", "endereco", "endereço", "contact", "contato", "phone", "telefone", "stadium", "present", "footer", "rodape", "rodapé")):
        return "info"
    if kind == "type":
        if area_ratio > 0.08 or bh > H * 0.14:
            return "title"
        return "info"
    if kind == "smartobject" or area_ratio > 0.25:
        if any(k in n for k in ("image", "photo", "foto", "hero", "model", "fighter", "person", "pessoa", "product", "produto", "car", "carro")):
            return "hero"
        return "hero" if area_ratio > 0.12 else "ornament"
    return "info" if bh < H * 0.12 else "ornament"

def flatten_meaningful_layers(psd):
    """Coleta camadas visíveis úteis evitando entrar em pastas de ajuste/cor ocultas."""
    items = []
    for layer in psd:
        if not layer.visible:
            continue
        lname = layer.name.lower()
        # Ignora camadas de ajuste global e texturas vazias
        if layer.kind in ("brightnesscontrast", "levels", "curves", "exposure", "vibrance", "huesaturation", "colorbalance", "photofilter", "gradientmap"):
            continue
        if layer.is_group():
            if any(k in lname for k in ("adjustment", "color option", "texture")):
                continue
            # Se for grupo de texto (ex: <<<Title Text>>>), expande os filhos visíveis
            if any(k in lname for k in ("title", "text", "info", "texto", "object", "objeto")):
                for child in layer:
                    if not child.visible:
                        continue
                    if child.kind in ("brightnesscontrast", "levels", "curves", "photofilter"):
                        continue
                    items.append(child)
            else:
                items.append(layer)
        else:
            items.append(layer)
    return items

def main():
    if len(sys.argv) < 3:
        print("Uso: extract_psd_api.py <psd_path> <out_dir> [target_width]", file=sys.stderr)
        sys.exit(1)

    psd_path = Path(sys.argv[1])
    out_dir = Path(sys.argv[2])
    target_width = int(sys.argv[3]) if len(sys.argv) > 3 else 1080
    out_dir.mkdir(parents=True, exist_ok=True)

    psd = PSDImage.open(psd_path)
    W, H = psd.width, psd.height
    scale = target_width / max(1, W)
    target_height = round(H * scale)

    # Exporta original.png a partir do compósito salvo no PSD (fidelidade visual)
    orig = psd.topil()
    if orig is None:
        orig = psd.composite()
    orig = orig.convert("RGBA")
    if orig.size != (target_width, target_height):
        orig = orig.resize((target_width, target_height), Image.Resampling.LANCZOS)
    orig.save(out_dir / "original.png", optimize=True)

    raw_layers = flatten_meaningful_layers(psd)
    manifest_layers = []

    for idx, layer in enumerate(raw_layers):
        # Pula blend modes puramente de tela/sobreposição que ficam cinzas sem o fundo (mantém original intacto)
        if str(layer.blend_mode) in ("BlendMode.SCREEN", "BlendMode.OVERLAY", "BlendMode.SOFT_LIGHT", "BlendMode.VIVID_LIGHT") and layer.kind == "pixel":
            continue
        bbox = layer.bbox
        if bbox[2] <= bbox[0] or bbox[3] <= bbox[1]:
            continue
        try:
            comp = layer.composite()
        except Exception:
            continue
        if comp is None:
            continue
        comp = comp.convert("RGBA")
        canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        canvas.paste(comp, (bbox[0], bbox[1]), comp)
        if canvas.getbbox() is None:
            continue

        resized = canvas.resize((target_width, target_height), Image.Resampling.LANCZOS)
        fname = f"{slugify(layer.name, idx + 1)}.png"
        resized.save(out_dir / fname, optimize=True)

        role = guess_role(layer.name, layer.kind, bbox, W, H)
        manifest_layers.append({
            "id": slugify(layer.name, idx + 1),
            "filename": fname,
            "label": layer.name.strip() or f"Camada {idx + 1}",
            "role": role,
            "enterFrom": "top" if bbox[1] < H * 0.25 else ("bottom" if bbox[3] > H * 0.75 else "auto"),
            "order": idx,
            "zIndex": idx + 1,
            "visible": "elegantflyer" not in layer.name.lower(),
            "isWatermarkHint": "elegantflyer" in layer.name.lower() or "watermark" in layer.name.lower(),
        })

    manifest = {
        "width": target_width,
        "height": target_height,
        "originalWidth": W,
        "originalHeight": H,
        "aspectRatio": target_width / max(1, target_height),
        "originalFilename": "original.png",
        "layers": manifest_layers,
    }
    (out_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(manifest, ensure_ascii=False))

if __name__ == "__main__":
    main()
