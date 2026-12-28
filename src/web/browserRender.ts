import { computeTimeline, getLayersByRole } from '../timeline';
import { getPreset } from '../presets';
import type { FlyerConfig, FlyerLayer } from '../types';

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Não foi possível carregar: ${src}`));
    img.src = src;
  });

/**
 * Curva de mola aproximada: 0% -> 110% -> 100%
 */
const springOvershoot = (t: number): number => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.exp(-6.5 * t) * Math.cos(t * Math.PI * 2.1);
};

const drawContain = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number
) => {
  // Preenche 100% da tela (cover) sem faixas nem blur
  const ir = img.width / Math.max(1, img.height);
  const br = boxW / Math.max(1, boxH);
  let dw = boxW;
  let dh = boxH;
  if (ir > br) {
    dw = boxH * ir;
  } else {
    dh = boxW / ir;
  }
  const dx = boxX + (boxW - dw) / 2;
  const dy = boxY + (boxH - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
};

const drawCover = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cw: number,
  ch: number,
  scale = 1
) => {
  const ir = img.width / Math.max(1, img.height);
  const cr = cw / Math.max(1, ch);
  let dw = cw;
  let dh = ch;
  if (ir > cr) {
    dw = ch * ir;
  } else {
    dh = cw / ir;
  }
  dw *= scale;
  dh *= scale;
  ctx.drawImage(img, (cw - dw) / 2, (ch - dh) / 2, dw, dh);
};

export interface BrowserRenderResult {
  blob: Blob;
  filename: string;
}

/**
 * Gera o vídeo vertical 1080x1920 diretamente no navegador usando Canvas + MediaRecorder.
 * Zero servidor, zero custo e funciona 100% online na Vercel.
 */
export const renderVideoInBrowser = async (
  rawConfig: FlyerConfig,
  onProgress?: (pct: number) => void
): Promise<BrowserRenderResult> => {
  const durationSec = Math.min(12, Math.max(4, rawConfig.durationInSeconds));
  const fps = 30;
  const W = rawConfig.width || 1080;
  const H = rawConfig.height || 1920;
  const visibleLayers = rawConfig.layers.filter((l) => l.visible !== false);
  const config: FlyerConfig = {
    ...rawConfig,
    durationInSeconds: durationSec,
    fps,
    width: W,
    height: H,
    layers: visibleLayers,
  };

  const timeline = computeTimeline(config);
  const preset = getPreset(config.preset);
  const totalFrames = timeline.totalFrames;

  // Carrega imagens
  onProgress?.(2);
  const origImg = await loadImage(config.originalSrc);
  const layerImgs = new Map<string, HTMLImageElement>();
  for (let i = 0; i < visibleLayers.length; i++) {
    const l = visibleLayers[i];
    const im = await loadImage(l.src);
    layerImgs.set(l.id, im);
  }

  // Preenche 100% da tela (sem barras nem blur)
  const boxX = 0;
  const boxY = 0;
  const boxW = W;
  const boxH = H;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const stream = canvas.captureStream(fps);

  // Áudio opcional mixado no vídeo
  let audioCtx: AudioContext | null = null;
  let audioSource: AudioBufferSourceNode | null = null;
  if (config.audio.src) {
    try {
      const resp = await fetch(config.audio.src);
      const ab = await resp.arrayBuffer();
      audioCtx = new AudioContext();
      const decoded = await audioCtx.decodeAudioData(ab);
      const dest = audioCtx.createMediaStreamDestination();
      const gain = audioCtx.createGain();
      const baseVol = config.audio.volume ?? 0.85;
      gain.gain.setValueAtTime(baseVol, audioCtx.currentTime);
      const fadeStart = Math.max(0, durationSec - (config.audio.fadeOutSec ?? 1.2));
      gain.gain.setValueAtTime(baseVol, audioCtx.currentTime + fadeStart);
      gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + durationSec);

      audioSource = audioCtx.createBufferSource();
      audioSource.buffer = decoded;
      audioSource.connect(gain);
      gain.connect(dest);
      const audioTrack = dest.stream.getAudioTracks()[0];
      if (audioTrack) stream.addTrack(audioTrack);
    } catch {
      // Segue sem áudio caso falhe decodificação
    }
  }

  const mimeCandidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const mimeType =
    mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || 'video/webm';
  const ext = mimeType.includes('mp4') ? 'mp4' : 'webm';

  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: 6_000_000,
  });

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const donePromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };
  });

  const orderedRoles: Array<{ role: FlyerLayer['role']; items: FlyerLayer[] }> = [
    { role: 'background', items: getLayersByRole(visibleLayers, 'background') },
    { role: 'ornament', items: getLayersByRole(visibleLayers, 'ornament') },
    { role: 'title', items: getLayersByRole(visibleLayers, 'title') },
    { role: 'hero', items: getLayersByRole(visibleLayers, 'hero') },
    { role: 'info', items: getLayersByRole(visibleLayers, 'info') },
  ];

  // Mantém ordem exata de zIndex definida no painel
  const sortedLayers = [...visibleLayers].sort(
    (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
  );
  const roleIndexMap = new Map<string, number>();
  orderedRoles.forEach(({ items }) => {
    items.forEach((it, idx) => roleIndexMap.set(it.id, idx));
  });

  const drawFrame = (frame: number) => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    // Área recortada preenchendo 100% da tela
    ctx.save();
    ctx.beginPath();
    ctx.rect(boxX, boxY, boxW, boxH);
    ctx.clip();

    if (timeline.useBlocksMode) {
      const blocks = [
        { top: 0, bottom: 0.62, range: timeline.blocks.top, dy: 24 },
        { top: 0.33, bottom: 0.28, range: timeline.blocks.middle, dy: 36 },
        { top: 0.67, bottom: 0, range: timeline.blocks.bottom, dy: 40 },
      ];
      ctx.save();
      ctx.globalAlpha = 0.12;
      drawContain(ctx, origImg, boxX, boxY, boxW, boxH);
      ctx.restore();

      for (const b of blocks) {
        const p = easeOutCubic(
          clamp01((frame - b.range.startFrame) / Math.max(1, b.range.durationFrames))
        );
        if (p <= 0) continue;
        ctx.save();
        ctx.globalAlpha = clamp01(p / 0.7);
        const clipY = boxY + boxH * b.top;
        const clipH = boxH * (1 - b.top - b.bottom);
        ctx.beginPath();
        ctx.rect(boxX, clipY, boxW, clipH);
        ctx.clip();
        ctx.translate(0, (1 - p) * b.dy);
        drawContain(ctx, origImg, boxX, boxY, boxW, boxH);
        ctx.restore();
      }
    } else {
      for (const layer of sortedLayers) {
        const img = layerImgs.get(layer.id);
        if (!img) continue;
        const idxInRole = roleIndexMap.get(layer.id) ?? 0;

        ctx.save();
        const cx = boxX + boxW / 2;
        const cy = boxY + boxH / 2;

        if (layer.role === 'background') {
          const p = easeOutCubic(clamp01(frame / Math.max(1, totalFrames)));
          const s = 1.15 - 0.15 * p;
          const op = easeOutCubic(clamp01(frame / Math.max(1, fps * 0.4)));
          ctx.globalAlpha = op;
          ctx.translate(cx, cy);
          ctx.scale(s, s);
          ctx.translate(-cx, -cy);
          drawContain(ctx, img, boxX, boxY, boxW, boxH);
        } else if (layer.role === 'ornament') {
          const start = timeline.ornaments.startFrame + Math.round(idxInRole * 0.12 * fps);
          const p = easeOutCubic(clamp01((frame - start) / Math.max(1, fps * 0.6)));
          if (p <= 0) {
            ctx.restore();
            continue;
          }
          const ox =
            layer.enterFrom === 'left'
              ? -160
              : layer.enterFrom === 'right'
              ? 160
              : 0;
          const oy =
            layer.enterFrom === 'top'
              ? -160
              : layer.enterFrom === 'bottom'
              ? 160
              : 0;
          ctx.globalAlpha = p;
          ctx.translate((1 - p) * ox, (1 - p) * oy);
          drawContain(ctx, img, boxX, boxY, boxW, boxH);
        } else if (layer.role === 'hero') {
          const start =
            timeline.hero.startFrame +
            Math.round(idxInRole * preset.heroStaggerSec * fps);
          const dur = Math.max(15, Math.round(fps * (preset.id === 'luxury' ? 0.85 : 0.6)));
          const p = easeOutCubic(clamp01((frame - start) / dur));
          if (p <= 0) {
            ctx.restore();
            continue;
          }
          const sideOffset =
            layer.enterFrom === 'left'
              ? -75
              : layer.enterFrom === 'right'
              ? 75
              : 0;
          const s = preset.heroScaleFrom + (1 - preset.heroScaleFrom) * p;
          ctx.globalAlpha = clamp01(p * 1.25);
          ctx.translate(cx + (1 - p) * sideOffset, cy + (1 - p) * 90);
          ctx.scale(s, s);
          ctx.translate(-cx, -cy);
          drawContain(ctx, img, boxX, boxY, boxW, boxH);
        } else if (layer.role === 'title') {
          const start = timeline.title.startFrame;
          const local = (frame - start) / Math.max(1, fps * 0.75);
          if (local <= 0) {
            ctx.restore();
            continue;
          }
          const s = Math.min(1.12, springOvershoot(clamp01(local)));
          ctx.globalAlpha = clamp01(local * 4);
          ctx.translate(cx, cy);
          ctx.scale(s, s);
          ctx.translate(-cx, -cy);
          drawContain(ctx, img, boxX, boxY, boxW, boxH);
        } else {
          const start =
            timeline.info.startFrame +
            Math.round(idxInRole * config.infoStaggerSec * fps);
          const p = easeOutCubic(clamp01((frame - start) / Math.max(1, fps * 0.55)));
          if (p <= 0) {
            ctx.restore();
            continue;
          }
          ctx.globalAlpha = clamp01(p * 1.15);
          ctx.translate(0, (1 - p) * 40);
          drawContain(ctx, img, boxX, boxY, boxW, boxH);
        }

        ctx.restore();
      }
    }
    ctx.restore();

    // Vinheta cinematográfica do preset
    if (preset.vignette > 0) {
      const vg = ctx.createRadialGradient(
        W / 2,
        H * 0.48,
        W * 0.35,
        W / 2,
        H * 0.48,
        Math.max(W, H) * 0.72
      );
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(0,0,0,${preset.vignette})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    }

    // Crossfade suave para original.png parado no final
    const holdOpacity = easeInOutCubic(
      clamp01(
        (frame - timeline.assemble.startFrame) /
          Math.max(1, timeline.holdOriginal.startFrame - timeline.assemble.startFrame)
      )
    );
    if (holdOpacity > 0) {
      ctx.save();
      ctx.globalAlpha = holdOpacity;
      drawContain(ctx, origImg, boxX, boxY, boxW, boxH);
      ctx.restore();
    }
  };

  // Inicia gravação em tempo real (com duração exata <= 12 s!)
  recorder.start();
  if (audioSource && audioCtx) {
    audioSource.start(audioCtx.currentTime, config.audio.startFromSec ?? 0, durationSec);
  }

  const startMs = performance.now();
  await new Promise<void>((resolve) => {
    const tick = () => {
      const elapsedSec = (performance.now() - startMs) / 1000;
      const frame = Math.min(totalFrames, Math.floor(elapsedSec * fps));
      drawFrame(frame);
      onProgress?.(Math.min(98, Math.round((frame / Math.max(1, totalFrames)) * 98)));
      if (elapsedSec >= durationSec) {
        drawFrame(totalFrames);
        resolve();
      } else {
        requestAnimationFrame(tick);
      }
    };
    tick();
  });

  recorder.stop();
  if (audioSource) {
    try {
      audioSource.stop();
    } catch {
      // ignore
    }
  }
  if (audioCtx) {
    try {
      await audioCtx.close();
    } catch {
      // ignore
    }
  }

  const blob = await donePromise;
  onProgress?.(100);
  const safeName =
    config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') ||
    'flyer-animado';
  return { blob, filename: `${safeName}.${ext}` };
};
