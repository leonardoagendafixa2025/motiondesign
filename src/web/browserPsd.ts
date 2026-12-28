import { readPsd, type Layer } from 'ag-psd';
import type { EnterDirection, FlyerLayer, LayerRole } from '../types';

export interface BrowserPsdResult {
  name: string;
  originalSrc: string;
  flyerAspectRatio: number;
  layers: FlyerLayer[];
}

const guessRole = (
  name: string,
  hasText: boolean,
  w: number,
  h: number,
  W: number,
  H: number
): LayerRole => {
  const n = name.toLowerCase();
  const area = (w * h) / Math.max(1, W * H);

  if (
    n.includes('background') ||
    n.includes('fundo') ||
    n.includes('bg') ||
    n.includes('backdrop')
  ) {
    return 'background';
  }
  if (
    n.includes('title') ||
    n.includes('titulo') ||
    n.includes('título') ||
    n.includes('headline') ||
    n.includes('your text')
  ) {
    return 'title';
  }
  if (
    n.includes('smoke') ||
    n.includes('fumaca') ||
    n.includes('fumaça') ||
    n.includes('light') ||
    n.includes('luz') ||
    n.includes('spotlight') ||
    n.includes('arena') ||
    n.includes('ring') ||
    n.includes('shadow') ||
    n.includes('sombra') ||
    n.includes('ellipse')
  ) {
    return 'ornament';
  }
  if (
    n.includes('logo') ||
    n.includes('icon') ||
    n.includes('date') ||
    n.includes('data') ||
    n.includes('time') ||
    n.includes('hora') ||
    n.includes('price') ||
    n.includes('preco') ||
    n.includes('preço') ||
    n.includes('info') ||
    n.includes('contato') ||
    n.includes('footer') ||
    n.includes('rodape')
  ) {
    return 'info';
  }
  if (hasText) {
    return area > 0.08 || h > H * 0.14 ? 'title' : 'info';
  }
  if (area > 0.16) return 'hero';
  return h < H * 0.12 ? 'info' : 'ornament';
};

const flattenLayers = (children: Layer[] | undefined): Layer[] => {
  if (!children) return [];
  const out: Layer[] = [];
  for (const child of children) {
    if (child.hidden) continue;
    const lname = (child.name || '').toLowerCase();
    if (
      lname.includes('adjustment') ||
      lname.includes('color option') ||
      lname.includes('texture')
    ) {
      continue;
    }
    if (child.children && child.children.length > 0) {
      out.push(...flattenLayers(child.children));
    } else if (child.canvas) {
      out.push(child);
    }
  }
  return out;
};

const canvasToBlobUrl = async (canvas: HTMLCanvasElement): Promise<string> => {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Falha ao converter camada em imagem.'));
        return;
      }
      resolve(URL.createObjectURL(blob));
    }, 'image/png');
  });
};

/**
 * Lê um arquivo .PSD diretamente no navegador (sem enviar para servidor).
 */
export const parsePsdInBrowser = async (
  file: File,
  onProgress?: (msg: string) => void
): Promise<BrowserPsdResult> => {
  onProgress?.('Lendo o arquivo no navegador...');
  const buffer = await file.arrayBuffer();

  const psd = readPsd(buffer, {
    skipLayerImageData: false,
    skipCompositeImageData: false,
    skipThumbnail: true,
  });

  const W = psd.width;
  const H = psd.height;
  const targetW = Math.min(1080, W);
  const scale = targetW / Math.max(1, W);
  const targetH = Math.round(H * scale);

  // Imagem completa (original.png)
  const origCanvas = document.createElement('canvas');
  origCanvas.width = targetW;
  origCanvas.height = targetH;
  const origCtx = origCanvas.getContext('2d')!;
  if (psd.canvas) {
    origCtx.drawImage(psd.canvas, 0, 0, targetW, targetH);
  }

  const rawLayers = flattenLayers(psd.children);
  const layers: FlyerLayer[] = [];

  for (let i = 0; i < rawLayers.length; i++) {
    const lyr = rawLayers[i];
    if (!lyr.canvas) continue;
    const label = (lyr.name || `Parte ${i + 1}`).trim();
    const isWatermark =
      label.toLowerCase().includes('elegantflyer') ||
      label.toLowerCase().includes('watermark');

    // Pula camadas de fumaça/luz com blend screen/overlay que ficam cinzas sozinhas
    if (
      (lyr.blendMode === 'screen' ||
        lyr.blendMode === 'overlay' ||
        lyr.blendMode === 'soft light' ||
        lyr.blendMode === 'vivid light') &&
      !lyr.text
    ) {
      continue;
    }

    onProgress?.(`Separando parte ${i + 1} de ${rawLayers.length}...`);

    const c = document.createElement('canvas');
    c.width = targetW;
    c.height = targetH;
    const ctx = c.getContext('2d')!;
    const left = (lyr.left ?? 0) * scale;
    const top = (lyr.top ?? 0) * scale;
    const lw = lyr.canvas.width * scale;
    const lh = lyr.canvas.height * scale;
    ctx.drawImage(lyr.canvas, left, top, lw, lh);

    // Se psd.canvas não existiu, compõe no original
    if (!psd.canvas && !isWatermark) {
      origCtx.drawImage(lyr.canvas, left, top, lw, lh);
    }

    const src = await canvasToBlobUrl(c);
    const enterFrom: EnterDirection =
      (lyr.top ?? 0) < H * 0.25
        ? 'top'
        : (lyr.bottom ?? 0) > H * 0.75
        ? 'bottom'
        : 'auto';

    layers.push({
      id: `psd_${i}_${Date.now()}`,
      src,
      role: guessRole(
        label,
        Boolean(lyr.text),
        lyr.canvas.width,
        lyr.canvas.height,
        W,
        H
      ),
      label,
      enterFrom,
      order: i,
      zIndex: i + 1,
      visible: !isWatermark,
      isWatermarkHint: isWatermark,
    });
  }

  const originalSrc = await canvasToBlobUrl(origCanvas);

  return {
    name: file.name.replace(/\.psd$/i, ''),
    originalSrc,
    flyerAspectRatio: targetW / Math.max(1, targetH),
    layers,
  };
};
