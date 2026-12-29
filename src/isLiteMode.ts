/**
 * Detecta celulares e tablets (iOS / Android) para ativar o modo leve,
 * desligando efeitos pesados de GPU (CameraMotionBlur, blur por camada,
 * sombras em partículas e mix-blend-mode contínuo) que travam ou fecham a aba.
 */
export const isMobileLiteMode = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isMobileUA = /iPhone|iPad|iPod|Android|Mobile/i.test(ua);
    const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    const smallViewport = window.innerWidth < 820;
    return isMobileUA || (coarse && smallViewport);
  } catch {
    return false;
  }
};
