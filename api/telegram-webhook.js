import { sbFetch, getSupabaseConfig } from './_shared.js';

async function replyTelegram(chatId, text) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !chatId) return;
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      parse_mode: 'HTML',
      disable_web_page_preview: true,
    }),
  }).catch(() => {});
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(200).json({ ok: true });
  }

  try {
    const msg = req.body?.message;
    const chatId = msg?.chat?.id ? String(msg.chat.id) : null;
    const text = String(msg?.text || '').trim();

    if (!chatId) {
      return res.status(200).json({ ok: true });
    }

    // Quando o usuário abre o link t.me/SeuBot?start=<userId>
    if (text.startsWith('/start ')) {
      const userId = text.slice('/start '.length).trim();
      if (userId && getSupabaseConfig()) {
        await sbFetch(`user_accounts?id=eq.${encodeURIComponent(userId)}`, {
          method: 'PATCH',
          body: JSON.stringify({
            telegram_chat_id: chatId,
            last_login_at: new Date().toISOString(),
          }),
        }).catch(() => {});

        await replyTelegram(
          chatId,
          `✅ <b>Telegram conectado com sucesso!</b>\nAgora você recebe avisos dos seus vídeos, créditos e promoções exclusivas do <b>MotionFlyer</b> por aqui.`
        );
        return res.status(200).json({ ok: true, linked: true });
      }
    }

    if (text === '/start') {
      await replyTelegram(
        chatId,
        `👋 Olá! Sou o bot oficial do <b>MotionFlyer</b>.\nPara ativar seus avisos e promoções, entre na sua conta no site e clique em <b>"Conectar meu Telegram"</b>.`
      );
    }

    return res.status(200).json({ ok: true });
  } catch {
    return res.status(200).json({ ok: true });
  }
}
