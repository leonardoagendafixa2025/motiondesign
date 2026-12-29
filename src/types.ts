export type LayerRole = 'background' | 'ornament' | 'hero' | 'title' | 'info';

export type AnimationPreset = 'impact' | 'beat' | 'festival' | 'luxury' | 'editorial' | 'clean';

export type OverlayEffect =
  | 'none'
  | 'embers'
  | 'smoke'
  | 'lights'
  | 'gold'
  | 'confetti'
  | 'neon';

export type CameraMode = 'auto' | 'zoom' | 'eagle' | 'shake' | 'static';

export type EnterAnimation =
  | 'auto'
  | 'spring'
  | 'slideUp'
  | 'slideLeft'
  | 'slideRight'
  | 'zoom'
  | 'fade';

export type EnterDirection = 'left' | 'right' | 'top' | 'bottom' | 'auto';

export interface FlyerLayer {
  id: string;
  /** Caminho relativo à pasta public/ (ex.: "flyer/fundo.png") */
  src: string;
  /** Classificação da camada */
  role: LayerRole;
  /** Nome amigável para relatório e roteiro */
  label: string;
  /** Direção de entrada (usado principalmente para enfeites) */
  enterFrom?: EnterDirection;
  /** Ordem de entrada dentro da mesma categoria (ex.: info 0, 1, 2...) */
  order?: number;
  /** Índice opcional de batida em audio.beatTimesSec para alinhar a entrada */
  beatIndex?: number;
  /** Posição opcional em % relativa ao quadro do flyer (padrão: 0, 0, 100, 100) */
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  /** Opacidade final (padrão: 1) */
  opacity?: number;
  /** Ordem de empilhamento z-index opcional */
  zIndex?: number;
  /** Visibilidade da camada no estúdio admin (padrão: true) */
  visible?: boolean;
  /** Aviso opcional quando o extrator detecta possível marca d'água */
  isWatermarkHint?: boolean;
  /** Efeito de entrada individual da camada */
  enterEffect?: EnterAnimation;
}

export interface TimelinePercentages {
  backgroundAndOrnaments: [number, number];
  hero: [number, number];
  title: [number, number];
  info: [number, number];
  assemble: [number, number];
  holdOriginal: [number, number];
}

export interface AudioConfig {
  /** Caminho relativo à pasta public/ (ex.: "flyer/musica.mp3"). Null = sem música. */
  src: string | null;
  volume?: number;
  /** Frame de início do áudio na composição */
  startFromSec?: number;
  /** Instantes das batidas em segundos (para alinhar entradas quando houver música) */
  beatTimesSec?: number[];
  /** Duração de fade-out no final em segundos */
  fadeOutSec?: number;
}

export interface MotionBlurConfig {
  enabled: boolean;
  /** Quantidade de amostras (valores entre 3 e 6 são leves e rápidos) */
  samples: number;
  /** Ângulo do obturador em graus (60-120 = blur leve e natural) */
  shutterAngle: number;
}

export interface FlyerConfig {
  /** Nome do projeto / flyer atual */
  name: string;
  /** Largura e altura de saída (padrão: 1080x1920) */
  width: number;
  height: number;
  /** FPS de saída (padrão: 30) */
  fps: number;
  /** Duração total em segundos (padrão: 15) */
  durationInSeconds: number;
  /** Caminho obrigatório do flyer completo em public/ */
  originalSrc: string;
  /** Razão de aspecto do flyer original (largura / altura), se conhecida. Opcional. */
  flyerAspectRatio?: number;
  /** Modo de animação: 'auto' detecta se há camadas; 'layers' usa camadas; 'blocks' revela o original por blocos */
  mode: 'auto' | 'layers' | 'blocks';
  /** Preset de direção de arte (Impacto, Batida/Funk, Luxo, Clean) */
  preset?: AnimationPreset;
  /** Enquadramento: 'cover' preenche tudo; 'contain' mostra o flyer inteiro sem cortar (fundo escuro limpo, sem blur) */
  fitMode?: 'cover' | 'contain';
  /** Overlay visual pronto em 1 clique */
  overlay?: OverlayEffect;
  /** Movimento de câmera pronto em 1 clique */
  cameraMode?: CameraMode;
  /** Efeitos sonoros curtos nos cortes (whoosh, impacto e pop). Padrão: true */
  sfxEnabled?: boolean;
  /** Lista de camadas em PNG exportadas do flyer */
  layers: FlyerLayer[];
  /** Porcentagens padrão da linha do tempo (0 a 100) */
  timeline: TimelinePercentages;
  /** Configuração de música opcional */
  audio: AudioConfig;
  /** Configuração de motion blur leve */
  motionBlur: MotionBlurConfig;
  /** Intensidade do desfoque do fundo preenchido quando sobra espaço */
  backdropBlurPx: number;
  /** Escurecimento do fundo desfocado (0 a 1) */
  backdropDarken: number;
  /** Intervalo entre itens de informação em segundos (padrão: 0.1 s) */
  infoStaggerSec: number;
  /** Tempo mínimo de texto parado no final em segundos (padrão: 1.5 s) */
  minHoldSec: number;
}
