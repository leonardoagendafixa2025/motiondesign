import React from 'react';
import { Player } from '@remotion/player';
import {
  ArrowRight,
  Film,
  Layers,
  Music,
  Play,
  Sliders,
  Sparkles,
  Upload,
  Wand2,
  Zap,
  CheckCircle2,
  Download,
} from 'lucide-react';
import { FlyerComposition } from '../FlyerComposition';
import type { FlyerConfig } from '../types';

interface LandingPageProps {
  demoConfig: FlyerConfig;
  onOpenAdmin: () => void;
}

const FEATURES = [
  {
    icon: Layers,
    badge: 'PSD Nativo',
    title: 'Extração Inteligente de PSD',
    description:
      'Envie o arquivo do Photoshop e o sistema separa camadas, identifica título, fundo, lutadores/foto principal e informações automaticamente.',
  },
  {
    icon: Music,
    badge: '122 BPM',
    title: 'Sincronia com a Batida',
    description:
      'Envie uma música em MP3/WAV e as entradas de cada bloco são alinhadas automaticamente às batidas com fade-out suave.',
  },
  {
    icon: Wand2,
    badge: 'Sem Camadas',
    title: 'Modo Blocos Automático',
    description:
      'Só tem o flyer fechado em PNG? O modelo revela topo, meio e rodapé com zoom suave e transições limpas sem redesenhar nada.',
  },
  {
    icon: Sliders,
    badge: 'Controle Total',
    title: 'Estúdio Admin em Tempo Real',
    description:
      'Classifique camadas, oculte marcas d’água, mude a ordem e veja cada ajuste instantaneamente no Player Remotion embutido.',
  },
  {
    icon: Sparkles,
    badge: 'Cinema',
    title: 'Motion Blur & Molas Reais',
    description:
      'Nada linear: fundo 115%→100%, título com mola, informações subindo 40 px com 0,1 s entre itens e original parado para leitura.',
  },
  {
    icon: Download,
    badge: '1080×1920',
    title: 'Exportação MP4 Pronta',
    description:
      'Renderização real em H.264 vertical 30 fps para Reels, Stories e TikTok, com fundo desfocado automático se sobrar espaço.',
  },
];

