import React from 'react';
import {
  Easing,
  Img,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { resolveAssetSrc } from '../assetSrc';
import type { FlyerLayer } from '../types';
import type { PhaseRange } from '../timeline';
import type { PresetConfig } from '../presets';
import { snapToBeat } from '../timeline';
import { isMobileLiteMode } from '../isLiteMode';

interface LayerRendererProps {
  layer: FlyerLayer;
  phase: PhaseRange;
  indexInRole: number;
  totalInRole: number;
  infoStaggerSec: number;
  beatTimesSec?: number[];
  totalFrames: number;
  assembleStartFrame: number;
  preset: PresetConfig;
  fitMode?: 'cover' | 'contain';
}

const getEnterVector = (
  enterFrom: FlyerLayer['enterFrom'],
  index: number
): { x: number; y: number; rot: number } => {
  const dirs: Array<{ x: number; y: number; rot: number }> = [
    { x: -180, y: -30, rot: -2.2 },
    { x: 180, y: -30, rot: 2.2 },
    { x: 0, y: -190, rot: 0 },
    { x: 0, y: 170, rot: 0 },
  ];
  switch (enterFrom) {
    case 'left':
      return { x: -190, y: 0, rot: -2 };
    case 'right':
      return { x: 190, y: 0, rot: 2 };
    case 'top':
      return { x: 0, y: -190, rot: 0 };
    case 'bottom':
      return { x: 0, y: 180, rot: 0 };
    case 'auto':
    default:
      return dirs[index % dirs.length];
  }
};

export const LayerRenderer: React.FC<LayerRendererProps> = ({
  layer,
  phase,
  indexInRole,
  totalInRole,
  infoStaggerSec,
  beatTimesSec,
  totalFrames,
  assembleStartFrame,
  preset,
  fitMode = 'cover',
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const liteMode = isMobileLiteMode();

  const boxStyle: React.CSSProperties = {
    position: 'absolute',
    left: `${layer.x ?? 0}%`,
    top: `${layer.y ?? 0}%`,
    width: `${layer.width ?? 100}%`,
    height: `${layer.height ?? 100}%`,
    zIndex: layer.zIndex,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    willChange: liteMode ? undefined : 'transform, opacity',
  };

  const imgStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: fitMode,
    userSelect: 'none',
    pointerEvents: 'none',
  };

  // Fator de assentamento: suavemente vai a 0 na fase de montagem final
  const settle = interpolate(
    frame,
    [Math.max(0, assembleStartFrame - 12), assembleStartFrame + 18],
    [1, 0],
    {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  // 1. FUNDO: zoom lento guiado pelo preset + micro drift
  if (layer.role === 'background') {
    const scale = interpolate(frame, [0, totalFrames], [preset.bgZoomFrom, 1.0], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const driftX = Math.sin(frame / (fps * 2.2)) * (preset.id === 'clean' ? 0 : 8) * settle;
    const opacity = interpolate(frame, [0, Math.max(8, fps * 0.35)], [0, layer.opacity ?? 1], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const blur = liteMode
      ? 0
      : interpolate(frame, [0, Math.round(fps * 0.6)], [preset.entryBlur, 0], {
          easing: Easing.out(Easing.cubic),
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });

    return (
      <div
        style={{
          ...boxStyle,
          opacity,
          filter: blur > 0.2 ? `blur(${blur}px)` : undefined,
          transform: `translate3d(${driftX}px, 0, 0) scale(${scale})`,
        }}
      >
        <Img src={resolveAssetSrc(layer.src)} style={imgStyle} />
      </div>
    );
  }

  // Limita automaticamente o intervalo entre camadas para NENHUMA parte ficar de fora do vídeo!
  const safeTotal = Math.max(1, totalInRole);
  const maxStepFrames = Math.max(1, Math.floor((phase.durationFrames * 0.65) / safeTotal));
  const rawStepFrames =
    layer.role === 'info'
      ? Math.round(infoStaggerSec * fps)
      : layer.role === 'hero'
      ? Math.round(preset.heroStaggerSec * fps)
      : Math.round(0.14 * fps);
  const stepFrames = Math.min(rawStepFrames, maxStepFrames);
  const baseStaggerFrames = indexInRole * stepFrames;

  let startFrame = phase.startFrame + baseStaggerFrames;
  if (
    typeof layer.beatIndex === 'number' &&
    beatTimesSec &&
    beatTimesSec[layer.beatIndex] !== undefined
  ) {
    startFrame = Math.round(beatTimesSec[layer.beatIndex] * fps);
  } else if (beatTimesSec && beatTimesSec.length > 0 && layer.role !== 'info' && layer.role !== 'hero') {
    startFrame = snapToBeat(startFrame, fps, beatTimesSec, 0.25);
  }

  const localFrame = frame - startFrame;
  const maxOpacity = layer.opacity ?? 1;

  // Efeito individual customizado escolhido pelo usuário no painel!
  if (layer.enterEffect && layer.enterEffect !== 'auto') {
    const spr = spring({
      frame: Math.max(0, localFrame),
      fps,
      config:
        layer.enterEffect === 'spring'
          ? { damping: 9, stiffness: 160, mass: 0.8 }
          : { damping: 16, stiffness: 135, mass: 0.85 },
    });
    const op = interpolate(localFrame, [0, 10], [0, maxOpacity], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    let tx = 0;
    let ty = 0;
    let sc = 1;
    if (layer.enterEffect === 'slideUp') ty = interpolate(spr, [0, 1], [85, 0]);
    if (layer.enterEffect === 'slideLeft') tx = interpolate(spr, [0, 1], [-120, 0]);
    if (layer.enterEffect === 'slideRight') tx = interpolate(spr, [0, 1], [120, 0]);
    if (layer.enterEffect === 'zoom') sc = localFrame < 0 ? 0 : interpolate(spr, [0, 1], [0.4, 1]);
    if (layer.enterEffect === 'spring') sc = localFrame < 0 ? 0 : Math.min(1.13, spr);
    const bl =
      liteMode || layer.enterEffect === 'fade'
        ? 0
        : interpolate(localFrame, [0, 10], [8, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });

    return (
      <div
        style={{
          ...boxStyle,
          opacity: op,
          filter: bl > 0.2 ? `blur(${bl}px)` : undefined,
          transform: `translate3d(${tx}px, ${ty}px, 0) scale(${sc})`,
        }}
      >
        <Img src={resolveAssetSrc(layer.src)} style={imgStyle} />
      </div>
    );
  }

  // 2. ENFEITES (holofotes, ringue, fumaça): entram pelas bordas com mola + pulso de luz
  if (layer.role === 'ornament') {
    const vec = getEnterVector(layer.enterFrom, indexInRole);
    const progress = spring({
      frame: Math.max(0, localFrame),
      fps,
      config: { damping: 14, stiffness: 115, mass: 0.9 },
    });
    const opacity = interpolate(localFrame, [0, 10], [0, maxOpacity], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const tx = interpolate(progress, [0, 1], [vec.x, 0]);
    const ty = interpolate(progress, [0, 1], [vec.y, 0]);
    const rot = interpolate(progress, [0, 1], [preset.id === 'luxury' ? 0 : vec.rot, 0]);
    const breathe =
      layer.enterFrom === 'top' && preset.id !== 'clean'
        ? 1 + Math.sin((frame + indexInRole * 12) / (fps * 0.9)) * 0.015 * settle
        : 1;
    const brightness =
      layer.enterFrom === 'top' && preset.id !== 'clean'
        ? 1 + Math.max(0, Math.sin((frame + indexInRole * 8) / (fps * 0.75))) * 0.14 * settle
        : 1;

    return (
      <div
        style={{
          ...boxStyle,
          opacity,
          filter: brightness > 1.005 ? `brightness(${brightness})` : undefined,
          transform: `translate3d(${tx}px, ${ty}px, 0) rotate(${rot}deg) scale(${breathe})`,
        }}
      >
        <Img src={resolveAssetSrc(layer.src)} style={imgStyle} />
      </div>
    );
  }

  // 3. IMAGEM PRINCIPAL (HERO): cada lutador/sujeito entra INDIVIDUALMENTE com profundidade!
  if (layer.role === 'hero') {
    const enterDur = Math.max(15, Math.round(fps * (preset.id === 'luxury' ? 0.85 : 0.6)));
    const t = interpolate(localFrame, [0, enterDur], [0, 1], {
      easing: preset.id === 'luxury' ? Easing.out(Easing.cubic) : Easing.out(Easing.exp),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const sideOffset =
      layer.enterFrom === 'left'
        ? -75
        : layer.enterFrom === 'right'
        ? 75
        : 0;
    const scale = interpolate(t, [0, 1], [preset.heroScaleFrom, 1.0]);
    const tx = interpolate(t, [0, 1], [sideOffset, 0]);
    const ty = interpolate(t, [0, 1], [preset.id === 'luxury' ? 50 : 95, 0]);
    const floatY =
      localFrame > enterDur && preset.id !== 'clean'
        ? Math.sin((frame + indexInRole * 11) / (fps * 1.15)) * (4 + (indexInRole % 2) * 2) * settle
        : 0;
    const blur = liteMode
      ? 0
      : interpolate(localFrame, [0, Math.min(12, enterDur)], [preset.entryBlur, 0], {
          easing: Easing.out(Easing.cubic),
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
    const opacity = interpolate(localFrame, [0, Math.min(10, enterDur)], [0, maxOpacity], {
      easing: Easing.out(Easing.quad),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <div
        style={{
          ...boxStyle,
          opacity,
          filter: blur > 0.2 ? `blur(${blur}px)` : undefined,
          transform: `translate3d(${tx}px, ${ty + floatY}px, 0) scale(${scale})`,
        }}
      >
        <Img src={resolveAssetSrc(layer.src)} style={imgStyle} />
      </div>
    );
  }

  // 4. TÍTULO: mola guiada pelo preset + rotação sutil + flash no pico
  if (layer.role === 'title') {
    const spr = spring({
      frame: Math.max(0, localFrame),
      fps,
      config: preset.titleSpring,
    });
    const maxScale = preset.id === 'luxury' ? 1.05 : 1.13;
    const scale = localFrame < 0 ? 0 : Math.min(maxScale, spr);
    const rot =
      preset.id === 'luxury' || preset.id === 'clean'
        ? 0
        : interpolate(localFrame, [0, 10, 22], [-2.8, 0.8, 0], {
            easing: Easing.out(Easing.cubic),
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
    const blur = liteMode
      ? 0
      : interpolate(localFrame, [0, 8], [preset.entryBlur + 2, 0], {
          easing: Easing.out(Easing.cubic),
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
    const opacity = interpolate(localFrame, [0, 5], [0, maxOpacity], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const glowBoost =
      preset.titleFlash > 0
        ? interpolate(localFrame, [4, 9, 22], [1, 1 + preset.titleFlash * 1.4, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          })
        : 1;

    return (
      <div
        style={{
          ...boxStyle,
          opacity,
          filter:
            blur > 0.2 || glowBoost > 1.01
              ? `blur(${blur}px) brightness(${glowBoost})`
              : undefined,
          transform: `scale(${scale}) rotate(${rot}deg)`,
        }}
      >
        <Img src={resolveAssetSrc(layer.src)} style={imgStyle} />
      </div>
    );
  }

  // 5. INFORMAÇÕES: abertura "do centro para fora" no modo Festival / Show, ou direção alternada nos demais
  const spr = spring({
    frame: Math.max(0, localFrame),
    fps,
    config: {
      damping: preset.festivalFlash ? 18 : preset.id === 'luxury' ? 19 : 15,
      stiffness: preset.festivalFlash ? 175 : 145,
      mass: 0.75,
    },
  });

  if (preset.festivalFlash) {
    const wipePct = interpolate(spr, [0, 1], [50, 0], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const op = interpolate(localFrame, [0, 5], [0, maxOpacity], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const sc = interpolate(spr, [0, 1], [0.97, 1.0]);
    return (
      <div
        style={{
          ...boxStyle,
          opacity: op,
          clipPath: `inset(0% ${wipePct}% 0% ${wipePct}%)`,
          transform: `scale(${sc})`,
        }}
      >
        <Img src={resolveAssetSrc(layer.src)} style={imgStyle} />
      </div>
    );
  }

  const sideBias =
    preset.id === 'clean'
      ? 0
      : layer.enterFrom === 'left'
      ? -28
      : layer.enterFrom === 'right'
      ? 28
      : indexInRole % 2 === 0
      ? -14
      : 14;
  const tx = interpolate(spr, [0, 1], [sideBias, 0]);
  const ty = interpolate(spr, [0, 1], [40, 0]);
  const scale = interpolate(spr, [0, 1], [preset.id === 'clean' ? 0.96 : 0.92, 1.0]);
  const blur = liteMode
    ? 0
    : interpolate(localFrame, [0, 10], [Math.max(0, preset.entryBlur - 4), 0], {
        easing: Easing.out(Easing.cubic),
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
  const opacity = interpolate(localFrame, [0, 9], [0, maxOpacity], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        ...boxStyle,
        opacity,
        filter: blur > 0.2 ? `blur(${blur}px)` : undefined,
        transform: `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`,
      }}
    >
      <Img src={resolveAssetSrc(layer.src)} style={imgStyle} />
    </div>
  );
};
