import { getSupabaseConfig } from './_shared.js';
import { VIDEO_PRICE_CENTS, creditPaidOrder, verifyInfinitePayOrder } from './_infinitepay.js';

/**
 * Chamado pelo site quando o cliente retorna do checkout da InfinitePay.
 * Mesmo se o webhook atrasar, já confirma na InfinitePay e libera o crédito na hora.
 */
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  if (!getSupabaseConfig()) {
    return res.status(503).json({ error: 'Banco de dados não configurado.' });
  }

  try {
    const orderNsu = String(req.body?.orderNsu || req.body?.order_nsu || '').trim();
    const transactionNsu = String(
      req.body?.transactionNsu || req.body?.transaction_nsu || ''
    ).trim();
    const slug = String(req.body?.slug || req.body?.invoice_slug || '').trim();

    if (!orderNsu || !transactionNsu || !slug) {
      return res.status(400).json({
        ok: false,
        error: 'Aguardando confirmação automática do pagamento.',
      });
    }

    const check = await verifyInfinitePayOrder({ orderNsu, transactionNsu, slug });
    if (!check.paid) {
      return res.status(200).json({
        ok: false,
        paid: false,
        error: check.reason || 'Pagamento ainda em processamento.',
      });
    }

    const result = await creditPaidOrder(orderNsu, check.paidAmount);
    if (!result.ok) {
      return res.status(400).json({ ok: false, error: result.reason });
    }

    return res.status(200).json({
      ok: true,
      paid: true,
      alreadyProcessed: Boolean(result.alreadyProcessed),
      orderType: result.orderType || 'credits',
      creditsAdded: Number(result.creditsAdded) || 0,
      walletAddedCents: Number(result.walletAddedCents) || 0,
      state: {
        freeAvailable: false,
        paidCredits: Number(result.paidCredits) || 0,
        walletCents: Number(result.walletCents) || 0,
        canExport: (Number(result.paidCredits) || 0) > 0 || (Number(result.walletCents) || 0) >= VIDEO_PRICE_CENTS,
        configured: true,
      },
    });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
