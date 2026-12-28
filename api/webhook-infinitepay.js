import { getSupabaseConfig } from './_shared.js';
import { creditPaidOrder, verifyInfinitePayOrder } from './_infinitepay.js';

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
    const transactionNsu = body.transaction_nsu || body.transactionNsu;
    const slug = body.invoice_slug || body.slug;

    if (!orderNsu || !transactionNsu || !slug) {
      return res.status(400).json({
        ok: false,
        error: 'Webhook sem order_nsu, transaction_nsu ou slug para validação.',
      });
    }

    // Validação obrigatória direto na InfinitePay (bloqueia webhooks falsos)
    const check = await verifyInfinitePayOrder({ orderNsu, transactionNsu, slug });
    if (!check.paid) {
      return res.status(200).json({
        ok: true,
        ignored: true,
        reason: check.reason || 'Pagamento ainda não confirmado pela InfinitePay.',
      });
    }

    const result = await creditPaidOrder(orderNsu, check.paidAmount);
    if (!result.ok) {
      return res.status(400).json({ ok: false, error: result.reason });
    }

    return res.status(200).json({
      ok: true,
      credited: !result.alreadyProcessed,
      alreadyProcessed: Boolean(result.alreadyProcessed),
    });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
