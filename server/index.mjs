import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn, execFile } from 'node:child_process';
import crypto from 'node:crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const PORT = Number(process.env.PORT || 3001);
const PUBLIC_DIR = path.join(ROOT, 'public');
const UPLOADS_DIR = path.join(ROOT, 'uploads');
const PUBLIC_UPLOADS_DIR = path.join(PUBLIC_DIR, 'uploads');
const RENDERS_DIR = path.join(ROOT, 'out', 'renders');
const DIST_DIR = path.join(ROOT, 'dist');

for (const dir of [UPLOADS_DIR, PUBLIC_UPLOADS_DIR, RENDERS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(PUBLIC_UPLOADS_DIR));
app.use('/flyer', express.static(path.join(PUBLIC_DIR, 'flyer')));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}_${safe}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 1500 * 1024 * 1024 }, // até 1.5 GB para PSDs profissionais
});

const jobs = new Map();

// Verifica saúde e disponibilidade do psd-tools
app.get('/api/health', (_req, res) => {
  execFile('python', ['-c', 'import psd_tools; print(psd_tools.__version__)'], (err, stdout) => {
    res.json({
      ok: true,
      psdTools: err ? null : stdout.trim(),
      hasDefaultFlyer: fs.existsSync(path.join(PUBLIC_DIR, 'flyer', 'original.png')),
    });
  });
});

// Retorna o exemplo padrão já extraído em public/flyer/
app.get('/api/default-flyer', (_req, res) => {
  const flyerDir = path.join(PUBLIC_DIR, 'flyer');
  if (!fs.existsSync(path.join(flyerDir, 'original.png'))) {
    return res.status(404).json({ error: 'Flyer padrão não encontrado em public/flyer/' });
  }
  const hasMusic = fs.existsSync(path.join(flyerDir, 'aurec-dance-music-584839.mp3'));
  res.json({
    name: 'Fight Club — Fight Flyer',
    width: 1080,
    height: 1350,
    fps: 30,
    durationInSeconds: 12,
    originalSrc: '/flyer/original.png',
    flyerAspectRatio: 1080 / 1389,
    mode: 'layers',
    preset: 'impact',
    layers: [
      { id: 'fundo', src: '/flyer/01_fundo.png', role: 'background', label: 'Arena laranja, plateia e sombras', zIndex: 1, visible: true },
      { id: 'holofotes', src: '/flyer/02_enfeite_holofotes.png', role: 'ornament', label: 'Holofotes superiores', enterFrom: 'top', order: 0, zIndex: 2, visible: true },
      { id: 'titulo', src: '/flyer/04_titulo_principal.png', role: 'title', label: 'Título 3D "FIGHT"', zIndex: 3, visible: true },
      { id: 'lutador-1', src: '/flyer/03a_lutador_1.png', role: 'hero', label: 'Lutador 1 (topo)', enterFrom: 'bottom', order: 0, zIndex: 4, visible: true },
      { id: 'lutador-2', src: '/flyer/03b_lutador_2.png', role: 'hero', label: 'Lutador 2 (esquerda alta)', enterFrom: 'left', order: 1, zIndex: 5, visible: true },
      { id: 'lutador-3', src: '/flyer/03c_lutador_3.png', role: 'hero', label: 'Lutador 3 (direita)', enterFrom: 'right', order: 2, zIndex: 6, visible: true },
      { id: 'lutador-4', src: '/flyer/03d_lutador_4.png', role: 'hero', label: 'Lutador 4 (esquerda baixa)', enterFrom: 'left', order: 3, zIndex: 7, visible: true },
      { id: 'lutador-5', src: '/flyer/03e_lutador_5.png', role: 'hero', label: 'Lutador 5 (frente central)', enterFrom: 'bottom', order: 4, zIndex: 8, visible: true },
      { id: 'ringue', src: '/flyer/03b_arena.png', role: 'ornament', label: 'Ringue (primeiro plano)', enterFrom: 'bottom', order: 1, zIndex: 9, visible: true },
      { id: 'info-estadio', src: '/flyer/05_info_estadio.png', role: 'info', label: 'CENTRAL STADIUM', order: 0, zIndex: 10, visible: true },
      { id: 'info-data', src: '/flyer/06_info_data.png', role: 'info', label: '23 OCT + descrição', order: 1, zIndex: 11, visible: true },
      { id: 'info-hora', src: '/flyer/07_info_hora.png', role: 'info', label: '8 PM + descrição', order: 2, zIndex: 12, visible: true },
      { id: 'info-lutador1', src: '/flyer/08_info_lutador1.png', role: 'info', label: 'DANIEL + descrição', order: 3, zIndex: 13, visible: true },
      { id: 'info-lutador2', src: '/flyer/09_info_lutador2.png', role: 'info', label: 'OLIVER + descrição', order: 4, zIndex: 14, visible: true },
      { id: 'info-apresentacao', src: '/flyer/10_info_apresentacao.png', role: 'info', label: 'FIGHT CLUB PRESENT + elipse', order: 5, zIndex: 15, visible: true },
      { id: 'info-rodape', src: '/flyer/11_info_rodape.png', role: 'info', label: 'Rodapé + ícones sociais', order: 6, zIndex: 16, visible: true },
    ],
    timeline: {
      backgroundAndOrnaments: [0, 12],
      hero: [12, 28],
      title: [28, 45],
      info: [45, 75],
      assemble: [75, 88],
      holdOriginal: [88, 100],
    },
    audio: {
      src: hasMusic ? '/flyer/aurec-dance-music-584839.mp3' : null,
      volume: 0.85,
      startFromSec: 0,
      beatTimesSec: [
        0.05, 0.52, 1.0, 1.47, 1.96, 2.44, 2.91, 3.94, 4.55, 5.17, 5.53, 5.96,
        6.7, 7.27, 7.91, 8.61, 9.33, 9.68, 10.29, 10.63, 11.19, 11.83, 12.31,
        13.07, 13.43, 13.84, 14.59,
      ],
      fadeOutSec: 1.2,
    },
    motionBlur: { enabled: true, samples: 4, shutterAngle: 90 },
    backdropBlurPx: 42,
    backdropDarken: 0.35,
    infoStaggerSec: 0.1,
    minHoldSec: 1.5,
  });
});

