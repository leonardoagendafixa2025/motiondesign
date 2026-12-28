import { getClientIp, sha256, sbFetch, getSupabaseConfig } from './_shared.js';
import { sendTelegramAlert } from './_telegram.js';
import { VIDEO_PRICE_CENTS } from './_infinitepay.js';

async function findQuota(ipHash, deviceHash) {
  const filter = deviceHash
    ? `or=(ip_hash.eq.${ipHash},device_hash.eq.${deviceHash})`
    : `ip_hash.eq.${ipHash}`;
  const rows = await sbFetch(`usage_quotas?${filter}&select=*`);
  return Array.isArray(rows) ? rows : [];
}

function summarize(rows) {
  const freeUsed = rows.some((r) => r.free_used === true);
  const paidCredits = rows.reduce((acc, r) => acc + (Number(r.paid_credits) || 0), 0);
  const walletCents = rows.reduce((acc, r) => acc + (Number(r.wallet_cents) || 0), 0);
  return {
    freeAvailable: !freeUsed,
    paidCredits,
    walletCents,
    canExport: !freeUsed || paidCredits > 0 || walletCents >= VIDEO_PRICE_CENTS,
  };
}

export default async function handler(req, res) {
  // Se Supabase não estiver configurado na Vercel ainda, sinaliza configured: false (cliente aplica trava local)
  if (!getSupabaseConfig()) {
    if (req.method === 'POST' && req.body?.action === 'consume') {
      return res.status(200).json({
        ok: true,
        used: 'unconfigured',
        freeAvailable: true,
        paidCredits: 0,
        walletCents: 0,
        canExport: true,
        configured: false,
      });
    }
    return res.status(200).json({
      freeAvailable: true,
      paidCredits: 0,
      walletCents: 0,
      canExport: true,
      configured: false,
    });
  }

  try {
    const ip = getClientIp(req);
    const ipHash = sha256(ip);
    const rawDevice =
      req.method === 'POST'
        ? req.body?.deviceId
        : req.query?.deviceId;
    const deviceHash = rawDevice ? sha256(String(rawDevice)) : null;

    if (req.method === 'GET') {
      const rows = await findQuota(ipHash, deviceHash);
      return res.status(200).json({ ...summarize(rows), configured: true });
    }

    if (req.method === 'POST') {
      const action = req.body?.action || 'check';
      const rows = await findQuota(ipHash, deviceHash);
      const state = summarize(rows);

      if (action === 'check') {
        return res.status(200).json({ ...state, configured: true });
      }

      if (action === 'consume') {
        // 1. Se ainda tem 1 vídeo grátis, consome e trava IP + dispositivo
        if (state.freeAvailable) {
          const ownRow = rows.find((r) => r.ip_hash === ipHash);
          const payload = {
            ip_hash: ipHash,
            device_hash: deviceHash,
            free_used: true,
            paid_credits: ownRow?.paid_credits ?? 0,
            updated_at: new Date().toISOString(),
          };
          if (typeof ownRow?.wallet_cents === 'number') {
            payload.wallet_cents = ownRow.wallet_cents;
          }
          await sbFetch('usage_quotas?on_conflict=ip_hash', {
            method: 'POST',
            headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
            body: JSON.stringify(payload),
          });
          await sendTelegramAlert(
            `🎬 <b>Novo vídeo grátis baixado!</b>\nID: <code>${ipHash.slice(0, 10)}…</code>`
          );
          return res.status(200).json({
            ok: true,
            used: 'free',
            freeAvailable: false,
            paidCredits: state.paidCredits,
            walletCents: state.walletCents,
            canExport: state.paidCredits > 0 || state.walletCents >= VIDEO_PRICE_CENTS,
          });
        }

        // 2. Se tem crédito de pacote, desconta 1
        const rowWithCredit = rows.find((r) => (Number(r.paid_credits) || 0) > 0);
        if (rowWithCredit) {
          const nextRowCredits = Math.max(0, Number(rowWithCredit.paid_credits) - 1);
          await sbFetch(`usage_quotas?id=eq.${rowWithCredit.id}`, {
            method: 'PATCH',
            body: JSON.stringify({
              paid_credits: nextRowCredits,
              updated_at: new Date().toISOString(),
            }),
          });
          const nextTotalCredits = Math.max(0, state.paidCredits - 1);
          await sendTelegramAlert(
            `🎬 <b>Vídeo baixado com crédito!</b>\nID: <code>${ipHash.slice(0, 10)}…</code>\nCréditos restantes: <b>${nextTotalCredits}</b>`
          );
          return res.status(200).json({
            ok: true,
            used: 'paid',
            freeAvailable: false,
            paidCredits: nextTotalCredits,
            walletCents: state.walletCents,
            canExport: nextTotalCredits > 0 || state.walletCents >= VIDEO_PRICE_CENTS,
          });
        }

        // 3. Se tem saldo depositado na carteira (>= R$ 2,00), desconta R$ 2,00
        if (state.walletCents >= VIDEO_PRICE_CENTS) {
          let remainingToDeduct = VIDEO_PRICE_CENTS;
          for (const row of rows) {
            const avail = Number(row.wallet_cents) || 0;
            if (avail <= 0 || remainingToDeduct <= 0) continue;
            const take = Math.min(avail, remainingToDeduct);
            await sbFetch(`usage_quotas?id=eq.${row.id}`, {
              method: 'PATCH',
              body: JSON.stringify({
                wallet_cents: avail - take,
                updated_at: new Date().toISOString(),
              }),
            });
            remainingToDeduct -= take;
          }
          const nextWalletCents = Math.max(0, state.walletCents - VIDEO_PRICE_CENTS);
          const fmtSaldo = `R$ ${(nextWalletCents / 100).toFixed(2).replace('.', ',')}`;
          await sendTelegramAlert(
            `💳 <b>Vídeo baixado com saldo da carteira!</b>\nID: <code>${ipHash.slice(0, 10)}…</code>\nSaldo restante: <b>${fmtSaldo}</b>`
          );
          return res.status(200).json({
            ok: true,
            used: 'wallet',
            freeAvailable: false,
            paidCredits: 0,
            walletCents: nextWalletCents,
            canExport: nextWalletCents >= VIDEO_PRICE_CENTS,
          });
        }

        // 4. Sem grátis, sem créditos e sem saldo suficiente -> abre pacotes / recarga
        return res.status(402).json({
          ok: false,
          error: 'Seu vídeo grátis já foi usado.',
          freeAvailable: false,
          paidCredits: 0,
          walletCents: state.walletCents,
          canExport: false,
        });
      }
    }

    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
