import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  DollarSign,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
  Video,
  Wand2,
} from 'lucide-react';

interface AdminStats {
  summary: {
    totalRevenueReais: number;
    revenueTodayReais: number;
    paidOrdersCount: number;
    pendingOrdersCount: number;
    freeUsedCount: number;
    openCredits: number;
    openWalletReais?: number;
    usersCount: number;
    conversionToSignup: number;
    conversionToPaid: number;
    telegramConfigured: boolean;
    telegramUsersCount?: number;
  };
  series: Array<{ key: string; label: string; tests: number; paid: number }>;
  orders: Array<{
    order_nsu: string;
    amount_cents: number;
    order_type?: string;
    credits_to_add?: number;
    status: string;
    created_at: string;
    paid_at?: string;
  }>;
  users: Array<{
    id: string;
    email: string;
    phone?: string | null;
    created_at: string;
    last_login_at: string;
  }>;
  campaigns: Array<{
    id: string;
    name: string;
    code: string;
    bonus_credits: number;
    active: boolean;
    uses: number;
    created_at: string;
  }>;
  quotas: Array<{
    id: string;
    ip_short: string;
    free_used: boolean;
    paid_credits: number;
    wallet_cents?: number;
    updated_at: string;
  }>;
}

const fmtBRL = (val: number) =>
  `R$ ${val.toFixed(2).replace('.', ',')}`;

const fmtDate = (iso?: string) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
};

const orderTypeLabel = (o: { order_nsu: string; order_type?: string; credits_to_add?: number }) => {
  if (o.order_nsu.startsWith('cupom_')) return 'Cupom';
  if (o.order_type === 'wallet' || o.order_nsu.startsWith('mfw_')) return 'Saldo livre';
  const c = Number(o.credits_to_add) || (o.order_nsu.startsWith('mf10_') ? 10 : o.order_nsu.startsWith('mf5_') ? 5 : 1);
  return c === 1 ? '1 vídeo' : `Pacote ${c}`;
};

const MONTHLY_GOAL = 500;

const CAMPAIGN_TEMPLATES = [
  {
    id: 'sextou',
    label: 'Sextou / Evento',
    name: 'Sextou dos Eventos',
    code: 'SEXTOU1',
    bonus: 1,
    message:
      '🔥 <b>SEXTOU!</b> Seu evento merece um flyer animado que para o feed!\nUse o código <code>SEXTOU1</code> ou crie seu vídeo agora por apenas <b>R$ 3,00</b> no MotionFlyer!',
  },
  {
    id: 'relampago',
    label: 'Oferta 24h',
    name: 'Oferta Relâmpago 24h',
    code: 'HOJE24H',
    bonus: 2,
    message:
      '⚡ <b>OFERTA RELÂMPAGO (24h)!</b>\nSó hoje: crie seu vídeo vertical pronto pro Reels e WhatsApp com os novos efeitos de estúdio. Cupom: <code>HOJE24H</code>!',
  },
  {
    id: 'recuperacao',
    label: 'Quem testou grátis',
    name: 'Volte e anime outro flyer',
    code: 'VOLTA1',
    bonus: 1,
    message:
      '👋 Curtiu seu 1º vídeo grátis no <b>MotionFlyer</b>?\nAgora temos <b>6 overlays em 1 clique</b> (brasas, fumaça, luzes, neon, confete e dourado) + novas músicas de <b>Funk e Dance</b>!',
  },
  {
    id: 'funk',
    label: 'Balada / Funk',
    name: 'Pack Batida / Funk',
    code: 'FUNKVIP',
    bonus: 1,
    message:
      '🎧 <b>CHAMADA PROS DJS E PRODUTORES!</b>\nSuba o flyer da sua festa, escolha o estilo <b>Batida / Funk</b> e uma das 14 faixas de funk da galeria. Fica pronto em segundos!',
  },
  {
    id: 'novidade',
    label: 'Novidade no site',
    name: 'Novos Overlays e Câmera',
    code: 'NOVO1',
    bonus: 1,
    message:
      '✨ <b>NOVIDADE NO MOTIONFLYER!</b>\nAcabamos de liberar movimentos de câmera (<b>Eagle, Shake e Zoom</b>) + efeitos individuais em cada parte do flyer. Teste agora!',
  },
  {
    id: 'loja',
    label: 'Promoção / Loja',
    name: 'Oferta para Lojas',
    code: 'LOJA2',
    bonus: 1,
    message:
      '🛍️ <b>VENDA MAIS COM VÍDEO!</b>\nTransforme o banner da sua promoção em vídeo animado de 12 segundos por só <b>R$ 3,00</b>. Pronto para Instagram e status do WhatsApp!',
  },
];

