# Modelo Reutilizável de Flyer Animado (Remotion)

Transforma qualquer flyer em vídeo vertical **1080×1920, 30 fps** (15 s por padrão), sem After Effects.

## Como usar

1. Coloque os arquivos dentro de `public/flyer/`:
   - `original.png` (**obrigatório**): o flyer completo.
   - Camadas soltas em PNG com quaisquer nomes (**opcionais**).
   - Uma música em MP3/WAV/M4A (**opcional**).
2. Peça a análise (ou diga **"novo flyer"** quando trocar os arquivos).
3. Após aprovar a lista de camadas e o roteiro com os tempos, apenas o arquivo `src/flyer.config.ts` é atualizado — o modelo não precisa ser reescrito.

## Comandos

- `npm run dev` — abre o Remotion Studio (prévia interativa)
- `npm run build` — exporta o vídeo em `out/flyer-animado.mp4`
- `npm run typecheck` — verifica erros de TypeScript
- `npm run still` — gera um quadro estático para conferência

## Estrutura

- `src/flyer.config.ts` — **arquivo único de configuração** (duração, tempos, música, camadas, motion blur).
- `src/timeline.ts` — cálculo automático da linha do tempo, redistribuição de fases vazias e alinhamento às batidas.
- `src/FlyerComposition.tsx` — composição principal (fundo desfocado, camadas com motion blur leve, transição suave para o `original.png` parado).
- `src/components/LayerRenderer.tsx` — animações por tipo (`background`, `ornament`, `hero`, `title`, `info`).
- `src/components/BlocksReveal.tsx` — modo sem camadas (revela `original.png` por blocos: topo, meio, rodapé).
- `src/components/BlurredBackdrop.tsx` — preenchimento com o próprio flyer desfocado quando sobra espaço.
