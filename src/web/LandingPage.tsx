import React, { useEffect, useRef, useState } from 'react';
import { Player } from '@remotion/player';
import {
  ArrowRight,
  Flame,
  Music,
  Play,
  Sparkles,
  Upload,
  Wand2,
  Download,
  Eye,
  Volume2,
  Smartphone,
} from 'lucide-react';
import { FlyerComposition } from '../FlyerComposition';
import type { FlyerConfig } from '../types';

interface LandingPageProps {
  demoConfig: FlyerConfig;
  onOpenAdmin: () => void;
}

const RevealSection: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.12 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`transition-all duration-1000 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        visible
          ? 'opacity-100 translate-y-0 blur-0'
          : 'opacity-0 translate-y-10 blur-sm'
      } ${className}`}
    >
      {children}
    </div>
  );
};

const MARQUEE_ITEMS = [
  'SEU FLYER VIRA VÍDEO',
  'PRONTO PRO INSTAGRAM',
  'PRONTO PRO TIKTOK',
  'COM A SUA MÚSICA',
  'SEM PERDER A QUALIDADE',
  'SEM COMPLICAÇÃO',
  'RESULTADO DE ESTÚDIO',
];

const MOMENTS = [
  {
    num: '01',
    title: 'O clima entra primeiro',
    text: 'O fundo ganha movimento e prepara o olho de quem está rolando o feed.',
    glow: 'from-orange-500/25 to-amber-500/5',
  },
  {
    num: '02',
    title: 'O destaque pula na tela',
    text: 'A foto principal e o título entram no ritmo certo para prender a atenção.',
    glow: 'from-rose-500/25 to-orange-500/5',
  },
  {
    num: '03',
    title: 'Tudo claro para ler',
    text: 'Data, hora e informações aparecem em sequência e param nítidas no final.',
    glow: 'from-amber-400/25 to-yellow-500/5',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  demoConfig,
  onOpenAdmin,
}) => {
  const [mouse, setMouse] = useState({ x: 50, y: 28 });

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setMouse({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  };

  return (
    <div
      onMouseMove={handleMouseMove}
      className="relative min-h-screen bg-[#060608] text-white overflow-x-hidden"
    >
      {/* Luz que segue o mouse discretamente */}
      <div
        className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-500"
        style={{
          background: `radial-gradient(620px circle at ${mouse.x}% ${mouse.y}%, rgba(249, 115, 22, 0.11), transparent 60%)`,
        }}
      />

      {/* Auroras em movimento */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="orb-a absolute -top-32 -left-24 w-[520px] h-[520px] rounded-full bg-orange-600/20 blur-[130px]" />
        <div className="orb-b absolute top-[35%] -right-32 w-[560px] h-[560px] rounded-full bg-rose-600/15 blur-[140px]" />
        <div className="orb-c absolute -bottom-32 left-[30%] w-[480px] h-[480px] rounded-full bg-amber-500/10 blur-[130px]" />
        <div className="cinema-grain absolute inset-0 opacity-60" />
      </div>

      {/* Topo translúcido */}
      <header className="sticky top-0 z-40 bg-[#060608]/70 backdrop-blur-xl border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-rose-600 flex items-center justify-center shadow-[0_0_24px_rgba(249,115,22,0.45)]">
              <Flame className="w-5 h-5 text-white stroke-[2.2]" />
            </div>
            <span className="font-display font-bold text-lg tracking-tight text-white">
              MotionFlyer
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-zinc-400">
            <a href="#como-funciona" className="hover:text-white transition-colors">
              Como funciona
            </a>
            <a href="#por-que" className="hover:text-white transition-colors">
              Diferenciais
            </a>
            <a href="#ritmo" className="hover:text-white transition-colors">
              O ritmo
            </a>
          </nav>

          <button
            onClick={onOpenAdmin}
            className="group inline-flex items-center gap-2 px-5 py-2.5 min-h-[42px] rounded-full bg-white text-black font-bold text-sm hover:bg-orange-400 hover:text-black transition-all duration-200 active:scale-[0.97] shadow-[0_0_30px_rgba(255,255,255,0.12)]"
          >
            <span>Criar vídeo</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </div>
      </header>

      {/* HERO */}
      <section className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 pt-12 pb-20 lg:pt-20 lg:pb-28">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-7">
            <div className="reveal-1 inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/[0.05] border border-white/[0.1] backdrop-blur-md text-xs font-semibold text-zinc-200">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-80" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500" />
              </span>
              <span>Artes paradas viram vídeos que param o feed</span>
            </div>

            <h1 className="reveal-2 font-display text-5xl sm:text-6xl lg:text-[72px] font-bold tracking-[-0.035em] leading-[1.02]">
              Seu flyer{' '}
              <span className="bg-gradient-to-r from-orange-400 via-amber-300 to-rose-500 bg-clip-text text-transparent">
                em movimento
              </span>
              <br />
              em poucos cliques.
            </h1>

            <p className="reveal-3 text-zinc-400 text-lg sm:text-xl leading-relaxed max-w-xl font-normal">
              Solta a arte do seu evento, escolhe uma música e assiste ela ganhar
              vida na hora — do jeitinho que você criou, pronta para postar.
            </p>

            <div className="reveal-4 flex flex-wrap items-center gap-4 pt-2">
              <button
                onClick={onOpenAdmin}
                className="group relative inline-flex items-center justify-center gap-2.5 px-8 py-4 min-h-[54px] rounded-full bg-gradient-to-r from-orange-500 via-orange-500 to-rose-600 text-white font-bold text-base shadow-[0_0_45px_rgba(249,115,22,0.45)] hover:shadow-[0_0_65px_rgba(249,115,22,0.7)] hover:-translate-y-0.5 active:scale-[0.97] transition-all duration-200"
              >
                <Sparkles className="w-5 h-5 transition-transform duration-300 group-hover:rotate-12" />
                <span>Começar agora</span>
                <ArrowRight className="w-5 h-5 transition-transform duration-200 group-hover:translate-x-1" />
              </button>

              <a
                href="#como-funciona"
                className="inline-flex items-center justify-center gap-2 px-7 py-4 min-h-[54px] rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.12] text-zinc-200 font-semibold text-base transition-all duration-200"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Ver como funciona</span>
              </a>
            </div>
          </div>

          {/* Celular flutuante com borda luminosa girando e vídeo real */}
          <div className="lg:col-span-5 flex justify-center reveal-3">
            <div className="relative float-slow w-full max-w-[325px] sm:max-w-[355px]">
              {/* Selo flutuante 1 */}
              <div className="hidden sm:flex float-badge-1 absolute -left-14 top-20 z-20 items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#111116]/90 backdrop-blur-xl border border-white/15 shadow-2xl">
                <Volume2 className="w-4 h-4 text-orange-400" />
                <span className="text-xs font-semibold text-white">No ritmo da música</span>
              </div>

              {/* Selo flutuante 2 */}
              <div className="hidden sm:flex float-badge-2 absolute -right-12 bottom-28 z-20 items-center gap-2 px-3.5 py-2 rounded-2xl bg-[#111116]/90 backdrop-blur-xl border border-white/15 shadow-2xl">
                <Smartphone className="w-4 h-4 text-rose-400" />
                <span className="text-xs font-semibold text-white">Pronto pro Reels</span>
              </div>

              {/* Moldura com luz girando */}
              <div className="relative rounded-[38px] p-[2px] overflow-hidden shadow-[0_30px_90px_rgba(249,115,22,0.28)]">
                <div
                  className="glow-ring absolute -inset-[45%]"
                  style={{
                    background:
                      'conic-gradient(from 0deg, transparent 0%, #f97316 25%, #fbbf24 40%, #f43f5e 55%, transparent 72%)',
                  }}
                />
                <div className="relative rounded-[36px] bg-[#0a0a0e] p-2.5">
                  <div
                    className="rounded-[28px] overflow-hidden bg-black"
                    style={{
                      aspectRatio: `${demoConfig.width} / ${demoConfig.height}`,
                    }}
                  >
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
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Faixa infinita animada */}
      <div className="relative z-10 border-y border-white/[0.07] bg-white/[0.02] py-4 overflow-hidden">
        <div className="marquee-track">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-6 px-6 font-display text-sm sm:text-base font-bold tracking-[0.14em] text-zinc-400 whitespace-nowrap"
            >
              <span>{item}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
            </span>
          ))}
        </div>
      </div>

      {/* Como funciona */}
      <section id="como-funciona" className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 py-20 lg:py-28">
        <RevealSection>
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
              Simples de verdade
            </span>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight mt-3">
              Três passos e tá pronto para postar
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                icon: Upload,
                step: '01',
                title: 'Envie sua arte',
                desc: 'Pode ser o arquivo do Photoshop ou as imagens separadas. Se só tiver uma foto fechada, funciona também.',
              },
              {
                icon: Music,
                step: '02',
                title: 'Escolha a música',
                desc: 'Jogue o som que combina com o evento. As entradas acompanham o embalo automaticamente.',
              },
              {
                icon: Download,
                step: '03',
                title: 'Baixe o vídeo',
                desc: 'Veja tudo acontecendo na hora e baixe o vídeo vertical pronto para subir nas suas redes.',
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.step}
                  className="group relative rounded-3xl p-8 bg-white/[0.03] border border-white/[0.08] backdrop-blur-xl hover:bg-white/[0.055] hover:border-orange-500/40 hover:-translate-y-1.5 transition-all duration-300"
                >
                  <div className="flex items-center justify-between mb-6">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-500/20 to-rose-500/20 border border-orange-400/25 flex items-center justify-center text-orange-400 group-hover:scale-110 transition-transform duration-300">
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="font-display text-3xl font-bold text-white/10 group-hover:text-orange-400/40 transition-colors">
                      {card.step}
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-bold text-white">
                    {card.title}
                  </h3>
                  <p className="text-zinc-400 text-sm sm:text-base mt-2.5 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </RevealSection>
      </section>

      {/* Diferenciais */}
      <section id="por-que" className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 pb-20 lg:pb-28">
        <RevealSection>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              {
                icon: Eye,
                title: 'Respeita sua arte',
                desc: 'Nada de trocar fonte, cor, logo ou rosto. O vídeo sai fiel ao flyer que você aprovou.',
              },
              {
                icon: Wand2,
                title: 'Organização sem esforço',
                desc: 'Ative, esconda ou troque a ordem de cada parte com um clique e veja na hora.',
              },
              {
                icon: Smartphone,
                title: 'Enquadramento perfeito',
                desc: 'Nunca corta seu flyer. Se sobrar espaço na tela, preenche com o próprio fundo desfocado.',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-3xl p-7 bg-gradient-to-b from-white/[0.05] to-transparent border border-white/[0.08] hover:border-white/20 transition-all duration-300"
                >
                  <Icon className="w-6 h-6 text-orange-400 mb-4" />
                  <h3 className="font-display text-lg font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="text-zinc-400 text-sm mt-2 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </RevealSection>
      </section>

      {/* O ritmo da animação */}
      <section id="ritmo" className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 pb-24 lg:pb-32">
        <RevealSection>
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
              Movimento que prende
            </span>
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight mt-3">
              Cada detalhe entra na hora certa
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {MOMENTS.map((m) => (
              <div
                key={m.num}
                className={`rounded-3xl p-8 bg-gradient-to-br ${m.glow} border border-white/[0.1] backdrop-blur-xl`}
              >
                <span className="font-display text-sm font-bold text-orange-300 tracking-widest">
                  PARTE {m.num}
                </span>
                <h3 className="font-display text-2xl font-bold text-white mt-3">
                  {m.title}
                </h3>
                <p className="text-zinc-300/80 text-sm sm:text-base mt-3 leading-relaxed">
                  {m.text}
                </p>
              </div>
            ))}
          </div>

          {/* CTA Final */}
          <div className="relative mt-20 rounded-[36px] p-10 sm:p-14 overflow-hidden border border-orange-500/30 bg-gradient-to-br from-orange-600/20 via-[#120b08] to-rose-600/20 text-center">
            <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[500px] h-[250px] bg-orange-500/30 blur-[100px] rounded-full" />
            <div className="relative space-y-5 max-w-2xl mx-auto">
              <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight">
                Chega de postar flyer parado.
              </h2>
              <p className="text-zinc-300 text-base sm:text-lg">
                Abra o painel, suba sua arte e veja o resultado ao vivo agora mesmo.
              </p>
              <div className="pt-3">
                <button
                  onClick={onOpenAdmin}
                  className="group inline-flex items-center gap-2.5 px-9 py-4 min-h-[56px] rounded-full bg-white text-black font-bold text-base hover:bg-orange-400 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.97] shadow-[0_0_50px_rgba(255,255,255,0.2)]"
                >
                  <span>Abrir o criador</span>
                  <ArrowRight className="w-5 h-5 transition-transform duration-200 group-hover:translate-x-1" />
                </button>
              </div>
            </div>
          </div>
        </RevealSection>
      </section>

      <footer className="relative z-10 border-t border-white/[0.06] py-8 px-5 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs sm:text-sm text-zinc-500">
          <div className="flex items-center gap-2 font-semibold text-zinc-400">
            <Flame className="w-4 h-4 text-orange-500" />
            <span>MotionFlyer</span>
          </div>
          <button
            onClick={onOpenAdmin}
            className="text-zinc-300 hover:text-orange-400 font-semibold transition-colors"
          >
            Entrar no painel →
          </button>
        </div>
      </footer>
    </div>
  );
};
