import type { FlyerConfig } from './types';

/**
 * ARQUIVO ÚNICO DE CONFIGURAÇÃO DO FLYER
 * ---------------------------------------
 * Quando disser "novo flyer", apenas atualize este arquivo após a análise
 * das imagens colocadas em public/flyer/. Não é necessário reescrever o modelo.
 */
export const flyerConfig: FlyerConfig = {
  name: 'Fight Club — Fight Flyer',
  width: 1080,
  height: 1920,
  fps: 30,
  durationInSeconds: 15,

  // Flyer completo limpo em public/flyer/original.png
  originalSrc: 'flyer/original.png',

  // Dimensões do PSD (2625x3375 -> 1080x1389)
  flyerAspectRatio: 1080 / 1389,

  // Usa camadas extraídas do PSD
  mode: 'layers',

  // Lista de camadas em PNG (todas já posicionadas no canvas do flyer)
  layers: [
    {
      id: 'fundo',
      src: 'flyer/01_fundo.png',
      role: 'background',
      label: 'Arena laranja, plateia e sombras',
      zIndex: 1,
    },
    {
      id: 'holofotes',
      src: 'flyer/02_enfeite_holofotes.png',
      role: 'ornament',
      label: 'Holofotes superiores',
      enterFrom: 'top',
      order: 0,
      zIndex: 2,
    },
    {
      id: 'titulo',
      src: 'flyer/04_titulo_principal.png',
      role: 'title',
      label: 'Título 3D "FIGHT"',
      zIndex: 3,
    },
    {
      id: 'lutadores',
      src: 'flyer/03_hero_lutadores.png',
      role: 'hero',
      label: 'Grupo dos 5 lutadores',
      zIndex: 4,
    },
    {
      id: 'ringue',
      src: 'flyer/03b_arena.png',
      role: 'ornament',
      label: 'Ringue (em primeiro plano)',
      enterFrom: 'bottom',
      order: 1,
      zIndex: 5,
    },
    {
      id: 'info-estadio',
      src: 'flyer/05_info_estadio.png',
      role: 'info',
      label: 'CENTRAL STADIUM',
      order: 0,
      zIndex: 10,
    },
    {
      id: 'info-data',
      src: 'flyer/06_info_data.png',
      role: 'info',
      label: '23 OCT + descrição',
      order: 1,
      zIndex: 11,
    },
    {
      id: 'info-hora',
      src: 'flyer/07_info_hora.png',
      role: 'info',
      label: '8 PM + descrição',
      order: 2,
      zIndex: 12,
    },
    {
      id: 'info-lutador1',
      src: 'flyer/08_info_lutador1.png',
      role: 'info',
      label: 'DANIEL + descrição',
      order: 3,
      zIndex: 13,
    },
    {
      id: 'info-lutador2',
      src: 'flyer/09_info_lutador2.png',
      role: 'info',
      label: 'OLIVER + descrição',
      order: 4,
      zIndex: 14,
    },
    {
      id: 'info-apresentacao',
      src: 'flyer/10_info_apresentacao.png',
      role: 'info',
      label: 'FIGHT CLUB PRESENT + elipse',
      order: 5,
      zIndex: 15,
    },
    {
      id: 'info-rodape',
      src: 'flyer/11_info_rodape.png',
      role: 'info',
      label: 'Rodapé + ícones sociais',
      order: 6,
      zIndex: 16,
    },
  ],

  // Linha do tempo padrão (em % da duração total: 15 s = 450 frames)
  timeline: {
    backgroundAndOrnaments: [0, 12],
    hero: [12, 28],
    title: [28, 45],
    info: [45, 75],
    assemble: [75, 88],
    holdOriginal: [88, 100],
  },

  // Música em public/flyer/ (122,4 BPM — entradas alinhadas às batidas)
  audio: {
    src: 'flyer/aurec-dance-music-584839.mp3',
    volume: 0.85,
    startFromSec: 0,
    beatTimesSec: [
      0.05, 0.52, 1.0, 1.47, 1.96, 2.44, 2.91, 3.94, 4.55, 5.17, 5.53, 5.96,
      6.7, 7.27, 7.91, 8.61, 9.33, 9.68, 10.29, 10.63, 11.19, 11.83, 12.31,
      13.07, 13.43, 13.84, 14.59,
    ],
    fadeOutSec: 1.2,
  },

  // Motion blur leve durante os movimentos (desativado no hold final)
  motionBlur: {
    enabled: true,
    samples: 4,
    shutterAngle: 90,
  },

  // Fundo desfocado preenchido quando o flyer não ocupa todo o 1080x1920
  backdropBlurPx: 42,
  backdropDarken: 0.35,

  // Tempo entre itens de informação (0,1 s = 3 frames a 30 fps)
  infoStaggerSec: 0.1,

  // Original parado no final por pelo menos 1,5 s (aqui: 1,8 s)
  minHoldSec: 1.5,
};
