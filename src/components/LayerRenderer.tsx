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
  /** Total de frames do vídeo inteiro (usado no zoom lento do fundo) */
  totalFrames: number;
}

const getEnterVector = (
  enterFrom: FlyerLayer['enterFrom'],
  index: number
): { x: number; y: number } => {
  const dirs: Array<{ x: number; y: number }> = [
    { x: -160, y: 0 },
    { x: 160, y: 0 },
    { x: 0, y: -160 },
    { x: 0, y: 160 },
  ];
  switch (enterFrom) {
    case 'left':
      return { x: -180, y: 0 };
    case 'right':
      return { x: 180, y: 0 };
    case 'top':
      return { x: 0, y: -180 };
    case 'bottom':
      return { x: 0, y: 180 };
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
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Posição relativa ao container do flyer (padrão: ocupa 100% do flyer)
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
    willChange: 'transform, opacity',
  };

  const imgStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: 'contain',
    userSelect: 'none',
    pointerEvents: 'none',
  };

  // 1. FUNDO: zoom lento de 115% para 100% (não linear)
  if (layer.role === 'background') {
    const scale = interpolate(frame, [0, totalFrames], [1.15, 1.0], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const opacity = interpolate(frame, [0, Math.max(8, fps * 0.4)], [0, layer.opacity ?? 1], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <div style={{ ...boxStyle, opacity, transform: `scale(${scale})` }}>
        <Img src={resolveAssetSrc(layer.src)} style={imgStyle} />
      </div>
    );
  }

  // Determina frame de início respeitando ordem e batida (se configurado)
  const baseStaggerFrames =
    layer.role === 'info'
      ? Math.round(indexInRole * infoStaggerSec * fps)
      : Math.round(indexInRole * 0.12 * fps);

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

  // 2. ENFEITES: entram pelas bordas com curva suave
  if (layer.role === 'ornament') {
    const vec = getEnterVector(layer.enterFrom, indexInRole);
    const progress = spring({
      frame: Math.max(0, localFrame),
      fps,
      config: { damping: 16, stiffness: 110, mass: 0.9 },
    });
    const opacity = interpolate(localFrame, [0, 12], [0, maxOpacity], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const tx = interpolate(progress, [0, 1], [vec.x, 0]);
    const ty = interpolate(progress, [0, 1], [vec.y, 0]);

    return (
      <div
        style={{
          ...boxStyle,
          opacity,
          transform: `translate3d(${tx}px, ${ty}px, 0)`,
        }}
      >
        <Img src={resolveAssetSrc(layer.src)} style={imgStyle} />
      </div>
    );
  }

  // 3. IMAGEM PRINCIPAL (HERO): sobe e cresce de 90% para 100%
  if (layer.role === 'hero') {
    const enterDur = Math.max(18, Math.round(phase.durationFrames * 0.75));
    const t = interpolate(localFrame, [0, enterDur], [0, 1], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });
    const scale = interpolate(t, [0, 1], [0.9, 1.0]);
    const ty = interpolate(t, [0, 1], [65, 0]);
    const opacity = interpolate(localFrame, [0, Math.min(18, enterDur)], [0, maxOpacity], {
      easing: Easing.out(Easing.quad),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <div
        style={{
          ...boxStyle,
          opacity,
          transform: `translate3d(0, ${ty}px, 0) scale(${scale})`,
        }}
      >
        <Img src={resolveAssetSrc(layer.src)} style={imgStyle} />
      </div>
    );
  }

  // 4. TÍTULO: 0% -> 110% -> 100% com mola
  if (layer.role === 'title') {
    const spr = spring({
      frame: Math.max(0, localFrame),
      fps,
      // Calibrado para gerar overshoot suave (~1.10) e assentar em 1.00
      config: { damping: 10, stiffness: 135, mass: 0.85 },
    });
    const scale = localFrame < 0 ? 0 : Math.min(1.12, spr);
    const opacity = interpolate(localFrame, [0, 6], [0, maxOpacity], {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <div
        style={{
          ...boxStyle,
          opacity,
          transform: `scale(${scale})`,
        }}
      >
        <Img src={resolveAssetSrc(layer.src)} style={imgStyle} />
      </div>
    );
  }

  // 5. INFORMAÇÕES: sobem 40 px e aparecem, com 0,1 s entre itens
  const infoDur = Math.max(14, Math.round(fps * 0.55));
  const t = interpolate(localFrame, [0, infoDur], [0, 1], {
    easing: Easing.out(Easing.cubic),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const ty = interpolate(t, [0, 1], [40, 0]);
  const opacity = interpolate(localFrame, [0, Math.round(infoDur * 0.8)], [0, maxOpacity], {
    easing: Easing.out(Easing.quad),
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        ...boxStyle,
        opacity,
        transform: `translate3d(0, ${ty}px, 0)`,
      }}
    >
      <Img src={resolveAssetSrc(layer.src)} style={imgStyle} />
    </div>
  );
};
