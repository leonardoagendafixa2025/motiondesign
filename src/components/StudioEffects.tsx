import React, { useMemo } from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { PresetConfig } from '../presets';

interface StudioEffectsProps {
  preset: PresetConfig;
  assembleStartFrame: number;
  beatGlowIntensity: number;
}

/**
 * Acabamento cinematográfico determinístico (zero Math.random):
 * - Vinheta sutil que guia o olhar
 * - Partículas/brasas flutuantes em profundidade
 * - Textura de filme leve
 */
export const StudioEffects: React.FC<StudioEffectsProps> = ({
  preset,
  assembleStartFrame,
  beatGlowIntensity,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Desliga suavemente partículas e efeitos quando o flyer trava parado para leitura
  const activeFactor = interpolate(
    frame,
    [Math.max(0, assembleStartFrame - 10), assembleStartFrame + 24],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const particles = useMemo(() => {
    return Array.from({ length: 18 }, (_, i) => {
      const seed = (i + 1) * 137.508;
      return {
        x: ((seed * 17) % 100),
        yStart: ((seed * 31) % 110),
        size: 3 + (i % 5) * 2.2,
        speed: 0.25 + (i % 4) * 0.14,
        drift: 10 + (i % 3) * 8,
        blur: i % 3 === 0 ? 3 : 1,
        baseOpacity: 0.22 + (i % 4) * 0.14,
      };
    });
  }, []);

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 45 }}>
      {/* Partículas / brasas flutuando em profundidade */}
      {preset.particles && activeFactor > 0.02
        ? particles.map((p, idx) => {
            const t = frame / fps;
            const y = ((p.yStart - t * p.speed * 18) % 115 + 115) % 115 - 8;
            const x = p.x + Math.sin(t * 0.9 + idx) * (p.drift * 0.22);
            const pulse = 0.7 + 0.3 * Math.sin(t * 2.5 + idx * 1.7);
            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: `${x}%`,
                  top: `${y}%`,
                  width: p.size,
                  height: p.size,
                  borderRadius: '9999px',
                  backgroundColor: preset.particleColor,
                  filter: `blur(${p.blur}px)`,
                  opacity: p.baseOpacity * pulse * activeFactor,
                  boxShadow: `0 0 ${p.size * 2.2}px ${preset.particleColor}`,
                }}
              />
            );
          })
        : null}

      {/* Pulso sutil de luz na batida da música */}
      {beatGlowIntensity > 0.005 ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(circle at 50% 42%, rgba(255,220,175,0.6), rgba(255,110,60,0.18) 45%, transparent 75%)',
            opacity: beatGlowIntensity,
            mixBlendMode: 'screen',
          }}
        />
      ) : null}

      {/* Vinheta cinematográfica */}
      {preset.vignette > 0 ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `radial-gradient(circle at 50% 48%, transparent 52%, rgba(0,0,0,${preset.vignette}) 100%)`,
          }}
        />
      ) : null}

      {/* Textura sutil de cinema */}
      {preset.grainOpacity > 0 ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: preset.grainOpacity * (0.4 + 0.6 * activeFactor),
            backgroundImage:
              'radial-gradient(rgba(255,255,255,0.35) 0.6px, transparent 0)',
            backgroundSize: '4px 4px',
            mixBlendMode: 'overlay',
          }}
        />
      ) : null}
    </div>
  );
};
