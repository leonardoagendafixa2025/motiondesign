import crypto from 'node:crypto';
import { getClientIp, sha256, sbFetch, getSupabaseConfig } from './_shared.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  try {
    const ip = getClientIp(req);
    const ipHash = sha256(ip);
    const rawDevice = req.body?.deviceId;
    const deviceHash = rawDevice ? sha256(String(rawDevice)) : null;

    const orderNsu = `mf_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const handle = (process.env.INFINITEPAY_HANDLE || 'toyesterday').replace(/^\$/, '');
    const priceCents = 200; // R$ 2,00

    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const origin = `${proto}://${host}`;

    // Salva pedido pendente no Supabase (se configurado)
    if (getSupabaseConfig()) {
      await sbFetch('payment_orders', {
        method: 'POST',
        body: JSON.stringify({
          order_nsu: orderNsu,
          ip_hash: ipHash,
          device_hash: deviceHash,
          amount_cents: priceCents,
          status: 'pending',
        }),
      });
    }

    // Cria link de pagamento na InfinitePay
    const ipRes = await fetch('https://api.checkout.infinitepay.io/links', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env.INFINITEPAY_API_KEY
          ? { 'X-Api-Key': process.env.INFINITEPAY_API_KEY }
          : {}),
      },
      body: JSON.stringify({
        handle,
        items: [
          {
            description: '1 Video Animado - MotionFlyer',
            price: priceCents,
            quantity: 1,
          },
        ],
        order_nsu: orderNsu,
        redirect_url: `${origin}/#/admin?pagamento=ok&order=${orderNsu}`,
        webhook_url: `${origin}/api/webhook-infinitepay`,
      }),
    });

    const data = await ipRes.json().catch(() => ({}));
    const payUrl = data?.url || data?.pay_url || data?.link;
    if (!ipRes.ok || !payUrl) {
      return res.status(502).json({
        error: 'Não foi possível gerar o link da InfinitePay agora.',
        details: data,
      });
    }

    return res.status(200).json({ url: payUrl, orderNsu });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
