import React, { useMemo } from 'react';
import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import type { PresetConfig } from '../presets';
import type { OverlayEffect } from '../types';
import { isMobileLiteMode } from '../isLiteMode';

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
  const liteMode = useMemo(() => isMobileLiteMode(), []);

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
      {/* Brasas / Poeira Dourada (radial-gradient leve: mesmo brilho suave, 20x mais rápido no celular!) */}
      {(effectiveOverlay === 'embers' || effectiveOverlay === 'gold') && activeFactor > 0.02
        ? particles.slice(0, liteMode ? 10 : 18).map((p, idx) => {
            const color =
              effectiveOverlay === 'gold'
                ? 'rgba(255, 224, 150, 0.9)'
                : preset.particleColor;
            const y = (((p.yStart - t * p.speed * 18) % 115) + 115) % 115 - 8;
            const x = p.x + Math.sin(t * 0.9 + idx) * (p.drift * 0.22);
            const pulse = 0.7 + 0.3 * Math.sin(t * 2.5 + idx * 1.7);
            const sz = (effectiveOverlay === 'gold' ? p.size * 1.2 : p.size) * 2.4;
            return (
              <div
                key={idx}
                style={{
                  position: 'absolute',
                  left: `${x}%`,
                  top: `${y}%`,
                  width: sz,
                  height: sz,
                  borderRadius: '9999px',
                  background: `radial-gradient(circle, ${color} 0%, ${color.replace(/[\d.]+\)$/, '0)')} 70%)`,
                  opacity: p.baseOpacity * pulse * activeFactor,
                }}
              />
            );
          })
        : null}

      {/* Confete festivo */}
      {effectiveOverlay === 'confetti' && activeFactor > 0.02
        ? particles.slice(0, liteMode ? 12 : 24).map((p, idx) => {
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

      {/* Fumaça suave nas bordas / base (gradiente puro, zero blur de GPU) */}
      {effectiveOverlay === 'smoke' && activeFactor > 0.02 ? (
        <>
          <div
            style={{
              position: 'absolute',
              left: `${-25 + Math.sin(t * 0.45) * 10}%`,
              bottom: '-18%',
              width: '105%',
              height: '58%',
              borderRadius: '50%',
              background:
                'radial-gradient(circle, rgba(255,255,255,0.22), rgba(200,200,220,0.08) 42%, transparent 72%)',
              opacity: activeFactor * 0.9,
              mixBlendMode: liteMode ? undefined : 'screen',
            }}
          />
          <div
            style={{
              position: 'absolute',
              right: `${-25 + Math.cos(t * 0.4) * 10}%`,
              bottom: '-16%',
              width: '98%',
              height: '58%',
              borderRadius: '50%',
              background:
                'radial-gradient(circle, rgba(255,220,190,0.18), rgba(200,200,220,0.06) 42%, transparent 72%)',
              opacity: activeFactor * 0.85,
              mixBlendMode: liteMode ? undefined : 'screen',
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
              width: '32%',
              height: '130%',
              transformOrigin: 'top center',
              transform: `rotate(${-18 + Math.sin(t * 1.1) * 16}deg)`,
              background:
                'linear-gradient(180deg, rgba(255,235,180,0.34), rgba(255,160,80,0.08) 55%, transparent 85%)',
              filter: liteMode ? undefined : 'blur(18px)',
              opacity: activeFactor,
              mixBlendMode: liteMode ? undefined : 'screen',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '-20%',
              right: '10%',
              width: '32%',
              height: '130%',
              transformOrigin: 'top center',
              transform: `rotate(${18 - Math.sin(t * 1.05 + 1.2) * 16}deg)`,
              background:
                'linear-gradient(180deg, rgba(160,215,255,0.28), rgba(180,100,255,0.08) 55%, transparent 85%)',
              filter: liteMode ? undefined : 'blur(18px)',
              opacity: activeFactor,
              mixBlendMode: liteMode ? undefined : 'screen',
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

      {/* Halo lateral de palco pulsando na batida (Festival / Show — gradiente puro, zero blur!) */}
      {preset.festivalFlash && activeFactor > 0.02 ? (
        <>
          <div
            style={{
              position: 'absolute',
              top: '8%',
              left: '-18%',
              width: '55%',
              height: '72%',
              background:
                'radial-gradient(circle, rgba(56,189,248,0.28) 0%, rgba(59,130,246,0.08) 42%, transparent 72%)',
              opacity: activeFactor * (0.55 + beatGlowIntensity * 2.2),
              mixBlendMode: liteMode ? undefined : 'screen',
              pointerEvents: 'none',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '8%',
              right: '-18%',
              width: '55%',
              height: '72%',
              background:
                'radial-gradient(circle, rgba(168,85,247,0.28) 0%, rgba(59,130,246,0.08) 42%, transparent 72%)',
              opacity: activeFactor * (0.55 + beatGlowIntensity * 2.2),
              mixBlendMode: liteMode ? undefined : 'screen',
              pointerEvents: 'none',
            }}
          />
        </>
      ) : null}

      {/* Marcas de registro e grade fina (estilo pôster editorial suíço — zero blur!) */}
      {preset.editorialMarks && activeFactor > 0.02 ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: activeFactor * 0.72,
            pointerEvents: 'none',
          }}
        >
          {/* Linhas verticais finas de grade */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: '7.7%',
              width: 1,
              backgroundColor: 'rgba(255,255,255,0.28)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              right: '7.7%',
              width: 1,
              backgroundColor: 'rgba(255,255,255,0.28)',
            }}
          />
          {/* Cantos / marcas de corte */}
          {[
            { top: '4%', left: '4%', borderTop: '2px solid rgba(255,255,255,0.75)', borderLeft: '2px solid rgba(255,255,255,0.75)' },
            { top: '4%', right: '4%', borderTop: '2px solid rgba(255,255,255,0.75)', borderRight: '2px solid rgba(255,255,255,0.75)' },
            { bottom: '4%', left: '4%', borderBottom: '2px solid rgba(255,255,255,0.75)', borderLeft: '2px solid rgba(255,255,255,0.75)' },
            { bottom: '4%', right: '4%', borderBottom: '2px solid rgba(255,255,255,0.75)', borderRight: '2px solid rgba(255,255,255,0.75)' },
          ].map((pos, idx) => (
            <div
              key={idx}
              style={{
                position: 'absolute',
                width: 22,
                height: 22,
                ...pos,
              }}
            />
          ))}
        </div>
      ) : null}

      {/* Textura sutil de cinema (desligada em celulares para evitar overlay contínuo pesado) */}
      {preset.grainOpacity > 0 && !liteMode ? (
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