// Upload e extração de arquivo .PSD via psd-tools
app.post('/api/upload-psd', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Nenhum arquivo .psd enviado.' });
  }
  const sessionId = crypto.randomBytes(6).toString('hex');
  const outDir = path.join(PUBLIC_UPLOADS_DIR, sessionId);
  fs.mkdirSync(outDir, { recursive: true });

  const scriptPath = path.join(ROOT, 'scripts', 'extract_psd_api.py');
  const py = spawn('python', [scriptPath, req.file.path, outDir, '1080']);

  let stdout = '';
  let stderr = '';
  py.stdout.on('data', (d) => (stdout += d.toString()));
  py.stderr.on('data', (d) => (stderr += d.toString()));

  py.on('close', (code) => {
    // Limpa o PSD bruto temporário para não lotar disco
    fs.unlink(req.file.path, () => {});
    if (code !== 0) {
      return res.status(500).json({ error: 'Falha ao extrair o PSD.', details: stderr });
    }
    try {
      const manifest = JSON.parse(stdout);
      res.json({
        sessionId,
        originalSrc: `/uploads/${sessionId}/${manifest.originalFilename}`,
        flyerAspectRatio: manifest.aspectRatio,
        width: manifest.width,
        height: manifest.height,
        layers: manifest.layers.map((l) => ({
          ...l,
          src: `/uploads/${sessionId}/${l.filename}`,
        })),
      });
    } catch (e) {
      res.status(500).json({ error: 'Erro ao ler resultado da extração.', details: String(e) });
    }
  });
});

