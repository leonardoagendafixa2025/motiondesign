"""
Lê músicas de public/music/ (e de musicas/<ritmo>/*.mp3 se existir),
detecta as batidas de cada faixa e gera src/web/musicGallery.ts.
"""
import json
import re
import shutil
import subprocess
import wave
from pathlib import Path
import numpy as np

ROOT = Path(".")
SRC_MUSICAS = ROOT / "musicas"
PUBLIC_MUSIC = ROOT / "public" / "music"
PUBLIC_MUSIC.mkdir(parents=True, exist_ok=True)
SRC_MUSICAS.mkdir(parents=True, exist_ok=True)
TMP_WAV = ROOT / "out" / "_beat_tmp.wav"
TMP_WAV.parent.mkdir(parents=True, exist_ok=True)

def pretty_title(filename: str) -> str:
    stem = Path(filename).stem
    stem = re.sub(r"-\d+$", "", stem)
    stem = stem.replace("_", " ").replace("-", " ")
    return " ".join(w.capitalize() for w in stem.split())

def pretty_rhythm(folder_name: str) -> str:
    name = folder_name.replace("_", " ").replace("-", " ").strip()
    return " ".join(w.capitalize() for w in name.split()) or "Geral"

def guess_mood(name: str) -> str:
    n = name.lower()
    if "trap" in n:
        return "Trap"
    if "house" in n or "pop" in n:
        return "House Pop"
    if "club" in n or "party" in n or "night" in n:
        return "Club"
    return "Dance"

def detect_beats(audio_path: Path):
    cmd = [
        "npx.cmd", "remotion", "ffmpeg", "-y",
        "-i", str(audio_path),
        "-t", "15", "-ac", "1", "-ar", "22050",
        str(TMP_WAV),
    ]
    res = subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, shell=True)
    if res.returncode != 0 or not TMP_WAV.exists():
        return None, []
    with wave.open(str(TMP_WAV), "rb") as w:
        sr = w.getframerate()
        raw = w.readframes(w.getnframes())
    data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if len(data) < sr:
        return None, []
    hop = 256
    n_frames = len(data) // hop
    frames = data[:n_frames * hop].reshape(n_frames, hop)
    rms = np.sqrt(np.mean(frames ** 2, axis=1))
    onset = np.maximum(0, np.diff(rms, prepend=0))
    onset_s = np.convolve(onset, np.ones(5) / 5, mode="same")
    min_dist = int(0.35 * sr / hop)
    thresh = np.percentile(onset_s, 82)
    peaks = []
    i = 0
    while i < len(onset_s):
        if onset_s[i] >= thresh:
            end = min(len(onset_s), i + min_dist)
            best = i + int(np.argmax(onset_s[i:end]))
            peaks.append(round(best * hop / sr, 2))
            i = best + min_dist
        else:
            i += 1
    bpm = None
    if len(peaks) >= 3:
        diffs = np.diff(peaks)
        valid = diffs[(diffs > 0.3) & (diffs < 1.0)]
        if len(valid):
            bpm = round(60.0 / float(np.median(valid)), 0)
    return int(bpm) if bpm else None, peaks[:30]

AUDIO_EXTS = {".mp3", ".wav", ".m4a", ".ogg", ".aac"}
entries = []

# 1. Se houver subpastas em musicas/<ritmo>/, copia e usa o nome da pasta como ritmo
sub_files = [p for p in sorted(SRC_MUSICAS.rglob("*")) if p.is_file() and p.suffix.lower() in AUDIO_EXTS]
if sub_files:
    for p in sub_files:
        rel = p.relative_to(SRC_MUSICAS)
        rhythm = pretty_rhythm(rel.parts[0]) if len(rel.parts) > 1 else guess_mood(p.name)
        safe_folder = re.sub(r"[^a-zA-Z0-9_-]", "_", rel.parts[0].lower()) if len(rel.parts) > 1 else "geral"
        dest_dir = PUBLIC_MUSIC / safe_folder
        dest_dir.mkdir(parents=True, exist_ok=True)
        dest = dest_dir / p.name
        if not dest.exists():
            shutil.copy2(p, dest)
        entries.append((dest, rhythm, f"/music/{safe_folder}/{p.name}"))
else:
    # 2. Caso contrário, lê os arquivos já em public/music/
    for p in sorted(PUBLIC_MUSIC.rglob("*")):
        if p.is_file() and p.suffix.lower() in AUDIO_EXTS:
            rel = p.relative_to(PUBLIC_MUSIC)
            rhythm = pretty_rhythm(rel.parts[0]) if len(rel.parts) > 1 else guess_mood(p.name)
            url = "/music/" + "/".join(rel.parts)
            entries.append((p, rhythm, url))

catalog = []
for idx, (path, rhythm, url) in enumerate(entries):
    print(f"Analisando ({idx + 1}/{len(entries)}) [{rhythm}]: {path.name}...")
    bpm, beats = detect_beats(path)
    catalog.append({
        "id": f"track_{idx + 1}",
        "title": pretty_title(path.name),
        "mood": rhythm,
        "src": url,
        "bpm": bpm,
        "beatTimesSec": beats,
    })
    print(f"  -> {pretty_title(path.name)} | {rhythm} | {bpm} BPM")

if TMP_WAV.exists():
    TMP_WAV.unlink()

ts = """export interface MusicTrack {
  id: string;
  title: string;
  mood: string;
  src: string;
  bpm: number | null;
  beatTimesSec: number[];
}

export const MUSIC_GALLERY: MusicTrack[] = """ + json.dumps(catalog, ensure_ascii=False, indent=2) + ";\n"

out_ts = ROOT / "src" / "web" / "musicGallery.ts"
out_ts.write_text(ts, encoding="utf-8")
print(f"\nCatálogo salvo em {out_ts} ({len(catalog)} faixas)")
