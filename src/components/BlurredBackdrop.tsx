import React from 'react';
import { AbsoluteFill, Img, interpolate, useCurrentFrame } from 'remotion';
import { resolveAssetSrc } from '../assetSrc';

interface BlurredBackdropProps {
  src: string;
  blurPx: number;
  darken: number;
  totalFrames: number;
}

/**
 * Preenche qualquer espaço sobrando no formato 1080x1920 com o próprio
 * flyer desfocado, mantendo um movimento de zoom muito sutil para dar vida.
 */
export const BlurredBackdrop: React.FC<BlurredBackdropProps> = ({
  src,
  blurPx,
  darken,
  totalFrames,
}) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, totalFrames], [1.22, 1.12], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: '#000' }}>
      <Img
        src={resolveAssetSrc(src)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          filter: `blur(${blurPx}px)`,
          transform: `scale(${scale})`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundColor: `rgba(0, 0, 0, ${darken})`,
        }}
      />
    </AbsoluteFill>
  );
};
