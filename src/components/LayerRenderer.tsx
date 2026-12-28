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
import { snapToBeat } from '../timeline';

interface LayerRendererProps {
  layer: FlyerLayer;
  phase: PhaseRange;
  indexInRole: number;
  totalInRole: number;
  infoStaggerSec: number;
  beatTimesSec?: number[];
  totalFrames: number;
  assembleStartFrame: number;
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
  infoStaggerSec,
  beatTimesSec,
  totalFrames,
  assembleStartFrame,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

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
    willChange: 'transform, opacity, filter',
  };

  const imgStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    userSelect: 'none',
    pointerEvents: 'none',
  };

  // Fator de assentamento: vai suavemente a 0 quando entra na fase de montagem final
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

  // 1. FUNDO: zoom lento cinematográfico 115% -> 100% + micro drift
  if (layer.role === 'background') {
    const scale = interpolate(frame, [0, totalFrames], [1.15, 1.0], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const driftX = Math.sin(frame / (fps * 2.2)) * 8 * settle;
    const opacity = interpolate(frame, [0, Math.max(8, fps * 0.35)], [0, layer.opacity ?? 1], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const blur = interpolate(frame, [0, Math.round(fps * 0.6)], [10, 0], {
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

  // Calcula início individual de cada camada
  const baseStaggerFrames =
    layer.role === 'info'
      ? Math.round(indexInRole * infoStaggerSec * fps)
      : Math.round(indexInRole * 0.14 * fps);

  let startFrame = phase.startFrame + baseStaggerFrames;
  if (
    typeof layer.beatIndex === 'number' &&
    beatTimesSec &&
    beatTimesSec[layer.beatIndex] !== undefined
  ) {
    startFrame = Math.round(beatTimesSec[layer.beatIndex] * fps);
  } else if (beatTimesSec && beatTimesSec.length > 0 && layer.role !== 'info') {
    startFrame = snapToBeat(startFrame, fps, beatTimesSec, 0.25);
  }

  const localFrame = frame - startFrame;
  const maxOpacity = layer.opacity ?? 1;

  // 2. ENFEITES (ex.: holofotes, ringue, fumaça): entram pelas bordas com mola + micro-rotação + respiração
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
    const rot = interpolate(progress, [0, 1], [vec.rot, 0]);
    // Pulso de luz sutil para enfeites superiores (ex.: holofotes)
    const breathe =
      layer.enterFrom === 'top'
        ? 1 + Math.sin((frame + indexInRole * 12) / (fps * 0.9)) * 0.015 * settle
        : 1;
    const brightness =
      layer.enterFrom === 'top'
        ? 1 + Math.max(0, Math.sin((frame + indexInRole * 8) / (fps * 0.75))) * 0.12 * settle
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

  // 3. IMAGEM PRINCIPAL (HERO): sobe com força, cresce 90% -> 100%, foco blur -> nítido + flutuação cinematográfica
  if (layer.role === 'hero') {
    const enterDur = Math.max(18, Math.round(phase.durationFrames * 0.72));
    const t = interpolate(localFrame, [0, enterDur], [0, 1], {
      easing: Easing.out(Easing.exp),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const scale = interpolate(t, [0, 1], [0.88, 1.0]);
    const ty = interpolate(t, [0, 1], [85, 0]);
    const floatY = localFrame > enterDur ? Math.sin((frame - startFrame) / (fps * 1.1)) * 5 * settle : 0;
    const blur = interpolate(localFrame, [0, Math.min(14, enterDur)], [12, 0], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const opacity = interpolate(localFrame, [0, Math.min(12, enterDur)], [0, maxOpacity], {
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
          transform: `translate3d(0, ${ty + floatY}px, 0) scale(${scale})`,
        }}
      >
        <Img src={resolveAssetSrc(layer.src)} style={imgStyle} />
      </div>
    );
  }

  // 4. TÍTULO: entrada explosiva 0% -> 112% -> 100% com mola + foco rápido + brilho
  if (layer.role === 'title') {
    const spr = spring({
      frame: Math.max(0, localFrame),
      fps,
      config: { damping: 9, stiffness: 155, mass: 0.8 },
    });
    const scale = localFrame < 0 ? 0 : Math.min(1.13, spr);
    const rot = interpolate(
      localFrame,
      [0, 10, 22],
      [-2.5, 0.8, 0],
      {
        easing: Easing.out(Easing.cubic),
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      }
    );
    const blur = interpolate(localFrame, [0, 8], [14, 0], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const opacity = interpolate(localFrame, [0, 5], [0, maxOpacity], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    // Flash sutil no pico do impacto do título
    const glowBoost = interpolate(localFrame, [4, 9, 22], [1, 1.32, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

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

  // 5. INFORMAÇÕES: entrada precisa individual (sobe 40px + micro-escala + foco nítido + direção alternada sutil)
  const spr = spring({
    frame: Math.max(0, localFrame),
    fps,
    config: { damping: 16, stiffness: 145, mass: 0.75 },
  });
  const sideBias =
    layer.enterFrom === 'left'
      ? -28
      : layer.enterFrom === 'right'
      ? 28
      : indexInRole % 2 === 0
      ? -14
      : 14;
  const tx = interpolate(spr, [0, 1], [sideBias, 0]);
  const ty = interpolate(spr, [0, 1], [40, 0]);
  const scale = interpolate(spr, [0, 1], [0.92, 1.0]);
  const blur = interpolate(localFrame, [0, 10], [8, 0], {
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
