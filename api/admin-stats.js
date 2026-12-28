import crypto from 'node:crypto';
import { sbFetch, getSupabaseConfig } from './_shared.js';

function isAuthorized(req) {
  const expectedPass = process.env.ADMIN_PASSWORD;
  const expectedEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!expectedPass) return { ok: false, missing: true };

  const providedPass = String(req.headers['x-admin-password'] || '');
  const providedEmail = String(req.headers['x-admin-email'] || '').trim().toLowerCase();

  const a = Buffer.from(providedPass);
  const b = Buffer.from(expectedPass);
  const passOk = a.length === b.length && crypto.timingSafeEqual(a, b);
  const emailOk = !expectedEmail || providedEmail === expectedEmail;

  return { ok: passOk && emailOk, missing: false };
}

export default async function handler(req, res) {
  const auth = isAuthorized(req);
  if (auth.missing) {
    return res.status(503).json({
      error: 'Configure a variável ADMIN_PASSWORD na Vercel para liberar o Super Admin.',
    });
  }
  if (!auth.ok) {
    return res.status(401).json({ error: 'Senha de administrador incorreta.' });
  }
  if (!getSupabaseConfig()) {
    return res.status(503).json({ error: 'Supabase não configurado na Vercel.' });
  }

  try {
    if (req.method === 'POST' && req.body?.action === 'grant_credit') {
      const quotaId = req.body?.quotaId;
      if (!quotaId) return res.status(400).json({ error: 'quotaId obrigatório.' });
      const rows = await sbFetch(`usage_quotas?id=eq.${encodeURIComponent(quotaId)}&select=*`);
      const row = Array.isArray(rows) ? rows[0] : null;
      if (!row) return res.status(404).json({ error: 'Registro não encontrado.' });
      const nextCredits = (Number(row.paid_credits) || 0) + 1;
      await sbFetch(`usage_quotas?id=eq.${encodeURIComponent(quotaId)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          paid_credits: nextCredits,
          updated_at: new Date().toISOString(),
        }),
      });
      return res.status(200).json({ ok: true, paid_credits: nextCredits });
    }

    if (req.method === 'GET') {
      const [quotas, orders, users] = await Promise.all([
        sbFetch('usage_quotas?select=*&order=updated_at.desc&limit=100').catch(() => []),
        sbFetch('payment_orders?select=*&order=created_at.desc&limit=100').catch(() => []),
        sbFetch('user_accounts?select=id,email,created_at,last_login_at&order=created_at.desc&limit=100').catch(() => []),
      ]);

      const safeQuotas = Array.isArray(quotas) ? quotas : [];
      const safeOrders = Array.isArray(orders) ? orders : [];
      const safeUsers = Array.isArray(users) ? users : [];

      const paidOrders = safeOrders.filter((o) => o.status === 'paid');
      const pendingOrders = safeOrders.filter((o) => o.status === 'pending');
      const totalRevenueCents = paidOrders.reduce(
        (sum, o) => sum + (Number(o.amount_cents) || 0),
        0
      );
      const freeUsedCount = safeQuotas.filter((q) => q.free_used === true).length;
      const openCredits = safeQuotas.reduce(
        (sum, q) => sum + (Number(q.paid_credits) || 0),
        0
      );

      return res.status(200).json({
        summary: {
          totalRevenueReais: totalRevenueCents / 100,
          paidOrdersCount: paidOrders.length,
          pendingOrdersCount: pendingOrders.length,
          freeUsedCount,
          openCredits,
          usersCount: safeUsers.length,
        },
        orders: safeOrders,
        users: safeUsers,
        quotas: safeQuotas.map((q) => ({
          id: q.id,
          ip_short: String(q.ip_hash || '').slice(0, 10),
          free_used: q.free_used,
          paid_credits: q.paid_credits,
          updated_at: q.updated_at,
        })),
      });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
