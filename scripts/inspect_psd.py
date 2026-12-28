import sys
from pathlib import Path
from psd_tools import PSDImage

psd_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("Fight Flyer.psd")
print(f"Abrindo: {psd_path} ({psd_path.stat().st_size / (1024*1024):.1f} MB)")
psd = PSDImage.open(psd_path)
print(f"Dimensões: {psd.width} x {psd.height} | Modo: {psd.color_mode} | Depth: {psd.depth}")

def dump(layers, indent=0):
    for layer in layers:
        vis = "ON " if layer.visible else "off"
        bbox = layer.bbox  # (left, top, right, bottom)
        w = bbox[2] - bbox[0]
        h = bbox[3] - bbox[1]
        prefix = "  " * indent
        extra = ""
        if layer.kind == "type":
            txt = (layer.text or "").replace("\r", " ").replace("\n", " ").strip()
            if len(txt) > 50:
                txt = txt[:47] + "..."
            extra = f' text="{txt}"'
        print(f"{prefix}[{vis}] {layer.kind:11s} | {layer.name!r} | bbox={bbox} ({w}x{h}) blend={layer.blend_mode} op={layer.opacity}{extra}")
        if layer.is_group():
            dump(layer, indent + 1)

print("\n--- ÁRVORE DE CAMADAS ---")
dump(psd)
