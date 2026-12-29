import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { CameraMotionBlur } from '@remotion/motion-blur';
import { resolveAssetSrc } from './assetSrc';
import type { FlyerConfig } from './types';
import { computeTimeline, getLayersByRole } from './timeline';
import { getPreset } from './presets';
import { LayerRenderer } from './components/LayerRenderer';
import { BlocksReveal } from './components/BlocksReveal';
import { StudioEffects } from './components/StudioEffects';
import { isMobileLiteMode } from './isLiteMode';

/**
 * Calcula um pulso suave (0 -> 1 -> 0) sempre que o frame passa perto de uma batida da música.
 */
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

export const FlyerComposition: React.FC<{ config: FlyerConfig }> = ({
  config,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const preset = useMemo(() => getPreset(config.preset), [config.preset]);
  const liteMode = useMemo(() => isMobileLiteMode(), []);

  const visibleLayers = useMemo(
    () => config.layers.filter((l) => l.visible !== false),
    [config.layers]
  );

  const effectiveConfig = useMemo(
    () => ({ ...config, layers: visibleLayers }),
    [config, visibleLayers]
  );

  const timeline = useMemo(
    () => computeTimeline(effectiveConfig),
    [effectiveConfig]
  );

  const backgrounds = useMemo(
    () => getLayersByRole(visibleLayers, 'background'),
    [visibleLayers]
  );
  const ornaments = useMemo(
    () => getLayersByRole(visibleLayers, 'ornament'),
    [visibleLayers]
  );
  const heroes = useMemo(
    () => getLayersByRole(visibleLayers, 'hero'),
    [visibleLayers]
  );
  const titles = useMemo(
    () => getLayersByRole(visibleLayers, 'title'),
    [visibleLayers]
  );
  const infos = useMemo(
    () => getLayersByRole(visibleLayers, 'info'),
    [visibleLayers]
  );

  // Fator que desacelera efeitos quando o flyer trava parado para leitura
  const activeFactor = interpolate(
    frame,
    [Math.max(0, timeline.assemble.startFrame - 8), timeline.holdOriginal.startFrame],
    [1, 0],
    {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  // Pulso reativo na batida da música!
  const beatPulse = getBeatPulse(frame, fps, config.audio.beatTimesSec, activeFactor);
  const beatScale = 1 + beatPulse * preset.beatPulseScale;
  const beatGlow = beatPulse * preset.beatPulseGlow;

  // Micro-impacto de câmera no instante em que o título bate na tela
  const titleImpactFrame = timeline.title.startFrame + 6;
  const dtTitle = frame - titleImpactFrame;
  const cameraShakeAmp =
    !timeline.useBlocksMode &&
    timeline.hasRole.title &&
    preset.shakeAmp > 0 &&
    dtTitle >= 0 &&
    dtTitle <= 14
      ? Math.exp(-dtTitle * 0.28) * preset.shakeAmp
      : 0;
  const shakeX = cameraShakeAmp ? Math.sin(dtTitle * 2.9) * cameraShakeAmp : 0;
  const shakeY = cameraShakeAmp ? Math.cos(dtTitle * 3.4) * cameraShakeAmp * 0.7 : 0;
  const punchScale =
    !timeline.useBlocksMode &&
    timeline.hasRole.title &&
    preset.punchScale > 1 &&
    dtTitle >= -2 &&
    dtTitle <= 18
      ? interpolate(dtTitle, [-2, 4, 18], [1.0, preset.punchScale, 1.0], {
          easing: Easing.out(Easing.cubic),
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 1.0;

  // Crossfade suave entre a animação montada e o original.png parado
  const originalOpacity = interpolate(
    frame,
    [timeline.assemble.startFrame, timeline.holdOriginal.startFrame],
    [0, 1],
    {
      easing: Easing.inOut(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  const assemblyScale = interpolate(
    frame,
    [timeline.assemble.startFrame, timeline.holdOriginal.startFrame],
    [1.018, 1.0],
    {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  // Feixe de luz diagonal sutil na montagem final
  const sweepProgress = interpolate(
    frame,
    [timeline.assemble.startFrame, timeline.assemble.endFrame],
    [-40, 140],
    {
      easing: Easing.inOut(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );
  const sweepOpacity = interpolate(
    frame,
    [
      timeline.assemble.startFrame,
      timeline.assemble.startFrame + Math.round(timeline.assemble.durationFrames * 0.45),
      timeline.assemble.endFrame,
    ],
    [0, preset.sweepOpacity, 0],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  const titleFlashOpacity =
    !timeline.useBlocksMode && timeline.hasRole.title && preset.titleFlash > 0
      ? interpolate(dtTitle, [0, 3, 14], [0, preset.titleFlash, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 0;

  // Flash Cut branco estilo After Effects nos cortes do modo Festival / Show
  const festivalFlashBurst = (cutFrame: number, peak = 0.88, decay = 11): number => {
    const dt = frame - cutFrame;
    if (dt < -1 || dt > decay) return 0;
    return dt <= 0
      ? interpolate(dt, [-1, 0], [0, peak], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })
      : peak * Math.exp(-dt * 0.34);
  };
  const whiteFlashOpacity = preset.festivalFlash
    ? Math.min(
        0.92,
        Math.max(
          timeline.hasRole.hero ? festivalFlashBurst(timeline.hero.startFrame, 0.72, 10) : 0,
          timeline.hasRole.title ? festivalFlashBurst(timeline.title.startFrame + 2, 0.85, 11) : 0,
          festivalFlashBurst(timeline.assemble.startFrame, 0.9, 13)
        )
      )
    : 0;

  const fadeOutFrames = Math.round((config.audio.fadeOutSec ?? 1.2) * fps);
  const audioVolume = (f: number) => {
    const base = config.audio.volume ?? 0.85;
    if (fadeOutFrames <= 0) return base;
    return interpolate(
      f,
      [timeline.totalFrames - fadeOutFrames, timeline.totalFrames],
      [base, 0],
      { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
    );
  };

  const fitMode = config.fitMode || 'cover';

  // Movimentos de câmera em 1 clique (Auto, Zoom, Eagle/Balanço, Shake, Fixa)
  const camMode = config.cameraMode || 'auto';
  const tSec = frame / fps;
  const eagleX =
    camMode === 'eagle' ? Math.sin(tSec * 1.15) * 14 * activeFactor : 0;
  const eagleY =
    camMode === 'eagle' ? Math.cos(tSec * 0.9) * 10 * activeFactor : 0;
  const eagleRot =
    camMode === 'eagle' ? Math.sin(tSec * 0.75) * 1.1 * activeFactor : 0;
  const continuousZoom =
    camMode === 'zoom'
      ? interpolate(frame, [0, timeline.holdOriginal.startFrame], [1.0, 1.055], {
          easing: Easing.out(Easing.cubic),
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : camMode === 'eagle'
      ? 1.035 * activeFactor + (1 - activeFactor)
      : 1.0;
  const shakeModeAmp =
    camMode === 'shake' ? (4 + beatPulse * 7) * activeFactor : 0;
  const extraShakeX = shakeModeAmp ? Math.sin(frame * 2.1) * shakeModeAmp : 0;
  const extraShakeY = shakeModeAmp ? Math.cos(frame * 2.6) * shakeModeAmp * 0.7 : 0;

  const sceneContent = (
    <AbsoluteFill
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        transform: `translate3d(${shakeX + eagleX + extraShakeX}px, ${
          shakeY + eagleY + extraShakeY
        }px, 0) rotate(${eagleRot}deg) scale(${
          camMode === 'static'
            ? 1
            : assemblyScale * punchScale * beatScale * continuousZoom
        })`,
      }}
    >
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
        }}
      >
        {timeline.useBlocksMode ? (
          <BlocksReveal
            src={config.originalSrc}
            timeline={timeline}
            fitMode={fitMode}
          />
        ) : (
          <>
            {backgrounds.map((layer, idx) => (
              <LayerRenderer
                key={layer.id}
                layer={layer}
                phase={timeline.background}
                indexInRole={idx}
                totalInRole={backgrounds.length}
                infoStaggerSec={config.infoStaggerSec}
                beatTimesSec={config.audio.beatTimesSec}
                totalFrames={timeline.totalFrames}
                assembleStartFrame={timeline.assemble.startFrame}
                preset={preset}
                fitMode={fitMode}
              />
            ))}

            {ornaments.map((layer, idx) => (
              <LayerRenderer
                key={layer.id}
                layer={layer}
                phase={timeline.ornaments}
                indexInRole={idx}
                totalInRole={ornaments.length}
                infoStaggerSec={config.infoStaggerSec}
                beatTimesSec={config.audio.beatTimesSec}
                totalFrames={timeline.totalFrames}
                assembleStartFrame={timeline.assemble.startFrame}
                preset={preset}
                fitMode={fitMode}
              />
            ))}

            {heroes.map((layer, idx) => (
              <LayerRenderer
                key={layer.id}
                layer={layer}
                phase={timeline.hero}
                indexInRole={idx}
                totalInRole={heroes.length}
                infoStaggerSec={config.infoStaggerSec}
                beatTimesSec={config.audio.beatTimesSec}
                totalFrames={timeline.totalFrames}
                assembleStartFrame={timeline.assemble.startFrame}
                preset={preset}
                fitMode={fitMode}
              />
            ))}

            {titles.map((layer, idx) => (
              <LayerRenderer
                key={layer.id}
                layer={layer}
                phase={timeline.title}
                indexInRole={idx}
                totalInRole={titles.length}
                infoStaggerSec={config.infoStaggerSec}
                beatTimesSec={config.audio.beatTimesSec}
                totalFrames={timeline.totalFrames}
                assembleStartFrame={timeline.assemble.startFrame}
                preset={preset}
                fitMode={fitMode}
              />
            ))}

            {infos.map((layer, idx) => (
              <LayerRenderer
                key={layer.id}
                layer={layer}
                phase={timeline.info}
                indexInRole={idx}
                totalInRole={infos.length}
                infoStaggerSec={config.infoStaggerSec}
                beatTimesSec={config.audio.beatTimesSec}
                totalFrames={timeline.totalFrames}
                assembleStartFrame={timeline.assemble.startFrame}
                preset={preset}
                fitMode={fitMode}
              />
            ))}
          </>
        )}

        {/* Acabamento de estúdio e overlays em 1 clique */}
        <StudioEffects
          preset={preset}
          overlay={config.overlay}
          assembleStartFrame={timeline.assemble.startFrame}
          beatGlowIntensity={beatGlow}
        />

        {/* Flash quente no impacto do título */}
        {titleFlashOpacity > 0.005 ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              background:
                'radial-gradient(circle at 50% 35%, rgba(255,220,170,0.85), rgba(255,140,60,0.25) 45%, transparent 72%)',
              opacity: titleFlashOpacity,
              mixBlendMode: 'screen',
              zIndex: 50,
            }}
          />
        ) : null}

        {/* Flash Cut branco estilo After Effects (Festival / Show) */}
        {whiteFlashOpacity > 0.01 ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              background:
                'radial-gradient(circle at 50% 45%, rgba(255,255,255,0.98), rgba(210,235,255,0.92) 55%, rgba(180,215,255,0.75) 100%)',
              opacity: whiteFlashOpacity,
              zIndex: 70,
            }}
          />
        ) : null}

        {/* Feixe de luz diagonal unindo as camadas na montagem */}
        {sweepOpacity > 0.005 ? (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              opacity: sweepOpacity,
              background: `linear-gradient(115deg, transparent ${
                sweepProgress - 18
              }%, rgba(255,255,255,0.75) ${sweepProgress}%, transparent ${
                sweepProgress + 18
              }%)`,
              mixBlendMode: 'screen',
              zIndex: 60,
            }}
          />
        ) : null}
      </div>
    </AbsoluteFill>
  );

  const isHolding = frame >= timeline.holdOriginal.startFrame;
  const useMotionBlur =
    Boolean(config.motionBlur.enabled) && !isHolding && !liteMode;

  return (
    <AbsoluteFill style={{ backgroundColor: '#000', overflow: 'hidden' }}>
      {useMotionBlur ? (
        <CameraMotionBlur
          samples={Math.min(3, config.motionBlur.samples || 2)}
          shutterAngle={config.motionBlur.shutterAngle}
        >
          {sceneContent}
        </CameraMotionBlur>
      ) : (
        sceneContent
      )}

      <AbsoluteFill
        style={{
          opacity: originalOpacity,
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        <Img
          src={resolveAssetSrc(config.originalSrc)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: fitMode,
          }}
        />
      </AbsoluteFill>

      {config.audio.src ? (
        <Audio
          src={resolveAssetSrc(config.audio.src)}
          startFrom={Math.round((config.audio.startFromSec ?? 0) * fps)}
          volume={audioVolume}
        />
      ) : null}

      {/* Efeitos sonoros leves sincronizados nos cortes (somente desktop / CLI; no export MP4 entram mixados) */}
      {config.sfxEnabled !== false && !liteMode ? (
        <>
          {!timeline.useBlocksMode && timeline.hasRole.hero ? (
            <Sequence from={Math.max(0, timeline.hero.startFrame - 3)}>
              <Audio src={resolveAssetSrc('/sfx/whoosh.wav')} volume={0.28} />
            </Sequence>
          ) : null}
          {!timeline.useBlocksMode && timeline.hasRole.title ? (
            <Sequence from={Math.max(0, timeline.title.startFrame + 3)}>
              <Audio src={resolveAssetSrc('/sfx/punch.wav')} volume={0.34} />
            </Sequence>
          ) : null}
          <Sequence from={Math.max(0, timeline.assemble.startFrame)}>
            <Audio src={resolveAssetSrc('/sfx/pop.wav')} volume={0.24} />
          </Sequence>
        </>
      ) : null}
    </AbsoluteFill>
  );
};
