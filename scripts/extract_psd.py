from pathlib import Path
from PIL import Image
from psd_tools import PSDImage

PSD_PATH = Path("Fight Flyer.psd")
OUT_DIR = Path("public/flyer")
TARGET_WIDTH = 1080

OUT_DIR.mkdir(parents=True, exist_ok=True)
for old in OUT_DIR.glob("*.png"):
    old.unlink()

print(f"Abrindo {PSD_PATH}...")
psd = PSDImage.open(PSD_PATH)
W, H = psd.width, psd.height
scale = TARGET_WIDTH / W
TARGET_HEIGHT = round(H * scale)
print(f"Canvas original: {W}x{H} -> Exportação: {TARGET_WIDTH}x{TARGET_HEIGHT}")

def resize_save(img: Image.Image, filename: str):
    if img.mode != "RGBA":
        img = img.convert("RGBA")
    if img.size != (TARGET_WIDTH, TARGET_HEIGHT):
        img = img.resize((TARGET_WIDTH, TARGET_HEIGHT), Image.Resampling.LANCZOS)
    out = OUT_DIR / filename
    img.save(out, optimize=True)
    kb = out.stat().st_size / 1024
    print(f"  Salvo: {filename} ({kb:.0f} KB)")

def paste_layer_on_canvas(canvas: Image.Image, layer):
    img = layer.composite()
    if img is None:
        return
    if img.mode != "RGBA":
        img = img.convert("RGBA")
    left, top, right, bottom = layer.bbox
    temp = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    temp.paste(img, (left, top), img)
    canvas.alpha_composite(temp)

def save_layers_group(layers, filename: str):
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for lyr in layers:
        paste_layer_on_canvas(canvas, lyr)
    if canvas.getbbox() is None:
        print(f"  [Pulada - vazia]: {filename}")
        return
    resize_save(canvas, filename)

top_bg_pixel = psd[0]
bg_group = psd[1]
objects_group = psd[2]
title_group = psd[3]
textures_group = psd[4]

def find_all(group, predicate):
    return [l for l in group if predicate(l)]

# 1. Fundo limpo (Background + sombra inferior, sem arena)
bg_layers = [top_bg_pixel] + list(bg_group)
shadow_layers = find_all(objects_group, lambda l: l.name.strip().lower() == "shadow")
save_layers_group(bg_layers + shadow_layers, "01_fundo.png")

# 2. Enfeites: holofotes (sem fumaça SCREEN crua, para evitar véu cinza sem blend mode)
orn_spotlights = find_all(
    objects_group,
    lambda l: l.name.strip().lower() in ("spotlight", "spotligh")
)
save_layers_group(orn_spotlights, "02_enfeite_holofotes.png")

# 3. Lutadores (5 smartobjects)
hero_layers = find_all(objects_group, lambda l: l.kind == "smartobject" and "YOUR IMAGES HERE" in l.name)
save_layers_group(hero_layers, "03_hero_lutadores.png")

# 4. Ringue (arena) separado — fica na frente da base dos lutadores
arena_layers = find_all(objects_group, lambda l: l.name.strip().lower() == "arena")
save_layers_group(arena_layers, "03b_arena.png")

# 5. Título principal (FIGHT)
title_smart = find_all(objects_group, lambda l: l.kind == "smartobject" and "your text here" in l.name.lower())
save_layers_group(title_smart, "04_titulo_principal.png")

# 6. Informações
def txt_of(group, substr):
    return find_all(group, lambda l: substr.lower() in l.name.lower())

save_layers_group(txt_of(title_group, "Central stadium"), "05_info_estadio.png")

date_layers = [
    l for l in title_group
    if ("23 OCT" in l.name) or ("Sit amet, consectetur" in l.name and l.bbox[0] < 1000)
]
save_layers_group(date_layers, "06_info_data.png")

time_layers = [
    l for l in title_group
    if ("8 pm" in l.name) or ("Sit amet, consectetur" in l.name and l.bbox[0] > 1000)
]
save_layers_group(time_layers, "07_info_hora.png")

l1_layers = [
    l for l in title_group
    if ("Daniel" in l.name) or ("Dolor sit amet" in l.name and l.bbox[0] < 1000)
]
save_layers_group(l1_layers, "08_info_lutador1.png")

l2_layers = [
    l for l in title_group
    if ("oliver" in l.name) or ("Dolor sit amet" in l.name and l.bbox[0] > 1000)
]
save_layers_group(l2_layers, "09_info_lutador2.png")

ellipse = find_all(objects_group, lambda l: "stroke ellipse" in l.name.lower())
fcp = txt_of(title_group, "fight club present")
save_layers_group(ellipse + fcp, "10_info_apresentacao.png")

icons = find_all(objects_group, lambda l: l.name.strip().lower() == "icons")
footer = txt_of(title_group, "ipsum dolor sit amet")
save_layers_group(icons + footer, "11_info_rodape.png")

# 7. original.png LIMPO (sem a camada Elegantflyer.com)
# Montado a partir das mesmas camadas limpas para garantir 100% de fidelidade na transição final
print("Montando original.png limpo (sem marca d'água)...")
clean_orig = Image.new("RGBA", (W, H), (0, 0, 0, 255))
for fname in [
    "01_fundo.png",
    "02_enfeite_holofotes.png",
    "04_titulo_principal.png",
    "03_hero_lutadores.png",
    "03b_arena.png",
    "05_info_estadio.png",
    "06_info_data.png",
    "07_info_hora.png",
    "08_info_lutador1.png",
    "09_info_lutador2.png",
    "10_info_apresentacao.png",
    "11_info_rodape.png",
]:
    p = OUT_DIR / fname
    if p.exists():
        im = Image.open(p).convert("RGBA")
        # Redimensiona no primeiro uso
        if clean_orig.size != im.size:
            clean_orig = Image.new("RGBA", im.size, (0, 0, 0, 255))
        clean_orig.alpha_composite(im)

# Pequeno toque de vinheta/contraste sutil não é adicionado (regra: não alterar cores/elementos)
orig_out = OUT_DIR / "original.png"
clean_orig.save(orig_out, optimize=True)
print(f"  Salvo: original.png ({orig_out.stat().st_size / 1024:.0f} KB)")

print("\nConcluído!")