const TIMELINE_STEPS = [
  { pct: '0–12%', label: 'Fundo & Enfeites', desc: 'Zoom lento 115% → 100% e entrada pelas bordas', color: 'from-amber-500 to-orange-500' },
  { pct: '12–28%', label: 'Imagem Principal', desc: 'Sobe e cresce de 90% → 100%', color: 'from-emerald-500 to-teal-500' },
  { pct: '28–45%', label: 'Título em Mola', desc: 'Escala 0% → 110% → 100% com impacto', color: 'from-sky-500 to-indigo-500' },
  { pct: '45–75%', label: 'Informações', desc: 'Sobem 40 px com 0,1 s entre cada item', color: 'from-violet-500 to-purple-500' },
  { pct: '75–88%', label: 'Montagem Final', desc: 'Crossfade suave sem corte seco', color: 'from-pink-500 to-rose-500' },
  { pct: '88–100%', label: 'Flyer Parado', desc: 'Pelo menos 1,5 s nítido para leitura', color: 'from-slate-700 to-slate-900' },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  demoConfig,
  onOpenAdmin,
}) => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Header translúcido */}
      <header className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white shadow-md shadow-emerald-600/20">
              <Film className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <span className="font-extrabold text-slate-900 tracking-tight text-base">
                MotionFlyer
              </span>
              <span className="hidden sm:inline-block ml-1.5 text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                Studio
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
            <a href="#como-funciona" className="hover:text-emerald-700 transition-colors">
              Como funciona
            </a>
            <a href="#recursos" className="hover:text-emerald-700 transition-colors">
              Recursos
            </a>
            <a href="#linha-do-tempo" className="hover:text-emerald-700 transition-colors">
              Linha do tempo
            </a>
          </nav>

          <button
            onClick={onOpenAdmin}
            className="group inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 hover:shadow-emerald-600/40 hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 touch-manipulation"
          >
            <span>Abrir Admin</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </div>
      </header>

      {/* Hero com Player Remotion ao vivo */}
      <section className="relative overflow-hidden py-12 sm:py-16 lg:py-20">
        <div className="pointer-events-none absolute -top-24 -right-24 w-[480px] h-[480px] rounded-full bg-emerald-200/35 blur-3xl" />
        <div className="pointer-events-none absolute top-40 -left-24 w-[420px] h-[420px] rounded-full bg-orange-200/30 blur-3xl" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-6">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-bold shadow-sm">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span>Remotion 4 + Player em Tempo Real</span>
              </span>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.08]">
                Transforme qualquer flyer em{' '}
                <span className="bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
                  vídeo animado
                </span>{' '}
                em segundos.
              </h1>

              <p className="text-slate-600 font-medium text-base sm:text-lg leading-relaxed max-w-2xl">
                Envie seu arquivo <strong>.PSD</strong> ou <strong>PNGs em camadas</strong>,
                sincronize com uma música e assista ao resultado ao vivo antes de exportar
                o MP4 vertical <strong>1080×1920</strong> — sem After Effects.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={onOpenAdmin}
                  className="group inline-flex items-center justify-center gap-2.5 px-6 py-3.5 min-h-[48px] rounded-2xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-extrabold text-sm sm:text-base shadow-lg shadow-emerald-600/25 hover:shadow-emerald-600/40 hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 touch-manipulation"
                >
                  <Zap className="w-4 h-4" />
                  <span>Criar meu vídeo agora</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </button>

                <a
                  href="#recursos"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 min-h-[48px] rounded-2xl bg-white border border-slate-200/80 text-slate-700 font-bold text-sm sm:text-base shadow-sm shadow-slate-200/50 hover:border-emerald-200 hover:text-emerald-700 hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200"
                >
                  <Play className="w-4 h-4" />
                  <span>Ver recursos</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs sm:text-sm font-semibold text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Sem distorcer textos ou logos
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Reels · Stories · TikTok (9:16)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Modelo 100% reutilizável
                </span>
              </div>
            </div>

            {/* Player Remotion real ao vivo */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="relative w-full max-w-[330px] sm:max-w-[360px]">
                <div className="absolute -inset-3 rounded-[36px] bg-gradient-to-br from-emerald-500/20 via-orange-400/15 to-slate-900/10 blur-xl" />
                <div className="relative bg-slate-950 rounded-[32px] p-2.5 shadow-2xl shadow-slate-900/25 ring-1 ring-white/15">
                  <div className="rounded-[24px] overflow-hidden bg-black aspect-[9/16]">
                    <Player
                      component={FlyerComposition}
                      inputProps={{ config: demoConfig }}
                      durationInFrames={Math.round(
                        demoConfig.durationInSeconds * demoConfig.fps
                      )}
                      fps={demoConfig.fps}
                      compositionWidth={demoConfig.width}
                      compositionHeight={demoConfig.height}
                      style={{ width: '100%', height: '100%' }}
                      controls
                      autoPlay
                      loop
                      acknowledgeRemotionLicense
                    />
                  </div>
                  <div className="mt-2.5 px-2 flex items-center justify-between text-[11px] font-semibold text-slate-300">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      Prévia ao vivo · Remotion
                    </span>
                    <span className="text-slate-400">1080×1920 · 30 fps</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="py-12 sm:py-16 lg:py-20 bg-white border-y border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
              Fluxo Simples
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mt-2">
              Do arquivo bruto ao MP4 em 3 passos
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {[
              {
                step: '01',
                icon: Upload,
                title: 'Envie o PSD ou PNGs',
                desc: 'Arraste seu arquivo do Photoshop (.psd) ou as camadas soltas em PNG + música opcional.',
              },
              {
                step: '02',
                icon: Sliders,
                title: 'Ajuste no Admin',
                desc: 'Classifique cada camada, oculte marcas d’água, escolha a direção de entrada e ajuste a duração.',
              },
              {
                step: '03',
                icon: Download,
                title: 'Exporte em MP4',
                desc: 'Confira a animação no player ao vivo e clique em Exportar para baixar o vídeo em 1080×1920.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="bg-slate-50/70 rounded-3xl p-6 sm:p-7 border border-slate-200/70 shadow-sm shadow-slate-200/40"
                >
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                      <Icon className="w-6 h-6 stroke-[2]" />
                    </div>
                    <span className="text-2xl font-black text-slate-300">{item.step}</span>
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900">{item.title}</h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Recursos */}
      <section id="recursos" className="py-12 sm:py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
              Recursos do Estúdio
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mt-2">
              Tudo que um motion designer precisa — no navegador
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="group relative bg-white rounded-3xl p-6 sm:p-7 border border-slate-200/70 shadow-md shadow-slate-200/50 hover:shadow-xl hover:shadow-slate-300/40 hover:-translate-y-1 hover:border-emerald-200 transition-all duration-200 ease-out"
                >
                  <div className="flex items-start justify-between gap-4 mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100/80 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors duration-200">
                      <Icon className="w-6 h-6 stroke-[2]" />
                    </div>
                    <span className="inline-flex items-center text-[11px] font-extrabold uppercase px-2.5 py-1 rounded-full bg-slate-50 text-slate-600 border border-slate-200/60 group-hover:border-emerald-200 group-hover:text-emerald-700 transition-colors">
                      {feat.badge}
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900 group-hover:text-emerald-700 transition-colors">
                    {feat.title}
                  </h3>
                  <p className="text-slate-600 text-sm mt-2 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Linha do tempo */}
      <section id="linha-do-tempo" className="py-12 sm:py-16 bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
              Ritmo Profissional
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-2">
              Linha do tempo inteligente (15 s por padrão)
            </h2>
            <p className="text-slate-400 mt-3 text-sm sm:text-base">
              Se faltar alguma camada no flyer, o tempo dela é redistribuído automaticamente
              entre as cenas ativas.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {TIMELINE_STEPS.map((st) => (
              <div
                key={st.pct}
                className="rounded-2xl p-5 bg-white/5 border border-white/10 hover:bg-white/10 transition-colors"
              >
                <div className={`inline-flex px-3 py-1 rounded-full text-xs font-extrabold text-white bg-gradient-to-r ${st.color}`}>
                  {st.pct}
                </div>
                <h3 className="text-base font-extrabold mt-3">{st.label}</h3>
                <p className="text-sm text-slate-400 mt-1">{st.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 rounded-3xl p-8 bg-gradient-to-r from-emerald-600 to-teal-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 shadow-2xl shadow-emerald-950/40">
            <div>
              <h3 className="text-2xl font-extrabold">Pronto para animar o seu flyer?</h3>
              <p className="text-emerald-100 text-sm sm:text-base mt-1">
                Abra o painel Admin, envie seu .PSD ou PNGs e exporte em MP4.
              </p>
            </div>
            <button
              onClick={onOpenAdmin}
              className="group shrink-0 inline-flex items-center gap-2 px-6 py-3.5 min-h-[48px] rounded-2xl bg-white text-emerald-800 font-extrabold text-sm sm:text-base shadow-lg hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 touch-manipulation"
            >
              <span>Abrir Estúdio Admin</span>
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
          </div>
        </div>
      </section>

      <footer className="py-8 bg-slate-950 text-slate-400 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="flex items-center gap-2 font-semibold">
            <Film className="w-4 h-4 text-emerald-500" />
            <span>MotionFlyer Studio · Construído com Remotion 4</span>
          </div>
          <button
            onClick={onOpenAdmin}
            className="text-emerald-400 hover:text-emerald-300 font-bold transition-colors"
          >
            Acessar Painel Admin →
          </button>
        </div>
      </footer>
    </div>
  );
};