export const SuperAdminPage: React.FC<{ onBackHome: () => void }> = ({
  onBackHome,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotHint, setShowForgotHint] = useState(false);
  const [authedCreds, setAuthedCreds] = useState<{
    email: string;
    password: string;
  } | null>(() => {
    try {
      const saved = localStorage.getItem('mf_super_creds');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [tab, setTab] = useState<
    'overview' | 'orders' | 'users' | 'campaigns' | 'telegram' | 'quotas'
  >('overview');

  const [campName, setCampName] = useState('');
  const [campCode, setCampCode] = useState('');
  const [campBonus, setCampBonus] = useState(1);
  const [campMessage, setCampMessage] = useState('');
  const [museRoutineCopied, setMuseRoutineCopied] = useState(false);
  const [broadcastMsg, setBroadcastMsg] = useState('');

  const applyTemplate = (tpl: (typeof CAMPAIGN_TEMPLATES)[number]) => {
    setCampName(tpl.name);
    setCampCode(tpl.code);
    setCampBonus(tpl.bonus);
    setCampMessage(tpl.message);
  };

  const handleCopyMuseRoutine = async () => {
    const url = window.location.origin + '/#/super';
    const prompt = `Todo dia às 10h, acesse o painel Super Admin em ${url}, entre na aba "Campanhas", crie 1 campanha nova e criativa (variando entre Eventos/Sextou, Balada/Funk, Ofertas para Lojas, Restaurantes e Novidades do MotionFlyer), escolha um código de cupom inédito, escreva uma mensagem curta e chamativa em português com até 3 linhas convidando o usuário a transformar o flyer em vídeo por R$ 3,00, salve a campanha e dispare no Telegram para os usuários conectados. Me peça confirmação antes do envio final.`;
    try {
      await navigator.clipboard.writeText(prompt);
      setMuseRoutineCopied(true);
      setTimeout(() => setMuseRoutineCopied(false), 2800);
    } catch {
      setError('Não foi possível copiar automaticamente.');
    }
  };

  const authHeaders = (creds: { email: string; password: string }) => ({
    'Content-Type': 'application/json',
    'x-admin-email': creds.email,
    'x-admin-password': creds.password,
  });

  // Busca inicial se já estiver logado (persistência) + atualização em tempo real a cada 5 s
  useEffect(() => {
    if (!authedCreds) return;
    const load = () =>
      fetch('/api/admin-stats', {
        headers: {
          'x-admin-email': authedCreds.email,
          'x-admin-password': authedCreds.password,
        },
      })
        .then((r) => {
          if (r.status === 401) {
            localStorage.removeItem('mf_super_creds');
            setAuthedCreds(null);
            setStats(null);
            return null;
          }
          return r.ok ? r.json() : null;
        })
        .then((data) => {
          if (data?.summary) setStats(data);
        })
        .catch(() => {});
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [authedCreds]);

  const handleLogout = () => {
    try {
      localStorage.removeItem('mf_super_creds');
    } catch {
      // ignore
    }
    setAuthedCreds(null);
    setStats(null);
    setPassword('');
  };

  const fetchStats = async (em: string, pw: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin-stats', {
        headers: {
          'x-admin-email': em.trim(),
          'x-admin-password': pw,
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erro ao carregar dados.');
      setStats(data);
      const creds = { email: em.trim(), password: pw };
      setAuthedCreds(creds);
      try {
        localStorage.setItem('mf_super_creds', JSON.stringify(creds));
      } catch {
        // ignore
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao conectar.');
    } finally {
      setLoading(false);
    }
  };

  const postAction = async (payload: Record<string, unknown>, okMsg?: string) => {
    if (!authedCreds) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch('/api/admin-stats', {
        method: 'POST',
        headers: authHeaders(authedCreds),
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha na operação.');
      if (okMsg) setNotice(okMsg);
      await fetchStats(authedCreds.email, authedCreds.password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro.');
      setLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (!stats) return;
    const rows = [
      ['Email', 'Celular', 'Cadastro', 'Ultimo Acesso'].join(';'),
      ...stats.users.map((u) => [u.email, u.phone || '', fmtDate(u.created_at), fmtDate(u.last_login_at)].join(';')),
    ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cadastros-motionflyer.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!authedCreds || !stats) {
    return (
      <div className="min-h-screen bg-[#060608] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-[32px] p-8 bg-[#0e0e14] border border-white/10 shadow-2xl space-y-6">
          <div className="flex items-center justify-between">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500 to-rose-600 flex items-center justify-center">
              <ShieldCheck className="w-6 h-6 text-white" />
            </div>
            <button
              onClick={onBackHome}
              className="text-xs font-semibold text-zinc-400 hover:text-white inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Voltar
            </button>
          </div>

          <div>
            <h1 className="font-display text-2xl font-bold">Super Admin</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Entre com seu e-mail e senha para acompanhar métricas, vendas, campanhas e Telegram.
            </p>
          </div>

          {error && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs font-medium">
              {error}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchStats(email, password);
            }}
            className="space-y-4"
          >
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="E-mail de administrador"
              className="w-full px-4 py-3 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-orange-400 focus:outline-none"
              required
            />

            <div className="relative">
              <Lock className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Senha de administrador"
                className="w-full pl-10 pr-11 py-3 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-orange-400 focus:outline-none"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ocultar senha' : 'Ver senha'}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex justify-end -mt-2">
              <button
                type="button"
                onClick={() => setShowForgotHint((v) => !v)}
                className="text-xs font-semibold text-orange-400 hover:text-orange-300"
              >
                Esqueci minha senha
              </button>
            </div>

            {showForgotHint && (
              <div className="px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-xs text-zinc-300 leading-relaxed">
                Por segurança, a redefinição de senha de administrador é feita
                diretamente nas configurações do servidor.
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-full bg-gradient-to-r from-orange-500 to-rose-600 font-bold text-sm text-white inline-flex items-center justify-center gap-2 hover:shadow-[0_0_30px_rgba(249,115,22,0.4)] disabled:opacity-60 transition-all"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Entrando...</span>
                </>
              ) : (
                <span>Entrar no painel</span>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const s = stats.summary;
  const maxBar = Math.max(
    1,
    ...stats.series.map((d) => Math.max(d.tests, d.paid))
  );
  const goalPct = Math.min(100, Math.round((s.totalRevenueReais / MONTHLY_GOAL) * 100));

  return (
    <div className="min-h-screen bg-[#060608] text-white">
      <header className="sticky top-0 z-30 h-16 bg-[#060608]/95 sm:bg-[#060608]/85 sm:backdrop-blur-xl border-b border-white/[0.08] px-5 sm:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/favicon.png"
            alt="MotionFlyer"
            className="w-9 h-9 object-contain shrink-0 drop-shadow-[0_0_12px_rgba(168,85,247,0.45)]"
          />
          <div>
            <p className="font-display font-bold text-sm">Super Admin</p>
            <p className="text-[11px] text-zinc-400">
              Central de Vendas · Telegram{' '}
              <span className={s.telegramConfigured ? 'text-emerald-400' : 'text-amber-400'}>
                {s.telegramConfigured ? 'Online' : 'Pendente'}
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-bold">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            Ao vivo
          </span>
          <button
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Site</span>
          </button>
          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/[0.06] hover:bg-rose-500/20 border border-white/10 text-zinc-300 hover:text-rose-300 text-xs font-bold"
            title="Sair"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-5 sm:px-8 py-8 space-y-6">
        {error && (
          <div className="px-4 py-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-sm">
            {error}
          </div>
        )}
        {notice && (
          <div className="px-4 py-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>{notice}</span>
          </div>
        )}

        {/* KPIs Executivos */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {[
            { icon: DollarSign, label: 'Faturamento total', value: fmtBRL(s.totalRevenueReais), sub: `Hoje: ${fmtBRL(s.revenueTodayReais)}`, color: 'text-emerald-400' },
            { icon: CreditCard, label: 'Vendas pagas', value: s.paidOrdersCount, sub: `${s.openCredits} créd. · ${fmtBRL(s.openWalletReais || 0)}`, color: 'text-orange-400' },
            { icon: Clock, label: 'Pendentes', value: s.pendingOrdersCount, sub: 'Aguardando Pix', color: 'text-amber-300' },
            { icon: Video, label: 'Testes grátis', value: s.freeUsedCount, sub: 'Pessoas únicas', color: 'text-sky-400' },
            { icon: Users, label: 'Cadastros', value: s.usersCount, sub: `${s.conversionToSignup}% dos testes`, color: 'text-violet-400' },
            { icon: TrendingUp, label: 'Conversão venda', value: `${s.conversionToPaid}%`, sub: 'Grátis → Pago', color: 'text-rose-400' },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div
                key={k.label}
                className="rounded-3xl p-4 sm:p-5 bg-white/[0.03] border border-white/[0.08] hover:border-white/15 transition-colors"
              >
                <Icon className={`w-5 h-5 ${k.color} mb-2.5`} />
                <p className="text-[11px] text-zinc-400 font-medium">{k.label}</p>
                <p className="font-display text-2xl font-bold mt-0.5">{k.value}</p>
                <p className="text-[10px] text-zinc-500 mt-1">{k.sub}</p>
              </div>
            );
          })}
        </div>

        {/* Navegação de Abas (scroll horizontal limpo no celular) */}
        <div className="flex gap-2 overflow-x-auto pb-1 flex-nowrap sm:flex-wrap thin-scroll -mx-1 px-1">
          {[
            { id: 'overview' as const, icon: BarChart3, label: 'Visão geral' },
            { id: 'orders' as const, icon: CreditCard, label: `Pedidos (${stats.orders.length})` },
            { id: 'users' as const, icon: Users, label: `Cadastros (${stats.users.length})` },
            { id: 'campaigns' as const, icon: Megaphone, label: `Campanhas (${stats.campaigns.length})` },
            { id: 'telegram' as const, icon: Send, label: 'Telegram' },
            { id: 'quotas' as const, icon: ShieldCheck, label: `Acessos (${stats.quotas.length})` },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[42px] rounded-full text-xs font-bold border transition-all ${
                  tab === t.id
                    ? 'bg-orange-500 text-black border-orange-400'
                    : 'bg-white/[0.03] text-zinc-400 border-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Aba: Visão Geral */}
        {tab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Gráfico 7 dias */}
            <div className="lg:col-span-8 rounded-3xl p-6 bg-white/[0.03] border border-white/[0.08] space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold">Últimos 7 dias</h2>
                  <p className="text-xs text-zinc-400">Testes grátis vs. vendas pagas por dia</p>
                </div>
                <div className="flex items-center gap-4 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1.5 text-sky-300">
                    <span className="w-2.5 h-2.5 rounded-sm bg-sky-400" />
                    Testes
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-orange-300">
                    <span className="w-2.5 h-2.5 rounded-sm bg-orange-500" />
                    Vendas
                  </span>
                </div>
              </div>

              <div className="h-52 flex items-end justify-between gap-3 pt-4">
                {stats.series.map((d) => (
                  <div key={d.key} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                    <div className="w-full flex items-end justify-center gap-1.5 h-full">
                      <div
                        className="w-4 sm:w-6 rounded-t-lg bg-gradient-to-t from-sky-600 to-sky-400 transition-all duration-500"
                        style={{ height: `${Math.max(4, (d.tests / maxBar) * 100)}%` }}
                        title={`${d.tests} testes`}
                      />
                      <div
                        className="w-4 sm:w-6 rounded-t-lg bg-gradient-to-t from-orange-600 to-amber-400 transition-all duration-500"
                        style={{ height: `${Math.max(4, (d.paid / maxBar) * 100)}%` }}
                        title={`${d.paid} vendas`}
                      />
                    </div>
                    <span className="text-[10px] font-semibold text-zinc-400">{d.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Meta + Funil */}
            <div className="lg:col-span-4 space-y-5">
              <div className="rounded-3xl p-6 bg-gradient-to-br from-emerald-500/15 to-white/[0.02] border border-emerald-500/25 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-300">Meta mensal</span>
                  <span className="text-xs font-bold text-white">{goalPct}%</span>
                </div>
                <p className="font-display text-2xl font-bold">
                  {fmtBRL(s.totalRevenueReais)}{' '}
                  <span className="text-sm font-medium text-zinc-400">/ {fmtBRL(MONTHLY_GOAL)}</span>
                </p>
                <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300 transition-all duration-700"
                    style={{ width: `${Math.max(3, goalPct)}%` }}
                  />
                </div>
              </div>

              <div className="rounded-3xl p-6 bg-white/[0.03] border border-white/[0.08] space-y-3">
                <h3 className="font-display text-sm font-bold">Funil de conversão</h3>
                {[
                  { label: 'Testes grátis', val: s.freeUsedCount, pct: 100, color: 'bg-sky-400' },
                  { label: 'Criaram conta', val: s.usersCount, pct: s.conversionToSignup, color: 'bg-violet-400' },
                  { label: 'Pedidos pagos', val: s.paidOrdersCount, pct: s.conversionToPaid, color: 'bg-orange-500' },
                ].map((f) => (
                  <div key={f.label} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-300">{f.label}</span>
                      <span className="font-bold text-white">
                        {f.val} ({f.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${f.color}`}
                        style={{ width: `${Math.min(100, Math.max(2, f.pct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Aba: Campanhas (COMPLETA + Automação Diária com Muse) */}
        {tab === 'campaigns' && (
          <div className="space-y-5">
            {/* Bloco especial: Automação Diária com seu Muse (Meta) */}
            <div className="rounded-3xl p-5 sm:p-6 bg-gradient-to-r from-violet-600/15 via-white/[0.03] to-sky-500/15 border border-violet-400/25 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 max-w-2xl">
                <div className="w-11 h-11 rounded-2xl bg-violet-500/20 border border-violet-400/30 flex items-center justify-center text-violet-300 shrink-0">
                  <Wand2 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-base sm:text-lg font-bold text-white">
                    Automação diária com seu Muse (Meta)
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-300/80 mt-0.5 leading-relaxed">
                    Copie a rotina abaixo e cole no seu <strong>Muse</strong>. Ele acessa este painel todo dia, cria uma campanha criativa diferente e dispara no Telegram para seus{' '}
                    <strong>{s.telegramUsersCount ?? 0}</strong> usuário(s) conectado(s).
                  </p>
                </div>
              </div>
              <button
                onClick={handleCopyMuseRoutine}
                aria-label="Copiar rotina diária de campanhas para o Meta Muse"
                className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-white text-black hover:bg-violet-200 font-bold text-xs sm:text-sm transition-all active:scale-[0.98]"
              >
                {museRoutineCopied ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Rotina copiada!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Copiar rotina diária pro Muse</span>
                  </>
                )}
              </button>
            </div>

            {/* Modelos prontos em 1 clique */}
            <div className="rounded-3xl p-5 bg-white/[0.03] border border-white/[0.08] space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-orange-400" />
                <h3 className="font-display text-sm font-bold text-white">
                  Modelos prontos em 1 clique
                </h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {CAMPAIGN_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="px-3.5 py-2 rounded-full bg-white/[0.04] hover:bg-orange-500 hover:text-black border border-white/10 hover:border-orange-400 text-xs font-bold text-zinc-200 transition-all"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Criador + Disparo Telegram */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  postAction(
                    { action: 'create_campaign', name: campName, code: campCode, bonus_credits: campBonus },
                    'Campanha salva com sucesso!'
                  );
                }}
                className="lg:col-span-5 rounded-3xl p-6 bg-white/[0.03] border border-white/[0.08] space-y-4 h-fit"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold">Criar campanha</h2>
                  <span className="text-[11px] font-bold text-sky-400">
                    {s.telegramUsersCount ?? 0} no Telegram
                  </span>
                </div>

                <input
                  type="text"
                  required
                  aria-label="Nome da campanha"
                  value={campName}
                  onChange={(e) => setCampName(e.target.value)}
                  placeholder="Nome (ex.: Sextou dos Eventos)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-orange-400 focus:outline-none"
                />

                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    aria-label="Código do cupom da campanha"
                    value={campCode}
                    onChange={(e) => setCampCode(e.target.value.toUpperCase())}
                    placeholder="CUPOM"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm font-mono text-white placeholder:text-zinc-500 focus:border-orange-400 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    max={20}
                    aria-label="Créditos bônus"
                    value={campBonus}
                    onChange={(e) => setCampBonus(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white focus:border-orange-400 focus:outline-none"
                    title="Créditos bônus"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-400">
                    Mensagem para o Telegram
                  </label>
                  <textarea
                    rows={4}
                    aria-label="Mensagem da campanha para o Telegram"
                    value={campMessage}
                    onChange={(e) => setCampMessage(e.target.value)}
                    placeholder="Escreva a mensagem ou clique em um modelo pronto acima..."
                    className="w-full p-3.5 rounded-2xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none resize-none"
                  />
                </div>

                {/* Preview estilo bolha do Telegram */}
                {campMessage.trim() && (
                  <div className="rounded-2xl p-3.5 bg-[#182533] border border-sky-400/20 text-xs text-zinc-100 leading-relaxed space-y-1">
                    <span className="text-[10px] font-bold text-sky-400 uppercase tracking-wider">
                      Prévia no Telegram
                    </span>
                    <p
                      className="whitespace-pre-line"
                      dangerouslySetInnerHTML={{ __html: campMessage }}
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="submit"
                    disabled={loading}
                    aria-label="Salvar campanha"
                    className="py-3 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/10 font-bold text-xs text-white inline-flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    Salvar campanha
                  </button>
                  <button
                    type="button"
                    disabled={loading || !s.telegramConfigured || !campMessage.trim()}
                    aria-label="Disparar campanha no Telegram dos usuários"
                    onClick={() =>
                      postAction(
                        { action: 'send_telegram_broadcast', message: campMessage },
                        'Campanha disparada no Telegram dos usuários!'
                      )
                    }
                    className="py-3 rounded-full bg-gradient-to-r from-orange-500 to-rose-600 hover:shadow-[0_0_24px_rgba(249,115,22,0.45)] disabled:opacity-40 font-bold text-xs text-white inline-flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Disparar Telegram
                  </button>
                </div>
              </form>

              {/* Lista de campanhas salvas */}
              <div className="lg:col-span-7 rounded-3xl bg-white/[0.03] border border-white/[0.08] overflow-hidden h-fit">
                <div className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-white">
                    Campanhas salvas ({stats.campaigns.length})
                  </h3>
                  <span className="text-[11px] text-zinc-500">
                    Clique em enviar para reenviar no Telegram
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-white/[0.08] text-xs text-zinc-400 uppercase">
                      <tr>
                        <th className="px-5 py-3">Campanha</th>
                        <th className="px-5 py-3">Cupom</th>
                        <th className="px-5 py-3">Bônus</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.05]">
                      {stats.campaigns.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-5 py-10 text-center text-zinc-500 text-xs">
                            Escolha um modelo pronto acima para criar sua 1ª campanha em segundos!
                          </td>
                        </tr>
                      ) : (
                        stats.campaigns.map((c) => (
                          <tr key={c.id} className="hover:bg-white/[0.02]">
                            <td className="px-5 py-3.5 font-semibold text-white">
                              {c.name}
                            </td>
                            <td className="px-5 py-3.5 font-mono text-xs text-orange-300">
                              {c.code}
                            </td>
                            <td className="px-5 py-3.5 text-xs">
                              +{c.bonus_credits} vídeo(s)
                            </td>
                            <td className="px-5 py-3.5">
                              <button
                                onClick={() =>
                                  postAction({
                                    action: 'toggle_campaign',
                                    id: c.id,
                                    active: !c.active,
                                  })
                                }
                                className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                  c.active
                                    ? 'bg-emerald-500/20 text-emerald-300'
                                    : 'bg-white/10 text-zinc-400'
                                }`}
                              >
                                {c.active ? 'Ativa' : 'Pausada'}
                              </button>
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() =>
                                    postAction(
                                      {
                                        action: 'send_telegram_broadcast',
                                        message: `🔥 <b>${c.name}</b>\nUse o cupom <code>${c.code}</code> e aproveite <b>+${c.bonus_credits} vídeo(s)</b> no MotionFlyer!`,
                                      },
                                      `Campanha "${c.name}" enviada no Telegram!`
                                    )
                                  }
                                  disabled={!s.telegramConfigured}
                                  className="p-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/30 disabled:opacity-30 text-sky-300"
                                  title="Enviar esta campanha no Telegram"
                                >
                                  <Send className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() =>
                                    postAction(
                                      { action: 'delete_campaign', id: c.id },
                                      'Campanha removida.'
                                    )
                                  }
                                  className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
                                  title="Excluir campanha"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Aba: Telegram */}
        {tab === 'telegram' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 rounded-3xl p-6 bg-white/[0.03] border border-white/[0.08] space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-400">
                    <Send className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold">Seu Telegram (Admin)</h2>
                    <p className="text-xs text-zinc-400">
                      {s.telegramUsersCount ?? 0} usuário(s) conectado(s)
                    </p>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    s.telegramConfigured
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {s.telegramConfigured ? 'Conectado' : 'Configurar'}
                </span>
              </div>

              <button
                onClick={() => postAction({ action: 'test_telegram' }, 'Mensagem de teste enviada para o seu Telegram!')}
                disabled={loading || !s.telegramConfigured}
                className="w-full py-3 rounded-full bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-black font-bold text-sm inline-flex items-center justify-center gap-2 transition-all"
              >
                <Send className="w-4 h-4" />
                Enviar alerta de teste para mim
              </button>

              <button
                onClick={() => postAction({ action: 'setup_telegram_webhook' }, 'Conexão automática dos usuários ativada no Telegram!')}
                disabled={loading || !s.telegramConfigured}
                className="w-full py-3 rounded-full bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 disabled:opacity-40 text-white font-bold text-xs inline-flex items-center justify-center gap-2 transition-all"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                Ativar conexão dos usuários (1 clique)
              </button>
            </div>

            <div className="lg:col-span-7 rounded-3xl p-6 bg-white/[0.03] border border-white/[0.08] space-y-4">
              <div>
                <h2 className="font-display text-lg font-bold">Disparar campanha para usuários</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Envia direto no Telegram de todos os clientes conectados ({s.telegramUsersCount ?? 0}).
                </p>
              </div>
              <textarea
                rows={4}
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                placeholder="Ex.: 🔥 Promoção relâmpago! Use o cupom PROMO1 hoje e ganhe +1 vídeo grátis no MotionFlyer!"
                className="w-full p-4 rounded-2xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none resize-none"
              />
              <button
                onClick={async () => {
                  if (!broadcastMsg.trim()) return;
                  await postAction(
                    { action: 'send_telegram_broadcast', message: broadcastMsg },
                    'Campanha disparada no Telegram dos usuários!'
                  );
                  setBroadcastMsg('');
                }}
                disabled={loading || !s.telegramConfigured || !broadcastMsg.trim()}
                className="w-full py-3.5 rounded-full bg-gradient-to-r from-orange-500 to-rose-600 hover:shadow-[0_0_30px_rgba(249,115,22,0.4)] disabled:opacity-40 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-all"
              >
                <Megaphone className="w-4 h-4" />
                Enviar campanha agora ({s.telegramUsersCount ?? 0} usuário(s))
              </button>
            </div>
          </div>
        )}

        {/* Aba: Pedidos */}
        {tab === 'orders' && (
          <div className="rounded-3xl bg-white/[0.03] border border-white/[0.08] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs text-zinc-400 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">Pedido</th>
                    <th className="px-5 py-3.5">Tipo</th>
                    <th className="px-5 py-3.5">Valor</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {stats.orders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-zinc-500">
                        Nenhum pedido ainda.
                      </td>
                    </tr>
                  ) : (
                    stats.orders.map((o) => (
                      <tr key={o.order_nsu} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5 font-mono text-xs text-zinc-300">{o.order_nsu}</td>
                        <td className="px-5 py-3.5">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/[0.06] text-zinc-200 border border-white/10">
                            {orderTypeLabel(o)}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-bold">{fmtBRL((Number(o.amount_cents) || 0) / 100)}</td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              o.status === 'paid'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {o.status === 'paid' ? 'Pago' : 'Pendente'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-zinc-400 text-xs">{fmtDate(o.created_at)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Aba: Cadastros */}
        {tab === 'users' && (
          <div className="space-y-3">
            <div className="flex justify-end">
              <button
                onClick={handleExportCsv}
                disabled={stats.users.length === 0}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                Exportar CSV
              </button>
            </div>
            <div className="rounded-3xl bg-white/[0.03] border border-white/[0.08] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-white/[0.08] text-xs text-zinc-400 uppercase">
                    <tr>
                      <th className="px-5 py-3.5">E-mail</th>
                      <th className="px-5 py-3.5">Celular</th>
                      <th className="px-5 py-3.5">Cadastro</th>
                      <th className="px-5 py-3.5">Último acesso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {stats.users.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-zinc-500">
                          Nenhum cadastro ainda.
                        </td>
                      </tr>
                    ) : (
                      stats.users.map((u) => (
                        <tr key={u.id} className="hover:bg-white/[0.02]">
                          <td className="px-5 py-3.5 font-semibold text-white">{u.email}</td>
                          <td className="px-5 py-3.5 text-zinc-300 text-xs">{u.phone || '—'}</td>
                          <td className="px-5 py-3.5 text-zinc-400 text-xs">{fmtDate(u.created_at)}</td>
                          <td className="px-5 py-3.5 text-zinc-400 text-xs">{fmtDate(u.last_login_at)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Aba: Acessos / IPs */}
        {tab === 'quotas' && (
          <div className="rounded-3xl bg-white/[0.03] border border-white/[0.08] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs text-zinc-400 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">ID (IP hash)</th>
                    <th className="px-5 py-3.5">Teste grátis</th>
                    <th className="px-5 py-3.5">Créditos</th>
                    <th className="px-5 py-3.5">Saldo</th>
                    <th className="px-5 py-3.5">Atualizado</th>
                    <th className="px-5 py-3.5">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {stats.quotas.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-zinc-500">
                        Nenhum acesso registrado ainda.
                      </td>
                    </tr>
                  ) : (
                    stats.quotas.map((q) => (
                      <tr key={q.id} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5 font-mono text-xs text-zinc-300">{q.ip_short}…</td>
                        <td className="px-5 py-3.5 text-xs font-bold">
                          {q.free_used ? (
                            <span className="text-rose-300">Usado</span>
                          ) : (
                            <span className="text-emerald-300">Disponível</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 font-bold">{q.paid_credits}</td>
                        <td className="px-5 py-3.5 font-bold text-emerald-300">{fmtBRL((Number(q.wallet_cents) || 0) / 100)}</td>
                        <td className="px-5 py-3.5 text-zinc-400 text-xs">{fmtDate(q.updated_at)}</td>
                        <td className="px-5 py-3.5">
                          <button
                            onClick={() => postAction({ action: 'grant_credit', quotaId: q.id }, '+1 crédito liberado!')}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-orange-500/20 hover:bg-orange-500 text-orange-300 hover:text-black text-xs font-bold transition-all"
                          >
                            <Plus className="w-3 h-3" />
                            1 crédito
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
