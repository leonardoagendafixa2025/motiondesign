import type { AnimationPreset } from './types';

export interface PresetConfig {
  id: AnimationPreset;
  label: string;
  tagline: string;
  /** Spring do título */
  titleSpring: { damping: number; stiffness: number; mass: number };
  /** Tremida de câmera no impacto do título (0 = nenhuma) */
  shakeAmp: number;
  /** Punch de zoom no impacto do título */
  punchScale: number;
  /** Flash quente no impacto do título */
  titleFlash: number;
  /** Pulso reativo na batida da música (0 a 1) */
  beatPulseScale: number;
  beatPulseGlow: number;
  /** Acabamento de estúdio */
  vignette: number;
  particles: boolean;
  particleColor: string;
  grainOpacity: number;
  sweepOpacity: number;
  /** Intensidade de blur de entrada (foco de lente) */
  entryBlur: number;
  /** Zoom inicial do fundo */
  bgZoomFrom: number;
  /** Escala inicial do hero */
  heroScaleFrom: number;
  /** Atraso entre vários heróis/lutadores em segundos */
  heroStaggerSec: number;
  /** Marcas de registro e grade fina estilo pôster editorial suíço */
  editorialMarks?: boolean;
  /** Flash cut branco + abertura de lineup do centro para fora (estilo After Effects Festival) */
  festivalFlash?: boolean;
}

export const ANIMATION_PRESETS: Record<AnimationPreset, PresetConfig> = {
  impact: {
    id: 'impact',
    label: 'Impacto',
    tagline: 'Luta, show e evento grande',
    titleSpring: { damping: 8.5, stiffness: 165, mass: 0.8 },
    shakeAmp: 7,
    punchScale: 1.032,
    titleFlash: 0.22,
    beatPulseScale: 0.012,
    beatPulseGlow: 0.08,
    vignette: 0.42,
    particles: true,
    particleColor: 'rgba(255, 165, 80, 0.75)',
    grainOpacity: 0.05,
    sweepOpacity: 0.34,
    entryBlur: 12,
    bgZoomFrom: 1.16,
    heroScaleFrom: 0.86,
    heroStaggerSec: 0.14,
  },
  beat: {
    id: 'beat',
    label: 'Batida / Funk',
    tagline: 'Pulso forte no grave da música',
    titleSpring: { damping: 7.5, stiffness: 190, mass: 0.7 },
    shakeAmp: 5,
    punchScale: 1.04,
    titleFlash: 0.18,
    beatPulseScale: 0.032,
    beatPulseGlow: 0.18,
    vignette: 0.35,
    particles: true,
    particleColor: 'rgba(255, 110, 140, 0.7)',
    grainOpacity: 0.04,
    sweepOpacity: 0.28,
    entryBlur: 9,
    bgZoomFrom: 1.14,
    heroScaleFrom: 0.88,
    heroStaggerSec: 0.1,
  },
  festival: {
    id: 'festival',
    label: 'Festival / Show',
    tagline: 'Flash branco, zoom e lineup abrindo',
    titleSpring: { damping: 10, stiffness: 185, mass: 0.72 },
    shakeAmp: 6,
    punchScale: 1.045,
    titleFlash: 0.36,
    beatPulseScale: 0.024,
    beatPulseGlow: 0.16,
    vignette: 0.38,
    particles: false,
    particleColor: 'rgba(96, 165, 250, 0.75)',
    grainOpacity: 0,
    sweepOpacity: 0.32,
    entryBlur: 6,
    bgZoomFrom: 1.14,
    heroScaleFrom: 1.12,
    heroStaggerSec: 0.2,
    festivalFlash: true,
  },
  luxury: {
    id: 'luxury',
    label: 'Luxo',
    tagline: 'Moda, restaurante e clínica',
    titleSpring: { damping: 18, stiffness: 95, mass: 1.1 },
    shakeAmp: 0,
    punchScale: 1.0,
    titleFlash: 0.08,
    beatPulseScale: 0.004,
    beatPulseGlow: 0.03,
    vignette: 0.32,
    particles: true,
    particleColor: 'rgba(255, 226, 168, 0.55)',
    grainOpacity: 0.03,
    sweepOpacity: 0.22,
    entryBlur: 10,
    bgZoomFrom: 1.1,
    heroScaleFrom: 0.94,
    heroStaggerSec: 0.18,
  },
  editorial: {
    id: 'editorial',
    label: 'Editorial / Pôster',
    tagline: 'Corte seco de revista e zero travamento',
    titleSpring: { damping: 20, stiffness: 210, mass: 0.75 },
    shakeAmp: 0,
    punchScale: 1.015,
    titleFlash: 0.06,
    beatPulseScale: 0.01,
    beatPulseGlow: 0.04,
    vignette: 0.14,
    particles: false,
    particleColor: 'rgba(255,255,255,0.45)',
    grainOpacity: 0,
    sweepOpacity: 0.18,
    entryBlur: 0,
    bgZoomFrom: 1.05,
    heroScaleFrom: 0.96,
    heroStaggerSec: 0.09,
    editorialMarks: true,
  },
  clean: {
    id: 'clean',
    label: 'Clean',
    tagline: 'Oferta direta e super legível',
    titleSpring: { damping: 15, stiffness: 150, mass: 0.85 },
    shakeAmp: 0,
    punchScale: 1.01,
    titleFlash: 0,
    beatPulseScale: 0,
    beatPulseGlow: 0,
    vignette: 0.16,
    particles: false,
    particleColor: 'rgba(255,255,255,0.4)',
    grainOpacity: 0,
    sweepOpacity: 0.14,
    entryBlur: 5,
    bgZoomFrom: 1.08,
    heroScaleFrom: 0.92,
    heroStaggerSec: 0.1,
  },
};

export const getPreset = (preset?: AnimationPreset): PresetConfig =>
  ANIMATION_PRESETS[preset || 'impact'] || ANIMATION_PRESETS.impact;
