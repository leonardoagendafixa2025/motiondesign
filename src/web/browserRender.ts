import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import { computeTimeline, getLayersByRole } from '../timeline';
import { getPreset } from '../presets';
import { isMobileLiteMode } from '../isLiteMode';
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

const springOvershoot = (t: number): number => {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return 1 - Math.exp(-6.5 * t) * Math.cos(t * Math.PI * 2.1);
};

const drawFitted = (
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  fitMode: 'cover' | 'contain' = 'cover'
) => {
  const ir = img.width / Math.max(1, img.height);
  const br = boxW / Math.max(1, boxH);
  let dw = boxW;
  let dh = boxH;
  if (fitMode === 'cover') {
    if (ir > br) dw = boxH * ir;
    else dh = boxW / ir;
  } else {
    if (ir > br) dh = boxW / ir;
    else dw = boxH * ir;
  }
  const dx = boxX + (boxW - dw) / 2;
  const dy = boxY + (boxH - dh) / 2;
  ctx.drawImage(img, dx, dy, dw, dh);
};

const getBeatPulse = (
  frame: number,
  fps: number,
  beatTimesSec: number[] | undefined,
  activeFactor: number
): number => {
  if (!beatTimesSec || beatTimesSec.length === 0 || activeFactor <= 0.01) return 0;
  const t = frame / fps;
  let maxPulse = 0;
  for (const beat of beatTimesSec) {
    const dt = t - beat;
    if (dt >= 0 && dt < 0.22) {
      const p = Math.exp(-dt * 16);
      if (p > maxPulse) maxPulse = p;
    }
  }
  return maxPulse * activeFactor;
};

export interface BrowserRenderResult {
  blob: Blob;
  filename: string;
}

