import React from 'react';
import { Easing, Img, interpolate, useCurrentFrame } from 'remotion';
import { resolveAssetSrc } from '../assetSrc';
import type { ComputedTimeline } from '../timeline';

interface BlocksRevealProps {
  src: string;
  timeline: ComputedTimeline;
  fitMode?: 'cover' | 'contain';
}

/**
 * Modo sem camadas: revela o original.png por blocos (topo, meio, rodapé)
 * com zoom suave e transições sem corte seco, sem redesenhar nada.
 */
export const BlocksReveal: React.FC<BlocksRevealProps> = ({
  src,
  timeline,
  fitMode = 'cover',
}) => {
  const frame = useCurrentFrame();

  const imgStyle: React.CSSProperties = {
    width: '100%',
    height: '100%',
    objectFit: fitMode,
    userSelect: 'none',
    pointerEvents: 'none',
  };

  // Zoom suave contínuo no fundo base até assentar em 100%
  const baseScale = interpolate(
    frame,
    [0, timeline.assemble.endFrame],
    [1.08, 1.0],
    {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  // Bloco 1: Topo (0% a 36%)
  const topProgress = interpolate(
    frame,
    [timeline.blocks.top.startFrame, timeline.blocks.top.endFrame],
    [0, 1],
    {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  // Bloco 2: Meio (32% a 70%)
  const midProgress = interpolate(
    frame,
    [timeline.blocks.middle.startFrame, timeline.blocks.middle.endFrame],
    [0, 1],
    {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  // Bloco 3: Rodapé (66% a 100%)
  const botProgress = interpolate(
    frame,
    [timeline.blocks.bottom.startFrame, timeline.blocks.bottom.endFrame],
    [0, 1],
    {
      easing: Easing.out(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  const renderBlock = (
    topPct: number,
    bottomPct: number,
    progress: number,
    fromY: number
  ) => {
    const ty = interpolate(progress, [0, 1], [fromY, 0]);
    const opacity = interpolate(progress, [0, 0.7], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    });

    return (
      <div
        style={{
          position: 'absolute',
          inset: 0,
          clipPath: `inset(${topPct}% 0% ${bottomPct}% 0%)`,
          opacity,
          transform: `translate3d(0, ${ty}px, 0)`,
          willChange: 'transform, opacity',
        }}
      >
        <Img src={resolveAssetSrc(src)} style={imgStyle} />
      </div>
    );
  };

  // Base bem discreta do original em 12% para não deixar tela preta vazia
  const ghostOpacity = interpolate(
    frame,
    [0, timeline.blocks.top.endFrame],
    [0.08, 0.14],
    {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    }
  );

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        transform: `scale(${baseScale})`,
      }}
    >
      <div style={{ position: 'absolute', inset: 0, opacity: ghostOpacity }}>
        <Img src={resolveAssetSrc(src)} style={imgStyle} />
      </div>

      {/* Topo */}
      {renderBlock(0, 62, topProgress, 24)}
      {/* Meio (leve sobreposição para evitar corte seco) */}
      {renderBlock(33, 28, midProgress, 36)}
      {/* Rodapé */}
      {renderBlock(67, 0, botProgress, 40)}
    </div>
  );
};
