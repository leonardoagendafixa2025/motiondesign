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
  height: 1350,
  fps: 30,
  durationInSeconds: 12,

  // Flyer completo limpo em public/flyer/original.png
  originalSrc: 'flyer/original.png',

  // Dimensões do PSD (2625x3375 -> 1080x1389)
  flyerAspectRatio: 1080 / 1389,

  mode: 'layers',
  preset: 'impact',

  // Lista de camadas em PNG (os 5 lutadores agora entram um por um!)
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
      id: 'lutador-1',
      src: 'flyer/03a_lutador_1.png',
      role: 'hero',
      label: 'Lutador 1 (topo)',
      enterFrom: 'bottom',
      order: 0,
      zIndex: 4,
    },
    {
      id: 'lutador-2',
      src: 'flyer/03b_lutador_2.png',
      role: 'hero',
      label: 'Lutador 2 (esquerda alta)',
      enterFrom: 'left',
      order: 1,
      zIndex: 5,
    },
    {
      id: 'lutador-3',
      src: 'flyer/03c_lutador_3.png',
      role: 'hero',
      label: 'Lutador 3 (direita)',
      enterFrom: 'right',
      order: 2,
      zIndex: 6,
    },
    {
      id: 'lutador-4',
      src: 'flyer/03d_lutador_4.png',
      role: 'hero',
      label: 'Lutador 4 (esquerda baixa)',
      enterFrom: 'left',
      order: 3,
      zIndex: 7,
    },
    {
      id: 'lutador-5',
      src: 'flyer/03e_lutador_5.png',
      role: 'hero',
      label: 'Lutador 5 (frente central)',
      enterFrom: 'bottom',
      order: 4,
      zIndex: 8,
    },
    {
      id: 'ringue',
      src: 'flyer/03b_arena.png',
      role: 'ornament',
      label: 'Ringue (em primeiro plano)',
      enterFrom: 'bottom',
      order: 1,
      zIndex: 9,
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

  // Motion blur leve durante os movimentos (desligado por padrão para fluidez; ativável no painel)
  motionBlur: {
    enabled: false,
    samples: 2,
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