/**
 * Fase 3: Renderização offline FRAME-A-FRAME em MP4 universal (H.264 / avc1)
 * via WebCodecs + mp4-muxer — compatível com iPhone, WhatsApp, Instagram Reels e TikTok!
 * Cai automaticamente para MediaRecorder caso o navegador não suporte WebCodecs.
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

  onProgress?.(2);
  const origImg = await loadImage(config.originalSrc);
  const layerImgs = new Map<string, HTMLImageElement>();
  for (const l of visibleLayers) {
    layerImgs.set(l.id, await loadImage(l.src));
  }

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const sortedLayers = [...visibleLayers].sort(
    (a, b) => (a.zIndex ?? 0) - (b.zIndex ?? 0)
  );
  const roleIndexMap = new Map<string, number>();
  const roles: FlyerLayer['role'][] = ['background', 'ornament', 'title', 'hero', 'info'];
  for (const r of roles) {
    getLayersByRole(visibleLayers, r).forEach((it, idx) => roleIndexMap.set(it.id, idx));
  }

  const fitMode = config.fitMode || 'cover';

  const drawFrame = (frame: number) => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);

    const activeFactor = clamp01(
      1 -
        (frame - Math.max(0, timeline.assemble.startFrame - 8)) /
          Math.max(1, timeline.holdOriginal.startFrame - (timeline.assemble.startFrame - 8))
    );

    const beatPulse = getBeatPulse(frame, fps, config.audio.beatTimesSec, activeFactor);
    const beatScale = 1 + beatPulse * preset.beatPulseScale;
    const beatGlow = beatPulse * preset.beatPulseGlow;

    const titleImpactFrame = timeline.title.startFrame + 6;
    const dtTitle = frame - titleImpactFrame;
    const shakeAmp =
      !timeline.useBlocksMode &&
      timeline.hasRole.title &&
      preset.shakeAmp > 0 &&
      dtTitle >= 0 &&
      dtTitle <= 14
        ? Math.exp(-dtTitle * 0.28) * preset.shakeAmp
        : 0;
    const shakeX = shakeAmp ? Math.sin(dtTitle * 2.9) * shakeAmp : 0;
    const shakeY = shakeAmp ? Math.cos(dtTitle * 3.4) * shakeAmp * 0.7 : 0;
    const punchScale =
      !timeline.useBlocksMode &&
      timeline.hasRole.title &&
      preset.punchScale > 1 &&
      dtTitle >= -2 &&
      dtTitle <= 18
        ? 1 + (preset.punchScale - 1) * (1 - clamp01(Math.abs(dtTitle - 4) / 14))
        : 1;

    ctx.save();
    ctx.translate(W / 2 + shakeX, H / 2 + shakeY);
    ctx.scale(punchScale * beatScale, punchScale * beatScale);
    ctx.translate(-W / 2, -H / 2);

    if (timeline.useBlocksMode) {
      const blocks = [
        { top: 0, bottom: 0.62, range: timeline.blocks.top, dy: 24 },
        { top: 0.33, bottom: 0.28, range: timeline.blocks.middle, dy: 36 },
        { top: 0.67, bottom: 0, range: timeline.blocks.bottom, dy: 40 },
      ];
      ctx.save();
      ctx.globalAlpha = 0.12;
      drawFitted(ctx, origImg, 0, 0, W, H, fitMode);
      ctx.restore();

      for (const b of blocks) {
        const p = easeOutCubic(
          clamp01((frame - b.range.startFrame) / Math.max(1, b.range.durationFrames))
        );
        if (p <= 0) continue;
        ctx.save();
        ctx.globalAlpha = clamp01(p / 0.7);
        ctx.beginPath();
        ctx.rect(0, H * b.top, W, H * (1 - b.top - b.bottom));
        ctx.clip();
        ctx.translate(0, (1 - p) * b.dy);
        drawFitted(ctx, origImg, 0, 0, W, H, fitMode);
        ctx.restore();
      }
    } else {
      for (const layer of sortedLayers) {
        const img = layerImgs.get(layer.id);
        if (!img) continue;
        const idxInRole = roleIndexMap.get(layer.id) ?? 0;

        ctx.save();
        const cx = W / 2;
        const cy = H / 2;

        if (layer.role === 'background') {
          const p = easeOutCubic(clamp01(frame / Math.max(1, totalFrames)));
          const s = preset.bgZoomFrom - (preset.bgZoomFrom - 1) * p;
          ctx.globalAlpha = easeOutCubic(clamp01(frame / Math.max(1, fps * 0.35)));
          ctx.translate(cx, cy);
          ctx.scale(s, s);
          ctx.translate(-cx, -cy);
          drawFitted(ctx, img, 0, 0, W, H, fitMode);
        } else if (layer.role === 'ornament') {
          const start = timeline.ornaments.startFrame + Math.round(idxInRole * 0.14 * fps);
          const p = easeOutCubic(clamp01((frame - start) / Math.max(1, fps * 0.6)));
          if (p <= 0) {
            ctx.restore();
            continue;
          }
          const ox =
            layer.enterFrom === 'left' ? -180 : layer.enterFrom === 'right' ? 180 : 0;
          const oy =
            layer.enterFrom === 'top' ? -180 : layer.enterFrom === 'bottom' ? 180 : 0;
          ctx.globalAlpha = p;
          ctx.translate((1 - p) * ox, (1 - p) * oy);
          drawFitted(ctx, img, 0, 0, W, H, fitMode);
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
            layer.enterFrom === 'left' ? -75 : layer.enterFrom === 'right' ? 75 : 0;
          const s = preset.heroScaleFrom + (1 - preset.heroScaleFrom) * p;
          ctx.globalAlpha = clamp01(p * 1.25);
          ctx.translate(cx + (1 - p) * sideOffset, cy + (1 - p) * 90);
          ctx.scale(s, s);
          ctx.translate(-cx, -cy);
          drawFitted(ctx, img, 0, 0, W, H, fitMode);
        } else if (layer.role === 'title') {
          const start = timeline.title.startFrame;
          const local = (frame - start) / Math.max(1, fps * 0.75);
          if (local <= 0) {
            ctx.restore();
            continue;
          }
          const s = Math.min(preset.id === 'luxury' ? 1.05 : 1.13, springOvershoot(clamp01(local)));
          ctx.globalAlpha = clamp01(local * 4);
          ctx.translate(cx, cy);
          ctx.scale(s, s);
          ctx.translate(-cx, -cy);
          drawFitted(ctx, img, 0, 0, W, H, fitMode);
        } else {
          const start =
            timeline.info.startFrame +
            Math.round(idxInRole * config.infoStaggerSec * fps);
          const p = easeOutCubic(clamp01((frame - start) / Math.max(1, fps * 0.55)));
          if (p <= 0) {
            ctx.restore();
            continue;
          }
          if (preset.festivalFlash) {
            // Abertura do centro para fora (estilo lineup do After Effects!)
            const halfW = (W / 2) * p;
            ctx.globalAlpha = clamp01(p * 2.2);
            ctx.beginPath();
            ctx.rect(W / 2 - halfW, 0, halfW * 2, H);
            ctx.clip();
            const sc = 0.97 + 0.03 * p;
            ctx.translate(cx, cy);
            ctx.scale(sc, sc);
            ctx.translate(-cx, -cy);
            drawFitted(ctx, img, 0, 0, W, H, fitMode);
          } else {
            const side =
              preset.id === 'clean' ? 0 : idxInRole % 2 === 0 ? -14 : 14;
            ctx.globalAlpha = clamp01(p * 1.15);
            ctx.translate((1 - p) * side, (1 - p) * 40);
            drawFitted(ctx, img, 0, 0, W, H, fitMode);
          }
        }

        ctx.restore();
      }
    }

    // Pulso de luz na batida
    if (beatGlow > 0.005) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = beatGlow;
      const g = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, W * 0.75);
      g.addColorStop(0, 'rgba(255,220,175,0.6)');
      g.addColorStop(1, 'rgba(255,110,60,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // Flash quente no impacto do título
    if (preset.titleFlash > 0 && dtTitle >= 0 && dtTitle <= 14) {
      const fOp =
        dtTitle <= 3
          ? (dtTitle / 3) * preset.titleFlash
          : preset.titleFlash * (1 - (dtTitle - 3) / 11);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = Math.max(0, fOp);
      ctx.fillStyle = 'rgba(255,205,140,0.85)';
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // Halo lateral de palco + Flash Cut branco (Festival / Show)
    if (preset.festivalFlash) {
      if (activeFactor > 0.02) {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = activeFactor * (0.55 + beatGlow * 2.2);
        const lg = ctx.createRadialGradient(0, H * 0.42, 0, 0, H * 0.42, W * 0.55);
        lg.addColorStop(0, 'rgba(56,189,248,0.28)');
        lg.addColorStop(1, 'rgba(59,130,246,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(0, 0, W, H);
        const rg = ctx.createRadialGradient(W, H * 0.42, 0, W, H * 0.42, W * 0.55);
        rg.addColorStop(0, 'rgba(168,85,247,0.28)');
        rg.addColorStop(1, 'rgba(59,130,246,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
      const burst = (cut: number, peak: number, decay: number) => {
        const dt = frame - cut;
        if (dt < -1 || dt > decay) return 0;
        return dt <= 0 ? (dt + 1) * peak : peak * Math.exp(-dt * 0.34);
      };
      const wFlash = Math.min(
        0.92,
        Math.max(
          timeline.hasRole.hero ? burst(timeline.hero.startFrame, 0.72, 10) : 0,
          timeline.hasRole.title ? burst(timeline.title.startFrame + 2, 0.85, 11) : 0,
          burst(timeline.assemble.startFrame, 0.9, 13)
        )
      );
      if (wFlash > 0.01) {
        ctx.save();
        ctx.globalAlpha = wFlash;
        ctx.fillStyle = '#e8f4ff';
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
    }

    // Vinheta cinematográfica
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

    // Marcas de registro e grade fina (preset Editorial / Pôster)
    if (preset.editorialMarks && activeFactor > 0.02) {
      ctx.save();
      ctx.globalAlpha = activeFactor * 0.72;
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2;
      const gx = W * 0.077;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, H);
      ctx.moveTo(W - gx, 0);
      ctx.lineTo(W - gx, H);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 4;
      const mx = W * 0.04;
      const my = H * 0.04;
      const arm = Math.round(W * 0.036);
      ctx.beginPath();
      // topo esquerdo
      ctx.moveTo(mx + arm, my); ctx.lineTo(mx, my); ctx.lineTo(mx, my + arm);
      // topo direito
      ctx.moveTo(W - mx - arm, my); ctx.lineTo(W - mx, my); ctx.lineTo(W - mx, my + arm);
      // base esquerda
      ctx.moveTo(mx + arm, H - my); ctx.lineTo(mx, H - my); ctx.lineTo(mx, H - my - arm);
      // base direita
      ctx.moveTo(W - mx - arm, H - my); ctx.lineTo(W - mx, H - my); ctx.lineTo(W - mx, H - my - arm);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();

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
      drawFitted(ctx, origImg, 0, 0, W, H, fitMode);
      ctx.restore();
    }
  };

  const safeName =
    config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') ||
    'flyer-animado';

  // Tenta MP4 universal via WebCodecs + mp4-muxer (ZERO perda de quadros, abre em iPhone/WhatsApp!)
  const hasWebCodecs =
    typeof VideoEncoder !== 'undefined' && typeof VideoFrame !== 'undefined';

  if (hasWebCodecs) {
    try {
      const target = new ArrayBufferTarget();
      const sfxEnabled = config.sfxEnabled !== false;
      const canAudio =
        (Boolean(config.audio.src) || sfxEnabled) &&
        typeof AudioEncoder !== 'undefined';
      let audioBuffer: AudioBuffer | null = null;
      let sampleRate = 48000;
      let numChannels = 2;

      if (canAudio) {
        const tmpCtx = new AudioContext();
        try {
          if (config.audio.src) {
            const resp = await fetch(config.audio.src);
            const ab = await resp.arrayBuffer();
            audioBuffer = await tmpCtx.decodeAudioData(ab);
            sampleRate = audioBuffer.sampleRate;
            numChannels = Math.min(2, audioBuffer.numberOfChannels);
          }

          // Mixa SFX leves (whoosh / punch / pop) diretamente no áudio final do MP4
          if (sfxEnabled) {
            const totalSamples = Math.floor(durationSec * sampleRate);
            const baseCh: Float32Array<ArrayBuffer>[] = [];
            for (let ch = 0; ch < numChannels; ch++) {
              const arr = new Float32Array(totalSamples);
              if (audioBuffer) {
                const srcCh = audioBuffer.getChannelData(
                  Math.min(ch, audioBuffer.numberOfChannels - 1)
                );
                const baseVol = config.audio.volume ?? 0.85;
                const fadeStart = Math.max(
                  0,
                  Math.floor((durationSec - (config.audio.fadeOutSec ?? 1.2)) * sampleRate)
                );
                const copyLen = Math.min(totalSamples, srcCh.length);
                for (let i = 0; i < copyLen; i++) {
                  let vol = baseVol;
                  if (i > fadeStart) {
                    vol =
                      baseVol *
                      Math.max(0, 1 - (i - fadeStart) / Math.max(1, totalSamples - fadeStart));
                  }
                  arr[i] = srcCh[i] * vol;
                }
              }
              baseCh.push(arr);
            }

            const cues: Array<{ src: string; frame: number; vol: number }> = [];
            if (!timeline.useBlocksMode && timeline.hasRole.hero) {
              cues.push({ src: '/sfx/whoosh.wav', frame: Math.max(0, timeline.hero.startFrame - 3), vol: 0.28 });
            }
            if (!timeline.useBlocksMode && timeline.hasRole.title) {
              cues.push({ src: '/sfx/punch.wav', frame: Math.max(0, timeline.title.startFrame + 3), vol: 0.34 });
            }
            cues.push({ src: '/sfx/pop.wav', frame: Math.max(0, timeline.assemble.startFrame), vol: 0.24 });

            for (const cue of cues) {
              try {
                const sRes = await fetch(cue.src);
                const sBuf = await tmpCtx.decodeAudioData(await sRes.arrayBuffer());
                const sData = sBuf.getChannelData(0);
                const startSample = Math.floor((cue.frame / fps) * sampleRate);
                const ratio = sBuf.sampleRate / sampleRate;
                const maxOut = Math.floor(sData.length / ratio);
                for (let i = 0; i < maxOut; i++) {
                  const dstIdx = startSample + i;
                  if (dstIdx >= totalSamples) break;
                  const val = (sData[Math.floor(i * ratio)] || 0) * cue.vol;
                  for (let ch = 0; ch < numChannels; ch++) {
                    baseCh[ch][dstIdx] = Math.max(-0.98, Math.min(0.98, baseCh[ch][dstIdx] + val));
                  }
                }
              } catch {
                // ignore missing sfx
              }
            }

            const mixed = tmpCtx.createBuffer(numChannels, totalSamples, sampleRate);
            for (let ch = 0; ch < numChannels; ch++) {
              mixed.copyToChannel(baseCh[ch], ch);
            }
            audioBuffer = mixed;
          }
        } catch {
          audioBuffer = null;
        } finally {
          await tmpCtx.close().catch(() => {});
        }
      }

      const muxer = new Muxer({
        target,
        video: {
          codec: 'avc',
          width: W,
          height: H,
        },
        audio: audioBuffer
          ? {
              codec: 'aac',
              sampleRate,
              numberOfChannels: numChannels,
            }
          : undefined,
        fastStart: 'in-memory',
      });

      const videoEncoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: () => {},
      });

      const liteMode = isMobileLiteMode();
      videoEncoder.configure({
        codec: 'avc1.42002a',
        width: W,
        height: H,
        bitrate: liteMode ? 4_000_000 : 6_000_000,
        framerate: fps,
      });

      // Codifica quadros de vídeo frame a frame (cede o navegador a cada 2 quadros para não travar celular!)
      for (let f = 0; f < totalFrames; f++) {
        drawFrame(f);
        const vf = new VideoFrame(canvas, {
          timestamp: Math.round((f * 1_000_000) / fps),
          duration: Math.round(1_000_000 / fps),
        });
        videoEncoder.encode(vf, { keyFrame: f % 60 === 0 });
        vf.close();

        if (f % 2 === 0) {
          onProgress?.(Math.min(88, Math.round((f / totalFrames) * 88)));
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      await videoEncoder.flush();
      videoEncoder.close();

      // Codifica trilha AAC opcional
      if (audioBuffer) {
        onProgress?.(92);
        const audioEncoder = new AudioEncoder({
          output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
          error: () => {},
        });
        audioEncoder.configure({
          codec: 'mp4a.40.2',
          sampleRate,
          numberOfChannels: numChannels,
          bitrate: 128_000,
        });

        const totalSamples = Math.min(
          audioBuffer.length,
          Math.floor(durationSec * sampleRate)
        );
        const chunkSize = 1024;
        const baseVol = sfxEnabled ? 1.0 : config.audio.volume ?? 0.85;
        const fadeStartSample = Math.max(
          0,
          Math.floor((durationSec - (config.audio.fadeOutSec ?? 1.2)) * sampleRate)
        );

        let chunkCount = 0;
        for (let offset = 0; offset < totalSamples; offset += chunkSize) {
          const len = Math.min(chunkSize, totalSamples - offset);
          const planar = new Float32Array(len * numChannels);
          for (let ch = 0; ch < numChannels; ch++) {
            const srcCh = audioBuffer.getChannelData(ch);
            for (let i = 0; i < len; i++) {
              const sIdx = offset + i;
              let vol = baseVol;
              if (!sfxEnabled && sIdx > fadeStartSample) {
                vol =
                  baseVol *
                  Math.max(0, 1 - (sIdx - fadeStartSample) / Math.max(1, totalSamples - fadeStartSample));
              }
              planar[ch * len + i] = (srcCh[sIdx] || 0) * vol;
            }
          }
          const ad = new AudioData({
            format: 'f32-planar',
            sampleRate,
            numberOfFrames: len,
            numberOfChannels: numChannels,
            timestamp: Math.round((offset * 1_000_000) / sampleRate),
            data: planar,
          });
          audioEncoder.encode(ad);
          ad.close();
          chunkCount++;
          if (chunkCount % 16 === 0) {
            await new Promise((r) => setTimeout(r, 0));
          }
        }
        await audioEncoder.flush();
        audioEncoder.close();
      }

      muxer.finalize();
      canvas.width = 0;
      canvas.height = 0;
      onProgress?.(100);
      const blob = new Blob([target.buffer], { type: 'video/mp4' });
      return { blob, filename: `${safeName}.mp4` };
    } catch {
      // Fallback abaixo se o hardware/codec não suportar WebCodecs
    }
  }

  // Fallback MediaRecorder (navegadores mais antigos)
  const stream = canvas.captureStream(fps);
  const mimeCandidates = [
    'video/mp4',
    'video/webm;codecs=vp9,opus',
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
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });

  recorder.start();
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
  const blob = await donePromise;
  canvas.width = 0;
  canvas.height = 0;
  onProgress?.(100);
  return { blob, filename: `${safeName}.${ext}` };
};
