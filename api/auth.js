import crypto from 'node:crypto';
import { getClientIp, sha256, sbFetch, getSupabaseConfig } from './_shared.js';
import { sendTelegramAlert } from './_telegram.js';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  if (!getSupabaseConfig()) {
    return res.status(503).json({
      error: 'Banco de dados ainda não configurado na Vercel.',
    });
  }

  try {
    const { action, email, password, phone, deviceId } = req.body || {};
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPhone = String(phone || '').replace(/\D/g, '');
    const cleanPass = String(password || '');

    if (!cleanEmail || !cleanEmail.includes('@')) {
      return res.status(400).json({ error: 'Informe um e-mail válido.' });
    }
    if (cleanPass.length < 6) {
      return res.status(400).json({ error: 'A senha precisa ter pelo menos 6 caracteres.' });
    }

    const ipHash = sha256(getClientIp(req));
    const deviceHash = deviceId ? sha256(String(deviceId)) : null;

    if (action === 'register') {
      const existing = await sbFetch(
        `user_accounts?email=eq.${encodeURIComponent(cleanEmail)}&select=id`
      );
      if (Array.isArray(existing) && existing.length > 0) {
        return res.status(409).json({
          error: 'Esse e-mail já tem conta. Clique em "Já tenho conta" para entrar.',
        });
      }

      const created = await sbFetch('user_accounts', {
        method: 'POST',
        body: JSON.stringify({
          email: cleanEmail,
          phone: cleanPhone || null,
          password_hash: hashPassword(cleanPass),
          ip_hash: ipHash,
          device_hash: deviceHash,
        }),
      });
      const user = Array.isArray(created) ? created[0] : created;
      await sendTelegramAlert(
        `👤 <b>Novo cadastro no MotionFlyer!</b>\nE-mail: <b>${cleanEmail}</b>${cleanPhone ? `\nCelular: <b>${cleanPhone}</b>` : ''}`
      );
      return res.status(200).json({
        ok: true,
        user: { id: user.id, email: user.email, phone: user.phone || cleanPhone || null },
      });
    }

    if (action === 'login') {
      const rows = await sbFetch(
        `user_accounts?email=eq.${encodeURIComponent(cleanEmail)}&select=*`
      );
      const user = Array.isArray(rows) ? rows[0] : null;
      if (!user || !verifyPassword(cleanPass, user.password_hash)) {
        return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
      }

      await sbFetch(`user_accounts?id=eq.${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ last_login_at: new Date().toISOString() }),
      });

      return res.status(200).json({
        ok: true,
        user: { id: user.id, email: user.email, phone: user.phone || null },
      });
    }

    if (action === 'reset_request') {
      const rows = await sbFetch(
        `user_accounts?email=eq.${encodeURIComponent(cleanEmail)}&select=id,email,telegram_chat_id`
      );
      const user = Array.isArray(rows) ? rows[0] : null;
      if (!user) {
        return res.status(404).json({ error: 'Não encontramos nenhuma conta com esse e-mail.' });
      }
      // Código temporário de 6 dígitos (enviado no Telegram do usuário se conectado, ou ao Admin para suporte)
      const code = String(crypto.randomInt(100000, 999999));
      const payload = `${code}:${Date.now() + 15 * 60 * 1000}`;
      await sbFetch(`user_accounts?id=eq.${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ device_hash: `reset:${payload}` }),
      });

      const token = process.env.TELEGRAM_BOT_TOKEN;
      if (token && user.telegram_chat_id) {
        await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: user.telegram_chat_id,
            text: `🔑 <b>Código para redefinir sua senha:</b> <code>${code}</code>\nVálido por 15 minutos.`,
            parse_mode: 'HTML',
          }),
        }).catch(() => {});
        return res.status(200).json({ ok: true, sentTo: 'telegram' });
      }

      await sendTelegramAlert(
        `🔑 <b>Pedido de nova senha</b>\nE-mail: <b>${cleanEmail}</b>\nCódigo: <code>${code}</code> (15 min)`
      );
      return res.status(200).json({ ok: true, sentTo: 'support' });
    }

    if (action === 'reset_confirm') {
      const code = String(req.body?.code || '').trim();
      const newPassword = String(req.body?.newPassword || '');
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'A nova senha precisa ter pelo menos 6 caracteres.' });
      }
      const rows = await sbFetch(
        `user_accounts?email=eq.${encodeURIComponent(cleanEmail)}&select=id,device_hash`
      );
      const user = Array.isArray(rows) ? rows[0] : null;
      if (!user || !String(user.device_hash || '').startsWith('reset:')) {
        return res.status(400).json({ error: 'Código inválido ou expirado. Peça um novo.' });
      }
      const [, savedCode, expStr] = String(user.device_hash).split(':');
      if (savedCode !== code || Date.now() > Number(expStr)) {
        return res.status(400).json({ error: 'Código inválido ou expirado. Peça um novo.' });
      }
      await sbFetch(`user_accounts?id=eq.${user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          password_hash: hashPassword(newPassword),
          device_hash: deviceHash,
          last_login_at: new Date().toISOString(),
        }),
      });
      return res.status(200).json({
        ok: true,
        user: { id: user.id, email: cleanEmail },
      });
    }

    return res.status(400).json({ error: 'Ação inválida.' });
  } catch (e) {
    return res.status(500).json({ error: String(e?.message || e) });
  }
}
