from pathlib import Path
from PIL import Image
from psd_tools import PSDImage

PSD_PATH = Path("Fight Flyer.psd")
OUT_DIR = Path("public/flyer")
TARGET_WIDTH = 1080

psd = PSDImage.open(PSD_PATH)
W, H = psd.width, psd.height
scale = TARGET_WIDTH / W
TARGET_HEIGHT = round(H * scale)

objects_group = psd[2]
hero_layers = [
    l for l in objects_group
    if l.kind == "smartobject" and "YOUR IMAGES HERE" in l.name
]
print(f"Encontrados {len(hero_layers)} lutadores (em ordem de profundidade):")

names = [
    "03a_lutador_1.png",
    "03b_lutador_2.png",
    "03c_lutador_3.png",
    "03d_lutador_4.png",
    "03e_lutador_5.png",
]

for idx, lyr in enumerate(hero_layers):
    comp = lyr.composite()
    if comp is None:
        continue
    comp = comp.convert("RGBA")
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    canvas.paste(comp, (lyr.bbox[0], lyr.bbox[1]), comp)
    resized = canvas.resize((TARGET_WIDTH, TARGET_HEIGHT), Image.Resampling.LANCZOS)
    fname = names[idx] if idx < len(names) else f"03_{idx + 1}_lutador.png"
    out = OUT_DIR / fname
    resized.save(out, optimize=True)
    print(f"  Salvo: {fname} | bbox={lyr.bbox} ({out.stat().st_size // 1024} KB)")

print("Concluído!")
