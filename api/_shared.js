import crypto from 'node:crypto';

export function getClientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  const real = req.headers['x-real-ip'];
  if (typeof real === 'string' && real.length > 0) return real.trim();
  return req.socket?.remoteAddress || 'unknown';
}

export function sha256(value) {
  const salt = process.env.QUOTA_SALT || 'motionflyer-salt-v1';
  return crypto.createHash('sha256').update(`${salt}:${value}`).digest('hex');
}

export function getSupabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ''), key };
}

export async function sbFetch(path, options = {}) {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new Error('SUPABASE_SECRET_KEY ou SUPABASE_URL não configurada na Vercel.');
  }
  const res = await fetch(`${cfg.url}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: cfg.key,
      Authorization: `Bearer ${cfg.key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    throw new Error(`Supabase error (${res.status}): ${JSON.stringify(data)}`);
  }
  return data;
}
