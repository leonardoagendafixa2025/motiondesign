import crypto from 'node:crypto';
import { getClientIp, sha256, sbFetch, getSupabaseConfig } from './_shared.js';
import {
  PRICING_PLANS,
  MIN_WALLET_CENTS,
  MAX_WALLET_CENTS,
} from './_infinitepay.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  try {
    const ip = getClientIp(req);
    const ipHash = sha256(ip);
    const rawDevice = req.body?.deviceId;
    const deviceHash = rawDevice ? sha256(String(rawDevice)) : null;

    const rawPlan = String(req.body?.plan || 'single').trim();
    let orderType = 'credits';
    let creditsToAdd = 1;
    let priceCents = 200;
    let itemLabel = PRICING_PLANS.single.label;
    let nsuPrefix = 'mf1';

    if (rawPlan === 'wallet') {
      const requested = Math.round(Number(req.body?.amountCents) || 0);
      if (requested < MIN_WALLET_CENTS) {
        return res.status(400).json({ error: 'O depósito mínimo é de R$ 2,00.' });
      }
      if (requested > MAX_WALLET_CENTS) {
        return res.status(400).json({ error: 'O depósito máximo por vez é de R$ 500,00.' });
      }
      orderType = 'wallet';
      creditsToAdd = 0;
      priceCents = requested;
      itemLabel = `Recarga de Saldo (R$ ${(requested / 100).toFixed(2).replace('.', ',')}) - MotionFlyer`;
      nsuPrefix = 'mfw';
    } else {
      const selected = PRICING_PLANS[rawPlan] || PRICING_PLANS.single;
      orderType = selected.orderType;
      creditsToAdd = selected.credits;
      priceCents = selected.priceCents;
      itemLabel = selected.label;
      nsuPrefix = selected.prefix;
    }

    const orderNsu = `${nsuPrefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const handle = (process.env.INFINITEPAY_HANDLE || 'toyesterday').replace(/^\$/, '');

    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const origin = `${proto}://${host}`;

    // Salva pedido pendente no Supabase (com fallback se as colunas novas ainda não existirem)
    if (getSupabaseConfig()) {
      const baseRow = {
        order_nsu: orderNsu,
        ip_hash: ipHash,
        device_hash: deviceHash,
        amount_cents: priceCents,
        status: 'pending',
      };
      try {
        await sbFetch('payment_orders', {
          method: 'POST',
          body: JSON.stringify({
            ...baseRow,
            order_type: orderType,
            credits_to_add: creditsToAdd,
          }),
        });
      } catch {
        await sbFetch('payment_orders', {
          method: 'POST',
          body: JSON.stringify(baseRow),
        });
      }
    }

    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const rawPhone = String(req.body?.phone || '').replace(/\D/g, '');
    const customer = {};
    if (rawEmail && rawEmail.includes('@')) customer.email = rawEmail;
    if (rawPhone.length >= 10) {
      customer.phone_number = rawPhone.startsWith('55') ? `+${rawPhone}` : `+55${rawPhone}`;
    }

    // Cria link de pagamento na InfinitePay (pré-preenchendo e-mail e celular para simplificar!)
    const ipPayload = {
      handle,
      items: [
        {
          description: itemLabel,
          price: priceCents,
          quantity: 1,
        },
      ],
      order_nsu: orderNsu,
      redirect_url: `${origin}/#/admin?pagamento=ok&order=${orderNsu}`,
      webhook_url: `${origin}/api/webhook-infinitepay`,
    };
    if (Object.keys(customer).length > 0) {
      ipPayload.customer = customer;
    }

    const ipRes = await fetch('https://api.checkout.infinitepay.io/links', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.INFINITEPAY_API_KEY
          ? { 'X-Api-Key': process.env.INFINITEPAY_API_KEY }
          : {}),
      },
      body: JSON.stringify(ipPayload),
    });

    const data = await ipRes.json().catch(() => ({}));
    const payUrl = data?.url || data?.pay_url || data?.link;
    if (!ipRes.ok || !payUrl) {
      return res.status(502).json({
        error: 'Não foi possível gerar o link da InfinitePay agora.',
        details: data,
      });
    }

    return res.status(200).json({
      url: payUrl,
      orderNsu,
      orderType,
      creditsToAdd,
      amountCents: priceCents,
    });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
