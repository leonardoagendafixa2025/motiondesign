import { readPsd, type Layer } from 'ag-psd';
import type { EnterDirection, FlyerLayer, LayerRole } from '../types';
import { isMobileLiteMode } from '../isLiteMode';

export interface BrowserPsdResult {
  name: string;
  originalSrc: string;
  flyerAspectRatio: number;
  layers: FlyerLayer[];
  /** Aviso amigável quando o PSD contém vários posts/artes empilhadas */
  notice?: string;
}

const MAX_BROWSER_LAYERS = 24;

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
    n.includes('ellipse') ||
    n.includes('design') ||
    n.includes('shape')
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
    n.includes('rodape') ||
    n.includes('web') ||
    n.includes('site')
  ) {
    return 'info';
  }
  if (hasText) {
    return area > 0.06 || h > H * 0.12 ? 'title' : 'info';
  }
  if (n.includes('place your image') || n.includes('image') || n.includes('foto') || area > 0.22) {
    return 'hero';
  }
  return h < H * 0.12 ? 'info' : 'ornament';
};

const hasFullBgChild = (group: Layer): boolean => {
  if (!group.children) return false;
  return group.children.some((c) => {
    if (c.hidden) return false;
    const cn = (c.name || '').toLowerCase();
    if (cn.includes('background') || cn.includes('fundo') || cn === 'bg') return true;
    if (c.children) return hasFullBgChild(c);
    return false;
  });
};

/**
 * Se o PSD for um pack com várias artes empilhadas (ex.: Post 1..9),
 * seleciona automaticamente apenas a arte visível no topo (Post 1),
 * evitando misturar 100+ camadas de posts diferentes!
 */
const pickActiveRoot = (
  psdChildren: Layer[] | undefined
): { children: Layer[]; notice?: string } => {
  if (!psdChildren) return { children: [] };
  const visibleGroups = psdChildren.filter(
    (c) => !c.hidden && c.children && c.children.length > 0
  );

  // Detecta se existem 2+ grupos top-level que parecem artes independentes (cada um com seu próprio Background)
  const standalonePosts = visibleGroups.filter((g) => {
    const gn = (g.name || '').toLowerCase();
    const looksNamedPost =
      /^(post|story|stories|feed|artboard|prancheta|slide|flyer|card|arte)\b/.test(gn);
    return looksNamedPost || hasFullBgChild(g);
  });

  if (standalonePosts.length >= 2) {
    // No ag-psd/PSD, o último item do array é a camada de CIMA (visível no Photoshop!)
    const topPost = standalonePosts[standalonePosts.length - 1];
    return {
      children: topPost.children || [],
      notice: `Detectamos ${standalonePosts.length} artes dentro desse arquivo — carregamos a principal ("${topPost.name || 'Arte principal'}") para não misturar camadas.`,
    };
  }

  return { children: psdChildren };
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
      lname.includes('texture') ||
      lname.includes('gradient map') ||
      lname === 'gradient'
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
 * Suporta packs multi-post (pega automaticamente a arte principal visível)
 * e limita a 24 partes para manter prévia e export MP4 sempre fluidos.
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
  // Em celulares, 720px reduz o uso de RAM em ~56% e evita travamento/fechamento da aba
  const maxDim = isMobileLiteMode() ? 720 : 1080;
  const targetW = Math.min(maxDim, W);
  const scale = targetW / Math.max(1, W);
  const targetH = Math.round(H * scale);

  const origCanvas = document.createElement('canvas');
  origCanvas.width = targetW;
  origCanvas.height = targetH;
  const origCtx = origCanvas.getContext('2d')!;
  if (psd.canvas) {
    origCtx.drawImage(psd.canvas, 0, 0, targetW, targetH);
  }

  const picked = pickActiveRoot(psd.children);
  let rawLayers = flattenLayers(picked.children).filter((lyr) => {
    if (!lyr.canvas) return false;
    // Ignora blend modes de tela/sobreposição puramente decorativos (sem texto) que ficam opacos/cinzas sozinhos
    if (
      (lyr.blendMode === 'screen' ||
        lyr.blendMode === 'overlay' ||
        lyr.blendMode === 'soft light' ||
        lyr.blendMode === 'vivid light' ||
        lyr.blendMode === 'lighten') &&
      !lyr.text
    ) {
      return false;
    }
    return true;
  });

  let notice = picked.notice;

  // Se ainda sobrarem muitas camadas (> 24), mantém as 24 maiores/mais relevantes em ordem original
  if (rawLayers.length > MAX_BROWSER_LAYERS) {
    const scored = rawLayers.map((l, idx) => ({
      l,
      idx,
      score:
        (l.text ? 10000000 : 0) +
        ((l.canvas?.width || 0) * (l.canvas?.height || 0)) +
        ((l.name || '').toLowerCase().includes('background') ? 20000000 : 0),
    }));
    const keepIdx = new Set(
      scored
        .sort((a, b) => b.score - a.score)
        .slice(0, MAX_BROWSER_LAYERS)
        .map((s) => s.idx)
    );
    const totalBefore = rawLayers.length;
    rawLayers = rawLayers.filter((_, idx) => keepIdx.has(idx));
    notice = notice
      ? `${notice} Mantivemos as ${rawLayers.length} partes principais.`
      : `Esse arquivo tinha ${totalBefore} camadas — otimizamos para as ${rawLayers.length} partes principais para não travar.`;
  }

  const layers: FlyerLayer[] = [];

  for (let i = 0; i < rawLayers.length; i++) {
    const lyr = rawLayers[i];
    if (!lyr.canvas) continue;
    const label = (lyr.name || `Parte ${i + 1}`).trim();
    const isWatermark =
      label.toLowerCase().includes('elegantflyer') ||
      label.toLowerCase().includes('watermark');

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

    if (!psd.canvas && !isWatermark) {
      origCtx.drawImage(lyr.canvas, left, top, lw, lh);
    }

    const src = await canvasToBlobUrl(c);
    // Libera imediatamente a memória de GPU/RAM do canvas temporário
    c.width = 0;
    c.height = 0;
    if (lyr.canvas) {
      lyr.canvas.width = 0;
      lyr.canvas.height = 0;
    }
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
  origCanvas.width = 0;
  origCanvas.height = 0;
  if (psd.canvas) {
    psd.canvas.width = 0;
    psd.canvas.height = 0;
  }

  return {
    name: file.name.replace(/\.psd$/i, ''),
    originalSrc,
    flyerAspectRatio: targetW / Math.max(1, targetH),
    layers,
    notice,
  };
};
