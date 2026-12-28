import { sbFetch } from './_shared.js';
import { sendTelegramAlert } from './_telegram.js';

/**
 * Consulta obrigatória na InfinitePay (/payment_check) para garantir
 * que o pagamento é real e não foi forjado no webhook ou na URL de retorno.
 */
export async function verifyInfinitePayOrder({ orderNsu, transactionNsu, slug }) {
  if (!orderNsu || !transactionNsu || !slug) {
    return { paid: false, reason: 'Parâmetros de verificação incompletos.' };
  }

  const handle = (process.env.INFINITEPAY_HANDLE || 'toyesterday').replace(/^\$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.INFINITEPAY_API_KEY) {
    headers['X-Api-Key'] = process.env.INFINITEPAY_API_KEY;
  }

  const res = await fetch('https://api.checkout.infinitepay.io/payment_check', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      handle,
      order_nsu: orderNsu,
      transaction_nsu: transactionNsu,
      slug,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      paid: false,
      status: res.status,
      reason: data?.message || data?.error || `InfinitePay HTTP ${res.status}`,
      raw: data,
    };
  }

  // Regra de ouro: só considera pago se paid === true estritamente
  return {
    paid: data?.paid === true,
    paidAmount: Number(data?.paid_amount ?? data?.amount ?? 0),
    captureMethod: data?.capture_method || null,
    raw: data,
  };
}

/**
 * Libera +1 crédito de forma idempotente (nunca credita o mesmo pedido duas vezes).
 */
export async function creditPaidOrder(orderNsu, expectedPaidAmount = 0) {
  const orders = await sbFetch(
    `payment_orders?order_nsu=eq.${encodeURIComponent(orderNsu)}&select=*`
  );
  const order = Array.isArray(orders) ? orders[0] : null;
  if (!order) {
    return { ok: false, reason: 'Pedido não encontrado.' };
  }
  if (order.status === 'paid') {
    const qRows = await sbFetch(`usage_quotas?ip_hash=eq.${order.ip_hash}&select=*`).catch(() => []);
    const q = Array.isArray(qRows) ? qRows[0] : null;
    return {
      ok: true,
      alreadyProcessed: true,
      paidCredits: Number(q?.paid_credits) || 0,
    };
  }

  // Valida se o valor pago cobre o pedido
  const minAmount = Number(order.amount_cents) || 200;
  if (expectedPaidAmount > 0 && expectedPaidAmount < minAmount) {
    return { ok: false, reason: 'Valor pago inferior ao valor do pedido.' };
  }

  // Marca como pago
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
    `💰 <b>NOVA VENDA APROVADA!</b>\nValor: <b>R$ ${(minAmount / 100).toFixed(2).replace('.', ',')}</b>\nPedido: <code>${orderNsu}</code>\nCréditos liberados: +1`
  );

  return {
    ok: true,
    alreadyProcessed: false,
    paidCredits: nextCredits,
  };
}
