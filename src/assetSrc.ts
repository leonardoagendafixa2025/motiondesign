import { staticFile } from 'remotion';

/**
 * Resolve o caminho de imagem ou áudio tanto no Remotion CLI (staticFile)
 * quanto no site com uploads locais (http://, https://, blob:, data: ou /).
 */
export const resolveAssetSrc = (src: string): string => {
  if (
    src.startsWith('http://') ||
    src.startsWith('https://') ||
    src.startsWith('blob:') ||
    src.startsWith('data:') ||
    src.startsWith('/')
  ) {
    return src;
  }
  return staticFile(src);
};
