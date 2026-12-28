import { getClientIp, sha256, sbFetch, getSupabaseConfig } from './_shared.js';
import { sendTelegramAlert } from './_telegram.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  if (!getSupabaseConfig()) {
    return res.status(503).json({ error: 'Banco de dados não configurado na Vercel.' });
  }

  try {
    const rawCode = String(req.body?.code || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '');
    if (!rawCode) {
      return res.status(400).json({ error: 'Digite um código de cupom válido.' });
    }

    const ipHash = sha256(getClientIp(req));
    const deviceHash = req.body?.deviceId ? sha256(String(req.body.deviceId)) : null;

    // 1. Busca campanha ativa
    const camps = await sbFetch(
      `campaigns?code=eq.${encodeURIComponent(rawCode)}&select=*`
    );
    const camp = Array.isArray(camps) ? camps[0] : null;
    if (!camp || !camp.active) {
      return res.status(404).json({ error: 'Cupom inválido ou pausado.' });
    }

    // 2. Evita que o mesmo IP use o mesmo cupom 2 vezes (reaproveita payment_orders)
    const redeemKey = `cupom_${rawCode}_${ipHash.slice(0, 16)}`;
    const prev = await sbFetch(
      `payment_orders?order_nsu=eq.${encodeURIComponent(redeemKey)}&select=order_nsu`
    );
    if (Array.isArray(prev) && prev.length > 0) {
      return res.status(409).json({ error: 'Você já usou este cupom.' });
    }

    const bonus = Math.max(1, Number(camp.bonus_credits) || 1);

    // 3. Registra uso único
    await sbFetch('payment_orders', {
      method: 'POST',
      body: JSON.stringify({
        order_nsu: redeemKey,
        ip_hash: ipHash,
        device_hash: deviceHash,
        amount_cents: 0,
        status: 'paid',
        paid_at: new Date().toISOString(),
      }),
    });

    // 4. Soma créditos bônus na cota
    const existing = await sbFetch(`usage_quotas?ip_hash=eq.${ipHash}&select=*`);
    const current = Array.isArray(existing) ? existing[0] : null;
    const nextCredits = (Number(current?.paid_credits) || 0) + bonus;

    await sbFetch('usage_quotas?on_conflict=ip_hash', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({
        ip_hash: ipHash,
        device_hash: deviceHash,
        free_used: current?.free_used ?? true,
        paid_credits: nextCredits,
        updated_at: new Date().toISOString(),
      }),
    });

    // 5. Incrementa contador da campanha
    await sbFetch(`campaigns?id=eq.${encodeURIComponent(camp.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ uses: (Number(camp.uses) || 0) + 1 }),
    }).catch(() => {});

    await sendTelegramAlert(
      `🎟️ <b>Cupom resgatado!</b>\nCupom: <code>${rawCode}</code>\nBônus: <b>+${bonus} vídeo(s)</b>`
    );

    return res.status(200).json({
      ok: true,
      bonus,
      state: {
        freeAvailable: !(current?.free_used ?? true),
        paidCredits: nextCredits,
        walletCents: Number(current?.wallet_cents) || 0,
        canExport: true,
      },
    });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