// Upload de PNGs soltos (original + camadas)
app.post('/api/upload-pngs', upload.array('files', 60), (req, res) => {
  const files = req.files || [];
  if (!files.length) {
    return res.status(400).json({ error: 'Nenhuma imagem enviada.' });
  }
  const sessionId = crypto.randomBytes(6).toString('hex');
  const outDir = path.join(PUBLIC_UPLOADS_DIR, sessionId);
  fs.mkdirSync(outDir, { recursive: true });

  const saved = files.map((file, idx) => {
    const safe = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    const dest = path.join(outDir, safe);
    fs.renameSync(file.path, dest);
    return {
      originalName: file.originalname,
      safe,
      src: `/uploads/${sessionId}/${safe}`,
      idx,
    };
  });

  const origItem =
    saved.find((f) => f.originalName.toLowerCase().includes('original')) || saved[0];

  const layerItems = saved
    .filter((f) => !(saved.length > 1 && f.src === origItem.src && f.originalName.toLowerCase().includes('original')))
    .map((f, idx) => {
      const n = f.originalName.toLowerCase();
      let role = 'info';
      if (n.includes('fundo') || n.includes('bg') || n.includes('background')) role = 'background';
      else if (n.includes('enfeite') || n.includes('orn') || n.includes('luz') || n.includes('smoke') || n.includes('arena') || n.includes('ring')) role = 'ornament';
      else if (n.includes('hero') || n.includes('principal') || n.includes('foto') || n.includes('lutador') || n.includes('pessoa')) role = 'hero';
      else if (n.includes('titulo') || n.includes('título') || n.includes('title') || n.includes('headline')) role = 'title';

      return {
        id: `png_${idx}_${Date.now()}`,
        src: f.src,
        role,
        label: f.originalName.replace(/\.png$/i, ''),
        enterFrom: 'auto',
        order: idx,
        zIndex: idx + 1,
        visible: true,
      };
    });

  res.json({
    sessionId,
    originalSrc: origItem.src,
    layers: saved.length === 1 ? [] : layerItems,
  });
});

// Upload de música e detecção automática de batidas/BPM
app.post('/api/upload-audio', upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Nenhum arquivo de áudio enviado.' });
  }
  const sessionId = crypto.randomBytes(6).toString('hex');
  const outDir = path.join(PUBLIC_UPLOADS_DIR, sessionId);
  fs.mkdirSync(outDir, { recursive: true });

  const safe = req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
  const dest = path.join(outDir, safe);
  fs.renameSync(req.file.path, dest);

  const tmpWav = path.join(UPLOADS_DIR, `${sessionId}.wav`);
  const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const ff = spawn(npxCmd, ['remotion', 'ffmpeg', '-y', '-i', dest, '-t', '30', '-ac', '1', '-ar', '22050', tmpWav], {
    cwd: ROOT,
    shell: process.platform === 'win32',
  });

  ff.on('close', (code) => {
    if (code !== 0 || !fs.existsSync(tmpWav)) {
      return res.json({
        src: `/uploads/${sessionId}/${safe}`,
        bpm: null,
        beatTimesSec: [],
      });
    }
    const pyScript = `
import wave, json, numpy as np
with wave.open(${JSON.stringify(tmpWav)}, 'rb') as w:
    sr = w.getframerate()
    raw = w.readframes(w.getnframes())
data = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
hop = 256
n_frames = len(data) // hop
frames = data[:n_frames * hop].reshape(n_frames, hop)
rms = np.sqrt(np.mean(frames**2, axis=1))
onset = np.maximum(0, np.diff(rms, prepend=0))
onset_s = np.convolve(onset, np.ones(5)/5, mode='same')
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
        bpm = round(60.0 / float(np.median(valid)), 1)
print(json.dumps({"bpm": bpm, "beatTimesSec": peaks[:60]}))
`;
    execFile('python', ['-c', pyScript], (_err, stdout) => {
      fs.unlink(tmpWav, () => {});
      try {
        const parsed = JSON.parse(stdout);
        res.json({
          src: `/uploads/${sessionId}/${safe}`,
          bpm: parsed.bpm,
          beatTimesSec: parsed.beatTimesSec || [],
        });
      } catch {
        res.json({ src: `/uploads/${sessionId}/${safe}`, bpm: null, beatTimesSec: [] });
      }
    });
  });
});

