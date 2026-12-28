import React, { useState } from 'react';
import {
  ArrowLeft,
  DollarSign,
  Flame,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Users,
  Video,
  CreditCard,
  Clock,
} from 'lucide-react';

interface AdminStats {
  summary: {
    totalRevenueReais: number;
    paidOrdersCount: number;
    pendingOrdersCount: number;
    freeUsedCount: number;
    openCredits: number;
    usersCount: number;
  };
  orders: Array<{
    order_nsu: string;
    amount_cents: number;
    status: string;
    created_at: string;
    paid_at?: string;
  }>;
  users: Array<{
    id: string;
    email: string;
    created_at: string;
    last_login_at: string;
  }>;
  quotas: Array<{
    id: string;
    ip_short: string;
    free_used: boolean;
    paid_credits: number;
    updated_at: string;
  }>;
}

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

export const SuperAdminPage: React.FC<{ onBackHome: () => void }> = ({
  onBackHome,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authedCreds, setAuthedCreds] = useState<{ email: string; password: string } | null>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'orders' | 'users' | 'quotas'>('orders');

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
      setAuthedCreds({ email: em.trim(), password: pw });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao conectar.');
    } finally {
      setLoading(false);
    }
  };

  const handleGrantCredit = async (quotaId: string) => {
    if (!authedCreds) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin-stats', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-admin-email': authedCreds.email,
          'x-admin-password': authedCreds.password,
        },
        body: JSON.stringify({ action: 'grant_credit', quotaId }),
      });
      if (!res.ok) throw new Error('Falha ao liberar crédito.');
      await fetchStats(authedCreds.email, authedCreds.password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro.');
      setLoading(false);
    }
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
              Digite sua senha de administrador para ver vendas, cadastros e usos.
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
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Senha de administrador"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white placeholder:text-zinc-500 focus:border-orange-400 focus:outline-none"
                required
              />
            </div>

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

  return (
    <div className="min-h-screen bg-[#060608] text-white">
      <header className="sticky top-0 z-30 h-16 bg-[#060608]/85 backdrop-blur-xl border-b border-white/[0.08] px-5 sm:px-8 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-rose-600 flex items-center justify-center">
            <Flame className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="font-display font-bold text-sm">Super Admin</p>
            <p className="text-[11px] text-zinc-400">MotionFlyer · Ao vivo</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => fetchStats(authedCreds.email, authedCreds.password)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Atualizar</span>
          </button>
          <button
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Site</span>
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-5 sm:px-8 py-8 space-y-6">
        {error && (
          <div className="px-4 py-3 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-200 text-sm">
            {error}
          </div>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          {[
            {
              icon: DollarSign,
              label: 'Total faturado',
              value: `R$ ${s.totalRevenueReais.toFixed(2).replace('.', ',')}`,
              accent: 'text-emerald-400',
            },
            {
              icon: CreditCard,
              label: 'Pagos',
              value: s.paidOrdersCount,
              accent: 'text-orange-400',
            },
            {
              icon: Clock,
              label: 'Pendentes',
              value: s.pendingOrdersCount,
              accent: 'text-amber-300',
            },
            {
              icon: Video,
              label: 'Testes grátis',
              value: s.freeUsedCount,
              accent: 'text-sky-400',
            },
            {
              icon: Users,
              label: 'Cadastros',
              value: s.usersCount,
              accent: 'text-violet-400',
            },
          ].map((k) => {
            const Icon = k.icon;
            return (
              <div
                key={k.label}
                className="rounded-3xl p-5 bg-white/[0.03] border border-white/[0.08]"
              >
                <Icon className={`w-5 h-5 ${k.accent} mb-3`} />
                <p className="text-xs text-zinc-400 font-medium">{k.label}</p>
                <p className="font-display text-2xl font-bold mt-1">{k.value}</p>
              </div>
            );
          })}
        </div>

        {/* Abas */}
        <div className="flex gap-2">
          {[
            { id: 'orders' as const, label: `Pedidos (${stats.orders.length})` },
            { id: 'users' as const, label: `Cadastros (${stats.users.length})` },
            { id: 'quotas' as const, label: `Acessos / IPs (${stats.quotas.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-full text-xs font-bold border transition-all ${
                tab === t.id
                  ? 'bg-orange-500 text-black border-orange-400'
                  : 'bg-white/[0.03] text-zinc-400 border-white/10 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tabelas */}
        <div className="rounded-3xl bg-white/[0.03] border border-white/[0.08] overflow-hidden">
          <div className="overflow-x-auto">
            {tab === 'orders' && (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs text-zinc-400 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">Pedido</th>
                    <th className="px-5 py-3.5">Valor</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {stats.orders.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-zinc-500">
                        Nenhum pedido ainda.
                      </td>
                    </tr>
                  ) : (
                    stats.orders.map((o) => (
                      <tr key={o.order_nsu} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5 font-mono text-xs text-zinc-300">
                          {o.order_nsu}
                        </td>
                        <td className="px-5 py-3.5 font-bold">
                          R$ {((Number(o.amount_cents) || 0) / 100).toFixed(2).replace('.', ',')}
                        </td>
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
                        <td className="px-5 py-3.5 text-zinc-400 text-xs">
                          {fmtDate(o.created_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {tab === 'users' && (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs text-zinc-400 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">E-mail</th>
                    <th className="px-5 py-3.5">Cadastro</th>
                    <th className="px-5 py-3.5">Último acesso</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {stats.users.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-5 py-8 text-center text-zinc-500">
                        Nenhum cadastro ainda.
                      </td>
                    </tr>
                  ) : (
                    stats.users.map((u) => (
                      <tr key={u.id} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5 font-semibold text-white">
                          {u.email}
                        </td>
                        <td className="px-5 py-3.5 text-zinc-400 text-xs">
                          {fmtDate(u.created_at)}
                        </td>
                        <td className="px-5 py-3.5 text-zinc-400 text-xs">
                          {fmtDate(u.last_login_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}

            {tab === 'quotas' && (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/[0.08] text-xs text-zinc-400 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">ID (IP hash)</th>
                    <th className="px-5 py-3.5">Teste grátis</th>
                    <th className="px-5 py-3.5">Créditos</th>
                    <th className="px-5 py-3.5">Atualizado</th>
                    <th className="px-5 py-3.5">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {stats.quotas.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-zinc-500">
                        Nenhum acesso registrado ainda.
                      </td>
                    </tr>
                  ) : (
                    stats.quotas.map((q) => (
                      <tr key={q.id} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5 font-mono text-xs text-zinc-300">
                          {q.ip_short}…
                        </td>
                        <td className="px-5 py-3.5 text-xs font-bold">
                          {q.free_used ? (
                            <span className="text-rose-300">Usado</span>
                          ) : (
                            <span className="text-emerald-300">Disponível</span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 font-bold">{q.paid_credits}</td>
                        <td className="px-5 py-3.5 text-zinc-400 text-xs">
                          {fmtDate(q.updated_at)}
                        </td>
                        <td className="px-5 py-3.5">
                          <button
                            onClick={() => handleGrantCredit(q.id)}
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
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
