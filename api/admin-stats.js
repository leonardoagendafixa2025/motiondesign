import crypto from 'node:crypto';
import { sbFetch, getSupabaseConfig } from './_shared.js';
import { isTelegramConfigured, sendTelegramAlert } from './_telegram.js';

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

function buildLast7DaysSeries(quotas, orders) {
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    const tests = quotas.filter(
      (q) => q.free_used && String(q.updated_at || '').slice(0, 10) === key
    ).length;
    const paid = orders.filter(
      (o) => o.status === 'paid' && String(o.paid_at || o.created_at || '').slice(0, 10) === key
    ).length;
    days.push({ key, label, tests, paid });
  }
  return days;
}

export default async function handler(req, res) {
  const auth = isAuthorized(req);
  if (auth.missing) {
    return res.status(503).json({
      error: 'Configure a variável ADMIN_PASSWORD na Vercel para liberar o Super Admin.',
    });
  }
  if (!auth.ok) {
    return res.status(401).json({ error: 'E-mail ou senha de administrador incorretos.' });
  }
  if (!getSupabaseConfig()) {
    return res.status(503).json({ error: 'Supabase não configurado na Vercel.' });
  }

  try {
    if (req.method === 'POST') {
      const { action } = req.body || {};

      if (action === 'grant_credit') {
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

      if (action === 'create_campaign') {
        const name = String(req.body?.name || '').trim();
        const code = String(req.body?.code || '')
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9_-]/g, '');
        const bonusCredits = Math.max(1, Math.min(20, Number(req.body?.bonus_credits) || 1));
        if (!name || !code) {
          return res.status(400).json({ error: 'Informe nome e código da campanha.' });
        }
        const created = await sbFetch('campaigns', {
          method: 'POST',
          body: JSON.stringify({
            name,
            code,
            bonus_credits: bonusCredits,
            active: true,
          }),
        });
        return res.status(200).json({ ok: true, campaign: created });
      }

      if (action === 'toggle_campaign') {
        const { id, active } = req.body || {};
        if (!id) return res.status(400).json({ error: 'id obrigatório.' });
        await sbFetch(`campaigns?id=eq.${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ active: Boolean(active) }),
        });
        return res.status(200).json({ ok: true });
      }

      if (action === 'delete_campaign') {
        const { id } = req.body || {};
        if (!id) return res.status(400).json({ error: 'id obrigatório.' });
        await sbFetch(`campaigns?id=eq.${encodeURIComponent(id)}`, {
          method: 'DELETE',
        });
        return res.status(200).json({ ok: true });
      }

      if (action === 'test_telegram') {
        const result = await sendTelegramAlert(
          `🚀 <b>Teste do MotionFlyer Super Admin!</b>\nSeu alerta no Telegram está funcionando perfeitamente.`
        );
        if (!result.sent) {
          return res.status(400).json({ error: result.reason });
        }
        return res.status(200).json({ ok: true });
      }

      if (action === 'setup_telegram_webhook') {
        const token = process.env.TELEGRAM_BOT_TOKEN;
        if (!token) {
          return res.status(400).json({ error: 'TELEGRAM_BOT_TOKEN não configurado.' });
        }
        const proto = req.headers['x-forwarded-proto'] || 'https';
        const host = req.headers['x-forwarded-host'] || req.headers.host;
        const webhookUrl = `${proto}://${host}/api/telegram-webhook`;
        const whRes = await fetch(
          `https://api.telegram.org/bot${token}/setWebhook?url=${encodeURIComponent(webhookUrl)}`
        );
        const whData = await whRes.json();
        if (!whData?.ok) {
          return res.status(400).json({ error: whData?.description || 'Falha ao ativar webhook.' });
        }
        return res.status(200).json({ ok: true, webhookUrl });
      }

      if (action === 'send_telegram_broadcast') {
        const message = String(req.body?.message || '').trim();
        if (!message) {
          return res.status(400).json({ error: 'Escreva a mensagem da campanha.' });
        }
        const token = process.env.TELEGRAM_BOT_TOKEN;
        if (!token) {
          return res.status(400).json({ error: 'TELEGRAM_BOT_TOKEN não configurado.' });
        }
        const usersWithTg = await sbFetch(
          'user_accounts?telegram_chat_id=not.is.null&select=telegram_chat_id'
        ).catch(() => []);
        const list = Array.isArray(usersWithTg) ? usersWithTg : [];
        const uniqueChats = [...new Set(list.map((u) => String(u.telegram_chat_id)).filter(Boolean))];
        let sent = 0;
        let failed = 0;
        for (const cid of uniqueChats) {
          const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: cid,
              text: message,
              parse_mode: 'HTML',
              disable_web_page_preview: true,
            }),
          }).catch(() => null);
          if (r?.ok) sent++;
          else failed++;
        }
        return res.status(200).json({ ok: true, sent, failed, total: uniqueChats.length });
      }
    }

    if (req.method === 'GET') {
      const [quotas, orders, users, campaigns] = await Promise.all([
        sbFetch('usage_quotas?select=*&order=updated_at.desc&limit=200').catch(() => []),
        sbFetch('payment_orders?select=*&order=created_at.desc&limit=200').catch(() => []),
        sbFetch('user_accounts?select=id,email,phone,telegram_chat_id,created_at,last_login_at&order=created_at.desc&limit=200').catch(() => []),
        sbFetch('campaigns?select=*&order=created_at.desc&limit=100').catch(() => []),
      ]);

      const safeQuotas = Array.isArray(quotas) ? quotas : [];
      const safeOrders = Array.isArray(orders) ? orders : [];
      const safeUsers = Array.isArray(users) ? users : [];
      const safeCampaigns = Array.isArray(campaigns) ? campaigns : [];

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
      const openWalletCents = safeQuotas.reduce(
        (sum, q) => sum + (Number(q.wallet_cents) || 0),
        0
      );

      const conversionToSignup =
        freeUsedCount > 0 ? Math.round((safeUsers.length / freeUsedCount) * 100) : 0;
      const conversionToPaid =
        freeUsedCount > 0 ? Math.round((paidOrders.length / freeUsedCount) * 100) : 0;

      const todayKey = new Date().toISOString().slice(0, 10);
      const revenueTodayCents = paidOrders
        .filter((o) => String(o.paid_at || o.created_at || '').slice(0, 10) === todayKey)
        .reduce((sum, o) => sum + (Number(o.amount_cents) || 0), 0);

      return res.status(200).json({
        summary: {
          totalRevenueReais: totalRevenueCents / 100,
          revenueTodayReais: revenueTodayCents / 100,
          paidOrdersCount: paidOrders.length,
          pendingOrdersCount: pendingOrders.length,
          freeUsedCount,
          openCredits,
          openWalletReais: openWalletCents / 100,
          usersCount: safeUsers.length,
          conversionToSignup,
          conversionToPaid,
          telegramConfigured: isTelegramConfigured(),
          telegramUsersCount: safeUsers.filter((u) => Boolean(u.telegram_chat_id)).length,
        },
        series: buildLast7DaysSeries(safeQuotas, safeOrders),
        orders: safeOrders,
        users: safeUsers,
        campaigns: safeCampaigns,
        quotas: safeQuotas.map((q) => ({
          id: q.id,
          ip_short: String(q.ip_hash || '').slice(0, 10),
          free_used: q.free_used,
          paid_credits: q.paid_credits,
          wallet_cents: Number(q.wallet_cents) || 0,
          updated_at: q.updated_at,
        })),
      });
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
