import { sbFetch } from './_shared.js';
import { sendTelegramAlert } from './_telegram.js';

export const VIDEO_PRICE_CENTS = 300; // R$ 3,00 por vídeo
export const MIN_WALLET_CENTS = 300; // R$ 3,00 mínimo para recarga livre
export const MAX_WALLET_CENTS = 50000; // R$ 500,00 máximo por recarga

export const PRICING_PLANS = {
  single: {
    id: 'single',
    prefix: 'mf1',
    label: '1 Video Animado - MotionFlyer',
    priceCents: 300,
    credits: 1,
    orderType: 'credits',
  },
  pack5: {
    id: 'pack5',
    prefix: 'mf5',
    label: 'Pacote 5 Videos - MotionFlyer',
    priceCents: 1300,
    credits: 5,
    orderType: 'credits',
  },
  pack10: {
    id: 'pack10',
    prefix: 'mf10',
    label: 'Pacote 10 Videos - MotionFlyer',
    priceCents: 2500,
    credits: 10,
    orderType: 'credits',
  },
};

export function inferOrderMeta(order) {
  const nsu = String(order?.order_nsu || '');
  if (order?.order_type === 'wallet' || nsu.startsWith('mfw_')) {
    return {
      orderType: 'wallet',
      creditsToAdd: 0,
      walletToAddCents: Number(order?.amount_cents) || 0,
    };
  }
  if (Number(order?.credits_to_add) > 0) {
    return {
      orderType: 'credits',
      creditsToAdd: Number(order.credits_to_add),
      walletToAddCents: 0,
    };
  }
  if (nsu.startsWith('mf10_')) {
    return { orderType: 'credits', creditsToAdd: 10, walletToAddCents: 0 };
  }
  if (nsu.startsWith('mf5_')) {
    return { orderType: 'credits', creditsToAdd: 5, walletToAddCents: 0 };
  }
  return { orderType: 'credits', creditsToAdd: 1, walletToAddCents: 0 };
}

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
 * Libera créditos (1, 5, 10) ou saldo em carteira (R$) de forma atômica e idempotente.
 */
export async function creditPaidOrder(orderNsu, expectedPaidAmount = 0) {
  const orders = await sbFetch(
    `payment_orders?order_nsu=eq.${encodeURIComponent(orderNsu)}&select=*`
  );
  const order = Array.isArray(orders) ? orders[0] : null;
  if (!order) {
    return { ok: false, reason: 'Pedido não encontrado.' };
  }

  const meta = inferOrderMeta(order);

  if (order.status === 'paid') {
    const qRows = await sbFetch(`usage_quotas?ip_hash=eq.${order.ip_hash}&select=*`).catch(() => []);
    const q = Array.isArray(qRows) ? qRows[0] : null;
    return {
      ok: true,
      alreadyProcessed: true,
      orderType: meta.orderType,
      creditsAdded: meta.creditsToAdd,
      walletAddedCents: meta.walletToAddCents,
      paidCredits: Number(q?.paid_credits) || 0,
      walletCents: Number(q?.wallet_cents) || 0,
    };
  }

  // Valida se o valor pago cobre o pedido
  const minAmount = Number(order.amount_cents) || VIDEO_PRICE_CENTS;
  if (expectedPaidAmount > 0 && expectedPaidAmount < minAmount) {
    return { ok: false, reason: 'Valor pago inferior ao valor do pedido.' };
  }

  // Marca como pago de forma atômica (evita crédito duplo se webhook e redirect chegarem juntos)
  const patched = await sbFetch(
    `payment_orders?order_nsu=eq.${encodeURIComponent(orderNsu)}&status=neq.paid`,
    {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify({
        status: 'paid',
        paid_at: new Date().toISOString(),
      }),
    }
  );
  if (!Array.isArray(patched) || patched.length === 0) {
    const qRows = await sbFetch(`usage_quotas?ip_hash=eq.${order.ip_hash}&select=*`).catch(() => []);
    const q = Array.isArray(qRows) ? qRows[0] : null;
    return {
      ok: true,
      alreadyProcessed: true,
      orderType: meta.orderType,
      creditsAdded: meta.creditsToAdd,
      walletAddedCents: meta.walletToAddCents,
      paidCredits: Number(q?.paid_credits) || 0,
      walletCents: Number(q?.wallet_cents) || 0,
    };
  }

  // Busca cota atual
  const existing = await sbFetch(`usage_quotas?ip_hash=eq.${order.ip_hash}&select=*`);
  const current = Array.isArray(existing) ? existing[0] : null;
  const nextCredits = (Number(current?.paid_credits) || 0) + meta.creditsToAdd;
  const nextWalletCents = (Number(current?.wallet_cents) || 0) + meta.walletToAddCents;

  const upsertPayload = {
    ip_hash: order.ip_hash,
    device_hash: order.device_hash,
    free_used: true,
    paid_credits: nextCredits,
    updated_at: new Date().toISOString(),
  };

  if (meta.orderType === 'wallet') {
    upsertPayload.wallet_cents = nextWalletCents;
  } else if (typeof current?.wallet_cents === 'number') {
    upsertPayload.wallet_cents = current.wallet_cents;
  }

  try {
    await sbFetch('usage_quotas?on_conflict=ip_hash', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify(upsertPayload),
    });
  } catch (err) {
    // Se coluna wallet_cents ainda não existir no Supabase, tenta fallback sem ela para pacotes de crédito
    if (meta.orderType === 'wallet') throw err;
    delete upsertPayload.wallet_cents;
    await sbFetch('usage_quotas?on_conflict=ip_hash', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify(upsertPayload),
    });
  }

  const fmtValor = `R$ ${(minAmount / 100).toFixed(2).replace('.', ',')}`;
  const detailLine =
    meta.orderType === 'wallet'
      ? `Recarga de saldo: <b>+${fmtValor}</b>`
      : `Créditos liberados: <b>+${meta.creditsToAdd} vídeo(s)</b>`;

  await sendTelegramAlert(
    `💰 <b>NOVA VENDA APROVADA!</b>\nValor: <b>${fmtValor}</b>\nPedido: <code>${orderNsu}</code>\n${detailLine}`
  );

  return {
    ok: true,
    alreadyProcessed: false,
    orderType: meta.orderType,
    creditsAdded: meta.creditsToAdd,
    walletAddedCents: meta.walletToAddCents,
    paidCredits: nextCredits,
    walletCents: meta.orderType === 'wallet' ? nextWalletCents : Number(current?.wallet_cents) || 0,
  };
}
