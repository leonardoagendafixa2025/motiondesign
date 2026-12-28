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
import { resolveAssetSrc } from './assetSrc';
import { CameraMotionBlur } from '@remotion/motion-blur';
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
    [1.015, 1.0],
    {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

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
        transform: `scale(${assemblyScale})`,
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
              />
            ))}
          </>
        )}
      </div>
    </AbsoluteFill>
  );

  // Ativa motion blur leve apenas durante as fases de movimento (mantém o hold final 100% nítido)
  const isHolding = frame >= timeline.holdOriginal.startFrame;

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {/* Fundo desfocado usando o próprio flyer */}
      <BlurredBackdrop
        src={config.originalSrc}
        blurPx={config.backdropBlurPx}
        darken={config.backdropDarken}
        totalFrames={timeline.totalFrames}
      />

      {/* Camadas animadas com motion blur leve durante o movimento */}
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

      {/* Trilha sonora opcional */}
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
