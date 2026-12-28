import { sbFetch, getSupabaseConfig } from './_shared.js';
import { sendTelegramAlert } from './_telegram.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  if (!getSupabaseConfig()) {
    return res.status(200).json({ ok: true, skipped: true });
  }

  try {
    const body = req.body || {};
    const orderNsu = body.order_nsu || body.orderNsu;
    const paidAmount = Number(body.paid_amount ?? body.amount ?? 0);
    const isPaid =
      body.status === 'paid' ||
      body.status === 'approved' ||
      body.success === true ||
      paidAmount >= 200;

    if (!orderNsu || !isPaid) {
      return res.status(200).json({ ok: true, ignored: true });
    }

    const orders = await sbFetch(`payment_orders?order_nsu=eq.${encodeURIComponent(orderNsu)}&select=*`);
    const order = Array.isArray(orders) ? orders[0] : null;
    if (!order || order.status === 'paid') {
      return res.status(200).json({ ok: true, alreadyProcessed: true });
    }

    // Marca pedido como pago
    await sbFetch(`payment_orders?order_nsu=eq.${encodeURIComponent(orderNsu)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'paid',
        paid_at: new Date().toISOString(),
      }),
    });

    // Libera +1 crédito para o mesmo IP / dispositivo
    const existing = await sbFetch(`usage_quotas?ip_hash=eq.${order.ip_hash}&select=*`);
    const current = Array.isArray(existing) ? existing[0] : null;
    const nextCredits = (Number(current?.paid_credits) || 0) + 1;

    await sbFetch('usage_quotas?on_conflict=ip_hash', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify({
        ip_hash: order.ip_hash,
        device_hash: order.device_hash,
        free_used: true,
        paid_credits: nextCredits,
        updated_at: new Date().toISOString(),
      }),
    });

    await sendTelegramAlert(
      `💰 <b>NOVA VENDA APROVADA!</b>\nValor: <b>R$ ${((Number(order.amount_cents) || 200) / 100).toFixed(2).replace('.', ',')}</b>\nPedido: <code>${orderNsu}</code>\nCréditos liberados: +1`
    );

    return res.status(200).json({ ok: true, credited: true });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
