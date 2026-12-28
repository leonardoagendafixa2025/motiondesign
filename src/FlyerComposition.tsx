import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { CameraMotionBlur } from '@remotion/motion-blur';
import { resolveAssetSrc } from './assetSrc';
import type { FlyerConfig } from './types';
import { computeTimeline, getLayersByRole } from './timeline';
import { BlurredBackdrop } from './components/BlurredBackdrop';
import { LayerRenderer } from './components/LayerRenderer';
import { BlocksReveal } from './components/BlocksReveal';

export const FlyerComposition: React.FC<{ config: FlyerConfig }> = ({
  config,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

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

  // Micro-impacto de câmera exatamente quando o título bate na tela!
  const titleImpactFrame = timeline.title.startFrame + 6;
  const dtTitle = frame - titleImpactFrame;
  const cameraShakeAmp =
    !timeline.useBlocksMode && timeline.hasRole.title && dtTitle >= 0 && dtTitle <= 14
      ? Math.exp(-dtTitle * 0.28) * 6
      : 0;
  const shakeX = cameraShakeAmp ? Math.sin(dtTitle * 2.9) * cameraShakeAmp : 0;
  const shakeY = cameraShakeAmp ? Math.cos(dtTitle * 3.4) * cameraShakeAmp * 0.7 : 0;
  const punchScale =
    !timeline.useBlocksMode && timeline.hasRole.title && dtTitle >= -2 && dtTitle <= 18
      ? interpolate(dtTitle, [-2, 4, 18], [1.0, 1.028, 1.0], {
          easing: Easing.out(Easing.cubic),
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 1.0;

  // Crossfade suave entre a animação montada e o original.png parado (sem corte seco)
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

  // Leve respiro na montagem antes de travar totalmente parado em 100%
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

  // Feixe de luz diagonal sutil unindo todas as camadas na montagem final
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
    [0, 0.32, 0],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  // Micro-bloom quente no instante em que o título entra
  const titleFlashOpacity =
    !timeline.useBlocksMode && timeline.hasRole.title
      ? interpolate(dtTitle, [0, 3, 14], [0, 0.16, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        })
      : 0;

  // Volume do áudio com fade-out suave no final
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

  const sceneContent = (
    <AbsoluteFill
      style={{
        alignItems: 'center',
        justifyContent: 'center',
        transform: `translate3d(${shakeX}px, ${shakeY}px, 0) scale(${
          assemblyScale * punchScale
        })`,
      }}
    >
      {/* Container do flyer sem cortar nem distorcer */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxHeight: '100%',
          aspectRatio: config.flyerAspectRatio
            ? `${config.flyerAspectRatio}`
            : undefined,
          height: config.flyerAspectRatio ? undefined : '100%',
          overflow: 'hidden',
        }}
      >
        {timeline.useBlocksMode ? (
          <BlocksReveal src={config.originalSrc} timeline={timeline} />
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
              />
            ))}
          </>
        )}

        {/* Flash quente sutil no impacto do título */}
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

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <BlurredBackdrop
        src={config.originalSrc}
        blurPx={config.backdropBlurPx}
        darken={config.backdropDarken}
        totalFrames={timeline.totalFrames}
      />

      {config.motionBlur.enabled && !isHolding ? (
        <CameraMotionBlur
          samples={config.motionBlur.samples}
          shutterAngle={config.motionBlur.shutterAngle}
        >
          {sceneContent}
        </CameraMotionBlur>
      ) : (
        sceneContent
      )}

      {/* Transição suave para o original.png parado no final */}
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
            objectFit: 'contain',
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
    </AbsoluteFill>
  );
};