// Converte caminhos relativos do backend (/uploads/..., /flyer/...) em caminhos de staticFile
function normalizeForRender(config) {
  const toStatic = (s) => {
    if (!s) return s;
    if (s.startsWith('/uploads/')) return s.slice(1);
    if (s.startsWith('/flyer/')) return s.slice(1);
    return s;
  };
  return {
    ...config,
    originalSrc: toStatic(config.originalSrc),
    layers: (config.layers || [])
      .filter((l) => l.visible !== false)
      .map((l) => ({ ...l, src: toStatic(l.src) })),
    audio: {
      ...config.audio,
      src: config.audio?.src ? toStatic(config.audio.src) : null,
    },
  };
}

// Dispara renderização real de MP4 via Remotion CLI
app.post('/api/render', (req, res) => {
  const config = req.body?.config;
  if (!config || !config.originalSrc) {
    return res.status(400).json({ error: 'Configuração inválida.' });
  }

  const jobId = crypto.randomBytes(6).toString('hex');
  const propsPath = path.join(RENDERS_DIR, `${jobId}.props.json`);
  const outMp4 = path.join(RENDERS_DIR, `${jobId}.mp4`);

  const renderConfig = normalizeForRender(config);
  fs.writeFileSync(propsPath, JSON.stringify({ config: renderConfig }, null, 2), 'utf-8');

  const job = {
    id: jobId,
    status: 'rendering',
    progress: 0,
    error: null,
    downloadUrl: null,
    startedAt: Date.now(),
  };
  jobs.set(jobId, job);

  const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const totalFrames = Math.round((renderConfig.durationInSeconds || 15) * (renderConfig.fps || 30));

  const proc = spawn(
    npxCmd,
    ['remotion', 'render', 'FlyerVideo', outMp4, `--props=${propsPath}`],
    { cwd: ROOT, shell: process.platform === 'win32' }
  );

  const parseProgress = (chunk) => {
    const text = chunk.toString();
    const m = text.match(/Rendered\s+(\d+)\/(\d+)/);
    if (m) {
      const done = Number(m[1]);
      const tot = Number(m[2]) || totalFrames;
      job.progress = Math.min(96, Math.round((done / tot) * 96));
    }
    const enc = text.match(/Encoded\s+(\d+)\/(\d+)/);
    if (enc) {
      job.progress = 98;
    }
  };

  proc.stdout.on('data', parseProgress);
  proc.stderr.on('data', parseProgress);

  proc.on('close', (code) => {
    fs.unlink(propsPath, () => {});
    if (code === 0 && fs.existsSync(outMp4)) {
      job.status = 'done';
      job.progress = 100;
      job.downloadUrl = `/api/download/${jobId}`;
    } else {
      job.status = 'error';
      job.error = 'A renderização falhou. Verifique os logs do servidor.';
    }
  });

  res.json({ jobId, status: job.status });
});

app.get('/api/render/:jobId', (req, res) => {
  const job = jobs.get(req.params.jobId);
  if (!job) return res.status(404).json({ error: 'Job não encontrado.' });
  res.json(job);
});

app.get('/api/download/:jobId', (req, res) => {
  const mp4 = path.join(RENDERS_DIR, `${req.params.jobId}.mp4`);
  if (!fs.existsSync(mp4)) return res.status(404).json({ error: 'Arquivo não encontrado.' });
  res.download(mp4, `flyer-animado-${req.params.jobId}.mp4`);
});

// Serve o site buildado em produção
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`MotionFlyer Studio API rodando em http://localhost:${PORT}`);
});
