import type { FlyerConfig, FlyerLayer } from './types';

export interface PhaseRange {
  startFrame: number;
  endFrame: number;
  durationFrames: number;
}

export interface ComputedTimeline {
  totalFrames: number;
  useBlocksMode: boolean;
  background: PhaseRange;
  ornaments: PhaseRange;
  hero: PhaseRange;
  title: PhaseRange;
  info: PhaseRange;
  assemble: PhaseRange;
  holdOriginal: PhaseRange;
  /** Blocos usados quando não há camadas (topo, meio, rodapé) */
  blocks: {
    top: PhaseRange;
    middle: PhaseRange;
    bottom: PhaseRange;
  };
  hasRole: {
    background: boolean;
    ornament: boolean;
    hero: boolean;
    title: boolean;
    info: boolean;
  };
}

const makeRange = (start: number, end: number): PhaseRange => {
  const s = Math.max(0, Math.round(start));
  const e = Math.max(s + 1, Math.round(end));
  return { startFrame: s, endFrame: e, durationFrames: e - s };
};

/**
 * Encontra a batida mais próxima dentro de uma tolerância (em frames).
 * Se não houver batidas configuradas, retorna o próprio frame original.
 */
export const snapToBeat = (
  frame: number,
  fps: number,
  beatTimesSec: number[] | undefined,
  maxDeltaSec = 0.35
): number => {
  if (!beatTimesSec || beatTimesSec.length === 0) {
    return frame;
  }
  const targetSec = frame / fps;
  let closest = targetSec;
  let minDiff = Infinity;
  for (const beat of beatTimesSec) {
    const diff = Math.abs(beat - targetSec);
    if (diff < minDiff) {
      minDiff = diff;
      closest = beat;
    }
  }
  if (minDiff <= maxDeltaSec) {
    return Math.round(closest * fps);
  }
  return frame;
};

/**
 * Calcula os tempos de cada fase em frames.
 * Se faltar alguma categoria de camada, redistribui o tempo dela
 * proporcionalmente entre as fases de entrada ativas.
 */
export const computeTimeline = (config: FlyerConfig): ComputedTimeline => {
  const { fps, durationInSeconds, layers, timeline, mode, minHoldSec } = config;
  const totalFrames = Math.round(durationInSeconds * fps);

  const hasRole = {
    background: layers.some((l) => l.role === 'background'),
    ornament: layers.some((l) => l.role === 'ornament'),
    hero: layers.some((l) => l.role === 'hero'),
    title: layers.some((l) => l.role === 'title'),
    info: layers.some((l) => l.role === 'info'),
  };

  const useBlocksMode =
    mode === 'blocks' || (mode === 'auto' && layers.length === 0);

  // Garante pelo menos minHoldSec (1.5 s) parado no final
  const defaultHoldStart = (timeline.holdOriginal[0] / 100) * totalFrames;
  const holdFrames = Math.max(
    Math.round(minHoldSec * fps),
    totalFrames - Math.round(defaultHoldStart)
  );
  const holdStart = totalFrames - holdFrames;

  // Fase de montagem antes do original parado
  const assemblePct = timeline.assemble[1] - timeline.assemble[0];
  const assembleFrames = Math.max(
    Math.round(0.8 * fps),
    Math.round((assemblePct / 100) * totalFrames)
  );
  const assembleStart = Math.max(0, holdStart - assembleFrames);
  const animWindowFrames = assembleStart;

  if (useBlocksMode) {
    const topEnd = Math.round(animWindowFrames * 0.34);
    const midEnd = Math.round(animWindowFrames * 0.68);
    return {
      totalFrames,
      useBlocksMode: true,
      background: makeRange(0, animWindowFrames),
      ornaments: makeRange(0, 1),
      hero: makeRange(0, 1),
      title: makeRange(0, 1),
      info: makeRange(0, 1),
      assemble: makeRange(assembleStart, holdStart),
      holdOriginal: makeRange(holdStart, totalFrames),
      blocks: {
        top: makeRange(0, topEnd),
        middle: makeRange(topEnd, midEnd),
        bottom: makeRange(midEnd, assembleStart),
      },
      hasRole,
    };
  }

  // Pesos originais das fases de entrada
  const weights = {
    bgOrn:
      hasRole.background || hasRole.ornament
        ? timeline.backgroundAndOrnaments[1] -
          timeline.backgroundAndOrnaments[0]
        : 0,
    hero: hasRole.hero ? timeline.hero[1] - timeline.hero[0] : 0,
    title: hasRole.title ? timeline.title[1] - timeline.title[0] : 0,
    info: hasRole.info ? timeline.info[1] - timeline.info[0] : 0,
  };

  const totalWeight =
    weights.bgOrn + weights.hero + weights.title + weights.info || 1;

  let cursor = 0;
  const alloc = (w: number): PhaseRange => {
    if (w <= 0) {
      return makeRange(cursor, cursor + 1);
    }
    const len = (w / totalWeight) * animWindowFrames;
    const range = makeRange(cursor, cursor + len);
    cursor = range.endFrame;
    return range;
  };

  const bgOrnRange = alloc(weights.bgOrn);
  const heroRange = alloc(weights.hero);
  const titleRange = alloc(weights.title);
  const infoRange = alloc(weights.info);

  // Alinhamento sutil às batidas se houver música
  const beats = config.audio.beatTimesSec;
  const heroStart = hasRole.hero
    ? snapToBeat(heroRange.startFrame, fps, beats)
    : heroRange.startFrame;
  const titleStart = hasRole.title
    ? snapToBeat(titleRange.startFrame, fps, beats)
    : titleRange.startFrame;
  const infoStart = hasRole.info
    ? snapToBeat(infoRange.startFrame, fps, beats)
    : infoRange.startFrame;

  return {
    totalFrames,
    useBlocksMode: false,
    background: bgOrnRange,
    ornaments: bgOrnRange,
    hero: hasRole.hero
      ? makeRange(Math.min(heroStart, heroRange.endFrame - 10), heroRange.endFrame)
      : heroRange,
    title: hasRole.title
      ? makeRange(
          Math.min(titleStart, titleRange.endFrame - 10),
          titleRange.endFrame
        )
      : titleRange,
    info: hasRole.info
      ? makeRange(Math.min(infoStart, infoRange.endFrame - 10), infoRange.endFrame)
      : infoRange,
    assemble: makeRange(assembleStart, holdStart),
    holdOriginal: makeRange(holdStart, totalFrames),
    blocks: {
      top: makeRange(0, 1),
      middle: makeRange(0, 1),
      bottom: makeRange(0, 1),
    },
    hasRole,
  };
};

export const getLayersByRole = (
  layers: FlyerLayer[],
  role: FlyerLayer['role']
): FlyerLayer[] =>
  layers
    .filter((l) => l.role === role)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
