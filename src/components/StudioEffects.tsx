import React, { useMemo } from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { PresetConfig } from '../presets';
import type { OverlayEffect } from '../types';

interface StudioEffectsProps {
  preset: PresetConfig;
  overlay?: OverlayEffect;
  assembleStartFrame: number;
  beatGlowIntensity: number;
}

const CONFETTI_COLORS = ['#fb923c', '#f43f5e', '#facc15', '#38bdf8', '#a855f7', '#34d399'];

/**
 * Overlays e acabamento cinematográfico determinísticos em 1 clique:
 * brasas, fumaça, luzes de palco, poeira dourada, confete, neon, vinheta e grão.
 */
export const StudioEffects: React.FC<StudioEffectsProps> = ({
  preset,
  overlay,
  assembleStartFrame,
  beatGlowIntensity,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const effectiveOverlay: OverlayEffect =
    overlay ?? (preset.particles ? (preset.id === 'luxury' ? 'gold' : 'embers') : 'none');

  const activeFactor = interpolate(
    frame,
    [Math.max(0, assembleStartFrame - 10), assembleStartFrame + 24],
    [1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const particles = useMemo(() => {
    return Array.from({ length: 24 }, (_, i) => {
      const seed = (i + 1) * 137.508;
      return {
        x: (seed * 17) % 100,
        yStart: (seed * 31) % 110,
        size: 3 + (i % 5) * 2.4,
        speed: 0.25 + (i % 4) * 0.14,
        drift: 10 + (i % 3) * 8,
        blur: i % 3 === 0 ? 3 : 1,
        baseOpacity: 0.24 + (i % 4) * 0.14,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotSpeed: 60 + (i % 5) * 40,
      };
    });
  }, []);

  const t = frame / fps;

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 45, overflow: 'hidden' }}>
      {/* Brasas / Poeira Dourada */}
      {(effectiveOverlay === 'embers' || effectiveOverlay === 'gold') && activeFactor > 0.02
        ? particles.slice(0, 18).map((p, idx) => {
            const color =
              effectiveOverlay === 'gold'
                ? 'rgba(255, 224, 150, 0.85)'
                : preset.particleColor;
            const y = (((p.yStart - t * p.speed * 18) % 115) + 115) % 115 - 8;
            const x = p.x + Math.sin(t * 0.9 + idx) * (p.drift * 0.22);
            const pulse = 0.7 + 0.3 * Math.sin(t * 2.5 + idx * 1.7);
            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: `${x}%`,
                  top: `${y}%`,
                  width: effectiveOverlay === 'gold' ? p.size * 1.2 : p.size,
                  height: effectiveOverlay === 'gold' ? p.size * 1.2 : p.size,
                  borderRadius: '9999px',
                  backgroundColor: color,
                  filter: `blur(${p.blur}px)`,
                  opacity: p.baseOpacity * pulse * activeFactor,
                  boxShadow: `0 0 ${p.size * 2.4}px ${color}`,
                }}
              />
            );
          })
        : null}

      {/* Confete festivo */}
      {effectiveOverlay === 'confetti' && activeFactor > 0.02
        ? particles.map((p, idx) => {
            const y = ((p.yStart + t * p.speed * 32) % 120) - 10;
            const x = p.x + Math.sin(t * 1.6 + idx) * 4;
            const rot = t * p.rotSpeed + idx * 35;
            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: `${x}%`,
                  top: `${y}%`,
                  width: p.size * 1.7,
                  height: p.size * 0.85,
                  borderRadius: '2px',
                  backgroundColor: p.color,
                  opacity: 0.75 * activeFactor,
                  transform: `rotate(${rot}deg)`,
                }}
              />
            );
          })
        : null}

      {/* Fumaça suave nas bordas / base */}
      {effectiveOverlay === 'smoke' && activeFactor > 0.02 ? (
        <>
          <div
            style={{
              position: 'absolute',
              left: `${-15 + Math.sin(t * 0.45) * 10}%`,
              bottom: '-12%',
              width: '85%',
              height: '45%',
              borderRadius: '50%',
              background:
                'radial-gradient(circle, rgba(255,255,255,0.22), rgba(200,200,220,0.08) 45%, transparent 72%)',
              filter: 'blur(36px)',
              opacity: activeFactor * 0.9,
              mixBlendMode: 'screen',
            }}
          />
          <div
            style={{
              position: 'absolute',
              right: `${-18 + Math.cos(t * 0.4) * 10}%`,
              bottom: '-10%',
              width: '80%',
              height: '48%',
              borderRadius: '50%',
              background:
                'radial-gradient(circle, rgba(255,220,190,0.18), rgba(200,200,220,0.06) 45%, transparent 72%)',
              filter: 'blur(40px)',
              opacity: activeFactor * 0.85,
              mixBlendMode: 'screen',
            }}
          />
        </>
      ) : null}

      {/* Feixes de luzes de palco */}
      {effectiveOverlay === 'lights' && activeFactor > 0.02 ? (
        <>
          <div
            style={{
              position: 'absolute',
              top: '-20%',
              left: '10%',
              width: '28%',
              height: '130%',
              transformOrigin: 'top center',
              transform: `rotate(${-18 + Math.sin(t * 1.1) * 16}deg)`,
              background:
                'linear-gradient(180deg, rgba(255,235,180,0.34), rgba(255,160,80,0.08) 55%, transparent 85%)',
              filter: 'blur(18px)',
              opacity: activeFactor,
              mixBlendMode: 'screen',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '-20%',
              right: '10%',
              width: '28%',
              height: '130%',
              transformOrigin: 'top center',
              transform: `rotate(${18 - Math.sin(t * 1.05 + 1.2) * 16}deg)`,
              background:
                'linear-gradient(180deg, rgba(160,215,255,0.28), rgba(180,100,255,0.08) 55%, transparent 85%)',
              filter: 'blur(18px)',
              opacity: activeFactor,
              mixBlendMode: 'screen',
            }}
          />
        </>
      ) : null}

      {/* Borda / aura neon pulsante */}
      {effectiveOverlay === 'neon' && activeFactor > 0.02 ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            boxShadow: `inset 0 0 ${70 + beatGlowIntensity * 120}px rgba(217, 70, 239, 0.48), inset 0 0 ${110 + beatGlowIntensity * 140}px rgba(34, 211, 238, 0.32)`,
            opacity: activeFactor * (0.65 + 0.35 * Math.sin(t * 3.2)),
            mixBlendMode: 'screen',
          }}
        />
      ) : null}

      {/* Pulso sutil de luz na batida */}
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
